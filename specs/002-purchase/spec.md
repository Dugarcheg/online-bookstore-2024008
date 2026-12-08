# Feature Specification: Atomic Book Purchase and Full-Text Search

**Feature Branch**: `feature/002-purchase`

**Created**: 2026-12-08

**Status**: Approved by the student 2026-12-08 (including CHG-004 and the proposed clarifications)

**Input**: Session 2 (React edition, 2026-12-01), Lab 2 Core A, Step 3.2: "Full-text search using FTS5. Atomic purchase using Cloudflare D1 batch. Stock integrity using CHECK constraints. Concurrent purchase protection. Idempotency using a unique request key. Transactional outbox. React PurchaseForm and OrderReceipt. Local write guard. Structured API error responses. Include AC-ORDER-01..09 and AC-UI-04..05. Preserve all approved search requirements from Session 1."

**Depends on**: specs/001-catalog-search (approved; AC-SEARCH-01..06 and AC-UI-01..03 stay unchanged except where CHG-004 says so), migrations/0001_initial.sql (applied, must not be edited).

## User Scenarios & Testing

### User Story 1 - Purchase a book atomically (Priority: P1)

As a bookstore customer, I want to purchase a selected book, so that I can receive an accurate order receipt without creating duplicate orders or invalid inventory.

**Independent Test**: POST /api/orders against the local Worker with a fresh local D1 fixture, then check `books`, `orders`, `order_items` and `order_events` with SQL.

**Acceptance Scenarios**:

1. **Given** a book with stock 5, **When** customer 1 buys qty 1, **Then** HTTP 201, stock becomes 4, and exactly one `orders` row and one `order_items` row exist for the request key (AC-ORDER-01).
2. **Given** a book with stock 0, **When** a customer buys qty 1, **Then** HTTP 409 `INSUFFICIENT_STOCK` and no order is created (AC-ORDER-02).
3. **Given** a book with stock 1, **When** two customers with different request keys buy qty 1 at the same time, **Then** exactly one gets 201 and the other gets 409 `INSUFFICIENT_STOCK`; final stock is 0 with one order, one item, one event (AC-ORDER-03).
4. **Given** a committed order, **When** the same request key is sent again with the same payload, **Then** HTTP 200 with the same receipt and no second stock decrease; **When** the same key is sent with a different customer, book or qty, **Then** HTTP 409 `IDEMPOTENCY_CONFLICT` (AC-ORDER-04).
5. **Given** any successful order, **Then** exactly one `order_events` row with `event_type = 'order.created'`, `published_at` NULL and `processed_at` NULL exists for it (AC-ORDER-05).
6. **Given** any rejected purchase (409, 404, 400, 403 or a failed batch), **Then** no `orders`, `order_items` or `order_events` row exists for its request key and stock is unchanged (AC-ORDER-06).
7. **Given** an unknown customer, an unknown book, or qty 0, -1, 1.5, a string, or a missing field, **Then** the request is rejected (400 `INVALID_INPUT`, 404 `CUSTOMER_NOT_FOUND`, 404 `BOOK_NOT_FOUND`) without database mutation (AC-ORDER-07).
8. **Given** `WRITES_ENABLED` is not exactly `"true"`, **When** POST /api/orders is called, **Then** HTTP 403 `WRITES_DISABLED` and no mutation (AC-ORDER-08).
9. **Given** any non-2xx response of the API, **Then** the body is `{"error": {"code": "<CODE>", "message": "<text>"}}` and contains no SQL, stack trace or request key (AC-ORDER-09).

### User Story 2 - Full-text search (Priority: P2)

As a customer, I want to choose full-text search, so that word matches are ranked by relevance, while the approved substring search keeps working.

**Acceptance Scenarios**:

1. **Given** the seeded catalog, **When** the customer calls `GET /api/books/search?q=database&mode=fts`, **Then** at most 10 matching books are returned, ordered by `bm25(books_fts)` then id, with price and stock read from `books` (AC-FTS-01).
2. **Given** a book inserted, renamed or deleted after the FTS5 migration, **Then** the FTS5 index follows it (insert: found; rename: old word not found, new word found; delete: not found); books that existed before the migration are found (backfill) (AC-FTS-02).
3. **Given** `mode` is missing or `like`, **Then** the behavior of AC-SEARCH-01..06 is unchanged (AC-FTS-03).
4. **Given** `mode` is any other value, or `q` is longer than 100 characters after trimming, or `mode=like` and `q` is longer than 48 UTF-8 bytes, **Then** HTTP 400 `INVALID_INPUT` instead of HTTP 500 (AC-FTS-04, CHG-004).
5. **Given** `mode=fts` and `q` contains no letters or digits (for example `"*"`), **Then** HTTP 200 with an empty list (AC-FTS-05).

### User Story 3 - Purchase in the browser (Priority: P1)

As a customer, I want to buy a book from its detail panel and see a real receipt.

**Acceptance Scenarios**:

