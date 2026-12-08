# Design Decisions

## Data model: six common tables

Source: raw/2026-12-07-spec-001-catalog-search.md (requirements), specs/001-catalog-search/data-model.md, migrations/0001_initial.sql.

- Tables: `categories`, `books`, `customers`, `orders`, `order_items`, `order_events`.
- Money is stored as integer cents: `books.price_cents`, `orders.total_cents`, `order_items.unit_price_cents`, each with `CHECK (... >= 0)`.
- `books.stock INTEGER NOT NULL CHECK (stock >= 0)`: the database itself refuses negative stock (Constitution Principle I, V).
- `orders.request_key TEXT NOT NULL UNIQUE`: idempotency key, so the same purchase request cannot create two orders (Principle V). Not exercised by any endpoint yet: Not verified by a test.
- Orders and books are M:N through `order_items`, with `UNIQUE (order_id, book_id)`.
- `customers.email UNIQUE`; `order_events.event_type` limited by CHECK.
- Migration applied locally: raw/2026-12-07-migration-0001-local.txt shows `0001_initial.sql` with status ✅ and "11 commands executed successfully".

### 3NF and one deliberate exception

- Each table's non-key attributes depend only on its key (data-model.md, "3NF rationale").
- Exception: `orders.total_cents` can be computed from `order_items`. It is stored on purpose as the amount at purchase time. This is a documented denormalization, not 3NF.

## Catalog and search API

Source: raw/2026-12-07-spec-001-catalog-search.md, src/routes/books.ts, src/db/queries.ts.

- Endpoints: `GET /api/books`, `GET /api/books/:id`, `GET /api/books/search?q=`, `GET /api/categories`.
- Search: parameterized `title LIKE ? OR author LIKE ?` (Principle IV), case-insensitive, at most 10 results (FR-005).
- Order: `ORDER BY title COLLATE NOCASE, id` so tests get a deterministic order (FR-011, clarification 2026-12-06).
- No duplicates: one query over one table with OR returns each book once (FR-012).
- `/api/books/search` is routed before `/api/books/:id`; a non-numeric id returns 400, a missing book returns 404.
- Errors are JSON `{error, message}` as in specs/001-catalog-search/contracts/openapi.yaml.

## CHG-001: trim the search query

Source: docs/changes.md, raw/2026-12-07-spec-001-catalog-search.md (FR-SEARCH-06, AC-SEARCH-06).

- Before: the 2026-12-06 clarification said `q` is used as-is. `q="  database  "` therefore searched for `%  database  %` and returned `[]` (raw/2026-12-07-curl-catalog-search.txt, last request).
- After: `q` is trimmed before validation and search. A whitespace-only `q` is now empty and returns 400; this supersedes clarification Q1 for that case.
- Order of work: changes.md and spec first, then a failing test, then the code change.

## Extension draft: University Textbook Store

Source: raw/proposal.md, raw/2026-12-07-spec-004-draft.md.

- New tables `courses` (`UNIQUE(code, term)`) and `course_books` (`PRIMARY KEY(course_id, book_id)`, `CHECK(requirement IN ('required','optional'))`).
- Why a new entity: a reading list is M:N between courses and books, and `requirement` belongs to the pair, not to the book or the course.
- Status: draft only. No migration, no code, no tests: Not verified.
- Open questions in the draft: RESTRICT or CASCADE when a linked book is deleted; who may create links without authentication.

## Decision: Atomic Book Purchase (Session 2, 2026-12-08)

### Problem
Concurrent purchases may cause negative stock or incomplete orders; a lost response may cause a duplicate order.

### Decision
Use one D1 atomic batch together with:
- CHECK constraint (`books.stock >= 0`, from 0001)
- UNIQUE request key (`orders.request_key`, from 0001)
- Foreign keys (orders → customers, order_items → orders/books)
- Transactional outbox (`order_events` row `order.created`, 0003)

### Reason
The CHECK constraint protects stock. The atomic batch prevents partial writes. The UNIQUE constraint prevents duplicate orders. Foreign keys protect relational integrity. Experiments A/B/C showed that CHECK alone still leaves partial orders (B: 20 of 20 trials).

### Related Knowledge
- [[database-transactions]]
- [[concurrency-control]]
- [[idempotency]]
- [[transactional-outbox]]
- [[fts5-search]]
- [[react-purchase-flow]]

### Evidence
- Approved specification: specs/002-purchase/spec.md (approved 2026-12-08, commit ba128fe), CHG-004 in docs/changes.md
- SQL: evidence/sql/2026-12-08-lab2-purchase-verification.txt, evidence/sql/2026-12-08-lab2-curl-orders.txt
- Concurrency: evidence/tests/2026-12-08-lab2-concurrency.txt
- Negative controls: evidence/tests/2026-12-08-lab2-negative-control.txt
- Verified code commit: 848c776

## Decision: FTS5 as an optional search mode (CHG-004)
- LIKE stays the default because FTS5 token matching changes results (`base`: LIKE 10 books, FTS5 0). `mode=fts` is opt-in. See [[fts5-search]].
- Query limits: 100 characters; LIKE additionally 48 UTF-8 bytes because D1 rejects longer LIKE patterns.

## Decision: schema changes by new migrations only
- 0001 is applied and stays unchanged. 0003 rebuilds `order_events` (no table references it) and adds `typeof()` integer triggers instead of a STRICT rebuild of `books`.
