"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, BarChart3, CalendarDays, Check, Copy, ExternalLink, Loader2, Search, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { fetchJson } from "@/components/hunt/format";
import { HuntProgress, useHuntRunner } from "@/components/hunt/hunt-progress";
import type { Hunt } from "@/components/hunt/types";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getSeason, SEASONAL_EVENTS, type ListingDraft, type SeasonalEventId, type SeasonalScore } from "@/lib/domain/seasonal";

interface Opportunity {
  id: string;
  title: string;
  keyword: string;
  imageUrl: string | null;
  ebayUrl: string;
  priceMinor: number;
  currency: string;
  sold30d: number | null;
  demandTier: string;
  source: null | {
    id: string;
    title: string;
    url: string;
    rating: number;
    orderCount: number;
    marginPct: number;
    netProfitMinor: number;
    matchConfidence: number;
    shippingEstimated: boolean;
  };
  sourceCount: number;
  score: SeasonalScore;
}

interface OpportunityResponse {
  opportunities: Opportunity[];
  event: { label: string; leadDays: number };
  targetDate: string;
  dataNotice: string;
}

const money = (minor: number, currency: string) =>
  new Intl.NumberFormat(currency === "GBP" ? "en-GB" : "en-US", { style: "currency", currency }).format(minor / 100);

const statusLabel: Record<SeasonalScore["status"], string> = {
  STRONG: "Strong opportunity",
  TEST: "Worth testing",
  HIGH_COMPETITION: "High competition",
  WEAK_MARGIN: "Weak margin",
  SHIPPING_RISK: "Shipping risk",
  INSUFFICIENT_EVIDENCE: "Needs evidence",
};

