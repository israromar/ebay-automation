import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { z } from "zod";

export const inventoryScope = "https://api.ebay.com/oauth/api_scope/sell.inventory.readonly";

export function sellerConfig() {
  const clientId = process.env.EBAY_CLIENT_ID;
  const clientSecret = process.env.EBAY_CLIENT_SECRET;
  const ruName = process.env.EBAY_SELLER_RUNAME;
  const key = process.env.EBAY_SELLER_ENCRYPTION_KEY;
  const environment = process.env.EBAY_SELLER_ENV ?? "sandbox";
  if (!clientId || !clientSecret || !ruName || !key || !/^[a-f\d]{64}$/i.test(key)
    || !["sandbox", "production"].includes(environment)) return null;
  const suffix = environment === "sandbox" ? ".sandbox" : "";
  return {
    clientId, clientSecret, ruName, environment,
    key: Buffer.from(key, "hex"),
    api: `https://api${suffix}.ebay.com`,
    auth: `https://auth${suffix}.ebay.com/oauth2/authorize`,
  };
}

type Config = NonNullable<ReturnType<typeof sellerConfig>>;

export function sealRefreshToken(config: Config, workspaceId: string, token: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", config.key, iv);
  cipher.setAAD(Buffer.from(JSON.stringify([workspaceId, config.environment])));
  const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64");
}

export function openRefreshToken(config: Config, workspaceId: string, credential: string) {
  const bytes = Buffer.from(credential, "base64");
  const decipher = createDecipheriv("aes-256-gcm", config.key, bytes.subarray(0, 12));
  decipher.setAAD(Buffer.from(JSON.stringify([workspaceId, config.environment])));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString("utf8");
}

export class EbaySellerRequestError extends Error {
  constructor(readonly status: number, readonly retryAfter: string | null = null) {
    super("eBay seller request failed");
  }
}

export async function requestSellerToken(config: Config, params: Record<string, string>) {
  const response = await fetch(`${config.api}/identity/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams(params),
    signal: AbortSignal.timeout(10_000),
    redirect: "error",
    cache: "no-store",
  });
  if (!response.ok) throw new EbaySellerRequestError(response.status, response.headers.get("Retry-After"));
  return z.object({
    access_token: z.string().min(1),
    expires_in: z.number().int().positive(),
    refresh_token: z.string().min(1).optional(),
    refresh_token_expires_in: z.number().int().positive().optional(),
  }).parse(await response.json());
}

export async function getSellerInventoryPage(config: Config, accessToken: string, offset: number) {
  const limit = 25;
  const response = await fetch(`${config.api}/sell/inventory/v1/inventory_item?limit=${limit}&offset=${offset}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(10_000),
    redirect: "error",
    cache: "no-store",
  });
  if (!response.ok) throw new EbaySellerRequestError(response.status, response.headers.get("Retry-After"));
  const page = z.object({
    inventoryItems: z.array(z.object({
      sku: z.string(),
      product: z.object({ title: z.string().optional() }).optional(),
      availability: z.object({
        shipToLocationAvailability: z.object({ quantity: z.number().int().nonnegative().optional() }).optional(),
      }).optional(),
    })).default([]),
    next: z.string().optional(),
  }).parse(await response.json());
  return {
    items: page.inventoryItems.map((item) => ({
      sku: item.sku,
      title: item.product?.title ?? null,
      availableQuantity: item.availability?.shipToLocationAvailability?.quantity ?? null,
    })),
    nextOffset: page.next ? offset + limit : null,
    retrievedAt: new Date().toISOString(),
    source: "eBay Sell Inventory API",
  };
}
