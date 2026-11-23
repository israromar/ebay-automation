export const SEASONAL_EVENTS = [
  { id: "valentines", label: "Valentine's Day", month: 2, day: 14, leadDays: 45, keywords: ["gift", "couples", "heart", "romantic"] },
  { id: "easter", label: "Easter", month: 4, day: 5, leadDays: 45, keywords: ["easter", "bunny", "egg", "spring"] },
  { id: "mothers-day", label: "Mother's Day", month: 5, day: 10, leadDays: 45, keywords: ["mum", "mother", "gift", "personalised"] },
  { id: "fathers-day", label: "Father's Day", month: 6, day: 21, leadDays: 45, keywords: ["dad", "father", "gift", "tool"] },
  {
    id: "back-to-school",
    label: "Back to school",
    month: 8,
    day: 15,
    leadDays: 60,
    keywords: ["school", "student", "organiser", "stationery"],
  },
  { id: "halloween", label: "Halloween", month: 10, day: 31, leadDays: 60, keywords: ["halloween", "costume", "spooky", "decoration"] },
  { id: "black-friday", label: "Black Friday", month: 11, day: 27, leadDays: 35, keywords: ["gift", "gadget", "home", "deal"] },
  { id: "christmas", label: "Christmas", month: 12, day: 25, leadDays: 75, keywords: ["christmas", "xmas", "gift", "decoration"] },
  { id: "new-year", label: "New Year", month: 1, day: 1, leadDays: 45, keywords: ["party", "fitness", "organiser", "planner"] },
] as const;

export type SeasonalEventId = (typeof SEASONAL_EVENTS)[number]["id"];
export type OpportunityStatus = "STRONG" | "TEST" | "HIGH_COMPETITION" | "WEAK_MARGIN" | "SHIPPING_RISK" | "INSUFFICIENT_EVIDENCE";

export interface SeasonalOpportunityInput {
  title: string;
  keyword: string;
  sold30d: number | null;
  demandTier: string;
  marginPct: number | null;
  matchConfidence: number | null;
  supplierRating: number | null;
  supplierOrders: number | null;
  sourceCount: number;
  seasonId: SeasonalEventId;
  targetDate: Date;
  now?: Date;
}

export interface SeasonalScore {
  total: number;
  confidence: "HIGH" | "MEDIUM" | "LOW";
  status: OpportunityStatus;
  daysUntilPeak: number;
  factors: {
    seasonalFit: number;
    demand: number;
    timing: number;
    profitability: number;
    supplier: number;
    evidence: number;
  };
  reasons: string[];
}

const clamp = (value: number, min = 0, max = 100) => Math.min(max, Math.max(min, value));

export function getSeason(id: SeasonalEventId) {
  return SEASONAL_EVENTS.find((event) => event.id === id) ?? SEASONAL_EVENTS[0];
}

export function defaultTargetDate(id: SeasonalEventId, now = new Date()): Date {
  const event = getSeason(id);
  let target = new Date(Date.UTC(now.getUTCFullYear(), event.month - 1, event.day, 12));
  if (target.getTime() < now.getTime() - 86_400_000) target = new Date(Date.UTC(now.getUTCFullYear() + 1, event.month - 1, event.day, 12));
  return target;
}

export function scoreSeasonalOpportunity(input: SeasonalOpportunityInput): SeasonalScore {
  const event = getSeason(input.seasonId);
  const text = `${input.title} ${input.keyword}`.toLowerCase();
  const keywordHits = event.keywords.filter((keyword) => text.includes(keyword)).length;
  const seasonalFit = clamp(keywordHits === 0 ? 25 : 55 + keywordHits * 15);
  const demand = clamp(((input.sold30d ?? 0) / 50) * 100);
  const daysUntilPeak = Math.ceil((input.targetDate.getTime() - (input.now ?? new Date()).getTime()) / 86_400_000);
  const timing = daysUntilPeak < 7 ? 15 : daysUntilPeak <= event.leadDays ? 100 : daysUntilPeak <= event.leadDays * 2 ? 70 : 40;
  const profitability = clamp(((input.marginPct ?? 0) / 40) * 100);
  const supplier = clamp(((input.supplierRating ?? 0) / 5) * 55 + (Math.log10(Math.max(1, input.supplierOrders ?? 0)) / 4) * 45);
  const tierPoints = input.demandTier === "VERIFIED" ? 60 : input.demandTier === "PROJECTED" ? 40 : 15;
  const evidence = clamp(tierPoints + Math.min(20, input.sourceCount * 7) + Math.min(20, (input.matchConfidence ?? 0) / 5));
  const total = Math.round(seasonalFit * 0.2 + demand * 0.25 + timing * 0.15 + profitability * 0.2 + supplier * 0.1 + evidence * 0.1);
  const confidence = evidence >= 75 ? "HIGH" : evidence >= 45 ? "MEDIUM" : "LOW";
  const reasons: string[] = [];
  if (seasonalFit >= 70) reasons.push(`Strong ${event.label} keyword fit`);
  if (demand >= 60) reasons.push(`${input.sold30d ?? 0} units sold in 30 days`);
  if (profitability >= 60) reasons.push(`${Math.round(input.marginPct ?? 0)}% estimated margin`);
  if (confidence === "LOW") reasons.push("Demand or supplier evidence needs verification");
  if (daysUntilPeak < 14) reasons.push("Short launch window");

  let status: OpportunityStatus = total >= 70 && confidence !== "LOW" ? "STRONG" : "TEST";
  if ((input.marginPct ?? 0) < 20) status = "WEAK_MARGIN";
  else if (confidence === "LOW") status = "INSUFFICIENT_EVIDENCE";
  else if (daysUntilPeak < 7) status = "SHIPPING_RISK";

  return { total, confidence, status, daysUntilPeak, factors: { seasonalFit, demand, timing, profitability, supplier, evidence }, reasons };
}

