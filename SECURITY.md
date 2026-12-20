# Security policy

## How to report a vulnerability

**Please do not open a public issue.** Use GitHub's private advisory:
**[Security → Report a vulnerability](https://github.com/jesusgarrigues/botesplit/security/advisories/new)**.

Include the version, steps to reproduce and the impact. We will reply within **5 working days** and work on a coordinated fix (target: a patch within 30 days for high/critical severity). You will be credited unless you prefer to stay anonymous.

## Supported versions

Only the latest published minor version receives security fixes.

## Scope

In scope: the application and the official Docker image. Out of scope: your reverse proxy, your OIDC provider, your AI provider, attacks that need physical access or administrator access to the server, and volumetric DoS.

## What BoteSplit does to be secure

Summary (details and the OWASP mapping are in [docs/STANDARDS.md](docs/STANDARDS.md)):

- Passwords with scrypt (OWASP parameters), NIST 800-63B policy, no user enumeration, attempt limits.
- Sessions with `HttpOnly`/`SameSite`/`Secure` (`__Host-`) cookies, absolute and idle expiry, revocation, sign-out of other sessions on password change.
- Passkeys (WebAuthn) with mandatory user verification; OIDC with PKCE, `state` and `nonce`.
- Strict CSP without inline scripts, security headers, layered CSRF defence, validation of every input.
- Provider secrets encrypted at rest (AES-256-GCM); MCP/OAuth tokens stored only as hashes (OAuth: PKCE S256, 1 h access tokens, rotating refresh tokens with reuse detection), personal tokens expiring and read-only by default; assistant changes are proposals a person confirms unless auto-apply is granted; assistant-proposed expenses are drafts a human must confirm.
- Receipt uploads validated by magic bytes and served sandboxed; the optional AI provider is off by default and SSRF-guarded.
- Audit log of security events. Container without root, read-only filesystem, no capabilities.
- CI with CodeQL, `npm audit`, image scanning (Trivy), Dependabot, secret scanning, SHA-pinned actions, and an SBOM + provenance attestation on every release.

## Recommendations for hosts

Always HTTPS; correct `APP_URL`; `TRUST_PROXY=true` only behind a trusted proxy; encrypted backups of the `/data` volume (database, `receipts/` and `secret.key`); keep the image up to date; never expose port 3000 directly; if you enable the AI provider, read its privacy terms first.
