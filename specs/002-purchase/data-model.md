# Data Model: Atomic Book Purchase and Full-Text Search

Source: specs/002-purchase/spec.md. Base schema: specs/001-catalog-search/data-model.md, migrations/0001_initial.sql (applied, unchanged).

## Constraints verified in 0001 (task T001)

| Table | Constraint | Purpose |
|---|---|---|
| books | `stock INTEGER NOT NULL CHECK (stock >= 0)` | no negative stock (FR-ORDER-05) |
| books | `price_cents INTEGER NOT NULL CHECK (price_cents >= 0)` | integer cents |
| orders | `customer_id ... REFERENCES customers(id)` | FK, unknown customer fails |
| orders | `request_key TEXT NOT NULL UNIQUE` | idempotency (FR-ORDER-06) |
| orders | `total_cents NOT NULL CHECK (>= 0)`, `status NOT NULL CHECK (IN ...)`, no defaults | the batch inserts both values |
| order_items | FKs to orders/books, `quantity CHECK (> 0)`, `unit_price_cents CHECK (>= 0)`, `UNIQUE (order_id, book_id)` | purchase-time price |
| all | `id INTEGER PRIMARY KEY AUTOINCREMENT`, `created_at DEFAULT (datetime('now'))` | generated IDs, timestamps |

Gaps found: `order_events` had no `order.created`, `published_at`, `processed_at`, `UNIQUE(order_id, event_type)`; no strict integer typing. Fixed by 0003.

D1 enforces foreign keys (checked: `PRAGMA foreign_keys` = 1 in local D1).

## 0002_fts.sql

```
books_fts USING fts5(title, author, content='books', content_rowid='id')
books_fts_ai  AFTER INSERT ON books                       -> insert (rowid=new.id)
books_fts_ad  AFTER DELETE ON books                       -> 'delete' old row
books_fts_au  AFTER UPDATE OF id, title, author ON books  -> 'delete' old, insert new
INSERT INTO books_fts(books_fts) VALUES ('rebuild')       -> backfill
```

FTS5 decides which rows match; `books` gives price and stock (`JOIN books b ON b.id = books_fts.rowid`). Stock/price updates do not touch the index.

## 0003_outbox.sql

`order_events` after the rebuild:

| Column | Type | Rule |
|---|---|---|
| id | INTEGER | PK AUTOINCREMENT (old ids kept) |
| order_id | INTEGER | NOT NULL, FK orders(id) ON DELETE CASCADE |
| event_type | TEXT | NOT NULL, CHECK IN ('order.created', 'created', 'paid', 'shipped', 'cancelled', 'refunded', 'stock_reserved', 'stock_released') |
| payload | TEXT | NULL |
| created_at | TEXT | NOT NULL DEFAULT (datetime('now')) |
| published_at | TEXT | NULL until Session 3 publishes to the Queue |
| processed_at | TEXT | NULL until the Session 3 consumer processes it |
| | | UNIQUE (order_id, event_type) |

Indexes: `idx_order_events_order_id`, partial `idx_order_events_unpublished` (published_at IS NULL) for the Session 3 outbox drain.

Integer triggers (`RAISE(ABORT)` when `typeof() <> 'integer'`): books (stock, price_cents) on INSERT and UPDATE OF; order_items (quantity, unit_price_cents); orders (total_cents).

## Purchase as one transaction

| Step | SQL | Fails when | Effect of failure |
|---|---|---|---|
| 1 | INSERT orders | customer FK, book missing (total NULL), duplicate key | whole batch rolled back |
| 2 | UPDATE books stock | CHECK (stock >= 0) | whole batch rolled back |
| 3 | INSERT order_items | - | whole batch rolled back |
| 4 | INSERT order_events | UNIQUE(order_id, event_type) | whole batch rolled back |

Money: integer cents, `total_cents = qty * unit_price_cents` (2999 × 3 = 8997 → $89.97). The receipt reads `order_items.unit_price_cents`, so a later price change does not change old receipts.

## FTS5 backup and recovery (Session 2 Step 5.8)

- `wrangler d1 export` has limitations for databases with FTS5 virtual tables. Not tried in this project (Not run); the `--compatibility=sqlite3_cli_only` option mentioned in the guide has not been checked against wrangler 4.50.0 (Not run).
- Remote recovery: D1 Time Travel (no remote database is changed in this feature).
- Portable backup, if needed: export without the FTS5 table (or drop it first), restore, then re-run 0002's `CREATE VIRTUAL TABLE` and `INSERT INTO books_fts(books_fts) VALUES ('rebuild')`. The index is always rebuildable from `books`.
