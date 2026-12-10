# Deployment safety: read-only demo, Time Travel, rate limit

Source: docs/deployment-report.md; evidence/deployments/2026-12-10-*.txt. Commit 366cad1, deployed 2026-12-10 04:15 UTC as version 84c8fab9 of `online-bookstore-2024008-demo`. Related: [[database-transactions]], [[semantic-search]].

## Verified conclusions
- Separate environments: local dev uses the `-dev` Vectorize index and local D1; the `demo` wrangler environment uses the `-demo` index, the remote D1 and `WRITES_ENABLED=false`. Vector IDs are D1 book IDs, so each index is built from its own D1.
- Write guard: remote `POST /api/orders` → 403 WRITES_DISABLED; stock, orders, items and events identical before and after (AC-ORDER-08).
- Restore point recorded before the first remote change (Time Travel bookmark in the deployment report). `wrangler d1 export` was not used because of FTS5 tables. Restore not rehearsed.
- Migrations 0001-0005 applied to an empty remote D1; seed run once (plain INSERT, not repeatable).
- AI cost guard: the remote limiter returned 429 (AC-SEC-01), but approximately: 11 quick requests all passed once; in another burst 429 started at request 12. Cloudflare documents the binding as approximate and per location.
- Rolling back the Worker does not roll back D1.

## Unsupported claims to avoid
- "The rate limit is exactly 10 per minute in production" (not shown).
- "Backups are verified" (restore not rehearsed).
