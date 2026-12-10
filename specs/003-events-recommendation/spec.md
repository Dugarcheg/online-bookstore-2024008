# Feature Specification: Asynchronous Order Events, Semantic Search and Grounded RAG

**Feature Branch**: `feature/003-events-recommendation`

**Created**: 2026-12-10

**Status**: Draft, implemented on branch `feature/003-events-recommendation` for review. Student approval of the Open Questions is recorded in Clarifications when given.

**Input**: Session 3 (React edition, 2026-12-03), Lab 3 Core B, Step 1-3/1-4: "Recoverable outbox publication, scheduled outbox drain, idempotent Queue consumption, processed_events, sales_daily, request-key-scoped order status, semantic search, D1 hydration, grounded RAG, rate limiting, React components. Preserve AC-EVT-01..05, AC-SEM-01..02, AC-RAG-01..03, AC-UI-06..07, AC-SEC-01."

**Depends on**: specs/002-purchase (approved; `order_events` outbox from migration 0003, purchase batch, AC-ORDER-01..09 unchanged), specs/001-catalog-search (AC-SEARCH-*, AC-UI-01..03 unchanged). Migrations 0001-0003 are applied and are not edited.

## User Scenarios & Testing

### User Story 1 - Asynchronous order processing (Priority: P1)

As a bookstore customer, I want to see the processing status of my order, so that I know whether post-purchase processing has completed.

**Independent Test**: local Worker with a fresh local D1 and a local Queue (`wrangler dev`); purchase, then call the consumer and the scheduled drain directly in tests; check `order_events`, `processed_events`, `sales_daily` with SQL.

**Acceptance Scenarios**:

1. **Given** a committed purchase, **When** the response is returned, **Then** the Worker publishes `{eventId}` for its `order.created` event after the commit (`ctx.waitUntil`) and sets `published_at` only after `send()` succeeded; a failed `send()` leaves `published_at` NULL and does not change the purchase response (AC-EVT-01, AC-EVT-03).
2. **Given** the same `eventId` is delivered twice, **Then** `processed_events` has one row for it, `sales_daily` increases by the order quantity once, and `processed_at` is set once (AC-EVT-02).
3. **Given** a consumer batch fails (for example a D1 error), **Then** none of the three writes is kept and the message is retried; a later delivery succeeds (AC-EVT-03).
4. **Given** `order.created` events with `published_at` NULL, **When** the scheduled handler runs, **Then** up to 50 of them (oldest first) are published and marked; **Given** no such events, **Then** nothing changes (AC-EVT-04).
5. **Given** an order, **When** `GET /api/orders/{id}/status` is called with header `X-Request-Key` equal to its request key, **Then** 200 `{"status":"pending"|"processed"}` with `Cache-Control: no-store`; with a missing or wrong key, or an unknown order, **Then** the same 404 `ORDER_NOT_FOUND` body (AC-EVT-05).
6. **Given** a receipt in the browser, **When** the customer clicks "Refresh Order Status", **Then** OrderEventStatus calls the real API with the original request key and shows pending, processed or unavailable (AC-UI-06).

### User Story 2 - Semantic search (Priority: P1)

As a customer, I want to search with a natural-language description, so that I find relevant books without knowing exact titles.

**Acceptance Scenarios**:

1. **Given** indexed books, **When** `GET /api/books/semantic?q=beginner books for learning databases`, **Then** 200 `{"books":[...]}` ranked by Vectorize score, each with `id, title, author, description, priceCents, stock, score` read from D1 (AC-SEM-01).
2. **Given** a vector match whose id is not a positive integer, has no D1 row, or scores below the threshold, **Then** it is excluded and the order of the remaining matches is preserved; price and stock always come from D1 (AC-SEM-02).
3. **Given** `q` is empty after trim or longer than 500 characters, **Then** 400 `INVALID_INPUT`; **Given** Workers AI or Vectorize fails, **Then** 503 `DEPENDENCY_UNAVAILABLE`.
4. **Given** the Semantic Search page, **When** the customer searches twice quickly, **Then** only the newest result is shown (AbortController) and loading, empty, error and result states are displayed (AC-UI-06).

### User Story 3 - Grounded AI recommendation (Priority: P2)

As a customer, I want AI book recommendations based on real bookstore data, so that I can choose suitable books.

**Acceptance Scenarios**:

