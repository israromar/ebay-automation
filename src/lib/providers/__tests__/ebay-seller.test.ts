import { afterEach, expect, it, vi } from "vitest";
import { getSellerInventoryPage, openRefreshToken, sealRefreshToken, sellerConfig } from "../ebay-seller";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function testConfig() {
  vi.stubEnv("EBAY_CLIENT_ID", "test-client");
  vi.stubEnv("EBAY_CLIENT_SECRET", "test-secret");
  vi.stubEnv("EBAY_SELLER_RUNAME", "test-runame");
  vi.stubEnv("EBAY_SELLER_ENV", "sandbox");
  vi.stubEnv("EBAY_SELLER_ENCRYPTION_KEY", "ab".repeat(32));
  return sellerConfig()!;
}

it("encrypts refresh tokens and binds them to a workspace and environment", () => {
  const config = testConfig();
  const first = sealRefreshToken(config, "first", "refresh-secret");
  expect(first).not.toBe(sealRefreshToken(config, "first", "refresh-secret"));
  expect(openRefreshToken(config, "first", first)).toBe("refresh-secret");
  expect(() => openRefreshToken(config, "second", first)).toThrow();
  expect(() => openRefreshToken({ ...config, environment: "production" }, "first", first)).toThrow();
});

it("keeps unknown stock separate from zero and uses local pagination", async () => {
  const config = testConfig();
  const fetchInventory = vi.fn().mockResolvedValue(Response.json({
    next: "https://example.invalid/untrusted-link",
    inventoryItems: [
      { sku: "empty", availability: { shipToLocationAvailability: { quantity: 0 } } },
      { sku: "unknown" },
    ],
  }));
  vi.stubGlobal("fetch", fetchInventory);
  const page = await getSellerInventoryPage(config, "access", 25);
  expect(page.items.map((item) => item.availableQuantity)).toEqual([0, null]);
  expect(page.nextOffset).toBe(50);
  expect(fetchInventory).toHaveBeenCalledExactlyOnceWith(
    "https://api.sandbox.ebay.com/sell/inventory/v1/inventory_item?limit=25&offset=25",
    expect.objectContaining({ headers: { Authorization: "Bearer access" } }),
  );
});
