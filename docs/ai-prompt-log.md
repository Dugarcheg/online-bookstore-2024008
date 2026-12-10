# AI Prompt Log

Development bot: OpenClaw agent `bookstore` (Telegram), OpenRouter free models.
Each entry: what was asked, what the AI produced, what I checked, what I changed.

## 2026-12-06 Lab 1 Step 1: constitution

- Prompt: `/skill speckit-constitution`, amend to the eight Lab 1 principles, keep prior stack/pipeline/secret rules, version 1.1.0, do not commit.
- Result: eight principles I-VIII, prior rules moved to "Development Constraints", version 1.1.0.
- Checked myself: `grep -n "^### \|Version"`, `git diff --stat` (only constitution.md changed).
- Problem found: `git add` refused, `.gitignore` rule `memory/` also matched `.specify/memory`. Fixed by anchoring it to `/memory/` and removing a duplicated block. Commit `8b50e32`.

## 2026-12-06 Lab 1 Step 2: catalog and search spec

- Prompt: `/skill speckit-specify` with the Lab 1 feature text, required AC-SEARCH-01..05 IDs, explicitly no whitespace rule.
- Result: `specs/001-catalog-search/spec.md` (FR-001..FR-010) and `checklists/requirements.md`.
- Checked myself: `grep` for AC/FR IDs and for "whitespace|trim".
- AI error: despite the instruction, the bot wrote "query string (non-empty, trimmed)" in Key Entities, which contradicted its own Assumptions. Removed "trimmed" by hand. Commit `867c24c`.

## 2026-12-06 Lab 1 Step 3: clarify

- Prompt: `/skill speckit-clarify`, only four topics (empty query, sort order, duplicates, result count), one question at a time, write only after "approve".
- Q1 empty query: the bot recommended treating whitespace-only input as empty (400). I chose "only exact empty string or missing q is 400", because trimming for validation would pre-empt the whitespace rule that the lab adds later as CHG-001.
- AI error: the proposed text claimed whitespace-only queries return []. This is not guaranteed (a single space matches any two-word title with LIKE). I asked to remove the claim before approving.
- Q2 sort order: approved with one change; the bot wrote "consistent pagination behavior" although there is no pagination. Replaced.
- Q3 duplicates: approved without the bot's Assumptions bullet "uses DISTINCT" (implementation detail).
- The bot then stopped with "AI services are busy": OpenRouter free limit (59 requests today, limit 50/day). Q3 and Q4 (result count) were written into spec.md by me, with the texts approved above. Commit `c102c96`.

## 2026-12-07 Lab 1 Steps 4-5: plan, data model, tasks

- Prompt (bot, new session): `/skill speckit-plan` then `/skill speckit-tasks` in one message, with required constraints (stock CHECK, request_key UNIQUE, money in cents, M:N via order_items) and a strict task scope.
- Result: plan.md, research.md, data-model.md, quickstart.md, contracts/openapi.yaml, tasks.md (37 tasks).
- Checked myself: grep for CHECK/UNIQUE/_cents/M:N in data-model.md (all four Lab 1 checks present); listed every task.
- AI errors: plan and tasks used `@cloudflare/vitest-pool-workers` and `wrangler.toml` (the repo has `@cloudflare/vitest-plugin` and `wrangler.jsonc`), added eslint/prettier/CORS tasks, used pnpm, applied the migration with `d1 execute` instead of `d1 migrations apply`, and had no step to load the schema into the empty test D1.
- My fix request to the bot failed: OpenRouter free limit again (52 requests, limit 50/day). The fixes were applied with a script written by Claude (claude.ai) and checked with grep. Removed tasks are kept and marked "removed in review". Commit 8d79922.

## 2026-12-07 Lab 1 Step 6: implementation

- The bot was unavailable (daily limit), the review was the next day, so the code was written by Claude (claude.ai) from tasks.md and data-model.md. I ran everything myself.
- Files: migrations/0001_initial.sql, sql/seed.sql, src/ (index, routes, db, utils), tests/ (one test per AC-SEARCH-01..05 plus list, detail, 404, order, no duplicates), vitest.config.ts and tests/apply-migrations.ts (load migration and seed into the test D1), worker-configuration.d.ts from `wrangler types`.
- Evidence from my machine: `npx vitest run` 15/15, `npm run typecheck` exit 0, local migration ✅, seed loaded, 13 books match "database", curl checks as expected. Logs in docs/llm-wiki/raw/. Commit 139c2c2.
- Corrected by me: a commit message line claimed an openapi.yaml fix that did not happen (the "broken" line was a chat paste artefact); removed with `git commit --amend` before push.
- Not done: T013 (empty-catalog test).

## 2026-12-07 Lab 1 Step 7: CHG-001

- Found: `q=%20%20database%20%20` returned `[]`.
- Order: docs/changes.md and spec (FR-SEARCH-06, AC-SEARCH-06) committed first (584d9e1); then the new tests failed 2 of 16; then the trim fix; then 16 of 16 (e971bbf). Text and code prepared by Claude, the decision to treat whitespace-only input as empty (400) was mine.

