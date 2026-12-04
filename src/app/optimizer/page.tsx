"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import type { analyzeListing, ListingEvidence } from "@/lib/domain/listing-optimizer";
import { DEFAULT_OPTIMIZER_MARKETPLACE, OPTIMIZER_MARKETPLACES, type OptimizerMarketplace } from "@/lib/domain/optimizer-marketplace";

type Analysis = Omit<ReturnType<typeof analyzeListing>, "comparisons"> & {
  comparisons: (ReturnType<typeof analyzeListing>["comparisons"][number] & { kind: "manual" | "automatic" })[];
  research?: { queries: string[]; partial: boolean };
  listing: ListingEvidence;
  marketplace: OptimizerMarketplace;
  unavailable: string[];
  retrievedAt: string;
};

type SellerListing = { id: string; title: string; currency: string | null };
type SellerPage = { items: SellerListing[]; nextPage: number | null };

async function loadSellerListings(page: number, signal?: AbortSignal): Promise<SellerPage> {
  const response = await fetch(`/api/ebay-seller/active?page=${page}`, { signal, cache: "no-store" });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Could not load eBay listings.");
  return data;
}

export default function OptimizerPage() {
  const [marketplace, setMarketplace] = useState<OptimizerMarketplace>(DEFAULT_OPTIMIZER_MARKETPLACE);
  const [listing, setListing] = useState("");
  const [competitors, setCompetitors] = useState("");
  const [result, setResult] = useState<Analysis>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sellerListings, setSellerListings] = useState<SellerListing[]>([]);
  const [sellerNextPage, setSellerNextPage] = useState<number | null>(null);
  const [sellerLoading, setSellerLoading] = useState(true);
  const [sellerError, setSellerError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void loadSellerListings(1, controller.signal).then((page) => {
      setSellerListings(page.items);
      setSellerNextPage(page.nextPage);
    }).catch((err: Error) => {
      if (!controller.signal.aborted) setSellerError(err.message);
    }).finally(() => {
      if (!controller.signal.aborted) setSellerLoading(false);
    });
    return () => controller.abort();
  }, []);

  async function loadMoreSellerListings() {
    if (sellerNextPage === null || sellerLoading) return;
    setSellerLoading(true);
    setSellerError("");
    try {
      const page = await loadSellerListings(sellerNextPage);
      setSellerListings((current) => [...new Map([...current, ...page.items].map((item) => [item.id, item])).values()]);
      setSellerNextPage(page.nextPage);
    } catch (err) {
      setSellerError(err instanceof Error ? err.message : "Could not load more listings.");
    } finally {
      setSellerLoading(false);
    }
  }
  const profile = OPTIMIZER_MARKETPLACES[result?.marketplace ?? marketplace];
  const money = new Intl.NumberFormat(profile.locale, { style: "currency", currency: profile.currency });
  const ebayItem = (item: ListingEvidence) =>
    `https://${profile.domain}/itm/${item.id}${item.variation ? `?var=${item.variation}` : ""}`;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setResult(undefined);
    try {
      const response = await fetch("/api/listing-optimizer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ marketplace, listing, competitors: competitors.split(/\r?\n/).map((value) => value.trim()).filter(Boolean) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not analyze this listing.");
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not analyze this listing.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-3xl font-semibold">Listing optimizer</h1>
      <form onSubmit={submit} className="space-y-4 rounded-xl border bg-card p-5">
        <div className="space-y-2">
          <Label htmlFor="seller-listings">Your active eBay listings</Label>
          <select id="seller-listings" className="block w-full rounded-md border bg-background p-2" disabled={!sellerListings.length || busy}
            value={sellerListings.some((item) => item.id === listing) ? listing : ""}
            onChange={(event) => {
              const item = sellerListings.find((entry) => entry.id === event.target.value);
              if (!item) return;
              setListing(item.id);
              setResult(undefined);
              const match = Object.entries(OPTIMIZER_MARKETPLACES).find(([, market]) => market.currency === item.currency);
              if (match) {
                if (match[0] !== marketplace) setCompetitors("");
                setMarketplace(match[0] as OptimizerMarketplace);
              }
            }}>
            <option value="">{sellerLoading ? "Loading from eBay…" : sellerListings.length ? "Select a listing" : "No listings available"}</option>
            {sellerListings.map((item) => <option key={item.id} value={item.id}>{item.title}{item.currency ? ` · ${item.currency}` : ""}</option>)}
          </select>
          {sellerError && <p className="text-sm text-muted-foreground">{sellerError} <Link className="underline" href="/seller">Manage eBay connection</Link></p>}
          {sellerNextPage !== null && <Button type="button" variant="outline" disabled={sellerLoading} onClick={() => void loadMoreSellerListings()}>Load more listings</Button>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="optimizer-market">Marketplace</Label>
          <select id="optimizer-market" className="block rounded-md border bg-background p-2" value={marketplace} disabled={busy}
            onChange={(event) => { setMarketplace(event.target.value as OptimizerMarketplace); setResult(undefined); }}>
            {Object.entries(OPTIMIZER_MARKETPLACES).map(([id, market]) => <option key={id} value={id}>{market.label}</option>)}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="own-listing">Listing URL or item ID</Label>
          <Input id="own-listing" required maxLength={500} value={listing} onChange={(event) => setListing(event.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="competitors">Competitor listings</Label>
          <Textarea id="competitors" rows={3} maxLength={2004} value={competitors} onChange={(event) => setCompetitors(event.target.value)} />
          <p className="text-sm text-muted-foreground">The optimizer searches eBay automatically. Add up to four listing URLs or IDs to include in your comparison.</p>
        </div>
        <Button disabled={busy}>{busy ? "Analyzing…" : "Analyze listing"}</Button>
        {error && <p role="alert" className="text-destructive">{error}</p>}
      </form>
      {result && (
        <div className="space-y-5" aria-live="polite">
          <section className="space-y-3 rounded-xl border bg-card p-5">
            <h2 className="text-lg font-semibold">Your listing</h2>
            <a className="underline" href={ebayItem(result.listing)}>{result.listing.title}</a>
            <p>{money.format(result.listing.priceMinor / 100)} · {result.listing.imageCount} photos returned</p>
            <p className="text-sm text-muted-foreground">eBay Browse · retrieved {new Date(result.retrievedAt).toLocaleString()}</p>
            {result.titleDraft && <p>Suggested title: {result.titleDraft}</p>}
            <ul className="space-y-2">
              {result.recommendations.map((item) => <li key={item.title}><strong>{item.title}</strong><p>{item.evidence}</p></li>)}
            </ul>
            {!result.recommendations.length && <p>No changes suggested from the available evidence.</p>}
          </section>
          <section className="space-y-3 rounded-xl border bg-card p-5">
            <h2 className="text-lg font-semibold">Competitor evidence</h2>
            {result.research?.queries.length ? <p className="text-sm text-muted-foreground">eBay Browse searches: {result.research.queries.join(" · ")}</p> : null}
            {result.research?.partial && <p className="text-sm text-muted-foreground">Some eBay requests failed. Results may be incomplete.</p>}
            <p className="text-sm text-muted-foreground">Active asking prices exclude shipping. Review condition, variant, pack size and fitment before treating a listing as comparable.</p>
            {result.comparisons.map((item) => (
              <article key={item.id} className="space-y-1 border-t pt-3">
                    <a className="underline" href={ebayItem(item)}>{item.title}</a>
                <p>{money.format(item.priceMinor / 100)} · {item.imageCount} photos returned</p>
                <p className="text-sm">{item.kind === "automatic" ? item.conflicts.length ? "Related alternative" : "Potential match" : "Added manually"} · {item.conflicts.length ? `Different specifics: ${item.conflicts.join(", ")}` : "Comparability needs review"}</p>
              </article>
            ))}
            {!result.comparisons.length && <p>No competitor listings retrieved.</p>}
            {result.unavailable.length > 0 && <p>Unavailable item IDs: {result.unavailable.join(", ")}</p>}
          </section>
        </div>
      )}
    </section>
  );
}
