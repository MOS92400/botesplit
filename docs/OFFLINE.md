# Offline mode

## What works without a connection

| Action | Offline |
|---|---|
| Open the app (installed or in the browser) | ✅ loaded from the Service Worker |
| View groups, expenses, balances, fund and summary you **have already visited** | ✅ local copy, flagged "showing data saved on this device" |
| Add / edit / delete expenses | ✅ |
| Attach a receipt photo and read it on the device | ✅ (the image is uploaded when you are back online) |
| Fund deposits and withdrawals, recording or deleting payments | ✅ |
| Balances and "how to settle up" | ✅ estimated instantly including your pending changes |
| Create groups, join by invitation, manage members, group settings, profile, passkeys, tokens, administration, push, AI reading | ❌ they need a connection (the app tells you) |
| First sign-in | ❌ |

## How it works

1. **App cache.** The Service Worker stores the whole interface in a *versioned* cache (the server replaces the version with a hash of `public/` and `shared/`, and generates the file list). Installation is atomic: versions are never mixed. When a new one exists, "A new version is available · Update" appears. The OCR engine and language models (several MB) are cached on first use and kept across versions.
2. **Data cache.** `GET /api/...` reads are stored in IndexedDB (per user). Online, the server always wins; offline, the copy is shown.
3. **Outbox.** Every change is an operation with a `client_id` (UUID), kept in IndexedDB and sent to `POST /api/sync` as soon as there is a connection (the `online` event, opening or returning to the app, probing every 8 s, and *Background Sync* where available).
4. **Idempotency.** The server remembers the result of each `client_id`. If the connection drops *in the middle* of a sync, the retry duplicates nothing (an E2E test forces exactly that). A *retry after a conflict* is a new decision and gets a new `client_id`.
5. **Operation merging.** Create + edit of an unsynced expense is one operation; create + delete sends nothing.
6. **Receipts.** A photo taken offline is stored as a Blob; before the expense is sent it is uploaded (idempotent per `client_id`) and the local reference is replaced by the server's receipt id.
7. **Local computation.** `shared/finance.js` recomputes balances from cached data plus pending changes, with the same code as the server.

## Conflicts

Every expense has a `version`. If you edit or delete offline an expense that someone else changed in the meantime, the server detects it and **overwrites nothing**. The app shows "changes to review" and, for each one, lets you choose:

- *Keep the server version* (discard your change) or *Apply my change* / *Delete anyway*.
- If someone deleted the expense you were editing: *Discard* or *Create as a new expense*.
- If the server rejects something (e.g. you were removed from the group): see the reason, *Retry* or *Discard*.

New expenses, deposits and payments never conflict (they are additions).

## Limits and security

- **Data on the device.** The local copy lives in IndexedDB, **unencrypted** (like any PWA). It is wiped completely on sign-out (the app warns if there are unsynced changes) and when a different person signs in on that device.
- **Expired session.** If it expires while you are offline, your changes are kept; sign in with the same account and they sync.
- **iOS.** Safari has no *Background Sync*: the queue is flushed when you open the app or the network returns.
- **Clock.** An expense's date is the one you choose; sync order is the order you recorded changes in.
- **Permissions.** Checked on the server when syncing: if you no longer have permission, the change is rejected and shown to you.

**Communities** (community balances, community payments, exchange rates) and **assistant connections** need a connection; the data of each group keeps working offline. Offline support for communities is on the roadmap.