## 2026-12-07 Lab 1 Steps 8-9: extension draft and wiki

- specs/004-university-textbook-store/spec.md drafted by Claude from my proposal.md, read and committed by me (6cd8578). No implementation.
- First wiki ingest (four pages) written by Claude following WIKI-RULES.md, because the bot was still rate-limited. Statements without a raw/ log are marked "Not verified".

## 2026-12-08 Starter migration and main agent selection

- The instructor sent the React edition of Lab 0 / Session 1 and Starter v0.1.0. Merge plan, code and tests prepared by Claude (claude.ai) as git bundles; I reviewed, ran every check myself and approved CHG-002 and CHG-003.
- My machine: typecheck, build, test:unit 1/1, test:ui 9/9, test:integration 17/17, all exit 0. SQL, API and browser search IDs match (evidence/sql, evidence/browser).
- Main agent: added `online-bookstore` to the Project Registry in ~/.openclaw/workspace/AGENTS.md (backup AGENTS.md.bak-2026-12-08). The separate `bookstore` agent and bot are no longer used. Selection prompt (Lab 0 4.11) sent to the main bot after /new; it reported the correct path, branch feature/starter-migration, clean tree, no files modified (evidence/setup/2026-12-08-main-agent-selection.png).
- AI errors found by me: the bot said `npm ci` was never run and that wrangler.jsonc has an all-zero UUID. Both false: it repeated README text instead of checking (npm ci exit 0; wrangler.jsonc has the real bookstore-db ID). Spec Kit reported as 1.4.2 (integration.json); course pin is 1.4.4, not changed.

## 2026-12-08 Session 2 (Lab 2, Core A): FTS5, atomic purchase, outbox

- Step 2 (main agent, Telegram): the course selection prompt with "Do not modify any files" and "Run every command now". It selected `/home/dugar/Projects/online-bookstore-2024008` and the main agent; `git status` afterwards was clean at 70abbff (no files changed).
- Findings in that report, checked by me:
  - Branch reported as `feature/starter-migration`; the real branch was `feature/002-purchase` (switched 16:49 local time, before the prompt).
  - "scripts/test-integration.mjs has a file-handle bug (ERR_INVALID_STATE)": I first called this false, because the bot ran it under Node 26 (the project pins Node 22) and on Node 22 it passed 17/17. Later the same day a separate run on Node 22 failed with "A FileHandle object was closed during garbage collection ... (sql/seed.sql)" from `wrangler d1 execute --file`. So the bot's finding was partly right: the error is real and intermittent, it is in wrangler 4.50.0 `--file`, and it is not limited to Node 26. Fix: the runner and tests pass SQL with `--command=<sql>` instead of `--file`. My earlier judgement was wrong in part.
  - "wrangler.jsonc uses a placeholder D1 ID": false, it has the real bookstore-db ID (commit 1613dc9).
  - Correct finding: specs/001 still said CHG-003 was "proposed" although docs/changes.md recorded the approval. Fixed in ba128fe.
- Steps 3-13: spec, plan, data model, tasks, code and tests prepared by Claude (claude.ai) and handed over as git bundles, because the bot's OpenRouter free quota (50 requests/day) is not enough for this volume. I approved the spec and CHG-004 (ba128fe), then the tasks (848c776 marks them approved), and ran every check myself.
- Schema gaps found by Claude while reading 0001 against the Session 2 guide: `order_events` did not allow `order.created` and had no `published_at`, `processed_at`, `UNIQUE(order_id, event_type)`; `orders.total_cents` and `status` have no defaults, so the guide's `INSERT INTO orders (customer_id, request_key)` would fail. Resolved by 0003_outbox.sql and by inserting total and status in the batch.
- Defect found while writing the length test: D1 rejects LIKE patterns over 50 bytes ("LIKE or GLOB pattern too complex"), so a 49-character search returned 500 in the Session 1 code. Recorded in CHG-004 before the fix.
- Tool quirk: `wrangler d1 execute --json` prints SQL NULL as the string "null"; the tests compare `published_at IS NULL` instead.
- Separate runs of the concurrency and negative-control files first failed (exit 1) while `npm run dev` was also running: wrangler `d1 execute --file sql/seed.sql` hit the FileHandle error above. After stopping dev both passed (20/20 trials; A/B/C as below). Fixed in the runner afterwards.
- My machine (848c776): typecheck and build exit 0; unit 1/1, ui 21/21, integration 56/56; 20/20 concurrency trials; negative controls A overselling 20/20, B partial 20/20, C correct 20/20. Local migrations 0002/0003 applied, FTS5 backfill 17 of 17. Browser order 3, curl orders 2 (201 then 200, then 409), SQL Step 9.4 matches the receipt.

## 2026-12-08 Session 2 Step 14: convergence review (main agent)

