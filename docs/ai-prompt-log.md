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
