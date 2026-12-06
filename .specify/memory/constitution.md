<!-- Sync Impact Report: v1.0.0 → v1.1.0
Modified principles: I (Spec-Anchored Development → Database integrity comes first), II (Technology Stack → Every feature has testable acceptance criteria), III (Test-First → Use normalized relational schemas), IV (Incremental Delivery → Use parameterized SQL only), V (Security → All purchases are atomic)
Added principles: VI (AI-generated code requires real test evidence), VII (Specifications are living documents), VIII (Never use real payment information)
Merged into principles/Development Constraints: Cloudflare Workers + D1 + Vitest stack, spec-first pipeline with student approval, secret hygiene, no automatic remote migrations/deploys
Removed sections: None (all prior content merged)
TODO: None
-->

# Online Bookstore Constitution

## Core Principles

### I. Database Integrity Comes First
Data correctness is the highest priority. All schema changes, migrations, and queries must preserve referential integrity, enforce constraints at the database level, and prevent invalid state. No feature may compromise data consistency for convenience or speed.

### II. Every Feature Has Testable Acceptance Criteria
Each feature specification must define clear, measurable acceptance criteria that can be verified by automated tests. Implementation is complete only when all criteria pass in the test suite. Ambiguous or untestable requirements must be clarified before work begins.

### III. Use Normalized Relational Schemas (3NF)
Database schemas must adhere to Third Normal Form. Eliminate transitive dependencies, avoid redundant columns, and enforce foreign key relationships. Denormalization is permitted only with documented justification and explicit approval in the feature spec.

### IV. Use Parameterized SQL Only
All database queries must use parameterized statements. String concatenation or interpolation for SQL is strictly forbidden. This applies to migrations, seed data, application code, and test fixtures.

### V. All Purchases Are Atomic; No Overselling, No Duplicate Orders
Order placement, inventory reservation, and payment recording must execute as a single atomic transaction. The system must prevent overselling (selling more copies than exist in stock) and duplicate orders (same user, same book, same purchase intent). Concurrency control must be enforced at the database level.

### VI. AI-Generated Code Is Accepted Only With Real Test Evidence
Code produced by AI tools must be accompanied by passing automated tests that exercise the actual logic against a real database (local D1). Mocked or stubbed core database interactions do not constitute evidence. Review must verify test coverage of happy paths and error cases.

### VII. Specifications Are Living Documents; Record Every Change
The specification (`specs/<feature>/spec.md`) is the source of truth and must be updated whenever requirements, behavior, or constraints change. Every change must be recorded in `docs/changes.md` with a `CHG-xxx` identifier, rationale, and date. No implementation may diverge from the current spec.

### VIII. Never Use Real Payment Information
Test, development, and staging environments must never process, store, or transmit real payment credentials. Use only sandbox/test accounts, tokenized test values, or mocked payment providers. Production payment integration must be configured via secrets never committed to Git.

## Development Constraints

### Technology Stack
- **Runtime:** Cloudflare Workers (`src/index.ts`) written in strict TypeScript.
- **Database:** Cloudflare D1 (SQLite) managed via versioned SQL migrations in `migrations/` and seed data in `sql/seed.sql`.
- **Testing:** Automated unit and integration tests using Vitest (`npx vitest run`).
- External heavy frameworks or non-Cloudflare runtime dependencies are prohibited unless explicitly approved in a feature specification.

### Spec-First Pipeline with Student Approval
Work progresses one small, self-contained feature slice at a time following the Spec Kit pipeline: `specify` → `clarify` → `plan` → `tasks` → `implement` → `converge`. Each stage requires explicit student approval before advancing to the next stage.

### Secret Hygiene
Secrets, API tokens, and local environment files (`.dev.vars`) must never be committed to Git or printed in logs.

### No Automatic Remote Migrations or Deploys
Destructive operations, remote D1 migrations, and production deployments (`wrangler deploy`) must never be executed automatically without explicit student confirmation.

## Governance
- This constitution supersedes ad-hoc coding conventions across the repository.
- Amendments require updating `.specify/memory/constitution.md`, incrementing the version below, and committing the change with a clear rationale.
- All code reviews and `/speckit-converge` checks must verify compliance with these eight principles and development constraints.

**Version**: 1.1.0 | **Ratified**: 2026-11-24 | **Last Amended**: 2026-12-06