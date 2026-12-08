---
description: "Task list for Book Catalog and Search feature implementation"
---

# Tasks: Book Catalog and Search

**Input**: Design documents from `/specs/001-catalog-search/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Required per spec - one vitest test per AC-SEARCH-01..05 plus tests for list, detail, and 404

**Organization**: Tasks grouped by user story (all P1) to enable independent implementation and testing.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Single project (Cloudflare Worker)**: `src/`, `tests/`, `migrations/`, `sql/` at repository root
- Paths shown below follow the structure in plan.md

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and basic structure

- [x] T001 Verify existing setup only: package.json (vitest, @cloudflare/vitest-plugin, wrangler), vitest.config.ts (cloudflareTest with ./wrangler.jsonc), wrangler.jsonc (D1 binding DB -> bookstore-db), tests/. No new packages, no new config files.
- T002 (removed in review 2026-12-07): setup already exists, see T001
- T003 (removed in review 2026-12-07): setup already exists, see T001
- T004 (removed in review 2026-12-07): setup already exists, see T001

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Database schema, migrations, seed data, and core DB layer — MUST complete before ANY user story

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [x] T005 Create migration `migrations/0001_initial.sql` with all six tables (categories, books, customers, orders, order_items, order_events) including all PK, FK, CHECK, UNIQUE, NOT NULL constraints per data-model.md
  - `books.stock INTEGER NOT NULL CHECK (stock >= 0)`
  - All money as integer cents: `books.price_cents`, `order_items.unit_price_cents`, `orders.total_cents`
  - `orders.request_key UNIQUE`
  - `UNIQUE(order_id, book_id)` in `order_items`
  - `customers.email UNIQUE`
  - FK cascade rules per data-model.md
  - Default timestamps `datetime('now')`
- [x] T006 Create seed file `sql/seed.sql` with:
  - At least 3 categories
  - **More than 10 books matching "database" in title OR author** (for AC-SEARCH-04)
  - **At least one book matching "database" in BOTH title AND author** (for duplicate prevention test)
  - Remaining books for general catalog
  - Sample customers, orders, order_items, order_events for FK integrity (minimal, not tested in this feature)
- [x] T007 [P] Create `src/db/schema.ts` — TypeScript types matching the six tables (Category, Book, Customer, Order, OrderItem, OrderEvent) with all fields
- [x] T008 Create `src/db/queries.ts` — Parameterized SQL query functions (using `?` placeholders only) for:
  - `selectAllBooks()` — ordered by `title COLLATE NOCASE, id`
  - `selectBookById(id)` — full detail
  - `searchBooks(query)` — `WHERE title LIKE ? OR author LIKE ?` with `%query%`, `ORDER BY title COLLATE NOCASE, id LIMIT 10`, DISTINCT
  - `selectAllCategories()` — ordered by name
- [x] T009 Create `src/utils/responses.ts` — JSON response helpers: `ok(data)`, `notFound(message)`, `badRequest(message)`, `serverError(message)`
- [x] T010 Apply migration and seed to local D1: `npx wrangler d1 migrations apply bookstore-db --local`, then `npx wrangler d1 execute bookstore-db --local --file sql/seed.sql`
- [x] T011 Verify schema and seed: `wrangler d1 execute bookstore-db --local --command="SELECT COUNT(*) FROM books WHERE title LIKE '%database%' OR author LIKE '%database%';"` returns >10
- [x] T011a Test setup: vitest.config.ts reads migrations/ with readD1Migrations and sql/seed.sql, passes them as test-only bindings; tests/apply-migrations.ts (setupFiles) applies them to the test D1 with applyD1Migrations, because the vitest D1 starts empty

**Checkpoint**: Foundation ready — database schema applied, seed data verified (>10 "database" matches), DB layer complete. User story implementation can now begin.

---

## Phase 3: User Story 1 - Browse Book Catalog (Priority: P1) 🎯 MVP

**Goal**: Customers can list all books and view categories

**Independent Test**: `GET /api/books` returns array of books with title, author, price_cents, stock; `GET /api/categories` returns categories. Both ordered correctly.

### Tests for User Story 1 (REQUIRED per spec)

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [x] T012 [P] [US1] Vitest test: `GET /api/books` returns 200 with array of BookSummary objects, ordered by title COLLATE NOCASE, id — in `tests/integration/books.test.ts`
- [ ] T013 [P] [US1] Vitest test: `GET /api/books` with empty catalog returns 200 with empty array — in `tests/integration/books.test.ts`
- [x] T014 [P] [US1] Vitest test: `GET /api/categories` returns 200 with array of Category objects — in `tests/integration/categories.test.ts`

### Implementation for User Story 1

- [x] T015 [P] [US1] Create `src/routes/books.ts` — handler for `GET /api/books` using `selectAllBooks()` from queries.ts, returns `ok(books)`
- [x] T016 [P] [US1] Create `src/routes/categories.ts` — handler for `GET /api/categories` using `selectAllCategories()` from queries.ts, returns `ok(categories)`
- [x] T017 [US1] Wire routes in `src/index.ts` — mount `/api/books` and `/api/categories`

**Checkpoint**: User Story 1 fully functional — `GET /api/books` and `GET /api/categories` return 200 with correct data and ordering.

---

## Phase 4: User Story 2 - View Single Book Details (Priority: P1)

**Goal**: Customers can view detailed information about a specific book

**Independent Test**: `GET /api/books/:id` returns 200 with full BookDetail for valid ID; returns 404 for invalid ID.

### Tests for User Story 2 (REQUIRED per spec)

- [x] T018 [P] [US2] Vitest test: `GET /api/books/:id` returns 200 with BookDetail (includes description, isbn, published_date, created_at, updated_at) for existing book — in `tests/integration/books.test.ts`
- [x] T019 [P] [US2] Vitest test: `GET /api/books/:id` returns 404 with error response for non-existent ID (e.g., 999999) — in `tests/integration/books.test.ts`

### Implementation for User Story 2

- [x] T020 [P] [US2] Add handler in `src/routes/books.ts` for `GET /api/books/:id` using `selectBookById(id)` from queries.ts, returns `ok(book)` or `notFound('Book not found')`
- [x] T021 [US2] Ensure route parameter parsing and validation in `src/index.ts` (numeric ID, positive)

**Checkpoint**: User Story 2 fully functional — `GET /api/books/:id` returns 200 for valid, 404 for invalid.

---

## Phase 5: User Story 3 - Search Books by Title or Author (Priority: P1)

**Goal**: Customers can search books with case-insensitive matching, max 10 results, empty list for no matches, 400 for empty query

**Independent Test**: All AC-SEARCH-01..05 pass via dedicated vitest tests.

### Tests for User Story 3 (REQUIRED per spec - one per AC)

- [x] T022 [P] [US3] Vitest test AC-SEARCH-01: `GET /api/books/search?q=database` returns 200 with matching books (case-insensitive title/author) — in `tests/integration/books.test.ts`
- [x] T023 [P] [US3] Vitest test AC-SEARCH-02: `GET /api/books/search?q=DATABASE` returns same results as lowercase (case-insensitive) — in `tests/integration/books.test.ts`
- [x] T024 [P] [US3] Vitest test AC-SEARCH-03: `GET /api/books/search?q=unknown-book-xyz` returns 200 with empty array — in `tests/integration/books.test.ts`
- [x] T025 [P] [US3] Vitest test AC-SEARCH-04: `GET /api/books/search?q=database` returns at most 10 books (seed has >10 matches) — in `tests/integration/books.test.ts`
- [x] T026 [P] [US3] Vitest test AC-SEARCH-05: `GET /api/books/search?q=` (empty) and missing `q` return 400 — in `tests/integration/books.test.ts`
- [x] T027 [P] [US3] Vitest test: Search results ordered by `title COLLATE NOCASE, id` — in `tests/integration/books.test.ts`
- [x] T028 [P] [US3] Vitest test: Search results contain no duplicates (book matching both title and author appears once) — in `tests/integration/books.test.ts`
- [x] T029 [P] [US3] Vitest test: Whitespace-only query (e.g., `q=   `) returns 200 with results (searched as-is) — in `tests/integration/books.test.ts`

### Implementation for User Story 3

- [x] T030 [P] [US3] Add handler in `src/routes/books.ts` for `GET /api/books/search` using `searchBooks(query)` from queries.ts:
  - Validate `q` parameter: exactly empty string or missing → `badRequest('Query parameter q is required')`
  - Whitespace-only → pass to search as-is
  - Returns `ok(results)` (array ≤10, ordered, distinct)
- [x] T031 [US3] Ensure search route wired in `src/index.ts` with proper query parameter handling

**Checkpoint**: User Story 3 fully functional — all AC-SEARCH-01..05 pass, plus ordering, deduplication, whitespace behavior verified.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Validation, documentation, and cleanup

- [x] T032 Run full test suite: `npx vitest run` — all tests pass (US1, US2, US3)
- [x] T033 Run quickstart.md validation manually (curl all endpoints, verify responses)
- [x] T034 [P] Update API documentation if needed (contracts/openapi.yaml already complete)
- T035 (removed in review 2026-12-07): no lint/format tooling in this project
- [x] T036 Verify no TypeScript errors (`npm run typecheck`)
- T037 (removed in review 2026-12-07): no lint/format tooling in this project

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion — **BLOCKS all user stories**
- **User Stories (Phases 3, 4, 5)**: All depend on Foundational phase completion
  - US1, US2, US3 are independent (all P1) — can proceed in parallel after Phase 2
- **Polish (Phase 6)**: Depends on all user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational (Phase 2) — No dependencies on other stories
- **User Story 2 (P1)**: Can start after Foundational (Phase 2) — No dependencies on other stories
- **User Story 3 (P1)**: Can start after Foundational (Phase 2) — No dependencies on other stories

### Within Each User Story

- Tests (if included) MUST be written and FAIL before implementation
- Models/queries before handlers (already done in Phase 2)
- Handlers before route wiring
- Story complete before moving to Polish

### Parallel Opportunities

- All Setup tasks marked [P] can run in parallel (T003, T004)
- Foundational tasks marked [P] can run in parallel (T007)
- Once Foundational phase completes, **all three user stories (US1, US2, US3) can start in parallel**
- All test tasks within a user story marked [P] can run in parallel (T012, T013, T014 for US1; T018, T019 for US2; T022–T029 for US3)
- Implementation tasks marked [P] within a story can run in parallel (T015, T016 for US1; T030 for US3)

---

## Parallel Example: All Three User Stories After Foundation

```bash
# After T005-T011 complete, launch all three stories in parallel:

