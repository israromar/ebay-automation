import { expect, it } from "vitest";
import { parseActiveListings } from "../ebay-active-listings";

it("reads active seller listing IDs, currency and next page from Trading XML", () => {
  const xml = `<GetMyeBaySellingResponse xmlns="urn:ebay:apis:eBLBaseComponents">
    <Ack>Success</Ack><ActiveList><ItemArray><Item><ItemID>123456789012</ItemID>
    <Title>Hat &amp; band</Title><SellingStatus><CurrentPrice currencyID="GBP">79.99</CurrentPrice></SellingStatus>
    </Item></ItemArray><PaginationResult><TotalNumberOfPages>2</TotalNumberOfPages></PaginationResult></ActiveList>
  </GetMyeBaySellingResponse>`;
  expect(parseActiveListings(xml, 1)).toEqual({
    items: [{ id: "123456789012", title: "Hat & band", currency: "GBP" }], nextPage: 2,
  });
  expect(parseActiveListings(xml, 2).nextPage).toBeNull();
});

it("distinguishes empty seller inventory from rejected Trading requests", () => {
  const empty = `<GetMyeBaySellingResponse><Ack>Success</Ack><ActiveList><ItemArray/></ActiveList></GetMyeBaySellingResponse>`;
  expect(parseActiveListings(empty, 1)).toEqual({ items: [], nextPage: null });
  expect(() => parseActiveListings(empty.replace("Success", "Failure"), 1)).toThrow();
});
