// Session 4 (Lab 4, Step 3): search correctness and latency harness.
// Calls the existing approved endpoints of a running local Worker (no new routes):
//   LIKE:      GET /api/books/search?q=...&mode=like
//   FTS5:      GET /api/books/search?q=...&mode=fts
//   Semantic:  GET /api/books/semantic?q=...   (only with --semantic: real Workers AI + Vectorize, costs AI calls)
// Measurement boundary is the same for all three: one HTTP request from this script to the Worker,
// including D1 (and AI + Vectorize for semantic), measured with performance.now() until the JSON body is read.
// Trial 1 of each query/mode is reported separately as "first"; the median of the remaining trials is "warm".
// Usage: node scripts/search-eval/run.mjs --base http://127.0.0.1:8787 [--semantic] [--trials 6] [--semantic-trials 3] [--out file.json]
import {readFile, writeFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import {setTimeout as sleep} from 'node:timers/promises';

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };
const base = opt('--base', 'http://127.0.0.1:8787');
const trials = Number(opt('--trials', '6'));
const semanticTrials = Number(opt('--semantic-trials', '3'));
const withSemantic = args.includes('--semantic');
// AI_LIMITER allows 10 requests per 60 s; 6.5 s between semantic calls stays under it.
const semanticGapMs = Number(opt('--semantic-gap-ms', '6500'));
const out = opt('--out', '');
const spec = JSON.parse(await readFile(new URL('./queries.json', import.meta.url), 'utf8'));

const median = xs => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };
const precisionAt = (ids, relevant, k) => ids.slice(0, k).filter(id => relevant.includes(id)).length / k;
const ms = x => x === null ? '-' : x.toFixed(1);

async function call(path) {
  const t0 = performance.now();
  const res = await fetch(base + path);
  const text = await res.text();
  const elapsed = performance.now() - t0;
  let ids = [];
  if (res.status === 200) {
    const body = JSON.parse(text);
    ids = (Array.isArray(body) ? body : body.books).map(b => b.id);
  }
  return {status: res.status, ids, elapsed};
}

const modes = [
  {name: 'LIKE', path: q => `/api/books/search?q=${encodeURIComponent(q)}&mode=like`, n: trials, gap: 0},
  {name: 'FTS5', path: q => `/api/books/search?q=${encodeURIComponent(q)}&mode=fts`, n: trials, gap: 0},
  ...(withSemantic ? [{name: 'Semantic', path: q => `/api/books/semantic?q=${encodeURIComponent(q)}`, n: semanticTrials, gap: semanticGapMs}] : []),
];

const rows = [];
for (const mode of modes) {
  for (const query of spec.queries) {
    const runs = [];
    for (let i = 0; i < mode.n; i++) {
      if (mode.gap && (rows.length || runs.length)) await sleep(mode.gap);
      runs.push(await call(mode.path(query.q)));
    }
    const first = runs[0];
    const sameIds = runs.every(r => r.status === first.status && JSON.stringify(r.ids) === JSON.stringify(first.ids));
    rows.push({mode: mode.name, query: query.id, q: query.q, status: first.status, ids: first.ids, stableAcrossTrials: sameIds,
      statuses: runs.map(r => r.status), latenciesMs: runs.map(r => Number(r.elapsed.toFixed(2))),
      firstMs: first.elapsed, warmMedianMs: median(runs.slice(1).map(r => r.elapsed)),
      p3: precisionAt(first.ids, query.relevant, 3), p5: precisionAt(first.ids, query.relevant, 5), p10: precisionAt(first.ids, query.relevant, 10),
      relevantReturned: first.ids.filter(id => query.relevant.includes(id)).length, relevantTotal: query.relevant.length,
      noMatchOk: query.relevant.length === 0 ? first.ids.length === 0 : null});
  }
}

const started = new Date().toISOString();
console.log(`# Search evaluation run ${started}`);
console.log(`base=${base} trials=${trials} semantic=${withSemantic ? `on (${semanticTrials} trials, ${semanticGapMs} ms gap)` : 'off'}`);
console.log('Precision@K = relevant results in the top K / K; ranks missing from a short result list count as not relevant (denominator stays K).');
console.log('\n| Mode | Query | q | HTTP | Result IDs (rank order) | Relevant found | P@3 | P@5 | P@10 | First ms | Warm median ms | Stable |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const r of rows) {
  const pk = r.noMatchOk === null ? [r.p3, r.p5, r.p10].map(x => x.toFixed(2)) : ['n/a', 'n/a', r.noMatchOk ? 'empty: OK' : 'NOT empty'];
  console.log(`| ${r.mode} | ${r.query} | \`${r.q}\` | ${r.status} | ${r.ids.join(', ') || 'none'} | ${r.relevantReturned}/${r.relevantTotal} | ${pk.join(' | ')} | ${ms(r.firstMs)} | ${ms(r.warmMedianMs)} | ${r.stableAcrossTrials ? 'yes' : 'NO'} |`);
}
console.log('\n| Mode | Median of warm medians, ms | Median of first calls, ms |');
console.log('|---|---|---|');
for (const mode of modes) {
  const mine = rows.filter(r => r.mode === mode.name);
  console.log(`| ${mode.name} | ${ms(median(mine.map(r => r.warmMedianMs).filter(x => x !== null)))} | ${ms(median(mine.map(r => r.firstMs)))} |`);
}
if (out) { await writeFile(out, JSON.stringify({started, base, trials, semanticTrials, withSemantic, rows}, null, 2)); console.log(`\nraw: ${out}`); }
if (rows.some(r => r.statuses.some(s => s !== 200 && s !== 400))) process.exitCode = 2;
