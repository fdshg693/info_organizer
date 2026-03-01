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
- **Cloud:** GCP — Cloud Run (hosting), Firestore (database), Cloud Storage (images), Cloud Vision API (OCR)
- **IaC:** Terraform (>= 1.5) targeting asia-northeast1
- **Container:** Multi-stage Docker build → distroless Node 20 image

### Key Patterns

- **`server$` / `routeAction$` / `routeLoader$`**: All GCP API calls (Vision, Firestore, Storage) go through Qwik server functions to protect API keys. No client-side Firebase SDK.
- **Admin SDK on server side**: `@google-cloud/vision`, `@google-cloud/firestore`, `@google-cloud/storage` used directly in server functions.
- **Signed URLs**: Cloud Storage images served via time-limited signed URLs (1-hour expiration).
- **Validation**: `zod` (v4) for request body schema validation.
- **Path alias**: `~/` maps to `src/` in imports.
- **CSS Modules**: Built-in to Qwik; Tailwind CSS optional for rapid development.

### Entry Points

- `src/entry.ssr.tsx` — Main SSR entry (used by dev server)
- `src/entry.cloud-run.tsx` — Production Node.js HTTP server (port 8080)
- `src/root.tsx` — Root component with QwikCityProvider, `lang="ja"`
- `adapters/cloud-run/vite.config.ts` — Cloud Run adapter build config

### Server-side Library Layer (`src/lib/`)

- **`vision.ts`** — Cloud Vision API client. `detectText()` uses `TEXT_DETECTION` to extract text from image buffers. Singleton client pattern.
- **`storage.ts`** — Cloud Storage operations. `uploadImage()` saves to `images/{docId}/original.{ext}`, `getSignedUrl()` returns 1-hour signed URLs, `deleteImage()` removes files.
- **`firestore.ts`** — Firestore CRUD. `createDocument()`, `getDocument()`, `listDocuments()` (with optional category filter, ordered by `createdAt` desc), `updateDocument()`, `deleteDocument()`, `getCategories()` (unique category list).
- **`validation.ts`** — Zod schemas for image upload (JPEG/PNG, max 10MB), document save, and document update.
- **`server-functions.ts`** — Orchestration layer. `uploadAndOcr()` combines Storage upload + Vision OCR in one flow (generates UUID for documentId). `saveDocument()` and `deleteDocumentWithImage()` for Firestore + Storage coordination.

### Route Structure (implemented)

- `/` — Document list with category filter, signed image URLs, links to detail/new
- `/new` — Two-step flow: (1) image upload + OCR via `server$`, (2) edit text + save via `routeAction$`
- `/documents/[id]` — Detail view with image, text, metadata. Delete action removes both Firestore doc and Storage image.
- `/documents/[id]/edit` — Edit form for text, category, memo with `routeAction$` update

### Firestore Data Model

```
documents/{documentId}/
  ├── extractedText: string
  ├── category: string (empty = "未分類")
  ├── memo: string
  ├── imageUrl: string
  ├── ocrRawResult: map
  ├── createdAt: timestamp
  └── updatedAt: timestamp
```

Cloud Storage path: `gs://{bucket}/images/{documentId}/original.{ext}`

### Infrastructure (packages/infra/)

Terraform manages: Firestore (native mode), Cloud Storage (with lifecycle), Cloud Run (min=0, max=2), Artifact Registry, IAM service account, Secret Manager for Vision API key. All in asia-northeast1.

## Local Development

1. `pnpm install`
2. Copy `.env.local.example` → `.env.local` and fill in GCP project values
3. `pnpm emulator` — starts Firestore (port 8080) and Storage (port 9199) emulators with UI on port 4000
4. `pnpm dev` — starts Vite dev server with SSR

Environment variables `FIRESTORE_EMULATOR_HOST` and `STORAGE_EMULATOR_HOST` in `.env.local` point the Admin SDK to local emulators. Cloud Vision API has no emulator — requires real GCP credentials locally.

## Versioning & Implementation Process

- `docs/app_version/` — Version specs. Highest number = current target; previous = completed.
- `docs/app_plan_history/` — Granular implementation task plans (3 phases for MVP).
- After implementing, update this `CLAUDE.md` with new details. For subfolder-specific guidance, create a `CLAUDE.md` within that subfolder.
- Do NOT modify `.claude/CLAUDE.md` (user-managed).
