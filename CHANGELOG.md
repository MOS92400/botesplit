# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) · versioning: [SemVer](https://semver.org/).

## [Unreleased]

## [1.0.0] - 2026-12-21

### Added
- Groups; splitting equally / by shares / by percentage / by exact amounts; participants without an account.
- Common fund (deposits, withdrawals, expenses paid from the fund) integrated into balances and settle-up suggestions.
- **Settlements with date and payment method**, using the payment apps of the installation country (75 methods built in; the administrator can enable others and add custom ones).
- **Receipts:** attach a photo to an expense; read it on the device (self-hosted OCR), with an AI assistant over MCP (drafts a human confirms), or with an optional AI provider configured by the administrator.
- **24 languages** with automatic selection from the phone's language, a manual override, right-to-left support and per-recipient notification language.
- Offline mode: app and data cache, idempotent change queue, automatic sync and guided conflict resolution (including receipts captured offline).
- Registration and password sign-in, federated OIDC sign-in (PKCE) and WebAuthn passkeys (fingerprint / face).
- Installable PWA (iPhone and Android) with push alerts; optional alerts the administrator can enable.
- Administration area (all groups, users, settings, payment methods, AI receipt reading, providers, audit log).
- MCP server: read-only by default, with an opt-in `read_drafts` scope that can only create drafts, limited to user mode.
- Data export and account deletion (GDPR).
- Hardened multi-architecture Docker image; CI with CodeQL, Trivy and end-to-end tests.
