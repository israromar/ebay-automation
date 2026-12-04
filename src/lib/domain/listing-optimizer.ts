export interface ListingEvidence {
  id: string;
  variation?: string | null;
  title: string;
  priceMinor: number;
  imageCount: number;
  aspects: Record<string, string>;
}

const identityFields = ["Brand", "MPN", "Model", "Size", "Colour", "Color", "Pack Quantity", "Number in Pack"];
const relatedFields = new Set(["Brand", "Colour", "Color", "Size"]);

export function competitorEvidenceLevel(conflicts: string[]) {
  if (conflicts.length === 0) return "potential_match";
  return conflicts.every((field) => relatedFields.has(field)) ? "related_alternative" : "excluded";
}

function aspect(listing: ListingEvidence, name: string) {
  const value = Object.entries(listing.aspects).find(([key]) => key.toLowerCase() === name.toLowerCase())?.[1]?.trim();
  if (value && !/^(?:does\s*not\s*apply|not applicable|n\/?a|unknown)$/i.test(value)) return value;
}

export function analyzeListing<T extends ListingEvidence>(target: ListingEvidence, competitors: T[]) {
  const comparisons = competitors.map((listing) => {
    const conflicts = identityFields.filter((name) => {
      const own = aspect(target, name);
      const other = aspect(listing, name);
      return own && other && own.toLowerCase() !== other.toLowerCase();
    });
    return { ...listing, conflicts };
  });
  const observations = comparisons.filter((listing) => listing.conflicts.length === 0);
  const recommendations: { title: string; evidence: string }[] = [];
  const cleanTitle = target.title.trim().replace(/\s+/g, " ");
  const mpn = aspect(target, "MPN");
  const validMpn = mpn && /^(?=.*\d)[a-z0-9][a-z0-9./-]{2,23}$/i.test(mpn);
  const includeMpn = validMpn && !cleanTitle.toLowerCase().includes(mpn.toLowerCase()) && cleanTitle.length + mpn.length < 80;
  const titleDraft = includeMpn ? `${cleanTitle} ${mpn}` : cleanTitle;
  if (includeMpn) recommendations.push({
    title: "Consider including the part number in the title",
    evidence: `Your listing already records ${mpn} as its MPN. Verify the part number applies to the selected variant before using the draft.`,
  });
  if (cleanTitle !== target.title) recommendations.push({
    title: "Clean up title spacing",
    evidence: "The current title has leading, trailing, or repeated whitespace.",
  });
  if (target.imageCount < 2) recommendations.push({
    title: "Review photo coverage",
    evidence: `eBay returned ${target.imageCount} image(s). Check whether additional views would answer buyer questions.`,
  });
  if (observations.length >= 2) {
    const common = Object.keys(observations[0].aspects).filter((name) =>
      !aspect(target, name) && observations.every((listing) => Boolean(aspect(listing, name))),
    );
    if (common.length) recommendations.push({
      title: "Check missing item specifics",
      evidence: `Every comparison without a detected conflict lists these fields: ${common.slice(0, 8).join(", ")}. Verify the values on your own product before adding them.`,
    });
  }
  return { comparisons, recommendations, titleDraft: titleDraft !== target.title ? titleDraft : null };
}
