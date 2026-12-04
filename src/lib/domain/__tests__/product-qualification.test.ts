import { describe, expect, it } from "vitest";
import { qualifyProduct, type ProductQualificationEvidence } from "../product-qualification";

function evidence(): ProductQualificationEvidence {
  return {
    category: "other",
    ebayPriceMinor: 5000,
    competitorSales: ["first", "second", "third"].map((sellerId) => ({
      sellerId, verifiedUnitsInWindow: 30, equivalence: "confirmed",
    })),
    supplier: { equivalence: "confirmed", ukShipping: "confirmed", verifiedSellerSales: 500, verifiedFiveStarRating: 4.7 },
  };
}

describe("product qualification", () => {
  it("accepts exact thresholds", () => {
    expect(qualifyProduct(evidence()).status).toBe("QUALIFIED");
  });

  it("requires three distinct sellers above the threshold", () => {
    const input = evidence();
    const [first, second, third] = input.competitorSales;
    expect(qualifyProduct({ ...input, competitorSales: [first, second, { ...third, verifiedUnitsInWindow: 29 }] }).status)
      .toBe("NEEDS_VERIFICATION");
    expect(qualifyProduct({ ...input, competitorSales: [first, second, { ...third, sellerId: " FIRST " }] }).verifiedCompetitorCount)
      .toBe(2);
  });

  it("rejects below-threshold price, rating, and confirmed mismatches", () => {
    const input = evidence();
    const result = qualifyProduct({
      ...input, ebayPriceMinor: 4999,
      supplier: { ...input.supplier, equivalence: "mismatch", verifiedFiveStarRating: 4.69 },
    });
    expect(result.status).toBe("REJECTED");
    expect(result.rejected).toEqual(["ebay_price", "supplier_rating", "supplier_equivalence"]);
  });

  it("requires shipping and explicit five-star evidence", () => {
    const input = evidence();
    const result = qualifyProduct({
      ...input, supplier: { ...input.supplier, ukShipping: "unknown", verifiedFiveStarRating: null },
    });
    expect(result.status).toBe("NEEDS_VERIFICATION");
    expect(result.missing).toEqual(["supplier_rating", "uk_shipping"]);
  });
});
