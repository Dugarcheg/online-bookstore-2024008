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
5. **Given** an empty search query, **When** the customer searches with an empty query, **Then** the response returns HTTP 400 (AC-SEARCH-05).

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
- **FR-007**: Search with an empty query string MUST return HTTP 400 (AC-SEARCH-05).
- **FR-008**: Book list and book detail endpoints MUST return HTTP 200 on success.
- **FR-009**: Book detail endpoint MUST return HTTP 404 when the book does not exist.
- **FR-010**: All search queries MUST use parameterized SQL to prevent injection (Constitution Principle IV).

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
- **SC-006**: Search never returns more than 10 items, ensuring consistent pagination behavior.
- **SC-007**: Invalid search input (empty query) returns a clear 400 error with actionable message.

## Assumptions

- The catalog data is stored in a relational database (Cloudflare D1 / SQLite) with a `books` table.
- Book identifiers are UUIDs or auto-incrementing integers.
- The API follows REST conventions over HTTP/JSON.
- Authentication is not required for catalog browsing or search (public endpoints).
- Search matches are simple substring matches (LIKE %query%) on title and author columns.
- No leading/trailing whitespace trimming rules are specified — the raw query string is used as-is for empty-check validation.
- Stock management and purchase flows are out of scope for this feature.