export default function SeasonalStudioPage() {
  const [season, setSeason] = useState<SeasonalEventId>("christmas");
  const [targetDate, setTargetDate] = useState("");
  const [query, setQuery] = useState("");
  const [minMargin, setMinMargin] = useState(20);
  const [data, setData] = useState<OpportunityResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<ListingDraft | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [generatingId, setGeneratingId] = useState("");
  const [copied, setCopied] = useState("");
  const [activeHunt, setActiveHunt] = useState<Hunt | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ season, minMargin: String(minMargin) });
      if (targetDate) params.set("targetDate", targetDate);
      if (query.trim()) params.set("q", query.trim());
      const response = await fetch(`/api/seasonal?${params}`);
      const json = (await response.json()) as OpportunityResponse & { error?: string };
      if (!response.ok) throw new Error(json.error || "Unable to load seasonal opportunities");
      setData(json);
      if (!targetDate) setTargetDate(json.targetDate.slice(0, 10));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setLoading(false);
    }
  }, [season, targetDate, query, minMargin]);

  useEffect(() => {
    void load();
    // Initial load only; subsequent changes are submitted explicitly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runner = useHuntRunner(activeHunt, (hunt) => {
    setActiveHunt(hunt);
    if (hunt.status !== "RUNNING") void load();
  });

  async function startDiscovery() {
    setError("");
    setDraft(null);
    try {
      const event = getSeason(season);
      const typed = query.trim();
      const keywords = typed
        ? [`${typed} ${event.label}`, typed]
        : event.keywords.map((keyword) => (event.label.toLowerCase().includes(keyword) ? event.label : `${event.label} ${keyword}`));
      const uniqueKeywords = [...new Set(keywords.map((keyword) => keyword.trim().toLowerCase()))].slice(0, 6);
      const { hunt } = await fetchJson<{ hunt: Hunt }>("/api/hunts", {
        method: "POST",
        body: JSON.stringify({ keywords: uniqueKeywords }),
      });
      setActiveHunt(hunt);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  }

  async function generate(opportunity: Opportunity) {
    if (!opportunity.source) return;
    setGeneratingId(opportunity.id);
    setError("");
    try {
      const response = await fetch("/api/seasonal", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ listingId: opportunity.id, sourceId: opportunity.source.id, marketplace: "EBAY_GB" }),
      });
      const json = (await response.json()) as { draft?: ListingDraft; error?: string };
      if (!response.ok || !json.draft) throw new Error(json.error || "Unable to generate the listing draft");
      setDraft(json.draft);
      setDraftTitle(opportunity.title);
      window.setTimeout(() => document.getElementById("listing-draft")?.scrollIntoView({ behavior: "smooth" }), 0);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setGeneratingId("");
    }
  }

  async function copy(value: string, field: string) {
    await navigator.clipboard.writeText(value);
    setCopied(field);
    window.setTimeout(() => setCopied(""), 1500);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header>
        <div className="flex items-center gap-2 text-sm font-medium text-primary">
          <Sparkles className="size-4" /> Seasonal intelligence
        </div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Seasonal Product Finder & eBay Listing Studio</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Rank saved eBay demand and AliExpress supplier evidence for an upcoming sales window, then prepare a grounded listing draft for
          human review.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="size-4 text-primary" /> Research brief
          </CardTitle>
          <CardDescription>Scores are explainable estimates. “Strong” is not a sales guarantee.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-4 md:grid-cols-2 xl:grid-cols-5"
            onSubmit={(event) => {
              event.preventDefault();
              void startDiscovery();
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="season">Season or event</Label>
              <select
                id="season"
                value={season}
                onChange={(event) => {
                  setSeason(event.target.value as SeasonalEventId);
                  setTargetDate("");
                }}
                className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
              >
                {SEASONAL_EVENTS.map((event) => (
                  <option key={event.id} value={event.id}>
                    {event.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="target-date">Demand peak</Label>
              <Input id="target-date" type="date" value={targetDate} onChange={(event) => setTargetDate(event.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="query">Product keyword</Label>
              <Input id="query" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Optional" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="margin">Minimum margin %</Label>
              <Input
                id="margin"
                type="number"
                min={0}
                max={100}
                value={minMargin}
                onChange={(event) => setMinMargin(Number(event.target.value) || 0)}
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={runner.hunt?.status === "RUNNING"} className="w-full">
                {runner.hunt?.status === "RUNNING" ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
                {runner.hunt?.status === "RUNNING" ? "Fetching products…" : "Find opportunities"}
              </Button>
            </div>
          </form>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
            <span>Searches eBay, tracks demand, then checks qualifying products on AliExpress.</span>
            <Button type="button" variant="ghost" size="sm" onClick={() => void load()} disabled={loading}>
              Refresh saved results
            </Button>
          </div>
        </CardContent>
      </Card>

      {runner.hunt ? <HuntProgress hunt={runner.hunt} pollError={runner.pollError} onCancel={() => void runner.cancel()} /> : null}

      {error ? (
        <div className="flex gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <AlertTriangle className="size-4 shrink-0" />
          {error}
        </div>
      ) : null}

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">Ranked opportunities</h2>
            <p className="text-xs text-muted-foreground">{data?.dataNotice}</p>
          </div>
          {data ? (
            <Badge variant="outline">
              {data.opportunities.length} matches · {data.event.label}
            </Badge>
          ) : null}
        </div>
        {!loading && data?.opportunities.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center">
              <BarChart3 className="mx-auto size-8 text-muted-foreground" />
              <p className="mt-3 font-medium">No sourced products meet these filters</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Press Find opportunities to fetch products, or reduce the minimum margin. Products appear after demand and supplier checks
                pass.
              </p>
            </CardContent>
          </Card>
        ) : null}
        <div className="grid gap-4 lg:grid-cols-2">
          {data?.opportunities.map((item) => (
            <Card key={item.id}>
              <CardHeader className="border-b">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle className="line-clamp-2">{item.title}</CardTitle>
                    <CardDescription className="mt-1">{item.keyword}</CardDescription>
                  </div>
                  <div className="rounded-xl bg-primary/10 px-3 py-2 text-center text-primary">
                    <div className="text-xl font-bold">{item.score.total}</div>
                    <div className="text-[10px] font-semibold uppercase">score</div>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge variant={item.score.status === "STRONG" ? "default" : "outline"}>{statusLabel[item.score.status]}</Badge>
                  <Badge variant="secondary">{item.score.confidence} confidence</Badge>
                  <Badge variant="outline">Peak in {item.score.daysUntilPeak}d</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-4 gap-2 text-center">
                  <Metric label="Sold / 30d" value={item.sold30d == null ? "—" : String(item.sold30d)} />
                  <Metric label="Margin" value={`${Math.round(item.source?.marginPct ?? 0)}%`} />
                  <Metric label="AE orders" value={(item.source?.orderCount ?? 0).toLocaleString()} />
                  <Metric label="Match" value={`${item.source?.matchConfidence ?? 0}%`} />
                </div>
                <div className="grid grid-cols-3 gap-1.5" aria-label="Score factors">
                  {Object.entries(item.score.factors).map(([label, value]) => (
                    <div key={label}>
                      <div className="mb-1 flex justify-between text-[10px] capitalize text-muted-foreground">
                        <span>{label}</span>
                        <span>{Math.round(value)}</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded bg-muted">
                        <div className="h-full rounded bg-primary" style={{ width: `${value}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
                <ul className="space-y-1 text-xs text-muted-foreground">
                  {item.score.reasons.map((reason) => (
                    <li key={reason}>• {reason}</li>
                  ))}
                </ul>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                  <div>
                    <div className="font-semibold">{money(item.priceMinor, item.currency)}</div>
                    <div className="text-xs text-success">Est. {money(item.source?.netProfitMinor ?? 0, item.currency)} net profit</div>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" render={<a href={item.ebayUrl} target="_blank" rel="noreferrer" />}>
                      <ExternalLink className="size-3.5" /> Evidence
                    </Button>
                    <Button size="sm" onClick={() => void generate(item)} disabled={!item.source || generatingId === item.id}>
                      {generatingId === item.id ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />} Prepare
                      listing
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {draft ? <ListingDraftView draft={draft} sourceTitle={draftTitle} copied={copied} onCopy={copy} /> : null}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-muted/70 px-2 py-2">
      <div className="font-semibold">{value}</div>
      <div className="text-[10px] text-muted-foreground">{label}</div>
    </div>
  );
}

function ListingDraftView({
  draft,
  sourceTitle,
  copied,
  onCopy,
}: {
  draft: ListingDraft;
  sourceTitle: string;
  copied: string;
  onCopy: (value: string, field: string) => Promise<void>;
}) {
  return (
    <section id="listing-draft" className="space-y-3 scroll-mt-20">
      <div>
        <h2 className="text-lg font-semibold">Ready-to-review listing package</h2>
        <p className="text-xs text-muted-foreground">Generated from: {sourceTitle}. Nothing has been published.</p>
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(320px,.75fr)]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>SEO title</CardTitle>
              <CardDescription>
                {draft.title.length}/80 characters · primary keyword: {draft.primaryKeyword}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CopyRow value={draft.title} field="title" copied={copied} onCopy={onCopy} />
              <div className="mt-3 space-y-1">
                {draft.alternativeTitles.map((title, index) => (
                  <p key={title} className="text-xs text-muted-foreground">
                    Variant {index + 1}: {title}
                  </p>
                ))}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Mobile-friendly description</CardTitle>
              <CardDescription>Plain eBay-safe HTML with no scripts, tracking, or external links.</CardDescription>
            </CardHeader>
            <CardContent>
              <div
                className="prose prose-sm max-w-none rounded-lg border bg-white p-4"
                dangerouslySetInnerHTML={{ __html: draft.descriptionHtml }}
              />
              <Button className="mt-3" variant="outline" size="sm" onClick={() => void onCopy(draft.descriptionHtml, "html")}>
                <Copy className="size-3.5" />
                {copied === "html" ? "Copied" : "Copy HTML"}
              </Button>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Item specifics requiring review</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 sm:grid-cols-2">
              {Object.entries(draft.itemSpecifics).map(([key, value]) => (
                <div key={key} className="rounded-lg border p-3">
                  <div className="text-[10px] font-semibold uppercase text-muted-foreground">{key}</div>
                  <div className="mt-1 text-sm">{value}</div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Readiness</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Metric label="SEO score" value={`${draft.seoScore}/100`} />
                <Metric label="Listing readiness" value={`${draft.readinessScore}/100`} />
              </div>
              <div className="rounded-lg bg-muted p-3 text-xs">
                <div className="font-semibold">Suggested Buy It Now</div>
                <div className="mt-1 text-lg font-bold">{money(draft.pricing.buyItNowMinor, draft.pricing.currency)}</div>
                <div className="text-success">
                  {Math.round(draft.pricing.marginPct)}% margin · {money(draft.pricing.netProfitMinor, draft.pricing.currency)} net
                </div>
                <div className="mt-1 text-muted-foreground">
                  Minimum viable: {money(draft.pricing.minimumViableMinor, draft.pricing.currency)}
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="size-4 text-warning" /> Publish checklist
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-xs">
                {draft.warnings.map((warning) => (
                  <li key={warning} className="flex gap-2">
                    <span className="mt-0.5 text-warning">●</span>
                    {warning}
                  </li>
                ))}
              </ul>
              <div className="mt-4 rounded-lg border border-success/30 bg-success/5 p-3 text-xs text-success">
                <Check className="mr-1 inline size-3.5" /> Draft generation never publishes automatically.
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Field provenance</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {draft.provenance.map((item) => (
                <div key={item.field} className="flex items-center justify-between text-xs">
                  <span className="capitalize">{item.field}</span>
                  <span className="text-muted-foreground">
                    {item.source} · {item.confidence}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}

function CopyRow({
  value,
  field,
  copied,
  onCopy,
}: {
  value: string;
  field: string;
  copied: string;
  onCopy: (value: string, field: string) => Promise<void>;
}) {
  return (
    <div className="flex items-start gap-2 rounded-lg border bg-muted/30 p-3">
      <p className="flex-1 font-medium">{value}</p>
      <Button variant="ghost" size="icon-sm" onClick={() => void onCopy(value, field)} title="Copy">
        {copied === field ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}
      </Button>
    </div>
  );
}
