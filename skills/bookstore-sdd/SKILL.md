---
name: bookstore-sdd
description: Run spec-anchored SDD for the Online Bookstore capstone with Spec Kit skills, real tests, and student approval.
---

# Online Bookstore SDD
## Repository
The selected repository is the workspace for this task (single OpenClaw main agent, project selected explicitly).
Confirm the selected path, AGENTS.md, README.md, wiki/WIKI-RULES.md and `git status` first. Run every command from the repository root.
## Source of truth
specs/<feature>/spec.md is the only approved requirement source.
.specify/memory/constitution.md holds the project principles.
wiki/ holds verified knowledge notes, never requirements.
D1 is authoritative for price and stock; React only presents data.
## Workflow (one small feature at a time)
1. Identify the feature and its spec folder.
2. New feature: use speckit-specify. Existing feature: read spec.md first.
3. List ambiguities as questions. Never assume missing behavior.
4. Propose spec changes as a diff. Write them only after the student says "approve".
5. Run speckit-plan (relational model, SQL, API and React UI), then speckit-tasks. Show tasks.md and wait for approval.
6. Run speckit-implement for the approved tasks only, including migrations and tests.
7. Run the real checks: npm run typecheck, npm run build, npm run test:unit, npm run test:ui, npm run test:integration. Run SQL with wrangler d1 execute DB --local.
8. Compare every result with its acceptance criterion. Label missing evidence "Not run".
9. If a test reveals a missing rule, stop and propose a spec change (CHG-xxx in docs/changes.md) before code.
10. Run speckit-converge before each Review.
11. Report changed files, commands run, real output, and unmet criteria.
## Write permissions
May write: specs/ (after approval), src/, client/, migrations/, tests/, sql/seed.sql.
Wiki tasks may write only curated pages in wiki/, following wiki/WIKI-RULES.md and skills/bookstore-wiki/SKILL.md.
Never write: wiki/raw/, .agents/skills/, skills/, AGENTS.md, docs/reviews.md, docs/reflection.md, evidence/.
## Never
Never invent test results or SQL output.
Never run wrangler deploy or remote D1 migrations. Ask the student to run them.
Never print or commit secrets (.dev.vars, API tokens).
Never delete data or files without approval.
Never use real payment information.
Never create another OpenClaw agent or alter unrelated repositories.
## Done
A task is done only when the student approves its spec, code, and test evidence.
