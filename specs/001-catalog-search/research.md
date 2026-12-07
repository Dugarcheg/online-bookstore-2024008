# Research: Book Catalog and Search

## Resolved Clarifications

All technical unknowns from the specification and Constitution have been resolved:

### 1. Database Schema & Normalization (Constitution Principle III)
**Decision**: Six-table 3NF schema with explicit PK, FK, CHECK, UNIQUE constraints
**Rationale**: Constitution Principle III requires 3NF. The spec implies related entities (categories, customers, orders, order_items, order_events) beyond just books.
**Alternatives considered**: 
- Single `books` table only — rejected (violates 3NF, doesn't support future purchase flow)
- Denormalized schema with redundant columns — rejected (Principle III)

### 2. Money Representation
**Decision**: All monetary values as integer cents (`price_cents`, `unit_price_cents`, `total_cents`)
**Rationale**: Avoids floating-point precision errors; Constitution Principle I (database integrity)
**Alternatives considered**: 
- DECIMAL/REAL — rejected (precision issues in SQLite)
- String — rejected (no arithmetic, sorting issues)

### 3. Search Query Behavior (from Spec Clarifications)
**Decision**: 
- Empty string (`""`) or missing `q` parameter → HTTP 400 (AC-SEARCH-05)
- Whitespace-only query → searched as-is, returns HTTP 200
- No trimming of query string
- Case-insensitive via `COLLATE NOCASE` on title
- Parameterized `LIKE` with `%query%` on title and author
- `ORDER BY title COLLATE NOCASE, id` with `LIMIT 10`
- DISTINCT to prevent duplicates when both title and author match

### 4. Ordering & Determinism (FR-011, FR-012, SC-006)
**Decision**: `ORDER BY title COLLATE NOCASE ASC, id ASC` for both search and list endpoints
**Rationale**: Deterministic ordering required for test reproducibility
**Alternatives considered**: 
- Order by relevance score — rejected (non-deterministic, complex)
- Order by id only — rejected (not user-friendly)

### 5. Stock Constraint
**Decision**: `books.stock INTEGER NOT NULL CHECK (stock >= 0)`
**Rationale**: Constitution Principle I (prevent invalid state); prevents negative inventory

### 6. Unique Constraints
**Decision**: 
- `customers.email UNIQUE` — one account per email
- `orders.request_key UNIQUE` — idempotency key for duplicate prevention (Principle V)
- `UNIQUE(order_id, book_id)` in `order_items` — one line item per book per order

### 7. Technology Stack (Constitution Development Constraints)
**Decision**: Cloudflare Worker (TypeScript) + D1 + Vitest
**Rationale**: Mandated by Constitution
**Alternatives considered**: None — constraint is binding

### 8. Testing Strategy (Principle II, VI)
**Decision**: Vitest with `@cloudflare/vitest-plugin` running against real D1
**Rationale**: Principle VI requires real database tests, not mocks
**Coverage**: One test per AC-SEARCH-01..05 + list, detail, 404 tests

### 9. Migration & Seed
**Decision**: 
- `migrations/0001_initial.sql` — all six tables in single migration
- `sql/seed.sql` — >10 books matching "database" (title or author), at least one matching both

### 10. Endpoints
**Decision**: Four endpoints as specified:
- `GET /api/books` — all books, ordered by title COLLATE NOCASE, id
- `GET /api/books/:id` — single book, 404 if not found
- `GET /api/books/search?q=` — parameterized search, LIMIT 10, ordered
- `GET /api/categories` — all categories

No pagination for list endpoint (FR-013).

---

## Summary of Decisions

| Topic | Decision |
|-------|----------|
| Schema | 6 tables, 3NF, full constraints |
| Money | Integer cents |
| Search | Parameterized LIKE, case-insensitive, LIMIT 10, DISTINCT |
| Empty query | HTTP 400 |
| Whitespace query | HTTP 200, search as-is |
| Ordering | title COLLATE NOCASE, id |
| Stack | Cloudflare Worker + D1 + Vitest |
| Tests | Real D1, one per AC + list/detail/404 |
| Migration | Single 0001_initial.sql |
| Seed | >10 "database" matches, ≥1 dual match |