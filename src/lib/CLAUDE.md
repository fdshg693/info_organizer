# src/lib/ — Server-side Library Layer

All modules in this directory run **server-side only** (within `server$`, `routeAction$`, `routeLoader$`).

## Modules

| File | Purpose |
|------|---------|
| `vision.ts` | Cloud Vision API client (`TEXT_DETECTION`). Singleton `ImageAnnotatorClient`. |
| `storage.ts` | Cloud Storage: upload, signed URL (1h), delete. Reads `STORAGE_BUCKET` env var. |
| `firestore.ts` | Firestore CRUD for `documents` collection. Singleton `Firestore` client. |
| `validation.ts` | Zod schemas: `imageUploadSchema` (JPEG/PNG, ≤10MB), `documentSaveSchema`, `documentUpdateSchema`. |
| `server-functions.ts` | Orchestration: `uploadAndOcr()` (UUID gen → Storage upload → OCR), `saveDocument()`, `deleteDocumentWithImage()`. |

## Patterns

- **Singleton clients**: Vision, Storage, Firestore clients are lazily initialized and reused across requests.
- **`documentId` pre-generation**: `crypto.randomUUID()` generates IDs before Firestore doc creation, enabling Storage path alignment.
- **Date serialization**: Firestore `Timestamp` → JS `Date` conversion happens in `toDocumentData()`. Route loaders convert to ISO strings for client transfer.
