# Implementation Plan: Book Catalog and Search

**Branch**: `001-catalog-search` | **Date**: 2026-12-07 | **Spec**: /specs/001-catalog-search/spec.md

**Input**: Feature specification from `/specs/001-catalog-search/spec.md`

## Summary

Primary requirement: Customers can list books, view one book, and search books by title or author with case-insensitive matching, max 10 results, empty list for no matches, HTTP 400 for empty query. Technical approach: Cloudflare Worker (TypeScript) with D1 SQLite database, parameterized SQL queries, Vitest for testing. Six-table schema (categories, books, customers, orders, order_items, order_events) with full 3NF normalization, foreign keys, CHECK constraints, and UNIQUE constraints as specified.

## Technical Context

**Language/Version**: TypeScript 5.x (strict mode)

**Primary Dependencies**: 
- Cloudflare Workers runtime (`@cloudflare/workers-types`)
- D1 Database binding (`DB` binding named `bookstore-db`)
- Vitest + `@cloudflare/vitest-plugin` for testing

**Storage**: Cloudflare D1 (SQLite) — database name `bookstore-db`
- Migrations: `migrations/0001_initial.sql`
- Seed data: `sql/seed.sql`

**Testing**: Vitest with `@cloudflare/vitest-plugin` (integration tests against real D1)

**Target Platform**: Cloudflare Workers (edge runtime)

**Project Type**: Web service (REST API)

**Performance Goals**: 
- List all books: < 500ms
- Single book detail: < 300ms  
- Search (up to 10k books): < 400ms

**Constraints**: 
- Parameterized SQL only (Constitution Principle IV)
- 3NF normalized schema (Constitution Principle III)
- All money as integer cents (books.price_cents, order_items.unit_price_cents, orders.total_cents)
- books.stock INTEGER NOT NULL CHECK (stock >= 0)
- orders.request_key UNIQUE
- UNIQUE(order_id, book_id) in order_items
- customers.email UNIQUE
- No automatic remote migrations/deploys (Constitution constraint)
- Secret hygiene — no `.dev.vars` committed

**Scale/Scope**: 
- Catalog up to 10,000 books
- 6 tables with full referential integrity
- 4 public endpoints (GET /api/books, GET /api/books/:id, GET /api/books/search?q=, GET /api/categories)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Database Integrity Comes First | ✅ PASS | Full FK constraints, CHECK, UNIQUE; migrations versioned |
| II. Testable Acceptance Criteria | ✅ PASS | AC-SEARCH-01..05 + list/detail/404 each have vitest test |
| III. Normalized Relational Schemas (3NF) | ✅ PASS | 6 tables, 3NF rationale documented in data-model.md |
| IV. Parameterized SQL Only | ✅ PASS | All queries use `?` placeholders; no string interpolation |
| V. Atomic Purchases | N/A | Purchase flow out of scope for this feature |
| VI. AI Code Requires Real Test Evidence | ✅ PASS | Tests run against real D1 via @cloudflare/vitest-plugin |
| VII. Specs Are Living Documents | ✅ PASS | Spec is source of truth; changes recorded |
| VIII. Never Use Real Payment Info | N/A | Payment out of scope |

**Development Constraints Check:**
- Cloudflare Workers + D1 + Vitest stack: ✅
- Spec-first pipeline: ✅ (specify → clarify → plan → tasks → implement → converge)
- Secret hygiene: ✅ (no `.dev.vars` in repo)
- No automatic remote migrations/deploys: ✅

## Project Structure

### Documentation (this feature)

```text
specs/001-catalog-search/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output
│   └── openapi.yaml     # API contracts
└── tasks.md             # Phase 2 output (/speckit-tasks command)
```

### Source Code (repository root)

```text
# Cloudflare Worker single-project structure
src/
├── index.ts             # Worker entry point, routes, handlers
├── db/
│   ├── schema.ts        # TypeScript types matching DB schema
│   └── queries.ts       # Parameterized SQL query functions
├── routes/
│   ├── books.ts         # GET /api/books, GET /api/books/:id, GET /api/books/search
│   └── categories.ts    # GET /api/categories
└── utils/
    └── responses.ts     # JSON response helpers

migrations/
└── 0001_initial.sql     # All six tables with PK, FK, CHECK, UNIQUE

sql/
└── seed.sql             # Seed data: >10 books matching "database", at least one matching both title and author

tests/
├── integration/
│   ├── books.test.ts    # List, detail, 404, search AC-SEARCH-01..05
│   └── categories.test.ts # Categories endpoint
└── unit/
    └── queries.test.ts  # Query builder unit tests (if any)

wrangler.jsonc            # Worker config with D1 binding
package.json
tsconfig.json
vitest.config.ts
```

**Structure Decision**: Single-project Cloudflare Worker structure (Option 1 adapted). The worker handles all API routes in `src/index.ts` with route modules in `src/routes/`. Database schema and queries are in `src/db/`. Migrations and seed are at repo root per convention. Tests use Vitest with Cloudflare Workers pool.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| (none) | All principles satisfied within scope | N/A |