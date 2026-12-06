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
