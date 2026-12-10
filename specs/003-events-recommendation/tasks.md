# Tasks: 003-events-recommendation (Session 3, Core B)

Status legend: [x] implemented and covered by an automated test that was run; [ ] not done. "Not run" = no evidence yet.

- [x] T301 Queue, DLQ, Workers AI, Vectorize, rate limit and cron bindings in `wrangler.jsonc`; `npm run generate-types`
- [x] T302 `migrations/0004_event_processing.sql` (processed_events, sales_daily)
- [x] T303 Recoverable outbox publisher + post-commit publication + `drainOutbox` + `scheduled()` (`src/services/outbox.ts`, `src/routes/orders.ts`, `src/index.ts`)
- [x] T304 Idempotent consumer + `queue()` (`src/queue/consumer.ts`)
- [x] T305 `GET /api/orders/:id/status` + `OrderEventStatus` (PurchaseForm passes the original key)
- [x] T306 Embedding adapter (`src/services/ai.ts`, 384-dimension check)
- [x] T307 Vector indexing (`src/services/index-books.ts`, dev-only `POST /api/dev/reindex`)
- [x] T308 Semantic search API with D1 hydration (`src/services/retrieval.ts`, `src/routes/semantic.ts`)
- [x] T309 `SemanticSearch` component (AbortController)
- [x] T310 Grounded RAG API (`src/services/recommendation.ts`, `src/routes/recommend.ts`)
- [x] T311 `RecommendationPanel`
- [x] T312 AI rate limiting (`src/routes/ai-guard.ts`, `AI_LIMITER` 10/60 s)
- [x] T313 Individual extension (spec 004: migration 0005, `sql/seed-extension.sql`, `src/routes/courses.ts`, `ExtensionPanel`)
- [x] T314 Automated tests: unit (fake AI/Vectorize), integration (real local D1: events, order status, courses, AI routes), UI
- [ ] T315 Wiki and evidence: real local queue run, cron `/__scheduled`, real AI/Vectorize queries, browser screenshots (Not run)
- [x] T316 Calibrate `SEMANTIC_MIN_SCORE` with real scores: 0.62 (docs/search-evaluation.md)
- [x] T317 Step 7: instructor-seeded fault exercise (`category_id`) and CHG-006 for AC-EXT-06 (approval pending)