# User Story 1 (Catalog):
Task: T012 [P] [US1] Vitest test: GET /api/books list
Task: T013 [P] [US1] Vitest test: GET /api/books empty
Task: T014 [P] [US1] Vitest test: GET /api/categories
Task: T015 [P] [US1] Create GET /api/books handler
Task: T016 [P] [US1] Create GET /api/categories handler

# User Story 2 (Detail):
Task: T018 [P] [US2] Vitest test: GET /api/books/:id 200
Task: T019 [P] [US2] Vitest test: GET /api/books/:id 404
Task: T020 [P] [US2] Create GET /api/books/:id handler

# User Story 3 (Search):
Task: T022 [P] [US3] Vitest test: AC-SEARCH-01
Task: T023 [P] [US3] Vitest test: AC-SEARCH-02
Task: T024 [P] [US3] Vitest test: AC-SEARCH-03
Task: T025 [P] [US3] Vitest test: AC-SEARCH-04
Task: T026 [P] [US3] Vitest test: AC-SEARCH-05
Task: T027 [P] [US3] Vitest test: Ordering
Task: T028 [P] [US3] Vitest test: No duplicates
Task: T029 [P] [US3] Vitest test: Whitespace query
Task: T030 [P] [US3] Create GET /api/books/search handler
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL — blocks all stories)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: Test User Story 1 independently (`GET /api/books`, `GET /api/categories`)
5. Deploy/demo if ready

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready
2. Add User Story 1 → Test independently → Deploy/Demo (MVP!)
3. Add User Story 2 → Test independently → Deploy/Demo
4. Add User Story 3 → Test independently → Deploy/Demo
5. Each story adds value without breaking previous stories

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. Once Foundational is done:
   - Developer A: User Story 1 (Catalog)
   - Developer B: User Story 2 (Detail)
   - Developer C: User Story 3 (Search)
