export const OPTIMIZER_MARKETPLACES = {
  EBAY_US: { label: "United States", domain: "www.ebay.com", currency: "USD", locale: "en-US" },
  EBAY_GB: { label: "United Kingdom", domain: "www.ebay.co.uk", currency: "GBP", locale: "en-GB" },
} as const;

export const DEFAULT_OPTIMIZER_MARKETPLACE = "EBAY_US";
export type OptimizerMarketplace = keyof typeof OPTIMIZER_MARKETPLACES;
