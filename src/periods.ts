// Working periods of a site, merged for reading, and the gold price over them.
import { lookupPrices, type PriceRow } from "./price.ts";
import type { Store } from "./store.ts";

export interface Span {
  from: number;
  to: number;
}

/** Sorted, with overlapping or back-to-back periods joined. Periods with no start or no end are left out. */
export function mergePeriods(periods: { start_year: number | null; end_year: number | null }[]): Span[] {
  const spans = periods
    .filter((p) => p.start_year !== null && p.end_year !== null)
    .map((p) => ({ from: Math.min(p.start_year!, p.end_year!), to: Math.max(p.start_year!, p.end_year!) }))
    .sort((a, b) => a.from - b.from || a.to - b.to);
  const out: Span[] = [];
  for (const s of spans) {
    const last = out.at(-1);
    if (last && s.from <= last.to + 1) last.to = Math.max(last.to, s.to);
    else out.push({ ...s });
  }
  return out;
}

export const spanText = (s: Span) => (s.from === s.to ? `${s.from}` : `${s.from}-${s.to}`);

/** Every working period recorded for a site, across its years-worked records. */
export function siteSpans(store: Store, siteNo: number): Span[] {
  const recs = (store.records.get(siteNo) ?? []).flatMap((r) => (r.kind === "years_worked" ? r.periods : []));
  return mergePeriods(recs);
}

export interface PeriodPrice {
  period: string;
  from_month: string;
  to_month: string;
  months_with_price: number;
  months_without_price: number;
  basis: "official" | "market" | "official and market" | "none";
  low_usd_per_oz: number | null;
  high_usd_per_oz: number | null;
  first: { month: string; usd_per_oz: number } | null;
  last: { month: string; usd_per_oz: number } | null;
}

const money = (n: number) => `US$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

/** The gold price over each working period: range, basis, and how many months have no price held. */
export function pricesOverSpans(store: Store, spans: Span[]): { periods: PeriodPrice[]; rows: PriceRow[]; not_found: string[]; sources: string[] } {
  const periods: PeriodPrice[] = [];
  const rows: PriceRow[] = [];
  const notFound = new Set<string>();
  const sources = new Set<string>();
  for (const s of spans) {
    const span = { from: `${s.from}-01`, to: `${s.to}-12` };
    const r = lookupPrices(store.gold, span);
    r.not_found.forEach((n) => notFound.add(n));
    r.sources.forEach((u) => sources.add(u));
    rows.push(...r.rows);
    const prices = r.rows.map((x) => x.usd_per_oz);
    const bases = new Set(r.rows.map((x) => x.price_basis));
    const total = (s.to - s.from + 1) * 12;
    periods.push({
      period: spanText(s),
      from_month: span.from,
      to_month: span.to,
      months_with_price: r.rows.length,
      months_without_price: total - r.rows.length,
      basis: !bases.size ? "none" : bases.size === 2 ? "official and market" : (bases.values().next().value as "official" | "market"),
      low_usd_per_oz: prices.length ? Math.min(...prices) : null,
      high_usd_per_oz: prices.length ? Math.max(...prices) : null,
      first: r.rows[0] ? { month: r.rows[0].month, usd_per_oz: r.rows[0].usd_per_oz } : null,
      last: r.rows.at(-1) ? { month: r.rows.at(-1)!.month, usd_per_oz: r.rows.at(-1)!.usd_per_oz } : null,
    });
  }
  return { periods, rows, not_found: [...notFound], sources: [...sources] };
}

/** "1902-1916: US$20.67/oz, official US price" or "1985-2001: US$256 to US$480/oz, monthly market average". */
export function describePeriodPrice(p: PeriodPrice): string {
  if (p.low_usd_per_oz === null) return `${p.period}: no gold price held (the series starts March 1900)`;
  const range = p.low_usd_per_oz === p.high_usd_per_oz ? `${money(p.low_usd_per_oz)}/oz` : `${money(p.low_usd_per_oz)} to ${money(p.high_usd_per_oz!)}/oz`;
  const basis =
    p.basis === "official" ? "official US price, not a market average" : p.basis === "market" ? "monthly market average" : "official US price, then monthly market average from 1960";
  const gap = p.months_without_price ? ` (${p.months_without_price} months of the period have no price held)` : "";
  return `${p.period}: ${range}, ${basis}${gap}`;
}