3. Stories complete and integrate independently

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story independently completable and testable
- **Tests MUST be written first and verified failing** before implementation (TDD per Constitution Principle II, VI)
- Seed data requirement (>10 "database" matches, ≥1 dual match) is in T006 — critical for AC-SEARCH-04
- No orders API, no purchase flow, no extension tables — scope strictly limited to catalog endpoints
- All SQL in queries.ts uses parameterized `?` placeholders (Constitution Principle IV)
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently

## Change CHG-001: trim search query (2026-12-07)

- [x] T038 Record CHG-001 in docs/changes.md (reason, impact, new test)
- [x] T039 Add FR-SEARCH-06 and AC-SEARCH-06 to spec.md; update FR-007, Assumptions and acceptance scenario 5
- [x] T040 Add test AC-SEARCH-06 and change the whitespace-only test to expect 400; run and confirm they fail before the fix
- [x] T041 Trim `q` in src/routes/books.ts before validation and search; rerun all tests

## Change CHG-003: React user interface (2026-12-08, proposed)

- [x] T042 Record CHG-003 in docs/changes.md; add User Story 4, AC-UI-01..03 and FR-UI-01..03 to spec.md
- [x] T043 [P] client/types.ts and client/api.ts: Book/Category types, snake_case → camelCase mapping, ApiError from the Starter error envelope
- [x] T044 [P] Components: BookCard, BookCatalog, KeywordSearch, BookDetail (client/components/)
- [x] T045 client/App.tsx: health status, catalog, search, detail, loading/empty/error states, "Show all books"
- [x] T046 UI tests (tests/ui/): KeywordSearch submit, App catalog/search/detail/empty/error with mocked fetch (AC-UI-01..03)
- [x] T047 Run typecheck, build, test:unit, test:ui, test:integration; check in the browser with DevTools Network and compare IDs with direct D1 SQL (AC-UI-02 evidence)