1. **Given** a question, **When** `POST /api/recommendations {"question": "..."}`, **Then** the Worker retrieves books (User Story 2), asks the generation model for a JSON array `[{bookId, reason}]`, and returns only books whose IDs are in the retrieved set, without duplicates (AC-RAG-01).
2. **Given** recommended books, **Then** their price and stock are re-read from D1 after generation (AC-RAG-02); out-of-stock books are kept and shown as "Out of stock".
3. **Given** no retrieved book above the threshold, or malformed model output, or no valid ID, **Then** 200 `{"answer":"No relevant verified books found.","books":[]}` (AC-RAG-03).
4. **Given** the RecommendationPanel, **Then** cards show D1 title, author, price, stock, a "View Book" button that opens the existing BookDetail, and a clear message for 503 and 429 (AC-UI-07).

### User Story 4 - Protect AI endpoints (Priority: P1)

**Acceptance Scenarios**:

1. **Given** a client exceeded the AI rate limit, **When** it calls `GET /api/books/semantic` or `POST /api/recommendations`, **Then** 429 `RATE_LIMITED` and Workers AI is not called (AC-SEC-01).

### Edge Cases

- Consumer finishes before `published_at` is written: allowed; `processed_at` can be set while `published_at` is NULL, and a later drain may publish again (duplicate is harmless by AC-EVT-02).
- Invalid message body (`eventId` not a positive safe integer): logged by class only and retried; after max retries it goes to the DLQ.
- Event id that does not exist in D1: the inbox INSERT fails on the foreign key -> retry -> DLQ (no business effect).
- `WRITES_ENABLED !== "true"`: `scheduled()` does nothing, `queue()` calls `retryAll()`; GET status still works (read-only).
- Seed rows with old event types (`created`, `paid`) are never published or consumed.
- Vectorize upserts are eventually visible; indexing tests use bounded polling.

## Requirements

### Functional Requirements

- **FR-EVT-01**: Migration `0004_event_processing.sql` creates `processed_events(event_id INTEGER PRIMARY KEY REFERENCES order_events(id), processed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)` and `sales_daily(day TEXT NOT NULL, book_id INTEGER NOT NULL REFERENCES books(id), qty_sold INTEGER NOT NULL CHECK (qty_sold >= 0), PRIMARY KEY (day, book_id))`.
- **FR-EVT-02**: `src/services/outbox.ts` `publishOrderEvent(env, eventId)`: SELECT unpublished `order.created` -> `ORDER_QUEUE.send({eventId})` -> UPDATE `published_at` WHERE `published_at IS NULL`. Never mark before send.
- **FR-EVT-03**: After a 201 purchase, `src/routes/orders.ts` schedules lookup + publish with `ctx.waitUntil`; every error there is caught and logged by class name only; the HTTP response (201 or 200 replay) is unchanged. Replays (200) do not publish again (the drain covers them).
- **FR-EVT-04**: `drainOutbox(env)` publishes at most 50 unpublished `order.created` events ordered by id; one failure does not stop the others. `scheduled()` runs it every 5 minutes (`*/5 * * * *`) only when `WRITES_ENABLED === "true"`.
- **FR-EVT-05**: `src/queue/consumer.ts` `processOrderEvent(env, eventId)` runs one D1 batch: INSERT `processed_events`; UPSERT `sales_daily` (DATE(orders.created_at), book_id, quantity) `ON CONFLICT (day, book_id) DO UPDATE SET qty_sold = qty_sold + excluded.qty_sold`; UPDATE `order_events.processed_at` WHERE NULL. On error: if the event is already in `processed_events`, treat as a safe duplicate (ack); otherwise rethrow (retry).
- **FR-EVT-06**: Queue consumer config: `max_batch_size` 10, `max_retries` 3, dead letter queue `<queue>-dlq`. Messages contain only `{eventId}`. An event that is not an existing `order.created` event throws `UnknownEventError` (retry, then DLQ) and has no business effect.
- **FR-EVT-07**: `GET /api/orders/{id}/status` reads `X-Request-Key`; one parameterized JOIN of `orders` and `order_events` on `id` and `request_key`; 404 `ORDER_NOT_FOUND` for missing order, missing key or wrong key (identical body). The key is never logged or returned.
- **FR-SEM-01**: `src/services/embeddings.ts` `embedText()` uses `@cf/baai/bge-small-en-v1.5` and rejects any vector that is not 384 finite numbers.
- **FR-SEM-02**: Book text for indexing = `title. author. description`. Vector id = `String(books.id)`. Indexing (`src/services/index-books.ts`) runs only through a dev-only route `POST /api/dev/reindex`, enabled only when `WRITES_ENABLED === "true"` and `DEV_ROUTES === "true"` (set in `.dev.vars` only; the committed config has `DEV_ROUTES: "false"`). Otherwise 404 (or 403 from the global write guard).
- **FR-SEM-03**: `src/services/retrieval.ts` `retrieveBooks(q, minScore)`: embed -> `VECTORIZE.query(topK 10)` -> drop score < threshold, non-`^[1-9]\d*$` ids, missing D1 rows -> keep Vectorize order. Threshold: `SEMANTIC_MIN_SCORE` var = 0.62, calibrated 2026-12-10 on the dev index (bge-small-en-v1.5, 17 seed books): results of the four database queries scored 0.616-0.827, the off-topic query "Books about financial reporting" scored at most 0.601. Data: docs/search-evaluation.md, evidence/sql/2026-12-10-session3-search-compare.txt.
- **FR-SEM-04**: `GET /api/books/semantic?q=` is matched before `/api/books/{id}`; `q` trimmed, 1-500 characters.
- **FR-RAG-01**: `src/services/recommendation.ts` uses the generation model from the `GENERATION_MODEL` var: `@cf/meta/llama-3.3-70b-instruct-fp8-fast`. The PDF example `@cf/meta/llama-3.1-8b-instruct` is not listed by `wrangler ai models` on 2026-12-10, so it was replaced, system prompt treats question and descriptions as untrusted data, `max_tokens` 500. Output parsed as JSON; anything else = `[]`.
- **FR-RAG-02**: Validation keeps items with safe-integer `bookId` in the retrieved set, non-empty `reason` ≤ 500 characters, first occurrence only. The response shows server text plus verified D1 cards; AI reasons are not shown in this version.
- **FR-RAG-03**: `POST /api/recommendations` body `{question}`; 1-500 characters after trim; otherwise 400. AI or Vectorize failure -> 503. The global write guard keeps exempting this route (it does not write).
- **FR-SEC-01**: Workers Rate Limiting binding `AI_LIMITER` (proposed: 10 requests per 60 s per `CF-Connecting-IP`) checked before both AI routes; on failure 429 `RATE_LIMITED` before any AI call. Binding syntax verified against installed Wrangler before T312.
- **FR-TEST-01**: AI and Vectorize are reached through small adapters so that unit/integration tests inject fakes; the integration runner never uses remote AI, Vectorize or Queue. Real AI/Vectorize checks are a separate, manually run step with small data.
- **FR-UI-08**: New React components `OrderEventStatus`, `SemanticSearch`, `RecommendationPanel` (and `ExtensionPanel` from spec 004); App gets page navigation Catalog / Semantic Search / AI Recommendation / Courses. OrderEventStatus receives the original purchase request key from PurchaseForm (not a new key).
- **FR-ERR-01**: `ErrorCode` (src/http.ts and client/api.ts) adds `ORDER_NOT_FOUND`.

