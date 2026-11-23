import { describe, expect, it } from "vitest";
import { buildListingDraft, defaultTargetDate, optimiseEbayTitle, scoreSeasonalOpportunity } from "../seasonal";

describe("seasonal opportunity scoring", () => {
  it("rewards relevant, verified, profitable demand", () => {
    const score = scoreSeasonalOpportunity({
      title: "Christmas LED window decoration gift",
      keyword: "christmas decoration",
      sold30d: 50,
      demandTier: "VERIFIED",
      marginPct: 40,
      matchConfidence: 90,
      supplierRating: 4.8,
      supplierOrders: 5000,
      sourceCount: 3,
      seasonId: "christmas",
      targetDate: new Date("2026-12-25T12:00:00Z"),
      now: new Date("2026-11-20T12:00:00Z"),
    });
    expect(score.total).toBeGreaterThanOrEqual(75);
    expect(score.confidence).toBe("HIGH");
    expect(score.status).toBe("STRONG");
  });

  it("does not call weak evidence a strong opportunity", () => {
    const score = scoreSeasonalOpportunity({
      title: "Generic item",
      keyword: "item",
      sold30d: null,
      demandTier: "ESTIMATED",
      marginPct: 8,
      matchConfidence: null,
      supplierRating: null,
      supplierOrders: null,
      sourceCount: 0,
      seasonId: "christmas",
      targetDate: new Date("2026-12-25T12:00:00Z"),
      now: new Date("2026-11-20T12:00:00Z"),
    });
    expect(score.status).toBe("WEAK_MARGIN");
    expect(score.confidence).toBe("LOW");
  });

  it("rolls default dates into the next year after the event", () => {
    expect(defaultTargetDate("halloween", new Date("2026-11-20T12:00:00Z")).getUTCFullYear()).toBe(2027);
  });
});

describe("listing draft generation", () => {
  it("keeps titles at the eBay limit and removes repeated filler", () => {
    const title = optimiseEbayTitle("New New Christmas Gift Gift With Extra Long Decorative Product Name For The Home");
    expect(title.length).toBeLessThanOrEqual(80);
    expect(title.toLowerCase().match(/gift/g)).toHaveLength(1);
  });

  it("escapes supplier text and flags estimated shipping", () => {
    const draft = buildListingDraft({
      marketplace: "EBAY_GB",
      ebayTitle: "LED light",
      keyword: "christmas light",
      sellingPriceMinor: 2999,
      currency: "GBP",
      sold30d: 35,
      source: {
        title: "LED <script>alert(1)</script>",
        url: "https://example.com",
        priceMinor: 900,
        shippingMinor: 300,
        shippingEstimated: true,
        rating: 4.8,
        reviewCount: 100,
        orderCount: 1000,
        totalCostMinor: 1200,
        feesMinor: 384,
        netProfitMinor: 1415,
        marginPct: 47.2,
        matchConfidence: 90,
      },
    });
    expect(draft.descriptionHtml).not.toContain("<script>");
    expect(draft.warnings.some((warning) => warning.includes("shipping cost is estimated"))).toBe(true);
    expect(draft.title.length).toBeLessThanOrEqual(80);
  });
});
