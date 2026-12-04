import { expect, it } from "vitest";
import type { EbayListingForSourcing } from "@/lib/providers/ebay-browse";
import { rankCompetitors } from "../listing-competitors";

it("keeps relevant competitors while excluding own listings, accessories, duplicates and foreign prices", () => {
  const listing: EbayListingForSourcing = {
    itemId: "v1|123456789011|0", legacyItemId: "123456789011", title: "Leather steampunk top hat gothic",
    sellerUsername: "SellerOne", url: "", priceMinor: 8000, currency: "GBP",
    marketplaceId: "EBAY_GB", images: [], aspects: {}, brand: null,
    estimatedSoldQuantity: null, itemCreationDate: null, itemEndDate: null, outOfStock: false,
  };
  const candidate = { ...listing, legacyItemId: "123456789012", sellerUsername: "AnotherSeller" };
  expect(rankCompetitors(listing, [
    { ...listing, sellerUsername: "SellerOne" },
    { ...candidate, legacyItemId: "123456789013", sellerUsername: "sellerone" },
    { ...candidate, legacyItemId: "123456789014", title: "Protective case for leather steampunk top hat gothic" },
    { ...candidate, legacyItemId: "123456789015", currency: "USD" },
    { ...candidate, legacyItemId: "123456789016", title: "Unrelated baseball cap" },
    candidate, candidate,
  ])).toEqual([candidate]);
});
