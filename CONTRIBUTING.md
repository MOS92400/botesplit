# Contributing to BoteSplit

Thanks for wanting to help! This guide is short on purpose.

## Before you start

- **Bugs and proposals:** use the [issue templates](https://github.com/jesusgarrigues/botesplit/issues/new/choose). Search first in case it already exists.
- **Questions and chat:** [Discussions](https://github.com/jesusgarrigues/botesplit/discussions).
- **Vulnerabilities:** **not** in public → [SECURITY.md](SECURITY.md).
- For big changes, open an issue first so we can agree on the approach. Issues labelled `good first issue` or `help wanted` are a good place to start.
- **Language:** everything on GitHub (issues, pull requests, commit messages, code comments, documentation) is in **English**. The app itself is translated — see [Translations](#translations).

## Setup

```bash
npm install
npm run vendor:ocr   # self-hosted OCR engine and models (needed for receipt reading)
npm start            # http://localhost:3000
npm test             # unit + API (fast, no browser)
npm run test:e2e     # Chrome end-to-end (offline, receipts, MCP, passkeys, OIDC, languages, accessibility)
npm run lint
```

Node ≥ 22.5.

## How we work

1. Fork and branch from `main`: `feat/…`, `fix/…`, `docs/…`.
2. **Commits** follow [Conventional Commits](https://www.conventionalcommits.org/): `feat: …`, `fix: …`, `docs: …`, `test: …`, `refactor: …`, `chore: …`. Mark `!` or `BREAKING CHANGE:` when compatibility breaks.
3. **Tests:** every behaviour change comes with its test. Bugs are fixed with a test that fails first.
4. **Pull requests** are small and focused, with the template filled in. CI (lint, tests, E2E, CodeQL, scan) must pass. One approval merges.
5. Merges are *squash*; the PR title becomes the commit message.

## Code rules

- **Routes are thin**; rules live in `src/services/`. Permissions are checked in the service.
- **Validate every input** with zod. **SQL is always parameterised.** Money is integer cents.
- Financial logic goes in `shared/finance.js` (pure, no I/O).
- **Schema:** a new migration `src/db/migrations/NNN_name.sql`; never edit a published one.
- **UI:** escape all dynamic data with `esc()`; no inline scripts (the CSP blocks them); every new screen must pass the accessibility check (add it to the E2E tests); use CSS logical properties so right-to-left languages work.
- **User-visible text** goes through `t()` / `tp()` (or `N_()` / the error helpers on the server). Write it in English. Run `npm run i18n:extract` and add translations (see below).
- **Security:** if you touch authentication, sessions, permissions, MCP, uploads, the AI provider or headers, explain it in the PR and add negative tests (what must NOT be possible).

## Translations

BoteSplit ships in 24 languages. The translations are machine-generated and **need native-speaker review**: that is one of the most useful ways to contribute.

- Fix a string: edit `shared/locales/<code>.json`, run `npm run i18n:check`, open a PR. Keep `{placeholders}` and `<code>` tags unchanged.
- New text in code: write it in English, run `npm run i18n:extract`, then add the translation to each catalog (an English-only entry falls back to English, but `i18n:check` will ask for all languages; open the PR and say so if you need help with some).
- New language: add it to `LOCALES` in `shared/i18n.js` and create its catalog. See [docs/I18N.md](docs/I18N.md).

## Payment methods

The catalogue in `shared/payment-methods.js` is meant to be community-maintained. To add or fix a method, change the entry (id, name, ISO country codes where it is on by default) and cite a source in the PR.

## Issue labels

`bug` · `enhancement` · `security` · `accessibility` · `offline` · `docs` · `good first issue` · `help wanted` · `needs-triage` · `blocked` · `wontfix` · `duplicate`. Priority: `P0` (blocks / security) · `P1` · `P2` · `P3`. Area: `area:auth` · `area:groups` · `area:pool` · `area:mcp` · `area:pwa` · `area:admin` · `area:docker` · `area:ci` · `area:i18n`.

## Releasing (maintainers)

Tag `vX.Y.Z` on `main`: the *Release* workflow builds the multi-arch image, publishes it to Docker Hub and GHCR with SBOM and provenance, and creates the GitHub release from the CHANGELOG notes. Release candidates (`vX.Y.Z-rc.N`) publish a pre-release.
