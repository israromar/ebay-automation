import { NextResponse } from "next/server";
import { z } from "zod";
import { isNextResponse, requireSessionWorkspace } from "@/lib/auth/session";
import { analyzeListing, competitorEvidenceLevel } from "@/lib/domain/listing-optimizer";
import { extractEbayItemId, marketplaceFromUrl, variationIdFromUrl } from "@/lib/domain/ebay-ids";
import { createEbayProvider } from "@/lib/services/providers";
import { discoverCompetitors } from "@/lib/services/listing-competitors";
import type { EbayListingForSourcing } from "@/lib/providers/ebay-browse";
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
      return listing;
    };
    const ownListing = await load(target);
    if (!ownListing) return json({ error: `Could not verify the active ${profile.currency} listing. Check its marketplace and selected variant.` }, 404);
    const market = await discoverCompetitors(provider, ownListing);
    const manualRows = [...unique.values()].map((item) => ({ ...item, kind: "manual" as const }));
    const autoRows = market.candidates.filter((item) => !unique.has(item.legacyItemId)
      && /^\d{9,15}$/.test(item.legacyItemId)).map((item) => {
      const variation = item.itemId.split("|")[2] ?? "0";
      return { id: item.legacyItemId, variation: variation === "0" ? null : variation, kind: "automatic" as const };
    });
    const inputs = [...manualRows, ...autoRows];
    const rows = await Promise.allSettled(inputs.map(load));
    const itemEvidence = (item: EbayListingForSourcing, ref: typeof target) => ({
      id: ref.id, variation: ref.variation, title: item.title, priceMinor: item.priceMinor,
      aspects: item.aspects, imageCount: item.images.length,
    });
    const listing = itemEvidence(ownListing, target);
    const ownSeller = ownListing.sellerUsername?.toLowerCase();
    const evidence = rows.flatMap((row, index) => {
      if (row.status !== "fulfilled" || !row.value) return [];
      const item = row.value;
      const input = inputs[index];
      const seller = item.sellerUsername?.toLowerCase();
      if (input.kind === "automatic") {
        if ((seller && seller === ownSeller)
          || (ownListing.conditionId && item.conditionId && ownListing.conditionId !== item.conditionId)
          || (ownListing.categoryId && item.categoryId && ownListing.categoryId !== item.categoryId)) return [];
      }
      return [{ ...itemEvidence(item, input), kind: input.kind, seller }];
    });
    const comparison = analyzeListing(listing, evidence);
    const manual = comparison.comparisons.filter((item) => item.kind === "manual");
    const sellers = new Set(manual.flatMap((item) => item.seller ? [item.seller] : []));
    const automatic = comparison.comparisons.filter((item) => item.kind === "automatic");
    const auto = [
      ...automatic.filter((item) => competitorEvidenceLevel(item.conflicts) === "potential_match"),
      ...automatic.filter((item) => competitorEvidenceLevel(item.conflicts) === "related_alternative"),
    ].filter((item) => {
      if (item.seller && sellers.has(item.seller)) return false;
      if (item.seller) sellers.add(item.seller);
      return true;
    }).slice(0, 5);
    const displayed = [...manual, ...auto].map((item) => ({
      id: item.id, variation: item.variation, title: item.title, priceMinor: item.priceMinor,
      aspects: item.aspects, imageCount: item.imageCount, kind: item.kind,
    }));
    return json({
      marketplace, listing, ...analyzeListing(listing, displayed),
      research: { queries: market.queries, partial: market.partial || rows.some((row) => row.status === "rejected") },
      unavailable: [...unique.keys()].filter((id) => !manual.some((row) => row.id === id)),
      retrievedAt: new Date().toISOString(),
    });
  } catch {
    return json({ error: "eBay Browse is unavailable. Check the app’s eBay credentials and Browse access." }, 502);
  }
}