### Key Entities

- **processed_events** (inbox): one row per consumed event; PK prevents double effect.
- **sales_daily** (materialized read model): derived, rebuildable from `orders` + `order_items`; not a source of truth.
- **Vector record**: id = book id, 384 values; derived from D1, two indexes (dev for local D1, demo for remote D1).

## Success Criteria

- **SC-EVT-01**: After all events are consumed, `SELECT * FROM sales_daily` equals the GROUP BY of `orders` JOIN `order_items` for `order.created` events (test + SQL evidence).
- **SC-EVT-02**: Duplicate delivery test: processed count 1, sales total = quantity.
- **SC-SEM-01**: Fake-Vectorize test `[2, 999, 1, "invalid"]` returns `[2, 1]`.
- **SC-RAG-01**: RAG-T01..T09 pass with fake adapters; one real request per demo question is recorded as evidence.
- **SC-ALL**: all Session 1 and Session 2 tests still pass.

## Assumptions

- Remote resources (Queue, DLQ, two Vectorize indexes) are created only after student approval; names in Open Questions.
- No deploy and no remote D1 migrations in this feature unless approved separately.
- IP rate limiting does not replace authentication; request-key order status is a limited, educational access control.

## Open Questions (for approval)

1. Resource names: `bookstore-2024008-order-events`, `bookstore-2024008-order-events-dlq`, `bookstore-2024008-books-dev`, `bookstore-2024008-books-demo`? (Old `bookstore-orders`, `bookstore-orders-dlq`, `w12-rag-vectors` are not touched.)
2. Drain batch 50, retries 3, DLQ: OK?
3. Rate limit 10 requests / 60 s per IP: OK?
4. Out-of-stock books in recommendations: keep and label (proposed) or exclude?
5. Show AI reasons on cards (labelled "AI suggestion") or only server text (proposed, as in the PDF base example)?
6. Dev reindex route guarded by `DEV_ROUTES` + `WRITES_ENABLED` (proposed) or a separate script?
