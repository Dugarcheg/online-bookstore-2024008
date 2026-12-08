# Feature Specification: Book Catalog and Search

**Feature Branch**: `001-catalog-search`

**Created**: 2026-12-06

**Status**: Draft

**Input**: User description: "Customers can list books, view one book, and search books by title or author. Search is case-insensitive. Return at most 10 books. No match returns an empty list. Do not implement code yet. Write testable acceptance criteria."

## User Scenarios & Testing

### User Story 1 - Browse Book Catalog (Priority: P1)

A customer wants to view the list of available books in the catalog to discover what they might want to purchase.

**Why this priority**: This is the primary entry point for customers to explore the inventory. Without it, no purchases can be initiated.

**Independent Test**: Can be fully tested by requesting the catalog list endpoint and verifying it returns a list of books with expected fields (title, author, price, etc.), delivering immediate browsing capability.

**Acceptance Scenarios**:

1. **Given** the catalog contains books, **When** the customer requests the book list, **Then** the response contains an array of book objects with title, author, and price fields.
2. **Given** the catalog is empty, **When** the customer requests the book list, **Then** the response contains an empty array.

---

### User Story 2 - View Single Book Details (Priority: P1)

A customer wants to view detailed information about a specific book before deciding to purchase.

**Why this priority**: Customers need detailed information (description, ISBN, stock, etc.) to make informed purchase decisions.

**Independent Test**: Can be fully tested by requesting a specific book by ID and verifying the response contains all expected detail fields, delivering complete product information.

**Acceptance Scenarios**:

1. **Given** a valid book ID exists, **When** the customer requests that book, **Then** the response contains the book's full details including title, author, description, price, and stock status.
2. **Given** an invalid or non-existent book ID, **When** the customer requests that book, **Then** the response returns HTTP 404.

---

### User Story 3 - Search Books by Title or Author (Priority: P1)

A customer wants to find books by typing search terms that match against book titles or author names, with case-insensitive matching and a maximum of 10 results.

**Why this priority**: Search is essential for catalogs with more than a few books; it directly enables product discovery.

**Independent Test**: Can be fully tested by sending search queries and verifying the response meets all acceptance criteria AC-SEARCH-01 through AC-SEARCH-05, delivering reliable search functionality.

**Acceptance Scenarios**:

1. **Given** books exist with "database" in title or author, **When** the customer searches for "database", **Then** the response contains matching books (AC-SEARCH-01).
2. **Given** books exist with "DATABASE" in title or author, **When** the customer searches for "DATABASE", **Then** the response contains the same matching books (AC-SEARCH-02).
3. **Given** no books match "unknown-book-xyz", **When** the customer searches for "unknown-book-xyz", **Then** the response returns an empty list (AC-SEARCH-03).
4. **Given** more than 10 books match a query, **When** the customer searches, **Then** the response contains at most 10 books (AC-SEARCH-04).
5. **Given** an empty search query (missing `q` parameter, or `q` that is empty after trimming leading and trailing whitespace), **When** the customer searches, **Then** the response returns HTTP 400 (AC-SEARCH-05).
6. **Given** books exist with "database" in title or author, **When** the customer searches for "  database  " (spaces on both sides), **Then** the response contains the same books as a search for "database" (AC-SEARCH-06, CHG-001).

---

### Edge Cases

- What happens when the search query contains only whitespace?
- How does the system handle special characters in search queries (SQL injection prevention)?
- What happens when a book ID format is invalid (non-numeric, wrong UUID format)?

## Requirements

### Functional Requirements

- **FR-001**: System MUST provide an endpoint to list all books in the catalog.
- **FR-002**: System MUST provide an endpoint to retrieve a single book by its unique identifier.
- **FR-003**: System MUST provide an endpoint to search books by a query string that matches against title or author fields.
- **FR-004**: Search MUST be case-insensitive (AC-SEARCH-01, AC-SEARCH-02).
- **FR-005**: Search results MUST be limited to a maximum of 10 books (AC-SEARCH-04).
- **FR-006**: Search with no matching books MUST return an empty list, not an error (AC-SEARCH-03).
- **FR-007**: Search with a missing `q` parameter, or a `q` that is empty after trimming (FR-SEARCH-06), MUST return HTTP 400 (AC-SEARCH-05). Changed by CHG-001.
- **FR-008**: Book list and book detail endpoints MUST return HTTP 200 on success.
- **FR-009**: Book detail endpoint MUST return HTTP 404 when the book does not exist.
- **FR-010**: All search queries MUST use parameterized SQL to prevent injection (Constitution Principle IV).
- **FR-011**: Search results MUST be ordered by title ascending (case-insensitive comparison), then by unique identifier ascending as a tie-breaker, ensuring deterministic ordering for testing.
- **FR-012**: Search results MUST NOT contain duplicate books. Each book appears at most once per response, even if the query matches both the title and author fields.
- **FR-013**: GET /api/books MUST return all books in the same order as FR-011; there is no pagination in this feature. Search remains limited to 10 books (FR-005).
- **FR-SEARCH-06**: Search MUST trim leading and trailing whitespace from `q` before validation and matching (AC-SEARCH-06). Added by CHG-001, see docs/changes.md.
- **FR-SEARCH-07**: After trimming, `q` longer than 100 characters MUST return HTTP 400; with the default `mode=like`, `q` longer than 48 UTF-8 bytes MUST return HTTP 400 (D1 LIKE pattern limit). An optional `mode=like|fts` selects SQL or FTS5 search (specs/002-purchase FR-FTS-02); without `mode` the behavior above is unchanged. Added by CHG-004.

