# Wiki Log (append-only)

## 2026-12-07 ingest #1 (Lab 1 Step 9)

- Read: raw/proposal.md, raw/2026-12-07-spec-001-catalog-search.md, raw/2026-12-07-spec-004-draft.md, raw/2026-12-07-migration-0001-local.txt, raw/2026-12-07-vitest-catalog-search.txt, raw/2026-12-07-curl-catalog-search.txt, raw/2026-12-07-vitest-chg-001-before.txt, raw/2026-12-07-vitest-chg-001-after.txt.
- Created: index.md, design-decisions.md, test-results-and-lessons.md, log.md.
- Not changed: raw/, specs/, src/, migrations/, tests/, docs/*.md.
- Performed by: Claude (outside the OpenClaw bot, which had hit the OpenRouter free daily limit), reviewed by the student before commit.
- Not verified: typecheck results and the post-fix curl retest have no raw/ log.

## 2026-12-08 — move to Starter layout (CHG-002)
- Action: structure only, no new knowledge ingested.
- Moved: docs/llm-wiki/wiki/*.md → wiki/, docs/llm-wiki/raw/* → wiki/raw/ (file contents unchanged). Links of the form raw/<file> stay valid.
- Replaced: docs/llm-wiki/WIKI-RULES.md by the Starter's wiki/WIKI-RULES.md.
- Not changed: raw files, specs, code.

## 2026-12-08 ingest #2 (Session 2, Lab 2 Step 15)
- Read: specs/002-purchase/spec.md, data-model.md, docs/changes.md (CHG-004), evidence/sql/2026-12-08-lab2-*.txt, evidence/tests/2026-12-08-lab2-*.txt, evidence/browser/lab2-*.png.
- Created: database-transactions.md, concurrency-control.md, idempotency.md, fts5-search.md, transactional-outbox.md, react-purchase-flow.md.
- Updated: index.md, design-decisions.md (Atomic Book Purchase, CHG-004, migrations), test-results-and-lessons.md (Session 2 runs).
- Not changed: raw/, specs/, src/, migrations/, tests/, evidence/.
- Performed by: Claude (claude.ai), reviewed by the student before commit; the OpenClaw lint run (Step 15.5) is separate.
- Not verified by a log file: typecheck and build exit codes (terminal only).

## 2026-12-10 ingest #3 (Session 3, Lab 3 Step 8)
- Read: specs/003-events-recommendation, specs/004-university-textbook-store, docs/changes.md (CHG-005, CHG-006), docs/search-evaluation.md, evidence/tests/2026-12-10-session3-*.txt, evidence/sql/2026-12-10-session3-*.txt.
- Created: idempotent-consumer.md, sales-daily-read-model.md, semantic-search.md, grounded-rag.md, individual-extension.md.
- Updated: index.md, transactional-outbox.md.
- Not changed: raw/, specs/, src/, migrations/, tests/, evidence/.
- Performed by: Claude (claude.ai), to be reviewed by the student before commit; OpenClaw ingest/lint (Step 8-4) not run.

## 2026-12-10 ingest #4 (Session 4, Lab 4 Step 6-5)
- Read: docs/search-evaluation.md, docs/deployment-report.md, docs/spec-convergence.md, docs/traceability.md, evidence/tests/2026-12-10-session4-*.txt, evidence/sql/2026-12-10-session4-*.txt, evidence/deployments/2026-12-10-*.txt.
- Created: search-evaluation.md, deployment-safety.md.
- Updated: index.md, test-results-and-lessons.md (Session 4 runs).
- Not changed: raw/, specs/, src/, migrations/, tests/, evidence/.
- Performed by: Claude (claude.ai), to be reviewed by the student before commit. OpenClaw wiki ingest and lint (Step 6-5, 6-6): Not run.
- Lint by Claude (manual): new pages link only existing pages ([[fts5-search]], [[semantic-search]], [[database-transactions]]); no secrets, request keys or account IDs; every number cites an evidence file and commit 366cad1.
