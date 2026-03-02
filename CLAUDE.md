# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Info Organizer (情報集約アプリ) — a screenshot/PDF/text extraction and information management app for parents managing school communications. Built with Qwik + GCP. Single-user MVP (no auth).

## Commands

| Task                | Command                                                 |
| ------------------- | ------------------------------------------------------- |
| Dev server (SSR)    | `pnpm dev`                                              |
| Build (production)  | `pnpm build && pnpm build.server`                       |
| Type check          | `pnpm build.types`                                      |
| Lint                | `pnpm lint`                                             |
| Format              | `pnpm fmt`                                              |
| Format check        | `pnpm fmt.check`                                        |
| Firebase emulators  | `pnpm emulator`                                         |
| Preview build       | `pnpm build.preview && pnpm preview`                    |
| Deploy to Cloud Run | `GCP_PROJECT_ID=<id> ./scripts/deploy.sh [tag]`         |
| Terraform (infra)   | `cd packages/infra && terraform init && terraform plan` |

## Architecture

**Monorepo** (pnpm workspaces): root is the Qwik app, `packages/infra` is Terraform IaC.

### Tech Stack

- **Frontend/SSR:** Qwik + Qwik City (v1.19.0), Vite (v7.3.1), TypeScript (strict)
- **Cloud:** GCP — Cloud Run (hosting), Firestore (database), Cloud Storage (images), Cloud Vision API (OCR), Gemini API (AI summary)
- **IaC:** Terraform (>= 1.5) targeting asia-northeast1
- **Container:** Multi-stage Docker build → distroless Node 20 image

### Key Patterns

- **`server$` / `routeAction$` / `routeLoader$` / API routes (`onPost`)**: All GCP API calls (Vision, Firestore, Storage) go through Qwik server functions to protect API keys. No client-side Firebase SDK. **Note**: File uploads use API routes (`onPost`) instead of `server$` because Qwik's `server$` does not correctly serialize File objects from FormData.
- **Admin SDK on server side**: `@google-cloud/vision`, `@google-cloud/firestore`, `@google-cloud/storage` used directly in server functions.
- **Signed URLs**: Cloud Storage images served via time-limited signed URLs (1-hour expiration).
- **Validation**: `zod` (v4) for request body schema validation.
- **Path alias**: `~/` maps to `src/` in imports.
- **CSS Modules**: Built-in to Qwik. All component/route styles use `.module.css` files with CSS custom properties defined in `src/global.css`.

### Entry Points

- `src/entry.ssr.tsx` — Main SSR entry (used by dev server)
- `src/entry.cloud-run.tsx` — Production Node.js HTTP server (port 8080)
- `src/root.tsx` — Root component with QwikCityProvider, `lang="ja"`
- `adapters/cloud-run/vite.config.ts` — Cloud Run adapter build config

### Server-side Library Layer (`src/lib/`)

- **`vision.ts`** — Cloud Vision API client. `detectText()` uses `TEXT_DETECTION` for images, `detectTextFromPdf()` uses `batchAnnotateFiles` for PDFs. Singleton client pattern.
- **`storage.ts`** — Cloud Storage operations. `uploadImage()` saves to `images/{docId}/original.{ext}`, `getSignedUrl()` returns 1-hour signed URLs, `deleteImage()` removes files.
- **`firestore.ts`** — Firestore CRUD. `createDocument()`, `getDocument()`, `listDocuments()` (with optional category filter, ordered by `createdAt` desc), `updateDocument()`, `deleteDocument()`, `getCategories()` (unique category list).
- **`validation.ts`** — Zod schemas for file upload (JPEG/PNG/PDF, max 10MB, uses `superRefine` for short-circuit), document save (`imageUrl` optional, defaults to empty string), and document update. `isPdfFile()` helper for type detection.
- **`gemini.ts`** — Gemini API client (`@google/generative-ai`). `generateSummary(text)` sends extracted text with a school-document-optimized prompt to generate 2-3 sentence summaries. Singleton model pattern. Uses `GEMINI_API_KEY` env var and `GEMINI_MODEL` (default: `gemini-2.0-flash`).
- **`server-functions.ts`** — Orchestration layer. `uploadAndOcr()` combines Storage upload + Vision OCR in one flow (generates UUID for documentId, auto-detects PDF vs image for OCR method). `saveDocument()` and `deleteDocumentWithImage()` for Firestore + Storage coordination. `generateDocumentSummary(text)` wraps Gemini API for AI summary generation.

### UI Layer (`src/components/ui/`)

Reusable UI components with CSS Modules:

- **`button.tsx`** — Button component with `primary` / `secondary` / `danger` variants. Supports disabled state, type prop, and Qwik's `Slot` for children.
- **`loading-spinner.tsx`** — Animated CSS spinner with `sm` / `md` / `lg` sizes and optional label. Uses `role="status"` for accessibility.
- **`confirm-dialog.tsx`** — Modal dialog using native `<dialog>` element with `showModal()`. Supports `danger` / `primary` variants. Controlled via `open` prop with `onConfirm$` / `onCancel$` callbacks.
- **`category-suggest.tsx`** — Combobox-style input with dropdown suggestion list. Filters existing categories by user input. Supports keyboard navigation (ArrowUp/Down, Enter, Escape). Uses ARIA attributes (`role="combobox"`, `aria-expanded`, `role="listbox"`).

