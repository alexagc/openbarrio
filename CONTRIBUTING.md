# Contributing to OpenBarrio 🏘️🇪🇸

Thank you for helping keep **OpenBarrio** transparent, accurate, and 100% free for citizens.

## Core Principles

1. **Non-Profit & Citizen-Free:** Never introduce paywalls, payment gateways, affiliate links, or commercial bias.
2. **Algorithmic Neutrality:** BarrioScore weights and risk flags must depend strictly on verifiable public datasets and published methodology (`docs/methodology/barrioscore.md`).
3. **Strict English Mandate:** All code, identifiers, comments, documentation, and commit messages must be written in English.
4. **Zero-Pollution Local Workflow:** Do not install Node.js, pnpm, or Python toolchains directly on your host OS. Run all builds, tests, and linters inside Docker Desktop:
   - `make docker-up` — start local API + Web + SQLite dev stack
   - `make docker-test` — run full Vitest suite across all workspaces
   - `make docker-lint` — run ESLint with `--max-warnings=0`
5. **5-Language i18n Parity:** Every user-facing string in `apps/web` must use `t('namespace.key')` across `es`, `en`, `ca`, `gl`, and `eu` (`apps/web/src/i18n/`).

## Pull Request Workflow

1. Check `.notes/TASK_BOARD.md` (if working locally) and open an issue or discussion for major changes.
2. Branch from `main` using `feat/<topic>`, `fix/<topic>`, `docs/<topic>`, or `chore/<topic>`.
3. Place shared DTOs, TypeBox schemas, and scoring logic in `packages/core` first.
4. Ensure all API errors conform to RFC 7807 (`application/problem+json`) and every route declares input/output schemas.
5. Use **Conventional Commits** (`feat:`, `fix:`, `docs:`, `test:`, `chore:`) in English.
6. Verify `make docker-test` and `make docker-lint` pass with zero failures and zero warnings before opening a PR. Merges use **Squash & Merge**.
