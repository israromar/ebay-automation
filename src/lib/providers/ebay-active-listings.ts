import { XMLParser, XMLValidator } from "fast-xml-parser";
import { z } from "zod";
import { EbaySellerRequestError } from "./ebay-seller";

export const tradingScope = "https://api.ebay.com/oauth/api_scope";
const itemPath = "GetMyeBaySellingResponse.ActiveList.ItemArray.Item";
const emptyContainer = (value: unknown) => value === "" || value === undefined ? {} : value;
const responseSchema = z.object({
  GetMyeBaySellingResponse: z.object({
    Ack: z.enum(["Success", "Warning"]),
    ActiveList: z.preprocess(emptyContainer, z.object({
      ItemArray: z.preprocess(emptyContainer, z.object({
        Item: z.array(z.object({
          ItemID: z.string().regex(/^\d{9,15}$/),
          Title: z.string(),
          SellingStatus: z.object({
            CurrentPrice: z.union([z.string(), z.object({ "@_currencyID": z.string().optional() })]).optional(),
          }).optional(),
        })).default([]),
      })),
      PaginationResult: z.object({
        TotalNumberOfPages: z.string().regex(/^\d+$/).transform(Number),
      }).optional(),
    })),
  }),
});

export function parseActiveListings(xml: string, page: number) {
  if (xml.length > 2_000_000 || /<!DOCTYPE|<!ENTITY/i.test(xml) || XMLValidator.validate(xml) !== true) {
    throw new Error("Invalid eBay active listing response.");
  }
  const parser = new XMLParser({
    ignoreAttributes: false,
    parseTagValue: false,
    removeNSPrefix: true,
    isArray: (_name, path) => path === itemPath,
  });
  const { ActiveList } = responseSchema.parse(parser.parse(xml)).GetMyeBaySellingResponse;
  return {
    items: ActiveList.ItemArray.Item.map((item) => {
      const price = item.SellingStatus?.CurrentPrice;
      return {
        id: item.ItemID,
        title: item.Title,
        currency: typeof price === "object" ? price["@_currencyID"] ?? null : null,
      };
    }),
    nextPage: page < Math.min(500, ActiveList.PaginationResult?.TotalNumberOfPages ?? 0) ? page + 1 : null,
  };
}

export async function getActiveListings(environment: string, accessToken: string, page: number) {
  if (!Number.isSafeInteger(page) || page < 1 || page > 500) throw new Error("Invalid active listing page.");
  const host = environment === "sandbox" ? "api.sandbox.ebay.com" : "api.ebay.com";
  const response = await fetch(`https://${host}/ws/api.dll`, {
    method: "POST",
    headers: {
      "Content-Type": "text/xml",
      "X-EBAY-API-CALL-NAME": "GetMyeBaySelling",
      "X-EBAY-API-COMPATIBILITY-LEVEL": "1477",
      "X-EBAY-API-SITEID": "0",
      "X-EBAY-API-IAF-TOKEN": accessToken,
    },
    body: `<GetMyeBaySellingRequest xmlns="urn:ebay:apis:eBLBaseComponents"><ActiveList><Include>true</Include><Pagination><EntriesPerPage>50</EntriesPerPage><PageNumber>${page}</PageNumber></Pagination></ActiveList></GetMyeBaySellingRequest>`,
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok) throw new EbaySellerRequestError(response.status, response.headers.get("Retry-After"));
  return parseActiveListings(await response.text(), page);
}