### Layout (`src/routes/layout.tsx`)

Common app layout wrapping all routes via Qwik City's `Slot`:

- Sticky header with app name (link to home) and contextual navigation (「+ 新規登録」on home, 「← 一覧に戻る」on other pages)
- Centered `<main>` with `max-width: 48rem`
- CSS Module: `layout.module.css`

### Styling Strategy

- **`src/global.css`** — CSS reset, custom properties (colors, spacing, typography, borders, shadows), focus ring styles
- **CSS Modules** — Each route and component has co-located `.module.css` files
- **CSS Custom Properties** — All design tokens defined as `--color-*`, `--space-*`, `--font-size-*`, `--radius-*`, `--shadow-*` variables
- **No external CSS framework** — Pure CSS with custom properties for consistency

### Route Structure (implemented)

- `/` — Document list with category chip filters (URL query param `?category=`, active state uses `useLocation()`), card layout with title/summary/thumbnails (PDF badge for PDF files, "Aa" text icon placeholder for text-only documents), relative date display, empty state with CTA
- `/new` — Two-step card flow: (1) drag-area file upload (JPEG/PNG/PDF) + OCR via `POST /api/ocr` endpoint **or** "画像なしでテキストを直接入力する" link to skip OCR, (2) title + summary (with「AI で概要を生成」button) + extracted text (label changes to "テキスト" in text-only mode) + category suggest + memo + save via `routeAction$`. When no image is uploaded, `documentId` is auto-generated (UUID) at save time and `imageUrl` is stored as empty string.
- `/api/ocr` — API endpoint (`onPost`) for file upload + OCR. Uses standard multipart/form-data (not `server$`) to properly handle File objects.
- `/api/summary` — API endpoint (`onPost`) for AI summary generation. Receives `{ text: string }`, calls Gemini API, returns `{ success, data: { summary } }`.
- `/documents/[id]` — Detail view with title (page heading), summary, image display via signed URL (or PDF download link; hidden when `imageUrl` is empty), structured card layout, confirm dialog for delete. Uses `ConfirmDialog` component instead of `window.confirm()`
- `/documents/[id]/edit` — Styled edit form with title, summary (with「AI で概要を生成」button), extracted text, `CategorySuggest` component, memo, cancel/save buttons

### Firestore Data Model

```
documents/{documentId}/
  ├── title: string (empty = 未設定, v0.2 追加)
  ├── summary: string (empty = 未設定, AI生成可能, v0.2 追加)
  ├── extractedText: string
  ├── category: string (empty = "未分類")
  ├── memo: string
  ├── imageUrl: string (empty = 画像なし/テキスト直接入力)
  ├── ocrRawResult: map
  ├── createdAt: timestamp
  └── updatedAt: timestamp
```

**後方互換性**: 既存ドキュメントに `title`/`summary` が未設定の場合は空文字にフォールバック（マイグレーション不要）。

Cloud Storage path: `gs://{bucket}/images/{documentId}/original.{ext}`

### Infrastructure (packages/infra/)

Terraform manages: Firestore (native mode), Cloud Storage (with lifecycle), Cloud Run (min=0, max=2), Artifact Registry, IAM service account, Secret Manager for Gemini API key. All in asia-northeast1.

**認証方式の違い:**
- **Cloud Vision API / Firestore / Cloud Storage** — ADC（Application Default Credentials）。Cloud Run サービスアカウントの IAM ロールで自動認証。Secret Manager 不要。
- **Gemini API** — API キー認証（`@google/generative-ai` が ADC 非対応のため）。Secret Manager 経由で `GEMINI_API_KEY` 環境変数を Cloud Run に注入。

## Local Development

1. `pnpm install`
2. Copy `.env.local.example` → `.env.local` and fill in GCP project values
3. `pnpm emulator` — starts Firestore (port 8080) and Storage (port 9199) emulators with UI on port 4000
4. `pnpm dev` — starts Vite dev server with SSR

Environment variables `FIRESTORE_EMULATOR_HOST` and `STORAGE_EMULATOR_HOST` in `.env.local` point the Admin SDK to local emulators. Cloud Vision API has no emulator — requires real GCP credentials locally. Gemini API requires `GEMINI_API_KEY` in `.env.local`.

## Versioning & Implementation Process

- `docs/app_version/` — Version specs. Highest number = current target; previous = completed.
- `docs/app_plan_history/` — Granular implementation task plans (3 phases for MVP).
- After implementing, update this `CLAUDE.md` with new details. For subfolder-specific guidance, create a `CLAUDE.md` within that subfolder.
- Do NOT modify `.claude/CLAUDE.md` (user-managed).