1. **Given** the detail panel of a book in stock, **When** the customer chooses a quantity and clicks "Buy Now", **Then** the page sends one POST /api/orders, shows the receipt returned by the Worker (order ID, book ID, qty, unit price, total) and then shows the stock re-read from the API (AC-UI-04).
2. **Given** a purchase error, **Then** the page shows: a stock message and re-reads stock for `INSUFFICIENT_STOCK`; a distinct conflict message and requires a new purchase for `IDEMPOTENCY_CONFLICT`; the server message for `INVALID_INPUT`, `WRITES_DISABLED`, `BOOK_NOT_FOUND`, `CUSTOMER_NOT_FOUND`; and for a network error or HTTP 5xx keeps the same request key and payload and offers "Retry Same Purchase" (AC-UI-05).
3. **Given** the page offers a search mode selector ("SQL Search" / "Full-Text Search"), **When** the customer picks Full-Text Search, **Then** the request carries `mode=fts` and the list shows the Worker's FTS5 results (part of AC-FTS-01, UI test).

### Edge Cases

- Request key reused while the first request is still running: the UNIQUE constraint lets only one batch commit; the other gets 200 replay or 409 conflict after diagnosis.
- Stock is replenished between a failed batch and the diagnostic SELECT: the Worker may answer 500 instead of 409 (accepted limitation, see Assumptions).
- Page reload while a purchase is uncertain: the request key is lost (accepted limitation, Session 2 Step 7.8 F).
- qty larger than stock: 409 `INSUFFICIENT_STOCK` (CHECK fails), not 400.

## Requirements

### Functional Requirements

- **FR-ORDER-01**: POST /api/orders accepts JSON `{customerId, bookId, qty, requestKey}`. `customerId`, `bookId`, `qty` are positive safe integers (JSON numbers, not strings). `requestKey` is a string of 1-128 characters without leading or trailing whitespace. Anything else is 400 `INVALID_INPUT`. Unknown fields are ignored.
- **FR-ORDER-02**: The write guard runs before JSON parsing: if `WRITES_ENABLED !== "true"`, return 403 `WRITES_DISABLED`. The committed `wrangler.jsonc` keeps `"false"`; local development uses `.dev.vars` (never committed).
- **FR-ORDER-03**: The browser never sends a price. The unit price is read from `books.price_cents` inside the same D1 batch and stored in `order_items.unit_price_cents`; `orders.total_cents = qty * unit price`.
- **FR-ORDER-04**: One D1 `batch()` performs, in order: INSERT `orders` (status `'paid'`, simulated payment), UPDATE `books` stock, INSERT `order_items`, INSERT `order_events` (`'order.created'`). Any failure rolls back all four.
- **FR-ORDER-05**: Stock can never become negative: `CHECK (stock >= 0)` (already in 0001) makes the UPDATE fail, which rolls back the batch.
- **FR-ORDER-06**: `orders.request_key` is UNIQUE (already in 0001). A known key with the same customer, book and qty returns 200 and the stored receipt (historical unit price); with a different payload, 409 `IDEMPOTENCY_CONFLICT`.
- **FR-ORDER-07**: After a failed batch the Worker diagnoses in this order: committed order with the key (replay/conflict), book missing (404 `BOOK_NOT_FOUND`), customer missing (404 `CUSTOMER_NOT_FOUND`), stock < qty (409 `INSUFFICIENT_STOCK`, message "Only N copies available."), otherwise 500 `INTERNAL_ERROR`.
- **FR-ORDER-08**: Receipt body: `{orderId, bookId, qty, unitPriceCents, totalCents}`; 201 for a new order, 200 for a replay.
- **FR-ORDER-09**: Every non-2xx API response, including unknown routes (404 `NOT_FOUND`) and unexpected errors (500 `INTERNAL_ERROR`), uses the error envelope from `src/http.ts`. Logs contain only the error class name, never SQL, request keys or customer data.
- **FR-ORDER-10**: One order contains exactly one book (one `order_items` row). Customers are the synthetic rows in `customers`; the UI uses customer 1.
- **FR-FTS-01**: Migration `0002_fts.sql` creates the external-content FTS5 table `books_fts(title, author)` with `content='books'`, `content_rowid='id'`, the triggers `books_fts_ai`, `books_fts_ad`, `books_fts_au` (AFTER UPDATE OF id, title, author) and a `'rebuild'` backfill. `books` stays the source of truth.
- **FR-FTS-02**: `GET /api/books/search` accepts `mode=like|fts`, default `like`. `like` is the unchanged Session 1 query. `fts` builds a safe MATCH expression: tokens = runs of Unicode letters/digits, each quoted, joined with AND (no user FTS5 syntax is interpreted). Response shape is the same array of book summaries as `like`.
- **FR-FTS-03**: For both modes, `q` is trimmed (FR-SEARCH-06); empty → 400, longer than 100 characters → 400 (CHG-004). Unknown `mode` → 400. For `mode=like`, `q` longer than 48 UTF-8 bytes → 400, because D1 rejects LIKE patterns over 50 bytes and the pattern is `%q%` (found 2026-12-08: a 49-character query returned HTTP 500).
- **FR-DB-01**: Migration `0003_outbox.sql` rebuilds `order_events` (no table references it) to: allow `event_type = 'order.created'` (old values kept so existing rows stay valid), add `published_at TEXT NULL`, `processed_at TEXT NULL`, and `UNIQUE (order_id, event_type)`. Existing rows are copied unchanged.
- **FR-DB-02**: Migration `0003_outbox.sql` adds integer-type triggers that abort INSERT/UPDATE when `typeof()` is not `'integer'` for `books.stock`, `books.price_cents`, `order_items.quantity`, `order_items.unit_price_cents`, `orders.total_cents` (Session 2 Step 4.1: INTEGER affinity alone accepts 1.5).
- **FR-UI-04**: `client/components/PurchaseForm.tsx` keeps qty, busy, error, receipt and an unresolved flag; creates one `crypto.randomUUID()` key per purchase intent in a `useRef`; reuses the same payload on retry; disables the quantity and navigation (search, catalog, other books, closing details) while a purchase is unresolved.
- **FR-UI-05**: `client/components/OrderReceipt.tsx` shows only values from the Worker receipt.
- **FR-UI-06**: After a receipt or `INSUFFICIENT_STOCK`, the UI re-reads the selected book (`GET /api/books/{id}`) and the current list (catalog or the active search), so the shown stock comes from D1.
- **FR-UI-07**: `client/components/KeywordSearch.tsx` gets a "Search mode" select (`SQL Search` = like, `Full-Text Search` = fts) and passes the mode to `searchBooks()`.

