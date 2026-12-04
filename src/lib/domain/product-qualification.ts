export const PRODUCT_QUALIFICATION_DEFAULTS = {
  minCompetitors: 3,
  minVerifiedSales: 30,
  minPriceMinor: 5000,
  minSupplierSales: 500,
  minSupplierRating: 4.7,
} as const;

type Verification = "confirmed" | "unknown" | "mismatch";

export interface ProductQualificationEvidence {
  category: "beauty" | "other" | "unknown";
  ebayPriceMinor: number | null;
  competitorSales: readonly {
    sellerId: string;
    // Each count must already cover the same rolling window and be deduplicated.
    verifiedUnitsInWindow: number;
    equivalence: Verification;
  }[];
  supplier: {
    equivalence: Verification;
    ukShipping: Verification;
    verifiedSellerSales: number | null;
    verifiedFiveStarRating: number | null;
  };
}

export function qualifyProduct(
  evidence: ProductQualificationEvidence,
  rules: { [K in keyof typeof PRODUCT_QUALIFICATION_DEFAULTS]: number } = PRODUCT_QUALIFICATION_DEFAULTS,
) {
  const { supplier } = evidence;
  const sellers = new Set(
    evidence.competitorSales
      .filter((row) => row.sellerId.trim() && row.equivalence === "confirmed"
        && Number.isSafeInteger(row.verifiedUnitsInWindow) && row.verifiedUnitsInWindow >= rules.minVerifiedSales)
      .map((row) => row.sellerId.trim().toLowerCase()),
  );
  const rejected: string[] = [];
  const missing: string[] = [];

  function checkMinimum(value: number | null, minimum: number, maximum: number, reason: string) {
    if (value == null || !Number.isFinite(value) || value < 0 || value > maximum) missing.push(reason);
    else if (value < minimum) rejected.push(reason);
  }

  if (evidence.category === "beauty") rejected.push("category");
  if (evidence.category === "unknown") missing.push("category");
  checkMinimum(evidence.ebayPriceMinor, rules.minPriceMinor, Number.MAX_SAFE_INTEGER, "ebay_price");
  checkMinimum(supplier.verifiedSellerSales, rules.minSupplierSales, Number.MAX_SAFE_INTEGER, "supplier_sales");
  checkMinimum(supplier.verifiedFiveStarRating, rules.minSupplierRating, 5, "supplier_rating");
  for (const [verification, reason] of [
    [supplier.equivalence, "supplier_equivalence"],
    [supplier.ukShipping, "uk_shipping"],
  ] as const) {
    if (verification === "mismatch") rejected.push(reason);
    if (verification === "unknown") missing.push(reason);
  }
  if (sellers.size < rules.minCompetitors) missing.push("verified_competitors");

  return {
    status: rejected.length ? "REJECTED" : missing.length ? "NEEDS_VERIFICATION" : "QUALIFIED",
    rejected,
    missing,
    verifiedCompetitorCount: sellers.size,
  } as const;
}
