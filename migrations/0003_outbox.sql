-- Migration 0003: transactional outbox columns and integer type guards.
-- Source: specs/002-purchase (FR-DB-01, FR-DB-02, AC-ORDER-05), Session 2 Step 4.1.
-- 0001_initial.sql is applied and is not edited.

-- FR-DB-01: rebuild order_events (no table references it).
-- Adds 'order.created', published_at, processed_at and UNIQUE (order_id, event_type).
-- Existing rows are copied unchanged; the old event_type values stay allowed.
CREATE TABLE order_events_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('order.created', 'created', 'paid', 'shipped', 'cancelled', 'refunded', 'stock_reserved', 'stock_released')),
  payload TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  published_at TEXT,
  processed_at TEXT,
  UNIQUE (order_id, event_type)
);

INSERT INTO order_events_new (id, order_id, event_type, payload, created_at)
  SELECT id, order_id, event_type, payload, created_at FROM order_events;

DROP TABLE order_events;
ALTER TABLE order_events_new RENAME TO order_events;
CREATE INDEX idx_order_events_order_id ON order_events(order_id);
CREATE INDEX idx_order_events_unpublished ON order_events(published_at) WHERE published_at IS NULL;

-- FR-DB-02: INTEGER affinity alone stores 1.5 as REAL; abort non-integer values.
CREATE TRIGGER books_int_ai BEFORE INSERT ON books
WHEN typeof(new.stock) <> 'integer' OR typeof(new.price_cents) <> 'integer'
BEGIN
  SELECT RAISE(ABORT, 'books.stock and books.price_cents must be integers');
END;

CREATE TRIGGER books_int_au BEFORE UPDATE OF stock, price_cents ON books
WHEN typeof(new.stock) <> 'integer' OR typeof(new.price_cents) <> 'integer'
BEGIN
  SELECT RAISE(ABORT, 'books.stock and books.price_cents must be integers');
END;

CREATE TRIGGER order_items_int_ai BEFORE INSERT ON order_items
WHEN typeof(new.quantity) <> 'integer' OR typeof(new.unit_price_cents) <> 'integer'
BEGIN
  SELECT RAISE(ABORT, 'order_items.quantity and unit_price_cents must be integers');
END;

CREATE TRIGGER order_items_int_au BEFORE UPDATE OF quantity, unit_price_cents ON order_items
WHEN typeof(new.quantity) <> 'integer' OR typeof(new.unit_price_cents) <> 'integer'
BEGIN
  SELECT RAISE(ABORT, 'order_items.quantity and unit_price_cents must be integers');
END;

CREATE TRIGGER orders_int_ai BEFORE INSERT ON orders
WHEN typeof(new.total_cents) <> 'integer'
BEGIN
  SELECT RAISE(ABORT, 'orders.total_cents must be an integer');
END;

CREATE TRIGGER orders_int_au BEFORE UPDATE OF total_cents ON orders
WHEN typeof(new.total_cents) <> 'integer'
BEGIN
  SELECT RAISE(ABORT, 'orders.total_cents must be an integer');
END;
