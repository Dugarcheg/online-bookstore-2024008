# Search Evaluation

Use at least five fixed queries and predefine expected IDs; compare LIKE, FTS5 and vector results. Repeat timing (e.g. five trials), distinguish cold/warm, report median and precision@k when applicable.

## Session 3 comparison (2026-12-10, local D1 + real Workers AI `@cf/baai/bge-small-en-v1.5` + Vectorize `bookstore-2024008-books-dev`, 17 seed books)

Source: evidence/sql/2026-12-10-session3-search-compare.txt (student run, commit 0b939d7, threshold off at that time: `SEMANTIC_MIN_SCORE` 0.5). Timing and precision@k: Not run (Session 4).

| Query | LIKE IDs | FTS5 IDs | Semantic IDs (score) |
|---|---|---|---|
| database | 2, 1, 10, 12, 6, 4, 5, 9, 8, 11 | 12, 1, 2, 3, 4, 5, 9, 6, 7, 8 | 1 (0.774), 12, 11, 2, 4, 3, 7, 8, 9, 10 (0.661) |
| SQL | 8, 7 | 7 | 7 (0.734), 12, 1, 11, 6, 2, 4, 3, 10, 8 (0.637) |
| beginner books for learning databases | none | none | 1 (0.827), 12, 3, 4, 9, 7, 11, 13, 16, 10 (0.658) |
| How to organize data | none | none | 1 (0.698), 12, 11, 7, 13, 16, 5, 9, 8, 3 (0.616) |
| Books about financial reporting | none | none | 13 (0.601), 1, 4, 12, 2, 16, 3 (0.505) |

Observations:
- LIKE and FTS5 find nothing for natural-language queries without matching words; semantic search returns database books ranked by meaning.
- The catalog has no finance books, yet with threshold 0.5 the off-topic query returned 7 books (max 0.601). Scores of this small model are compressed (0.5-0.83), so a threshold must be calibrated on real data.
- Decision (spec 003 FR-SEM-03): `SEMANTIC_MIN_SCORE` = 0.62. It removes every result of the off-topic query (max 0.601) and keeps every result of the first three queries; for "How to organize data" it drops book 3 (0.616). Re-run at 40b4001 with 0.62 (evidence/sql/2026-12-10-session3-threshold-062.txt): the beginner query kept all 10 results (0.658-0.827), the financial query returned `[]`, and RAG for "Which book explains financial reporting?" returned the explicit no-match answer.
- Noise remains: "Algorithms Illustrated" (16) scores 0.668 for "beginner books for learning databases". Precision@k is a Session 4 task.
- RAG ("Which book should I read first to learn SQL?") returned books 7 and 1 with D1 price and stock (7: $29.00, stock 17; 1: $35.00, stock 12); generation model `@cf/meta/llama-3.3-70b-instruct-fp8-fast`.
