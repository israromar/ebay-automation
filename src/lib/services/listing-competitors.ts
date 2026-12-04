import { scoreProductMatch, tokenSet } from "@/lib/domain/matching";
import type { EbayBrowseApiProvider, EbayListingForSourcing } from "@/lib/providers/ebay-browse";

type Candidate = Awaited<ReturnType<EbayBrowseApiProvider["searchCompetitors"]>>[number];

export function rankCompetitors(target: EbayListingForSourcing, candidates: Candidate[]) {
  const tokens = tokenSet(target.title);
  const seller = target.sellerUsername?.toLowerCase();
  const ids = new Set<string>();
  return candidates.flatMap((candidate) => {
    if (candidate.legacyItemId === target.legacyItemId || candidate.currency !== target.currency || candidate.priceMinor <= 0
      || (seller && candidate.sellerUsername?.toLowerCase() === seller)) return [];
    const match = scoreProductMatch(
      { title: target.title, brand: target.brand ?? undefined },
      { title: candidate.title },
    );
    if (match.hardReject) return [];
    const overlap = [...tokenSet(candidate.title)].filter((token) => tokens.has(token)).length;
    if (overlap < Math.min(2, tokens.size) || match.confidence < 27) return [];
    return [{ candidate, score: match.confidence + overlap }];
  }).sort((a, b) => b.score - a.score)
    .filter(({ candidate }) => {
      if (ids.has(candidate.legacyItemId)) return false;
      ids.add(candidate.legacyItemId);
      return true;
    }).map(({ candidate }) => candidate);
}

export async function discoverCompetitors(provider: EbayBrowseApiProvider, target: EbayListingForSourcing) {
  const words = [...tokenSet(target.title)];
  const queries = [...new Set([words.slice(0, 6).join(" "), words.slice(0, 4).join(" ")].filter(Boolean))];
  const searches = await Promise.allSettled(queries.map((query) =>
    provider.searchCompetitors(query, target.marketplaceId, target.categoryId, target.conditionId)));
  const ranked = rankCompetitors(target, searches.flatMap((result) => result.status === "fulfilled" ? result.value : []));
  return {
    queries,
    candidates: ranked.slice(0, 10),
    partial: searches.some((result) => result.status === "rejected"),
  };
}
