// Regressions from the app owner's review (2026-12-02) and our own end-user pass.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createHandler } from "../src/app.ts";
import { mergePeriods } from "../src/periods.ts";
import { loadStore } from "../src/store.ts";

const h = createHandler(loadStore());
const ask = (question: string) => h.ask(new URLSearchParams({ question })) as { status: number; body: Record<string, any> };

test("short summaries carry the period and the price basis", () => {
  assert.equal(ask("Gold price in 1959").body.brief, "1959: US$35/oz, official price");
  assert.equal(ask("Gold price in March 1980").body.brief, "1980-03: US$554/oz, monthly average");
});

test("gold price while a mine was operating uses its own recorded working years", () => {
  const r = ask("What was the gold price when Black Jack mine was operating?");
  assert.equal(r.status, 200);
  assert.equal(r.body.site_no, 481704);
  assert.match(r.body.brief, /1902-1916: US\$20\.67\/oz, official price/);
  assert.ok(r.body.gold_price_by_period.some((p: any) => p.period === "1871-1872" && p.low_usd_per_oz === null), "pre-1900 years say no price is held");
});

test("Kidston: the survey's own end-year disagreement is stated, not printed silently", () => {
  const r = ask("Tell me about Kidston gold mine");
  assert.equal(r.body.date_notes.length, 1);
  assert.equal(r.body.date_notes[0].last_production_year, 2002);
  assert.equal(r.body.date_notes[0].last_working_year, 2001);
  assert.match(r.body.answer, /disagrees with itself on when activity ended/);
});

test("years worked are sorted and joined where they overlap or adjoin", () => {
  assert.deepEqual(mergePeriods([{ start_year: 1915, end_year: 1924 }, { start_year: 1994, end_year: 2001 }, { start_year: 1924, end_year: 1948 }, { start_year: 1985, end_year: 1994 }]), [
    { from: 1915, to: 1948 },
    { from: 1985, to: 2001 },
  ]);
});

test("a mine named with its town is found under its recorded name (Day Dawn at Charters Towers is DAY DAWN LODE)", () => {
  const r = ask("History of the Day Dawn mine at Charters Towers");
  assert.equal(r.status, 200);
  assert.equal(r.body.site_no, 38730);
});

test("a different name is never swapped in (Brilliant Dawn is not Brilliant Lode), and a place fragment is not a mine", () => {
  assert.equal(ask("Tell me about the Brilliant Dawn gold mine at Charters Towers").status, 422);
  const ct = ask("How much gold did Charters Towers produce?");
  assert.equal(ct.status, 422);
  assert.equal(ct.body.error, "ambiguous_site");
  assert.ok(ct.body.candidates.some((c: any) => c.site_no === 38730));
});

test("a distinctive first word offers the real workings (Pajingo), and a one-mine district is answered with the reason", () => {
  assert.equal(ask("Tell me about Pajingo").status, 200);
  const c = ask("What was the gold price when Cracow was operating?");
  assert.equal(c.status, 200);
  assert.equal(c.body.site_name, "Golden Plateau");
});

test("a small site named like its district names the larger workings there", () => {
  const r = ask("Tell me about Ravenswood");
  assert.ok(r.body.larger_workings_same_sheet.length >= 1);
  assert.match(r.body.answer, /Larger gold workings recorded on the Ravenswood map sheet/);
});
