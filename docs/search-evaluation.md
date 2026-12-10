# Search Evaluation

Session 4 (Lab 4, Step 3), 2026-12-10. Compares SQL LIKE, SQLite FTS5 and Vectorize semantic search on the same dataset and query set.

## Setup

| Item | Value |
|---|---|
| Dataset | `sql/seed.sql`, 17 books (ids 1-17), local `bookstore-db` on the student machine; the same 17 IDs are in the Vectorize dev index (Session 3 reindex) |
| Environment | `npx wrangler@4.172.1 dev --test-scheduled`, local D1, real Workers AI `@cf/baai/bge-small-en-v1.5` (384 dims), Vectorize `bookstore-2024008-books-dev`, `SEMANTIC_MIN_SCORE` 0.62 |
| Code | branch `sprint-3-verify-release`, commit `366cad1` |
| Harness | `scripts/search-eval/run.mjs` calls the existing endpoints only: `/api/books/search?mode=like`, `/api/books/search?mode=fts`, `/api/books/semantic` |
| Query set and labels | `scripts/search-eval/queries.json`: 7 fixed queries, relevant IDs written before the Session 4 run (drafted by Claude from titles and descriptions, reviewed by the student before running). Caveat: Session 3 semantic results for "database" were already known. |
| Measurement boundary | One HTTP request from the harness to the local Worker until the JSON body is read (includes D1; for semantic also the embedding call and Vectorize query). Same boundary for all three methods. |
| Trials | LIKE and FTS5: 6 per query; semantic: 3 per query, 6.5 s apart (AI rate limit 10 per 60 s). Trial 1 is reported as "first", the median of the other trials as "warm". |
| Evidence | `evidence/sql/2026-12-10-session4-search-eval.txt` (table), `-search-eval.json` (every latency), `-query-plans.txt` |

## Results (student run 2026-12-10 03:50 UTC)

Precision@K = relevant results in the top K / K. Ranks missing from a short result list count as not relevant, so the denominator is always K. When a query has fewer relevant books than K, the best possible P@K is below 1 (Q1 and Q6 have one relevant book: best P@3 = 0.33, P@5 = 0.20, P@10 = 0.10).

| Query | Type | Relevant IDs | Method | Result IDs (rank order) | Found | P@3 | P@5 | P@10 |
|---|---|---|---|---|---|---|---|---|
| Q1 `Relational Database Design` | Exact title | 3 | LIKE | 3 | 1/1 | 0.33 | 0.20 | 0.10 |
| | | | FTS5 | 3 | 1/1 | 0.33 | 0.20 | 0.10 |
| | | | Semantic | 3, 1, 12, 4, 11, 8, 6, 5, 9, 10 | 1/1 | 0.33 | 0.20 | 0.10 |
| Q2 `database` | Keyword | 1-10, 12, 13 | LIKE | 2, 1, 10, 12, 6, 4, 5, 9, 8, 11 | 9/12 | 1.00 | 1.00 | 0.90 |
| | | | FTS5 | 12, 1, 2, 3, 4, 5, 9, 6, 7, 8 | 10/12 | 1.00 | 1.00 | 1.00 |
| | | | Semantic | 1, 12, 11, 2, 4, 3, 7, 8, 9, 10 | 9/12 | 0.67 | 0.80 | 0.90 |
| Q3 `DATABASE` | Case | same as Q2 | all three | identical to Q2 for each method | | | | |
| Q4 `  database  ` | Whitespace | same as Q2 | all three | identical to Q2 for each method | | | | |
| Q5 `How to learn database design` | Natural language | 1, 3, 7 | LIKE | none | 0/3 | 0 | 0 | 0 |
| | | | FTS5 | none | 0/3 | 0 | 0 | 0 |
| | | | Semantic | 1, 12, 3, 7, 4, 10, 6, 11, 5, 2 | 3/3 | 0.67 | 0.60 | 0.30 |
| Q6 `keeping data safe from attackers` | Natural language | 6 | LIKE | none | 0/1 | 0 | 0 | 0 |
| | | | FTS5 | none | 0/1 | 0 | 0 | 0 |
| | | | Semantic | 6, 10, 11, 5, 12 | 1/1 | 0.33 | 0.20 | 0.10 |
| Q7 `zzznomatch` | No match | none | all three | empty list (HTTP 200) | n/a | | | |

