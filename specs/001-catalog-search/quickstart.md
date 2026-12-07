# Quickstart: Book Catalog and Search

## Prerequisites

- Node.js 20+ (v26.13.1 used in this project)
- npm run (or npm)
- Cloudflare Wrangler CLI (`npm run add -g wrangler` or `npx wrangler`)
- Local D1 database via `wrangler d1 execute bookstore-db --local`

## Setup

```bash
# Clone and install
cd /home/dugar/Projects/online-bookstore-2024008
npm run install

# Apply migration to local D1
wrangler d1 execute bookstore-db --local --file=migrations/0001_initial.sql

# Seed test data
wrangler d1 execute bookstore-db --local --file=sql/seed.sql
```

## Run Tests

```bash
# Run all tests (includes catalog search tests)
npx vitest run

# Run only catalog search tests
npx vitest run -- --run tests/integration/books.test.ts

# Run with UI
npx vitest run -- --ui
```

## Validate Endpoints (Manual)

Start the dev worker:

```bash
npm run dev
```

Worker runs at `http://localhost:8787`. Test endpoints:

### 1. List All Books
```bash
curl http://localhost:8787/api/books
```
**Expected**: 200 OK, array of book objects with `title`, `author`, `price_cents`, etc. Ordered by title (case-insensitive), then id.

### 2. Get Single Book
```bash
curl http://localhost:8787/api/books/1
```
**Expected**: 200 OK, full book details including `description`, `isbn`, `stock`, `category_id`, `created_at`.

```bash
curl http://localhost:8787/api/books/999999
```
**Expected**: 404 Not Found.

### 3. Search Books
```bash
# Case-insensitive match (AC-SEARCH-01, AC-SEARCH-02)
curl "http://localhost:8787/api/books/search?q=database"
curl "http://localhost:8787/api/books/search?q=DATABASE"

# No matches (AC-SEARCH-03)
curl "http://localhost:8787/api/books/search?q=unknown-book-xyz"

# Limit 10 (AC-SEARCH-04) — seed has >10 books matching "database"
curl "http://localhost:8787/api/books/search?q=database"

# Empty query returns 400 (AC-SEARCH-05)
curl "http://localhost:8787/api/books/search?q="
curl "http://localhost:8787/api/books/search"

# Whitespace-only query returns 200 (searched as-is)
curl "http://localhost:8787/api/books/search?q=   "
```

**Expected for all search**: 200 OK (except empty query → 400), array of ≤10 books, ordered by `title COLLATE NOCASE, id`, no duplicates even if title and author both match.

### 4. List Categories
```bash
curl http://localhost:8787/api/categories
```
**Expected**: 200 OK, array of category objects with `id`, `name`, `description`.

## Test Coverage Mapping

| Test File | Covers |
|-----------|--------|
| `tests/integration/books.test.ts` | AC-SEARCH-01..05, list books, book detail, 404 |
| `tests/integration/categories.test.ts` | GET /api/categories |

Each acceptance criterion has at least one dedicated test case.

## Expected Test Output

```
✓ GET /api/books returns all books ordered correctly
✓ GET /api/books/:id returns book details
✓ GET /api/books/:id returns 404 for non-existent ID
✓ Search "database" returns matches (AC-SEARCH-01)
✓ Search "DATABASE" returns same matches (AC-SEARCH-02)
✓ Search "unknown-book-xyz" returns empty array (AC-SEARCH-03)
✓ Search with >10 matches returns at most 10 (AC-SEARCH-04)
✓ Search with empty q returns 400 (AC-SEARCH-05)
✓ Search results ordered by title COLLATE NOCASE, id
✓ Search results contain no duplicates
✓ GET /api/categories returns all categories
```

## Troubleshooting

| Issue | Fix |
|-------|-----|
| `wrangler: command not found` | `npm run add -g wrangler` or use `npx wrangler` |
| D1 binding error | Check `wrangler.jsonc` has a `d1_databases` entry with `"binding": "DB"` and `"database_name": "bookstore-db"` |
| Migration fails | Ensure `migrations/0001_initial.sql` exists and syntax is valid SQLite |
| Tests hang | Ensure `vitest.config.ts` uses `cloudflareTest` from `@cloudflare/vitest-plugin` |
| Port 8787 in use | Kill existing `wrangler dev` or change port in `wrangler.jsonc` |

## Files to Verify

After setup, these files must exist:
- `migrations/0001_initial.sql` — six tables with all constraints
- `sql/seed.sql` — >10 books matching "database", ≥1 dual match
- `src/routes/books.ts` — four catalog endpoints
- `src/routes/categories.ts` — categories endpoint
- `tests/integration/books.test.ts` — all search + list/detail/404 tests
- `tests/integration/categories.test.ts` — categories test