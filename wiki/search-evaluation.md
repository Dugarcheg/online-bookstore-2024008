# Search evaluation: LIKE vs FTS5 vs Vectorize

Source: docs/search-evaluation.md; evidence/sql/2026-12-10-session4-search-eval.txt, -search-eval.json, -query-plans.txt. Commit 366cad1, student run 2026-12-10. Related: [[fts5-search]], [[semantic-search]].

## Verified conclusions
- Keyword queries (`database`, `DATABASE`, `  database  `): FTS5 P@10 1.00, LIKE 0.90, semantic 0.90. Case and padding change nothing (AC-SEARCH-02, AC-SEARCH-06).
- Natural-language queries: LIKE and FTS5 return nothing; semantic search finds every relevant book (Q5 3/3 in the top 4, Q6 book 6 first).
- No-match query `zzznomatch`: empty in all three methods (semantic thanks to the 0.62 threshold).
- Latency (local Worker, HTTP boundary): LIKE about 19 ms, FTS5 about 20 ms, semantic about 900 ms (remote embedding + Vectorize). On 17 books FTS5 is not faster than LIKE.
- Query plans: LIKE `SCAN books` (leading `%` cannot use a B-tree index); FTS5 uses its virtual table index, then the books primary key.
- Prices and stock always come from D1, whatever the retrieval method.

## Limitations
- 17 books, one run, labels by one annotator (written before the run), semantic 3 trials per query.
