import { NextResponse } from "next/server";
import { z } from "zod";
import { isNextResponse, requireSessionWorkspace } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import {
  buildListingDraft,
  defaultTargetDate,
  getSeason,
  scoreSeasonalOpportunity,
  SEASONAL_EVENTS,
  type SeasonalEventId,
} from "@/lib/domain/seasonal";

const querySchema = z.object({
  season: z.enum(SEASONAL_EVENTS.map((event) => event.id) as [SeasonalEventId, ...SeasonalEventId[]]).default("christmas"),
  targetDate: z.coerce.date().optional(),
  q: z.string().trim().max(100).default(""),
  minMargin: z.coerce.number().min(0).max(100).default(20),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

const draftSchema = z.object({
  listingId: z.string().min(1),
  sourceId: z.string().min(1),
  marketplace: z.enum(["EBAY_GB", "EBAY_US"]).default("EBAY_GB"),
});

export async function GET(req: Request) {
  const session = await requireSessionWorkspace();
  if (isNextResponse(session)) return session;
  const parsed = querySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) return NextResponse.json({ error: z.prettifyError(parsed.error) }, { status: 400 });
  const { season, q, minMargin, limit } = parsed.data;
  const targetDate = parsed.data.targetDate ?? defaultTargetDate(season);
  const listings = await prisma.trackedListing.findMany({
    where: {
      workspaceId: session.workspace.id,
      active: true,
      ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { keyword: { contains: q, mode: "insensitive" } }] } : {}),
      sources: { some: { marginPct: { gte: minMargin } } },
    },
    include: { sources: { where: { marginPct: { gte: minMargin } }, orderBy: [{ marginPct: "desc" }, { rank: "asc" }], take: 3 } },
    orderBy: [{ sold30d: "desc" }, { updatedAt: "desc" }],
    take: limit,
  });

  const opportunities = listings
    .map((listing) => {
      const source = listing.sources[0] ?? null;
      const score = scoreSeasonalOpportunity({
        title: listing.title,
        keyword: listing.keyword,
        sold30d: listing.sold30d,
        demandTier: listing.demandTier,
        marginPct: source?.marginPct ?? null,
        matchConfidence: source?.matchConfidence ?? null,
        supplierRating: source?.rating ?? null,
        supplierOrders: source?.orderCount ?? null,
        sourceCount: listing.sources.length,
        seasonId: season,
        targetDate,
      });
      return {
        id: listing.id,
        title: listing.title,
        keyword: listing.keyword,
        imageUrl: listing.imageUrl,
        ebayUrl: listing.url,
        priceMinor: listing.priceMinor,
        currency: listing.currency,
        sold30d: listing.sold30d,
        demandTier: listing.demandTier,
        source,
        sourceCount: listing.sources.length,
        score,
      };
    })
    .sort((left, right) => right.score.total - left.score.total);

  return NextResponse.json({
    opportunities,
    event: getSeason(season),
    targetDate: targetDate.toISOString(),
    dataNotice: "Ranked from saved eBay demand and AliExpress source evidence. Scores are estimates, not sales guarantees.",
  });
}

export async function POST(req: Request) {
  const session = await requireSessionWorkspace();
  if (isNextResponse(session)) return session;
  const parsed = draftSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: z.prettifyError(parsed.error) }, { status: 400 });
  const listing = await prisma.trackedListing.findFirst({
    where: { id: parsed.data.listingId, workspaceId: session.workspace.id },
    include: { sources: { where: { id: parsed.data.sourceId }, take: 1 } },
  });
  const source = listing?.sources[0];
  if (!listing || !source) return NextResponse.json({ error: "Listing or AliExpress source not found" }, { status: 404 });

  const draft = buildListingDraft({
    marketplace: parsed.data.marketplace,
    ebayTitle: listing.title,
    keyword: listing.keyword,
    sellingPriceMinor: listing.priceMinor,
    currency: listing.currency,
    sold30d: listing.sold30d,
    source: {
      title: source.title,
      url: source.url,
      priceMinor: source.priceMinor,
      shippingMinor: source.shippingMinor,
      shippingEstimated: source.shippingEstimated,
      rating: source.rating,
      reviewCount: source.reviewCount,
      orderCount: source.orderCount,
      totalCostMinor: source.totalCostMinor,
      feesMinor: source.feesMinor,
      netProfitMinor: source.netProfitMinor,
      marginPct: source.marginPct,
      matchConfidence: source.matchConfidence,
    },
  });
  return NextResponse.json({ draft, sourceUrl: source.url, generatedAt: new Date().toISOString() });
}
