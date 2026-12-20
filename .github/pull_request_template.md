## What changes and why
<!-- Link the issue: Closes #123 -->

## Type
- [ ] `fix` (bug fix) · [ ] `feat` (feature) · [ ] `docs` · [ ] `refactor` · [ ] `chore`
- [ ] Breaking change

## Checklist
- [ ] New or updated tests (`npm test`, and `npm run test:e2e` if the UI is touched)
- [ ] `npm run lint` is clean
- [ ] Inputs validated with zod, SQL parameterised, dynamic data escaped in the UI
- [ ] User-visible text goes through `t()` / `tp()`; `npm run i18n:extract` and translations updated
- [ ] If the schema changes: new migration `NNN_*.sql` (a published one is never edited)
- [ ] If screens are added: included in the E2E accessibility check
- [ ] Documentation and `CHANGELOG.md` (*Unreleased* section) updated

## Security
<!-- Does it touch authentication, sessions, permissions, MCP, uploads, the AI provider, headers or secrets? Explain the impact and the negative tests added. If not, write "n/a". -->

## Screenshots / notes for reviewers
