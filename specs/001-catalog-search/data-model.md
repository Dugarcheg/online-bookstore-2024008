# Data Model: Book Catalog and Search

## Entity-Relationship Diagram (Mermaid)

```mermaid
erDiagram
    CATEGORIES ||--o{ BOOKS : "has"
    CUSTOMERS ||--o{ ORDERS : "places"
    ORDERS ||--|{ ORDER_ITEMS : "contains"
    BOOKS ||--o{ ORDER_ITEMS : "appears in"
    ORDERS ||--|{ ORDER_EVENTS : "generates"

    CATEGORIES {
        INTEGER id PK "AUTOINCREMENT"
        TEXT name UNIQUE NOT NULL "e.g., 'Fiction', 'Technical'"
        TEXT description
        TEXT created_at NOT NULL DEFAULT (datetime('now'))
    }

    BOOKS {
        INTEGER id PK "AUTOINCREMENT"
        INTEGER category_id FK NOT NULL "REFERENCES categories(id)"
        TEXT title NOT NULL
        TEXT author NOT NULL
        TEXT description
        TEXT isbn UNIQUE "ISBN-13 format"
        INTEGER price_cents NOT NULL "CHECK (price_cents >= 0)"
        INTEGER stock NOT NULL "CHECK (stock >= 0)"
        TEXT published_date "ISO 8601 date"
        TEXT created_at NOT NULL DEFAULT (datetime('now'))
        TEXT updated_at NOT NULL DEFAULT (datetime('now'))
    }

    CUSTOMERS {
        INTEGER id PK "AUTOINCREMENT"
        TEXT email UNIQUE NOT NULL
        TEXT name NOT NULL
        TEXT created_at NOT NULL DEFAULT (datetime('now'))
    }

    ORDERS {
        INTEGER id PK "AUTOINCREMENT"
        INTEGER customer_id FK NOT NULL "REFERENCES customers(id)"
        INTEGER total_cents NOT NULL "CHECK (total_cents >= 0)"
        TEXT status NOT NULL "CHECK (status IN ('pending','paid','shipped','cancelled','refunded'))"
        TEXT request_key UNIQUE NOT NULL "Idempotency key"
        TEXT created_at NOT NULL DEFAULT (datetime('now'))
        TEXT updated_at NOT NULL DEFAULT (datetime('now'))
    }

    ORDER_ITEMS {
        INTEGER id PK "AUTOINCREMENT"
        INTEGER order_id FK NOT NULL "REFERENCES orders(id) ON DELETE CASCADE"
        INTEGER book_id FK NOT NULL "REFERENCES books(id)"
        INTEGER quantity NOT NULL "CHECK (quantity > 0)"
        INTEGER unit_price_cents NOT NULL "CHECK (unit_price_cents >= 0)"
        UNIQUE(order_id, book_id)
    }

    ORDER_EVENTS {
        INTEGER id PK "AUTOINCREMENT"
        INTEGER order_id FK NOT NULL "REFERENCES orders(id) ON DELETE CASCADE"
        TEXT event_type NOT NULL "CHECK (event_type IN ('created','paid','shipped','cancelled','refunded','stock_reserved','stock_released'))"
        TEXT payload "JSON details"
        TEXT created_at NOT NULL DEFAULT (datetime('now'))
    }
```

## Cardinality of Every Relationship

| Relationship | Cardinality | Description |
|--------------|-------------|-------------|
| categories → books | 1 : N | One category has many books; each book belongs to exactly one category (FK `category_id` NOT NULL) |
| customers → orders | 1 : N | One customer places many orders; each order belongs to exactly one customer (FK `customer_id` NOT NULL) |
| orders → order_items | 1 : N | One order contains many line items; each line item belongs to exactly one order (FK `order_id` NOT NULL, CASCADE DELETE) |
| books → order_items | 1 : N | One book appears in many order items; each line item references exactly one book (FK `book_id` NOT NULL) |
| orders → order_events | 1 : N | One order generates many events; each event belongs to exactly one order (FK `order_id` NOT NULL, CASCADE DELETE) |
| **orders ↔ books** | **M : N** | **Many-to-many through `order_items` junction table** (composite UNIQUE on `order_id, book_id`) |

## Third Normal Form (3NF) Rationale Per Table

### `categories`
- **PK**: `id` (surrogate key)
- **Candidate keys**: `id`, `name` (UNIQUE)
- **Non-key attributes**: `description`, `created_at`
- **3NF check**: All non-key attributes depend on the whole key (`id`), nothing transitively. `name` is a candidate key but `description` describes the category, not the name. No transitive dependencies. ✅

### `books`
- **PK**: `id` (surrogate key)
- **FK**: `category_id` → `categories(id)` (NOT NULL)
- **Candidate keys**: `id`, `isbn` (UNIQUE)
- **Non-key attributes**: `title`, `author`, `description`, `price_cents`, `stock`, `published_date`, `created_at`, `updated_at`
- **3NF check**: All non-key attributes depend on `id`. `category_id` is a foreign key (not a transitive dependency through another non-key attribute). `price_cents` and `stock` are intrinsic to the book. No attribute depends on another non-key attribute. ✅