### Key Entities

- **Book**: Represents a book in the catalog. Key attributes: unique identifier, title, author, description, price (decimal), stock quantity, ISBN, publication date.
- **SearchQuery**: Represents a customer's search input. Key attributes: query string (non-empty).

## Success Criteria

### Measurable Outcomes

- **SC-001**: Customers can retrieve the full catalog list in under 500ms under normal load.
- **SC-002**: Customers can view any single book's details in under 300ms.
- **SC-003**: Search returns results in under 400ms for catalogs up to 10,000 books.
- **SC-004**: Search correctly handles case variations — "database", "DATABASE", "Database" all return identical results.
- **SC-005**: Zero search results return an empty array, never null or error, enabling predictable client handling.
- **SC-006**: Search never returns more than 10 items and returns them in a deterministic order (title ascending case-insensitive, then id ascending), so repeated identical searches return the same order.
- **SC-007**: Invalid search input (empty query) returns a clear 400 error with actionable message.
- **SC-008**: Search results contain no duplicate books; each book appears at most once regardless of how many fields match the query.

## Assumptions

- The catalog data is stored in a relational database (Cloudflare D1 / SQLite) with a `books` table.
- Book identifiers are UUIDs or auto-incrementing integers.
- The API follows REST conventions over HTTP/JSON.
- Authentication is not required for catalog browsing or search (public endpoints).
- Search matches are simple substring matches (LIKE %query%) on title and author columns.
- Leading and trailing whitespace is trimmed from `q` (FR-SEARCH-06, CHG-001). A whitespace-only `q` is therefore empty and returns 400. Inner spaces are kept as typed.
- Stock management and purchase flows are out of scope for this feature.
- Search results are always returned in a deterministic order: title ascending (case-insensitive), then id ascending.

## Clarifications

### Session 2026-12-06

- Q: What exactly counts as an "empty query" that should return HTTP 400 — only a completely empty string (`""`), or also strings containing only whitespace? → A: Only the exact empty string (including a missing `q` parameter) returns HTTP 400. Whitespace-only input is searched as-is. No trimming rule added.
- Q: What sort order should search results use? → A: Sort by title ascending (case-insensitive), then by id ascending as a tie-breaker, so the order is deterministic for tests.
- Q: Should a book appear more than once if both its title and author match? → A: Each book appears at most once in the results, even if both title and author match the query.
- Q: How many results are returned, and is there pagination? → A: Search returns at most 10 books, no pagination in this feature. GET /api/books returns all books sorted the same way, no pagination in this feature.

### Change 2026-12-07 (CHG-001)

- Found by testing after implementation: `q=%20%20database%20%20` returned `[]` while `q=database` returned 10 books. The spec had no whitespace rule.
- Approved change: add FR-SEARCH-06 (trim leading and trailing whitespace) and AC-SEARCH-06. This supersedes the 2026-12-06 answer to Q1 for whitespace-only input: it is now empty after trimming and returns 400.

### Change 2026-12-08 (CHG-003): React user interface (approved by the student 2026-12-08, see docs/changes.md)

Source: Session 1 (React edition) Step 2.4 and Step 5. The approved API (FR-001..FR-013, FR-SEARCH-06) is not changed; this adds the browser UI that presents it.

#### User Story 4 - Use the catalog in the browser (Priority: P1)

As a customer, I want to browse, search and open book details in the web page, and see clear messages while data loads, when nothing is found and when a request fails.

**Acceptance Scenarios**:

1. **Given** the local Worker with the seeded D1, **When** the customer opens `/`, **Then** the page requests `GET /api/books` and shows one card per returned book with title, author, price (`price_cents / 100`, two decimals) and stock ("Sold out" when stock is 0) (AC-UI-01).
2. **Given** the catalog page, **When** the customer submits "database" in the search form, **Then** the page requests `GET /api/books/search?q=database` and shows exactly the books of that response, in the same order; the IDs match the direct D1 SQL query (AC-UI-02).
3. **Given** any request, **Then** the page shows a loading message while it is pending, "No books found." for an empty list, an error message (role="alert") when the API fails, and **When** "View details" is clicked, **Then** the page requests `GET /api/books/{id}` and shows description, price and stock; "Show all books" returns to the full catalog (AC-UI-03).

#### Functional Requirements

- **FR-UI-01**: Book data shown in the UI MUST come from the Worker API responses; the client MUST NOT filter or invent books (D1 is the source of truth).
- **FR-UI-02**: The search form MUST send the text as typed (the Worker trims it, FR-SEARCH-06); the Search button is disabled while the field is empty or a request is pending; input length is limited to 100 characters in the form.
- **FR-UI-03**: The client converts the API's snake_case fields (`price_cents`, `category_id`) to camelCase in `client/api.ts` only.
