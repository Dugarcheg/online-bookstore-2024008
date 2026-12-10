# Semantic Search and D1 hydration

Sources: specs/003-events-recommendation (AC-SEM-01, AC-SEM-02, FR-SEM-01..04), src/services/ai.ts, src/services/retrieval.ts, src/routes/semantic.ts, docs/search-evaluation.md, evidence/sql/2026-12-10-session3-search-compare.txt.

## Design
- Embedding `@cf/baai/bge-small-en-v1.5`, 384 dimensions (checked in code); Vectorize index `bookstore-2024008-books-dev` (cosine) pairs with the local D1; `-demo` is for the remote D1.
- Indexed text: `title. author. description`; vector id = book id. Indexing only through `POST /api/dev/reindex` (DEV_ROUTES and WRITES_ENABLED "true").
- Query: embed → topK 10 → drop score < `SEMANTIC_MIN_SCORE` (0.62), invalid IDs, IDs missing in D1 → keep Vectorize order. Price and stock always come from D1.
- Rate limit `AI_LIMITER` 10 requests / 60 s per IP before any AI call (AC-SEC-01).

## Verified
- Unit tests with fake AI/Vectorize: ranking `[2, 999, 1, "invalid"]` → `[2, 1]`; threshold; current D1 price (student run 2026-12-10, unit 24/24).
- Real services (2026-12-10): reindex returned 17; Vectorize showed vectorCount 17 about 1-2 minutes later (upserts are asynchronous: the first queries returned nothing). Five comparison queries: see docs/search-evaluation.md.
- Re-run with 0.62 (40b4001): off-topic query → `[]`; 12 quick requests → 7 × 200, then 429 (AC-SEC-01, evidence/sql/2026-12-10-session3-threshold-062.txt).
- Lesson: scores of the small model are compressed (off-topic max 0.601, relevant up to 0.827), so the PDF example threshold 0.5 let unrelated queries through.

## Not verified
- Demo index (`-demo`) is created but not filled; no deploy.

Related: [[grounded-rag]], [[fts5-search]].
