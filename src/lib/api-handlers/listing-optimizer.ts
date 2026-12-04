import { NextResponse } from "next/server";
import { z } from "zod";
import { isNextResponse, requireSessionWorkspace } from "@/lib/auth/session";
import { analyzeListing } from "@/lib/domain/listing-optimizer";
import { extractEbayItemId, marketplaceFromUrl, variationIdFromUrl } from "@/lib/domain/ebay-ids";
import { createEbayProvider } from "@/lib/services/providers";
import { DEFAULT_OPTIMIZER_MARKETPLACE, OPTIMIZER_MARKETPLACES, type OptimizerMarketplace } from "@/lib/domain/optimizer-marketplace";

const OPTIMIZER_MARKETPLACES_KEYS = Object.keys(OPTIMIZER_MARKETPLACES) as OptimizerMarketplace[];

function reference(value: string, marketplace: OptimizerMarketplace) {
  const raw = value.trim();
  if (!/^\d{9,15}$/.test(raw) && marketplaceFromUrl(raw)?.marketplaceId !== marketplace) return null;
  const id = extractEbayItemId(raw);
  return id && /^\d{9,15}$/.test(id) ? { id, variation: variationIdFromUrl(raw) } : null;
}

export async function POST(req: Request) {
  const session = await requireSessionWorkspace();
  if (isNextResponse(session)) return session;
  const json = (data: unknown, status = 200) => NextResponse.json(data, {
    status, headers: { "Cache-Control": "private, no-store" },
  });
  const parsed = z.object({
    marketplace: z.enum(OPTIMIZER_MARKETPLACES_KEYS).default(DEFAULT_OPTIMIZER_MARKETPLACE),
    listing: z.string().max(500),
    competitors: z.array(z.string().max(500)).max(4),
  }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Enter one listing and up to four competitor listings." }, 400);
  const { marketplace } = parsed.data;
  const profile = OPTIMIZER_MARKETPLACES[marketplace];
  const target = reference(parsed.data.listing, marketplace);
  const competitors = parsed.data.competitors.map((value) => reference(value, marketplace));
  if (!target || competitors.some((item) => item === null)) return json({ error: "Use links from the selected eBay site or numeric item IDs." }, 400);
  const unique = new Map(competitors.flatMap((item) => item && item.id !== target.id ? [[item.id, item] as const] : []));
  try {
    const provider = createEbayProvider();
    const load = async (item: NonNullable<ReturnType<typeof reference>>) => {
      const listing = await provider.getItemForSourcing(item.id, marketplace, item.variation);
      if (!listing || listing.outOfStock || listing.currency !== profile.currency || listing.priceMinor <= 0
        || (listing.itemEndDate && listing.itemEndDate <= new Date())
        || listing.itemId.split("|")[2] !== (item.variation ?? "0")) return null;
      return { id: item.id, variation: item.variation, title: listing.title, priceMinor: listing.priceMinor, aspects: listing.aspects, imageCount: listing.images.length };
    };
    const listing = await load(target);
    if (!listing) return json({ error: `Could not verify the active ${profile.currency} listing. Check its marketplace and selected variant.` }, 404);
    const rows = await Promise.allSettled([...unique.values()].map(load));
    const evidence = rows.flatMap((row) => row.status === "fulfilled" && row.value ? [row.value] : []);
    return json({
      marketplace, listing, ...analyzeListing(listing, evidence),
      unavailable: [...unique.keys()].filter((id) => !evidence.some((row) => row.id === id)),
      retrievedAt: new Date().toISOString(),
    });
  } catch {
    return json({ error: "eBay Browse is unavailable. Check the app’s eBay credentials and Browse access." }, 502);
  }
}
