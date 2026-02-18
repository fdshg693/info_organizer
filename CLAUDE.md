# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Info Organizer (情報集約アプリ) — a screenshot/PDF/text extraction and information management app for parents managing school communications. Built with Qwik + GCP. Single-user MVP (no auth).

## Commands

| Task | Command |
|------|---------|
| Dev server (SSR) | `pnpm dev` |
| Build (production) | `pnpm build && pnpm build.server` |
| Type check | `pnpm build.types` |
| Lint | `pnpm lint` |
| Format | `pnpm fmt` |
| Format check | `pnpm fmt.check` |
| Firebase emulators | `pnpm emulator` |
| Preview build | `pnpm build.preview && pnpm preview` |
| Deploy to Cloud Run | `GCP_PROJECT_ID=<id> ./scripts/deploy.sh [tag]` |
| Terraform (infra) | `cd packages/infra && terraform init && terraform plan` |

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
- **Path alias**: `~/` maps to `src/` in imports.
- **CSS Modules**: Built-in to Qwik; Tailwind CSS optional for rapid development.

### Entry Points
- `src/entry.ssr.tsx` — Main SSR entry (used by dev server)
- `src/entry.cloud-run.tsx` — Production Node.js HTTP server (port 8080)
- `src/root.tsx` — Root component with QwikCityProvider, `lang="ja"`
- `adapters/cloud-run/vite.config.ts` — Cloud Run adapter build config

### Route Structure (MVP target)
- `/` — Document list view
- `/new` — Upload & register (image → OCR → edit → save)
- `/documents/:id` — Detail view
- `/documents/:id/edit` — Edit form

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
