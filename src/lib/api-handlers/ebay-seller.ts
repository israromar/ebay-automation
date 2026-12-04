import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { isNextResponse, requireSessionWorkspace } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { getActiveListings, tradingScope } from "@/lib/providers/ebay-active-listings";
import {
  EbaySellerRequestError, getSellerInventoryPage, inventoryScope, openRefreshToken,
  requestSellerToken, sealRefreshToken, sellerConfig,
} from "@/lib/providers/ebay-seller";

const json = (data: unknown, status = 200, headers?: Record<string, string>) =>
  NextResponse.json(data, { status, headers: { ...headers, "Cache-Control": "private, no-store" } });
const hash = (state: string) => createHash("sha256").update(state).digest("hex");

export async function handleSeller(req: Request, action: string) {
  const url = new URL(req.url);
  if (["POST", "DELETE"].includes(req.method) && req.headers.get("origin") !== url.origin) {
    return json({ error: "Invalid request origin." }, 403);
  }
  const session = await requireSessionWorkspace();
  if (isNextResponse(session)) return session;
  const workspaceId = session.workspace.id;
  const config = sellerConfig();
  if (!config && action === "status") return json({ configured: false, connected: false });
  const connections = prisma.ebaySellerConnection;
  if (action === "disconnect") {
    await connections.deleteMany({ where: { workspaceId } });
    return json({ connected: false });
  }
  const connection = await connections.findUnique({ where: { workspaceId } });
  const connected = Boolean(config && connection?.environment === config.environment
    && connection.refreshCredential && connection.refreshExpiresAt && connection.refreshExpiresAt > new Date());
  if (action === "status") return json({ configured: Boolean(config), connected, environment: config?.environment });
  if (!config) return json({ error: "Configure eBay seller credentials and the redirect name first." }, 503);

  if (action === "connect") {
    const state = randomBytes(32).toString("base64url");
    const pending = { stateHash: hash(state), stateExpiresAt: new Date(Date.now() + 10 * 60_000) };
    await connections.upsert({
      where: { workspaceId },
      create: { workspaceId, environment: config.environment, ...pending },
      update: {
        environment: config.environment,
        ...pending,
        ...(connection?.environment === config.environment ? {} : { refreshCredential: null, refreshExpiresAt: null }),
      },
    });
    const consent = new URL(config.auth);
    consent.search = new URLSearchParams({
      client_id: config.clientId, redirect_uri: config.ruName, response_type: "code", scope: `${inventoryScope} ${tradingScope}`, state,
    }).toString();
    return json({ consentUrl: consent.href });
  }

  if (action === "callback") {
    const state = url.searchParams.get("state");
    const code = url.searchParams.get("code");
    const redirect = (result: string) => {
      const response = NextResponse.redirect(new URL(`/seller?connection=${result}`, url), 303);
      response.headers.set("Cache-Control", "private, no-store");
      response.headers.set("Referrer-Policy", "no-referrer");
      return response;
    };
    if (!state || !code || state.length > 128 || code.length > 1024) return redirect("failed");
    const where = {
      workspaceId, environment: config.environment, stateHash: hash(state), stateExpiresAt: { gt: new Date() },
    };
    // Claim the challenge once. The resulting unique expiry also identifies this exchange.
    const exchange = new Date();
    const claimed = await connections.updateMany({ where, data: { stateHash: null, stateExpiresAt: exchange } });
    if (!claimed.count) return redirect("failed");
    try {
      const token = await requestSellerToken(config, {
        grant_type: "authorization_code", code, redirect_uri: config.ruName,
      });
      if (!token.refresh_token || !token.refresh_token_expires_in) return redirect("failed");
      const saved = await connections.updateMany({
        where: { workspaceId, environment: config.environment, stateHash: null, stateExpiresAt: exchange },
        data: {
          stateExpiresAt: null,
          refreshCredential: sealRefreshToken(config, workspaceId, token.refresh_token),
          refreshExpiresAt: new Date(Date.now() + token.refresh_token_expires_in * 1000),
        },
      });
      return redirect(saved.count ? "connected" : "failed");
    } catch {
      return redirect("failed");
    }
  }

  if (!connected || !connection?.refreshCredential) return json({ error: "Connect your eBay account first." }, 409);
  const offset = Number(url.searchParams.get("offset") ?? "0");
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > 1_000_000) return json({ error: "Invalid offset." }, 400);
  const pageNumber = Number(url.searchParams.get("page") ?? "1");
  if (action === "active" && (!Number.isSafeInteger(pageNumber) || pageNumber < 1 || pageNumber > 500)) {
    return json({ error: "Invalid listing page." }, 400);
  }
  try {
    const token = await requestSellerToken(config, {
      grant_type: "refresh_token",
      refresh_token: openRefreshToken(config, workspaceId, connection.refreshCredential),
      scope: action === "active" ? tradingScope : inventoryScope,
    });
    if (action === "active") return json(await getActiveListings(config.environment, token.access_token, pageNumber));
    const page = await getSellerInventoryPage(config, token.access_token, offset);
    return json(page);
  } catch (error) {
    if (error instanceof EbaySellerRequestError && [400, 401, 403].includes(error.status)) {
      return json({ error: "eBay denied access. Check the account permissions or reconnect." }, 403);
    }
    if (error instanceof EbaySellerRequestError && error.status === 429) {
      return json({ error: "eBay rate limited this request. Try again shortly." }, 429,
        error.retryAfter ? { "Retry-After": error.retryAfter } : undefined);
    }
    return json({ error: "eBay seller data is temporarily unavailable." }, 502);
  }
}