### `customers`
- **PK**: `id` (surrogate key)
- **Candidate keys**: `id`, `email` (UNIQUE)
- **Non-key attributes**: `name`, `created_at`
- **3NF check**: All non-key attributes depend on `id`. `email` is a candidate key; `name` describes the customer, not the email. No transitive dependencies. ✅

### `orders`
- **PK**: `id` (surrogate key)
- **FK**: `customer_id` → `customers(id)` (NOT NULL)
- **Candidate keys**: `id`, `request_key` (UNIQUE)
- **Non-key attributes**: `total_cents`, `status`, `created_at`, `updated_at`
- **3NF check**: All non-key attributes depend on `id`. `customer_id` is a foreign key. `total_cents` is derived from order_items but stored for performance and audit (denormalization justified by Principle I — atomic purchase snapshot). `status` is a state machine on the order. No transitive dependencies through non-key attributes. ✅

### `order_items`
- **PK**: `id` (surrogate key)
- **FKs**: `order_id` → `orders(id)` (CASCADE DELETE), `book_id` → `books(id)`
- **Composite UNIQUE**: `(order_id, book_id)` — prevents duplicate line items for same book in same order
- **Non-key attributes**: `quantity`, `unit_price_cents`
- **3NF check**: All non-key attributes depend on the whole PK (`id`). The composite unique is a business key constraint. `unit_price_cents` captures price at time of order (audit requirement, Principle I). No transitive dependencies. ✅

### `order_events`
- **PK**: `id` (surrogate key)
- **FK**: `order_id` → `orders(id)` (CASCADE DELETE)
- **Non-key attributes**: `event_type`, `payload`, `created_at`
- **3NF check**: All non-key attributes depend on `id`. `event_type` is a controlled vocabulary (CHECK). `payload` is JSON context for the event. No transitive dependencies. ✅

## Constraints Summary

### Primary Keys
| Table | PK Column |
|-------|-----------|
| categories | id |
| books | id |
| customers | id |
| orders | id |
| order_items | id |
| order_events | id |

### Foreign Keys
| Child Table | FK Column | Parent Table | Parent Column | On Delete |
|-------------|-----------|--------------|---------------|-----------|
| books | category_id | categories | id | RESTRICT (default) |
| orders | customer_id | customers | id | RESTRICT |
| order_items | order_id | orders | id | CASCADE |
| order_items | book_id | books | id | RESTRICT |
| order_events | order_id | orders | id | CASCADE |

### CHECK Constraints
| Table | Constraint | Expression |
|-------|------------|------------|
| books | price_nonneg | `price_cents >= 0` |
| books | stock_nonneg | `stock >= 0` |
| orders | total_nonneg | `total_cents >= 0` |
| orders | status_valid | `status IN ('pending','paid','shipped','cancelled','refunded')` |
| order_items | quantity_pos | `quantity > 0` |
| order_items | unit_price_nonneg | `unit_price_cents >= 0` |
| order_events | event_type_valid | `event_type IN ('created','paid','shipped','cancelled','refunded','stock_reserved','stock_released')` |

### UNIQUE Constraints
| Table | Columns | Purpose |
|-------|---------|---------|
| categories | name | One category per name |
| books | isbn | One book per ISBN (when provided) |
| customers | email | One account per email |
| orders | request_key | Idempotency key for duplicate prevention |
| order_items | (order_id, book_id) | One line item per book per order |

### NOT NULL Constraints
All PK columns, all FK columns, and these additional columns:
- `categories.name`
- `books.title`, `books.author`, `books.price_cents`, `books.stock`
- `customers.email`, `customers.name`
- `orders.customer_id`, `orders.total_cents`, `orders.status`, `orders.request_key`
- `order_items.order_id`, `order_items.book_id`, `order_items.quantity`, `order_items.unit_price_cents`
- `order_events.order_id`, `order_events.event_type`

### Default Values
- `created_at`: `DEFAULT (datetime('now'))` on all tables
- `updated_at`: `DEFAULT (datetime('now'))` on `books`, `orders` (application updates on change)

## Indexes (Implicit from Constraints)
- PK indexes on all `id` columns
- UNIQUE indexes on all UNIQUE constraints
- FK indexes: SQLite does not auto-index FKs; recommended to add:
  - `CREATE INDEX idx_books_category_id ON books(category_id);`
  - `CREATE INDEX idx_orders_customer_id ON orders(customer_id);`
  - `CREATE INDEX idx_order_items_order_id ON order_items(order_id);`
  - `CREATE INDEX idx_order_items_book_id ON order_items(book_id);`
  - `CREATE INDEX idx_order_events_order_id ON order_events(order_id);`

## Search-Specific Design Notes
- `books.title` and `books.author` are TEXT with no special collation (uses `COLLATE NOCASE` at query time)
- Parameterized query: `WHERE title LIKE ? OR author LIKE ?` with `%query%` bound
- `ORDER BY title COLLATE NOCASE, id` ensures deterministic case-insensitive ordering
- `LIMIT 10` enforced at query level
- `DISTINCT` (or `GROUP BY id`) prevents duplicates when both title and author match