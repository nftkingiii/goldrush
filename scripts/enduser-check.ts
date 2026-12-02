// End-user pass over the real local index: varied questions and mines, with status, time and the short summary.
//   npx tsx scripts/enduser-check.ts
import { createHandler } from "../src/app.ts";
import { loadStore } from "../src/store.ts";

const store = loadStore();
const handle = createHandler(store);
const questions = [
  "What was the gold price when Black Jack mine was operating?",
  "What was the gold price when Kidston was operating?",
  "Tell me about Kidston gold mine",
  "Tell me about Black Jack gold mine",
  "What was gold worth when Black Jack closed, in today's dollars?",
  "Gold price in 1959",
  "Gold price in March 1980",
  "Gold price from 1985 to 1987",
  "Tell me about Mount Morgan",
  "How much gold did Charters Towers produce?",
  "Tell me about the Palmer River goldfield",
  "Who owned the Croydon gold mines?",
  "When did Gympie's Scottish Gympie mine close?",
  "What was the gold price when Mount Morgan was operating?",
  "Tell me about Ravenswood",
  "Tell me about Mount Leyshon",
  "History of the Day Dawn mine at Charters Towers",
  "Tell me about the Golden Gate mine at Croydon",
  "What was the gold price when Cracow was operating?",
  "Tell me about Pajingo",
];

for (const q of questions) {
  const t0 = performance.now();
  const r = /price|worth/i.test(q) && !/today/i.test(q) ? handle.ask(new URLSearchParams({ question: q })) : await handle.askAsync(new URLSearchParams({ question: q }));
  const ms = Math.round(performance.now() - t0);
  const b = r.body as any;
  console.log(`${r.status} ${String(ms).padStart(5)}ms | ${q}`);
  console.log(`      brief: ${b.brief ?? b.error ?? ""}${b.hint ? " | " + b.hint : ""}${b.closest_names ? " | closest: " + b.closest_names.slice(0, 4).join(", ") : ""}${b.candidates ? " | " + b.candidates.length + " candidates" : ""}`);
  if (b.date_notes?.length) console.log(`      date note: ${b.date_notes[0].text.slice(0, 160)}`);
  if (b.gold_price_by_period) console.log(`      by period: ${b.gold_price_by_period.map((p: any) => `${p.period} ${p.low_usd_per_oz}-${p.high_usd_per_oz} ${p.basis}`).join("; ")}`);
}