- Prompt (after /new): the Step 14.3 convergence prompt for branch feature/002-purchase, limited to AC-ORDER-01..09, AC-UI-04..05, AC-FTS-01..05, with "do not run tests and do not modify any files" (the bot runs on Node 26; the project needs Node 22).
- Result: 16 of 16 PASS, verdict CONVERGED, no corrections proposed. Mismatches listed by the bot were all by design (legacy `created`/`paid` events kept by 0003, FTS5 token matching vs LIKE, FTS5 export Not run).
- My check against the code and evidence: the verdict matches my own runs, but the report has factual slips:
  - AC-FTS-04: "25 Cyrillic characters (48 bytes) → 200" is wrong; the test uses 24 Cyrillic letters (48 bytes) → 200 and 25 (50 bytes) → 400.
  - AC-ORDER-09: "405 (PUT)" is wrong; PUT /api/orders returns 404 `NOT_FOUND` (there is no 405 route). Both use the envelope, so the AC result is unchanged.
  - AC-ORDER-07: "18 validation tests" is wrong; there are 13 (10 parameterized cases, one JSON test with three bodies, unknown customer, unknown book).
  - Its integration table adds up to 52, not 56: it left out the 4 tests in tests/concurrency/ that run in the same suite.
  - The 17 = 17 index count is in fts.test.ts, not fts-backfill.test.ts (that file checks ids 1-13 after upgrading 0001 + seed).
  - AC-UI-04/05 were judged only from the mocked UI tests; the browser screenshots (evidence/browser/lab2-*.png) were not cited.
- Lesson: an AI convergence verdict needs the same check as a test report; counts and status codes were wrong although the conclusion was right.

## 2026-12-10 Session 3 (Lab 3, Core B)

- Tool: Claude (claude.ai project thread). The OpenClaw main agent was not used for Session 3 (time: defense the same day; OpenRouter free quota). Telegram prompts 1, 2 and the wiki ingest/lint prompt: Not run.
- Claude read the Session 3 guide, the repository at da08d79 (core-a) and the Session 2 notes, drafted spec 003 and the spec 004 revision (CHG-005), wrote the code and tests, ran typecheck/unit/ui/integration in its own environment and handed the work over as git bundles (5 + 1 + 1 commits, author "Claude (AI assistant)"). I ran every check on my machine (6b9d68c: typecheck, build exit 0; unit 24/24, ui 31/31, integration exit 0).
- Errors and corrections during the session:
  - `wrangler queues create` failed with "The specified queue settings are invalid": wrangler 4.50.0 sends a 4-day message retention by default. Claude guessed the free-plan 24 h limit; with `--message-retention-period-secs 86400` both queues were created (cause not confirmed by Cloudflare's response text).
  - The guide's generation model `@cf/meta/llama-3.1-8b-instruct` is not listed by `wrangler ai models`; Claude first picked `-fp8` from the generated types without checking the account list, then switched to `@cf/meta/llama-3.3-70b-instruct-fp8-fast` (listed) and made the model a `GENERATION_MODEL` var.
  - wrangler 4.50.0 `dev` failed with "Could not create remote preview session" for the AI/Vectorize remote bindings; `npx wrangler@4.172.1 dev` (project pin unchanged) worked. Cause not determined.
  - First semantic queries returned nothing: Vectorize upserts are asynchronous (vectorCount 0, then 17 about 1-2 minutes later).
  - The guide's threshold 0.5 let an off-topic query through (7 books, max 0.601); calibrated to 0.62 (docs/search-evaluation.md).
  - Claude's own bug caught by its unit test: `Number('')` is 0, so an empty threshold string was accepted; fixed before handover.
  - Claude first reported "unit 33" in chat; the real count is 24.
  - Claude's first seed change broke the Session 2 backfill test (courses inserted into a 0001-only schema); the extension seed moved to `sql/seed-extension.sql`.
  - During `wrangler dev` a keystroke in the dev terminal switched it to remote mode (remote D1); it was stopped and restarted locally. Whether any request reached the remote mode was not checked.
- Step 7 (AI error analysis): the `category_id` query is an **instructor-seeded fault exercise**; no agent produced it in this project.

## 2026-12-10 Session 4 (Lab 4, verify and release)

- Tool: Claude (claude.ai project thread). OpenClaw main agent prompts of Session 4 (project selection, traceability, convergence, CI analysis, wiki ingest/lint): Not run.
- Claude read the Session 4 guide and the repository at 96d4b90, ran the full suite in its own environment (unit 24/24, ui 31/31, integration 78/78 before changes), added tests, the search harness and the demo wrangler environment (commit 366cad1), and wrote the Session 4 documents. The student ran all checks, the search evaluation, every remote command and the deployment.
- Errors and corrections during the session:
  - Claude's first bundle path assumed `~/Downloads` in WSL; the browser saves to `/mnt/c/Users/Dugar/Downloads`.
  - The new unit test imported Worker code under the DOM tsconfig and failed typecheck in Claude's environment; it was moved to tests/tsconfig.worker.json before handover.
  - The student's first smoke run used `BASE_URL` with a trailing slash: all `//api/*` requests returned empty 404s from the asset layer. Re-run with the correct URL.
  - The remote rate limit did not trigger on 11 quick requests; Claude checked the Cloudflare docs (approximate, per location) before recording it, and a second burst returned 429 from request 12.
  - Claude labeled the search relevance before the run but already knew the Session 3 semantic results for "database"; recorded as a caveat in the evaluation.
