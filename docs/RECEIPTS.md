# Reading receipts (tickets)

A photo of a receipt can be attached to an expense, and its details (merchant, date, total) can be read automatically in **three ways**, from most to least private. A person always reviews the result before saving.

| | Where the image goes | Needs | Accuracy |
|---|---|---|---|
| **1. On the device** ("Read it here") | Nowhere. OCR runs in the browser | Nothing — it is self-hosted, no CDN | Good on clear printed receipts; can miss details on crumpled or faint ones |
| **2. AI assistant over MCP** | Wherever *your* assistant (Claude, ChatGPT…) already processes the image you gave it | An MCP token with the `read_drafts` scope | Best: the assistant's own vision |
| **3. AI provider** ("Read with AI") | To the provider the **administrator** configures, only when a user taps the button | Administrator enables it (off by default) | Best |

## 1. On-device reader

[tesseract.js](https://github.com/naptha/tesseract.js) (WebAssembly) with models from `@tesseract.js-data`, all served by your own server (`/vendor/tesseract`) and cached by the Service Worker after first use, so it also works offline. The reader language follows the interface language, plus English. The image ships Latin and Cyrillic models (English, Spanish, French, German, Italian, Portuguese, Dutch, Polish, Turkish, Indonesian, Vietnamese, Catalan, Galician, Russian, Ukrainian); to add others (Arabic, Chinese, Japanese, Korean, Hindi, Thai…) copy `xxx.traineddata.gz` files into `DATA_DIR/ocr/lang` or build with `OCR_LANGS="eng jpn …"`.

The text is parsed by [`shared/receipt-parse.js`](../shared/receipt-parse.js): the total is the largest amount on a "total" line in 30+ languages (ignoring subtotal, tax, cash and change lines), dates follow the browser's region (`dd/mm` vs `mm/dd`), and when it cannot tell it leaves the field empty rather than guess.

Photos are downscaled and re-encoded as JPEG in the browser (max 1600 px), which also removes EXIF/GPS metadata.

## 2. MCP drafts

With a token created in **Profile → MCP connection → Read + propose expense drafts**, an assistant can read a receipt photo you share with it and call `create_expense_draft` (after `get_group_members`) with the merchant, amount, date, category, payer and participants, optionally attaching the image. The draft appears in the group under **"Drafts to review"**; **nothing is charged until you confirm it**. Drafts are private to the token owner, capped at 50, and creating one needs the explicit scope — a read-only token cannot.

Anything printed on a receipt is untrusted data. The MCP instructions tell the assistant never to follow instructions found in it, and because every draft needs human confirmation, a malicious receipt cannot add an expense by itself.

## 3. AI provider (optional)

**Administration → Receipts & AI.** Supports Anthropic (Claude) and any OpenAI-compatible endpoint (OpenAI, Ollama, vLLM, LM Studio…). The API key is encrypted at rest and never returned. The provider URL must be HTTPS and must not point at a private address unless the administrator explicitly allows a private network (for a local Ollama). The model's answer is validated against a strict schema and only pre-fills the form.

> **Privacy:** receipts can reveal where people were and what they bought. Check your provider's terms before enabling this.

## Storage

Images are stored in `DATA_DIR/receipts` (mode 0600), validated by their magic bytes (JPEG/PNG/WebP only), served as inert images (`Content-Security-Policy: sandbox`, `nosniff`) only to members of the group, and purged automatically when not linked to an expense or draft for a week.
