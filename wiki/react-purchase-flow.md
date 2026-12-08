# React Purchase Flow

Sources: specs/002-purchase/spec.md (AC-UI-04, AC-UI-05, FR-UI-04..07), client/components/PurchaseForm.tsx, OrderReceipt.tsx, BookDetail.tsx, client/App.tsx, tests/ui/, evidence/browser/lab2-*.png, commit 848c776.

## Verified observations
- UI tests (mocked fetch): 21/21 on 2026-12-08, including retry with the same key and payload, distinct conflict message, sold-out refresh and navigation lock.
- Browser (real Worker and D1): Full-Text Search for "database", Advanced Database Systems qty 2 → Estimated $118.00 → receipt order 3; Network: POST /api/orders 201, GET /api/books/2 200, search repeated 200; Stock 3 after reload. Sold-out in a second tab: "Not enough books in stock.", Stock 0.

## Flow
Buy Now → PurchaseForm creates or reuses `pendingPurchase` (useRef) → `purchase()` in client/api.ts → POST /api/orders → Worker validates and runs the batch → receipt → `setReceipt` → BookDetail re-reads `GET /api/books/{id}` and App reloads the current list.

- React never sends a price; the receipt shows the stored purchase-time price.
- Network error or 5xx: the result is uncertain, so the same key is kept and navigation is locked.

Related: [[idempotency]], [[fts5-search]].