### Key Entities

- **Order**: one purchase by one customer; `request_key` UNIQUE; `total_cents`, `status = 'paid'`.
- **OrderItem**: the single book of an order, with purchase-time `unit_price_cents`.
- **OrderEvent (outbox)**: `order.created` row written in the same batch; `published_at`/`processed_at` stay NULL until Session 3.
- **books_fts**: derived FTS5 index over `books.title` and `books.author`.

## Success Criteria

- **SC-001**: 20 of 20 independent concurrency trials (stock 1, two buyers) end with statuses [201, 409], stock 0 and 1 order / 1 item / 1 event.
- **SC-002**: Negative controls run 20 trials each and report the real counts: A (no CHECK, no batch) shows at least one oversell; B (CHECK, no batch) shows no negative stock; C (CHECK + batch) shows no oversell and no partial rows.
- **SC-003**: The receipt in the browser equals the SQL JOIN of orders, order_items, books and order_events for that order.
- **SC-004**: All Session 1 tests still pass.

## Assumptions

- Local D1 only (`--local`); no remote migrations or deployment in this feature.
- Payments are simulated; no real customer data.
- Queues, Durable Objects, persistent recovery of an unresolved purchase after page reload: out of scope.
- Accepted limitation: the diagnostic SELECT after a failed batch reads stock at diagnosis time; if stock is replenished in between, a rare 500 can replace 409.
- Accepted limitation: `wrangler d1 export` has restrictions for databases with FTS5 virtual tables; backup strategy is documented in data-model.md (Time Travel for remote; FTS5 index can always be rebuilt with `INSERT INTO books_fts(books_fts) VALUES('rebuild')`).
- The default FTS5 tokenizer (unicode61) matches whole tokens: `base` does not find "Database" in fts mode, but does in like mode. This is why fts is an optional mode and like stays the default.

## Clarifications

### Session 2026-12-08 (from Session 2 Step 3.5 and schema review)

- Q: Can one order contain several book types? → A: No, one book per order.
- Q: Allowed quantities? → A: Positive safe integers; above stock → 409.
- Q: Does the browser send the price? → A: No, D1 price at purchase time.
- Q: Real payments or accounts? → A: No; simulated, synthetic customers.
- Q: Same key, different quantity? → A: 409 `IDEMPOTENCY_CONFLICT`.
- Q: Queues or Durable Objects now? → A: No (Session 3 / optional).
- Q: `0001_initial.sql` does not allow `'order.created'` and has no `published_at`, `processed_at`, `UNIQUE(order_id, event_type)`. → A: new migration 0003 rebuilds `order_events`; 0001 is not edited.
- Q: `orders.total_cents` and `status` are NOT NULL without defaults. → A: the batch inserts `total_cents = qty * price` from D1 and `status = 'paid'`; no schema change.
- Q: Strict integers? → A: Worker validation plus `typeof()` triggers in 0003 instead of a STRICT rebuild of `books`.
- Q: Punctuation-only fts query? → A: 200 with an empty list.
- Q: Query length limit? → A: 100 characters for both modes, matching the existing UI `maxLength`; additionally 48 UTF-8 bytes for LIKE (D1 limit, CHG-004).
