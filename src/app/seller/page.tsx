"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

type Connection = { configured: boolean; connected: boolean; environment?: string };
type Inventory = {
  items: { sku: string; title: string | null; availableQuantity: number | null }[];
  nextOffset: number | null;
  retrievedAt: string;
};

async function sellerRequest<T>(path: string, method = "GET"): Promise<T> {
  const response = await fetch(`/api/ebay-seller/${path}`, { method, cache: "no-store" });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "The request failed.");
  return result as T;
}

export default function SellerPage() {
  const [connection, setConnection] = useState<Connection>();
  const [inventory, setInventory] = useState<Inventory>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("connection") === "failed") {
      setError("eBay consent could not be completed. Try connecting again.");
    }
    void sellerRequest<Connection>("status").then(setConnection).catch((err: Error) => setError(err.message));
  }, []);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The request failed.");
    } finally {
      setBusy(false);
    }
  }

  function loadInventory(offset: number) {
    return run(async () => setInventory(await sellerRequest<Inventory>(`inventory?offset=${offset}`)));
  }

  return (
    <section className="mx-auto max-w-4xl space-y-5">
      <h1 className="text-3xl font-semibold">eBay seller inventory</h1>
      <p className="text-muted-foreground">View inventory SKUs available through your account’s read-only eBay Inventory API connection.</p>
      {error && <p role="alert" className="text-destructive">{error}</p>}
      {connection && (
        <div className="flex flex-wrap items-center gap-3">
          <p>{!connection.configured ? "Configuration required" : connection.connected ? "Connected" : "Disconnected"}
            {connection.environment && ` · ${connection.environment}`}
          </p>
          {connection.configured && !connection.connected && (
            <Button disabled={busy} onClick={() => void run(async () => {
              window.location.assign((await sellerRequest<{ consentUrl: string }>("connect", "POST")).consentUrl);
            })}>Connect eBay</Button>
          )}
          {connection.connected && <>
            <Button disabled={busy} onClick={() => void loadInventory(0)}>Load inventory</Button>
            <Button variant="outline" disabled={busy} onClick={() => void run(async () => {
              await sellerRequest("disconnect", "DELETE");
              setInventory(undefined);
              setConnection({ ...connection, connected: false });
            })}>Disconnect</Button>
          </>}
        </div>
      )}
      {inventory && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">Retrieved {new Date(inventory.retrievedAt).toLocaleString()}</p>
          {inventory.items.length === 0 ? <p>eBay returned no inventory SKUs on this page.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead><tr><th>SKU</th><th>Product</th><th>Available quantity</th></tr></thead>
                <tbody>{inventory.items.map((item) => (
                  <tr className="border-t" key={item.sku}>
                    <td className="py-2">{item.sku}</td><td>{item.title ?? "Unavailable"}</td>
                    <td>{item.availableQuantity ?? "Unavailable"}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
          {inventory.nextOffset !== null && <Button variant="outline" disabled={busy}
            onClick={() => void loadInventory(inventory.nextOffset!)}>Next page</Button>}
        </div>
      )}
    </section>
  );
}