export interface ListingDraftInput {
  marketplace: "EBAY_GB" | "EBAY_US";
  ebayTitle: string;
  keyword: string;
  sellingPriceMinor: number;
  currency: string;
  sold30d: number | null;
  source: {
    title: string;
    url: string;
    priceMinor: number;
    shippingMinor: number;
    shippingEstimated: boolean;
    rating: number;
    reviewCount: number;
    orderCount: number;
    totalCostMinor: number;
    feesMinor: number;
    netProfitMinor: number;
    marginPct: number;
    matchConfidence: number;
  };
}

export interface ListingDraft {
  title: string;
  alternativeTitles: string[];
  descriptionHtml: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  pricing: { buyItNowMinor: number; minimumViableMinor: number; netProfitMinor: number; marginPct: number; currency: string };
  itemSpecifics: Record<string, string>;
  condition: string;
  packageContents: string;
  seoScore: number;
  readinessScore: number;
  warnings: string[];
  provenance: Array<{ field: string; source: "EBAY" | "ALIEXPRESS" | "CALCULATED"; confidence: "HIGH" | "MEDIUM" | "LOW" }>;
}

const TITLE_STOP_WORDS = new Set(["the", "and", "with", "for", "from", "new", "hot", "sale", "free", "shipping"]);
const htmlEscape = (value: string) =>
  value.replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]!);

export function optimiseEbayTitle(value: string, maxLength = 80): string {
  const words = value
    .replace(/[^\p{L}\p{N}\s'&/-]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
  const seen = new Set<string>();
  const unique = words.filter((word) => {
    const normal = word.toLowerCase();
    if (TITLE_STOP_WORDS.has(normal) || seen.has(normal)) return false;
    seen.add(normal);
    return true;
  });
  let title = "";
  for (const word of unique) {
    const next = title ? `${title} ${word}` : word;
    if (next.length > maxLength) break;
    title = next;
  }
  return title.trim();
}

export function buildListingDraft(input: ListingDraftInput): ListingDraft {
  const combined = `${input.keyword} ${input.source.title} ${input.ebayTitle}`;
  const title = optimiseEbayTitle(combined);
  const sourceTitle = htmlEscape(input.source.title);
  const warnings = [
    "Review eBay category, item specifics, delivery promise, returns and intellectual-property risk before publishing.",
    "Confirm you are authorised to use supplier images and product copy.",
  ];
  if (input.source.shippingEstimated) warnings.push("AliExpress shipping cost is estimated; verify cost and delivery time.");
  if (input.source.matchConfidence < 80) warnings.push("Product equivalence is not high-confidence; compare the exact variation manually.");
  const seoScore = clamp(55 + Math.min(20, title.length / 4) + (title.toLowerCase().includes(input.keyword.toLowerCase()) ? 15 : 0));
  const readinessScore = clamp(
    Math.round(seoScore * 0.45 + input.source.matchConfidence * 0.35 + Math.min(100, input.source.marginPct * 2.5) * 0.2) -
      warnings.length * 3,
  );
  const minimumViableMinor = Math.ceil((input.source.totalCostMinor + input.source.feesMinor) / 0.8);

  return {
    title,
    alternativeTitles: [
      optimiseEbayTitle(`${input.source.title} ${input.keyword}`),
      optimiseEbayTitle(`${input.keyword} ${input.ebayTitle}`),
      optimiseEbayTitle(`${input.ebayTitle} ${input.keyword}`),
    ].filter((v, i, all) => v && all.indexOf(v) === i),
    descriptionHtml: `<div><h2>${htmlEscape(title)}</h2><p>${sourceTitle}</p><h3>Highlights</h3><ul><li>Brand-new product</li><li>Selected using verified marketplace demand evidence</li><li>Please review the images and specifications before ordering</li></ul><h3>Package contents</h3><p>Not provided — confirm the exact supplier variation before publishing.</p><h3>Delivery and returns</h3><p>Delivery dates and returns depend on your selected eBay business policies. Add only promises you can reliably meet.</p></div>`,
    primaryKeyword: input.keyword,
    secondaryKeywords: title
      .split(" ")
      .filter((word) => word.length > 3)
      .slice(0, 8),
    pricing: {
      buyItNowMinor: input.sellingPriceMinor,
      minimumViableMinor,
      netProfitMinor: input.source.netProfitMinor,
      marginPct: input.source.marginPct,
      currency: input.currency,
    },
    itemSpecifics: {
      Brand: "Unbranded — verify",
      Type: "Not provided",
      Material: "Not provided",
      Colour: "Not provided",
      MPN: "Does not apply — verify category rules",
    },
    condition: "New — verify packaging and condition before publishing",
    packageContents: "Not provided — select and verify the exact AliExpress variation",
    seoScore: Math.round(seoScore),
    readinessScore,
    warnings,
    provenance: [
      { field: "title", source: "EBAY", confidence: "MEDIUM" },
      { field: "description", source: "ALIEXPRESS", confidence: "MEDIUM" },
      { field: "pricing", source: "CALCULATED", confidence: "HIGH" },
      { field: "itemSpecifics", source: "ALIEXPRESS", confidence: "LOW" },
    ],
  };
}
