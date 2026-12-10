-- Migration 0004: Queue consumer inbox and daily sales read model.
-- Source: specs/003-events-recommendation (FR-EVT-01, AC-EVT-02), Session 3 Step 3-2.
-- 0003 is taken by the outbox migration of Session 2, so this is 0004. Earlier migrations are not edited.

-- Inbox: one row per consumed order event. The primary key makes a second insert of the same event fail,
-- which rolls back the whole consumer batch (AC-EVT-02).
CREATE TABLE processed_events (
  event_id INTEGER PRIMARY KEY REFERENCES order_events(id),
  processed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Materialized read model: derived from orders + order_items, rebuildable, not a source of truth.
CREATE TABLE sales_daily (
  day TEXT NOT NULL,
  book_id INTEGER NOT NULL REFERENCES books(id),
  qty_sold INTEGER NOT NULL CHECK (qty_sold >= 0),
  PRIMARY KEY (day, book_id)
);
