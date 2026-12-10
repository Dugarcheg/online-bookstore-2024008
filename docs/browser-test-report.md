# Browser Test Report

Session 4 (Lab 4, Step 5-2 and 5-6), 2026-12-10, code revision 366cad1 in both environments.
- Remote: https://online-bookstore-2024008-demo.dugarcheg.workers.dev (version 84c8fab9, read-only).
- Local: `npx wrangler@4.172.1 dev` at http://127.0.0.1:8787 (local D1, `.dev.vars` WRITES_ENABLED=true, real Workers AI and the dev Vectorize index).

Screenshots were taken by the student between 14:55 and 15:09 Irkutsk (06:55-07:09 UTC) and checked by the student; no request key, token or account ID is visible. API and SQL proofs for the same features are in evidence/deployments/ and evidence/sql/. A checked row is a manual observation, not an automated test.

| Test ID | Environment | AC | Action | Expected | Actual | Proof | Result |
|---|---|---|---|---|---|---|---|
| BT-01 | Remote | AC-UI-01 | Open the website | Catalog from D1 | Catalog cards with price and stock displayed | lab4-remote-catalog.png; smoke `/api/books` 200, 17 books | PASS |
| BT-02 | Remote | AC-UI-02, AC-SEARCH-01 | Search `database` | Books from the Worker API | Result cards displayed | lab4-remote-search.png; smoke IDs 2, 1, 10, 12, 6, 4, 5, 9, 8, 11 | PASS |
| BT-03 | Remote | AC-UI-06, AC-SEM-01 | Semantic search `How to learn database design` | Verified D1 books with similarity | Results with similarity scores | lab4-remote-semantic.png; remote-ai.txt (ids 1, 12, 3, 7, ...) | PASS |
| BT-04 | Remote | AC-EXT-01, AC-EXT-04 | Courses → Database Theory | Only linked textbooks | Textbooks of the course displayed | lab4-remote-courses.png; smoke `/api/courses/1/books` → 1, 7 | PASS |
| BT-05 | Remote | AC-ORDER-08, AC-UI-05 | Book detail → Buy Now | Purchase refused (403) | Message that purchases are disabled | lab4-remote-purchase-blocked.png; remote-write-guard.txt (counts unchanged) | PASS |
| BT-06 | Remote | — (Step 5-2) | DevTools Network after refresh, Console | HTML, CSS, JS, `/api/books` 200; no console errors | 200 for the document, styles.css, app.js and /api/books | lab4-remote-network.png | PASS |
| BT-07 | Local | AC-UI-04, AC-ORDER-01 | Buy one copy | Receipt with order ID | Receipt displayed | lab4-local-receipt.png; curl/SQL proof of the same flow: local-purchase.txt (order 8) | PASS |
| BT-08 | Local | AC-UI-04 | Refresh the page, open the same book | Stock lower by 1 | Reduced stock displayed after refresh | lab4-local-stock-refresh.png | PASS |
| BT-09 | Local | AC-UI-06, AC-EVT-01 | Refresh Order Status | pending → processed | `processed` displayed | lab4-local-order-status.png | PASS |
| BT-10 | Local | AC-UI-07, AC-RAG-02 | Ask `Which book should I read first to learn SQL?` | Verified book cards with D1 price and stock | Recommendation card with price and stock | lab4-local-recommendation.png | PASS |
| BT-11 | Local | AC-ORDER-04 | Retry the same purchase | Same order ID, no second order | Checked with curl (201 then 200, order 8) | local-purchase.txt; UI retry: evidence/browser/lab2-retry.png (Session 2) | PASS (API); browser retry not repeated in Session 4 |
| BT-12 | Remote | AC-SEC-01 | 25 semantic requests | 429 after the limit | 429 from request 12 (one 200 at 20) | remote-ai.txt | PASS (approximate limiter) |

Not repeated in the browser in Session 4: sold-out and insufficient-stock messages (Session 2 lab2-sold-out.png; UI tests PurchaseForm.test.tsx pass at 366cad1).

Never expose request keys, secrets or private browser information.
