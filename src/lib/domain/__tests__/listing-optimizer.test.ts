import { expect, it } from "vitest";
import { analyzeListing } from "../listing-optimizer";

const listing = { id: "1", title: "  Roof rack  ", imageCount: 1, priceMinor: 5000, aspects: { MPN: "AB-123" } };

it("drafts titles from the current listing and flags conflicting competitor MPNs", () => {
  const result = analyzeListing(listing, [
    { ...listing, id: "2", aspects: { MPN: "XY-456", Fitment: "Different vehicle" } },
    { ...listing, id: "3", aspects: { MPN: "AB-123", Material: "Steel" } },
    { ...listing, id: "4", aspects: { MPN: "AB-123", Material: "Aluminium" } },
  ]);
  expect(result.titleDraft).toBe("Roof rack AB-123");
  expect(result.comparisons[0].conflicts).toEqual(["MPN"]);
  const evidence = result.recommendations.map((row) => row.evidence).join(" ");
  expect(evidence).toContain("Material");
  expect(evidence).not.toMatch(/Different vehicle|Steel|Aluminium/);
});

it("leaves an already clean title alone when no part number is recorded", () => {
  expect(analyzeListing({ ...listing, title: "Roof rack", aspects: {} }, []).titleDraft).toBeNull();
});
