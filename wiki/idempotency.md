# Idempotent Purchases

Sources: specs/002-purchase/spec.md (AC-ORDER-04, FR-ORDER-06, AC-UI-05), src/services/purchase.ts, client/components/PurchaseForm.tsx, evidence/sql/2026-12-08-lab2-curl-orders.txt, commit 848c776.

## Verified observations
- `orders.request_key` is UNIQUE (0001). Same key + same payload returns 200 with the original receipt; a different quantity returns 409 `IDEMPOTENCY_CONFLICT`. curl on 2026-12-08: 201 (order 2), 200 (order 2), 409; stock of book 7 went 20 → 19 once.
- Five simultaneous requests with one key create exactly one order (idempotency.test.ts).
- Browser: with DevTools "Offline" the first POST failed; the form kept the key and showed "Retry Same Purchase", navigation was locked (evidence/browser/lab2-retry.png). After going online the retry created exactly one order (order 5, book 12 stock 15 → 14).

## Design
- The browser generates one `crypto.randomUUID()` per purchase intent and keeps it in a `useRef` until a final answer arrives. A new key is made only after success or a definite rejection.
- Disabling the button is not enough: duplicate protection is in the Worker (replay check) and in D1 (UNIQUE).
- Limitation: a page reload loses an unresolved key (spec Edge Cases).

Related: [[database-transactions]], [[react-purchase-flow]].