No-match check (Q7): all three methods returned an empty list, so no irrelevant book was shown. For semantic search this depends on the calibrated threshold 0.62 (Session 3).

Results were identical across all trials of each query and method (column "Stable" in the evidence file).

## Latency (same run)

| Method | Median of per-query warm medians | Median of first calls | Range of per-query warm medians |
|---|---|---|---|
| SQL LIKE | 18.8 ms | 18.6 ms | 16.8-23.1 ms |
| FTS5 | 19.5 ms | 21.0 ms | 16.6-24.1 ms |
| Vectorize + Workers AI | 899.2 ms | 830.7 ms | 683.1-1137.8 ms |

- Cold vs warm: the only clear cold effect is the very first request of the run (LIKE Q1: 167.3 ms first, 22.5 ms warm). After that the first call of each query is no slower than the warm calls. A true cold start of a deployed Worker was not measured.
- On 17 books FTS5 is not faster than LIKE: both are about 19 ms, and this time is mostly the local Worker and HTTP, not the SQL itself (D1 reported `duration` 0-1 ms for the query plans).
- Semantic search is about 45 times slower because each request makes a remote embedding call and a remote Vectorize query from the local machine (Irkutsk to Cloudflare) before the D1 hydration.

## Query plans (local D1, `EXPLAIN QUERY PLAN`)

| Method | Plan | Meaning |
|---|---|---|
| LIKE `title LIKE '%database%' OR author LIKE '%database%'` | `SCAN books`, `USE TEMP B-TREE FOR ORDER BY` | Full table scan: a pattern that starts with `%` cannot use a B-tree index (and there is no index on title or author). Cost grows linearly with the number of books. |
| FTS5 `books_fts MATCH '"database"'` + `JOIN books` | `SCAN books_fts VIRTUAL TABLE INDEX 0:M2`, `SEARCH b USING INTEGER PRIMARY KEY (rowid=?)`, `USE TEMP B-TREE FOR ORDER BY` | The token is looked up in the FTS5 inverted index; each hit reads its book row by primary key. Cost grows with the number of matches, not the catalog size. |

## Analysis

- Different semantics, not "right vs wrong": LIKE matches a substring of title or author, FTS5 matches whole tokens of title or author (all tokens must be present), semantic search ranks by embedding similarity of title, author and description.
- Keyword queries (Q2-Q4): FTS5 had the best precision (P@10 1.00). LIKE returned book 11 only because its author is "Database Research Group", and it cut the list at 10 by title order, so books 3 and 13 were missing. Semantic search also ranked book 11 third (author text is part of the embedded text). Case and surrounding spaces changed nothing in any method (CHG-001 trim, SQLite LIKE case-insensitive for ASCII, FTS5 unicode61 tokenizer).
- Exact title (Q1): all three put book 3 first; semantic search also returns 9 other database books above the threshold, which lowers nothing in P@K here but adds noise to the list.
- Natural language (Q5, Q6): only semantic search works. LIKE needs the whole phrase as a substring; FTS5 needs every word ("how", "to", "learn"...) in title or author.
- Speed vs relevance: LIKE and FTS5 are about 19 ms but return nothing for questions; semantic search costs about 0.9 s and AI calls (rate limited) but finds the relevant books. This matches the course point that a fast search is not necessarily a good search.
- Correctness of displayed data does not depend on the method: all three return price and stock from D1 (semantic results are hydrated from D1 after Vectorize returns IDs).

## Limitations

- 17 books: too small to show the LIKE vs FTS5 speed difference; the query plans show how they would scale.
- One run, on one laptop, local Worker; network latency to Workers AI and Vectorize dominates semantic timings. Remote (deployed) latency is in the deployment report only as smoke results, not as a benchmark.
- Relevance labels are single-annotator judgments (book 9 for Q5 and book 11 for "database" are borderline and were labeled not relevant before the run).
- Semantic trials are 3 per query (AI cost and rate limit), LIKE and FTS5 6 per query.

## Session 3 comparison and threshold calibration

Kept from Session 3: evidence/sql/2026-12-10-session3-search-compare.txt (threshold 0.5) and -threshold-062.txt (threshold 0.62). With 0.5 the off-topic query "Books about financial reporting" returned 7 books (max score 0.601); with 0.62 it returns `[]`, which is why `SEMANTIC_MIN_SCORE` is 0.62 (spec 003 FR-SEM-03).
