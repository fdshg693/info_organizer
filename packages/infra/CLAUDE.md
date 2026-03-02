# packages/infra — Terraform IaC

## Overview

Terraform configuration for all GCP infrastructure. Single-environment MVP setup targeting `asia-northeast1`. Uses local state (GCS backend commented out in `versions.tf` for future migration).

## Commands

```bash
cd packages/infra
terraform init          # Initialize providers
terraform plan          # Preview changes
terraform apply         # Apply changes
terraform output        # Show deployed resource URLs/names
```

## Variables & Configuration

Defined in `variables.tf`. Supplied via `terraform.tfvars` (git-ignored; see `terraform.tfvars.example`).

| Variable     | Default           | Description                    |
| ------------ | ----------------- | ------------------------------ |
| `project_id` | (required)        | GCP project ID                 |
| `region`     | `asia-northeast1` | GCP region for all resources   |
| `app_name`   | `info-organizer`  | Prefix used in resource naming |

## Resource Map

| File                   | Resource Type                | Key Details                                                                               |
| ---------------------- | ---------------------------- | ----------------------------------------------------------------------------------------- |
| `main.tf`              | Provider config + API enable | Enables 7 GCP APIs via `for_each`; `disable_on_destroy = false`                           |
| `firestore.tf`         | Firestore database           | Native mode, `(default)` database, uses `google-beta` provider                            |
| `storage.tf`           | Cloud Storage bucket         | Uniform ACL; 365-day lifecycle → Nearline; CORS for signed URLs                           |
| `cloud_run.tf`         | Cloud Run v2 service + IAM   | Scale 0–2, 1 CPU / 512Mi, port 3000; public access (`allUsers`)                           |
| `artifact_registry.tf` | Artifact Registry repo       | Docker format, stores container images                                                    |
| `secret_manager.tf`    | Secret Manager secrets       | Vision API key + Gemini API key; actual values set manually via `gcloud`                  |
| `iam.tf`               | Service account + IAM roles  | Least-privilege SA for Cloud Run (see below)                                              |
| `outputs.tf`           | Terraform outputs            | `cloud_run_url`, `storage_bucket_name`, `artifact_registry_repo`, `service_account_email` |

## Key Patterns

- **Naming convention**: All resources use `var.app_name` prefix (e.g., `info-organizer-run-sa`, `{project_id}-info-organizer-images`).
- **API dependency chain**: Most resources use `depends_on = [google_project_service.apis]` to ensure APIs are enabled first.
- **Least-privilege IAM** (`iam.tf`): Single SA (`{app_name}-run-sa`) with exactly 4 roles — `datastore.user`, `storage.objectAdmin`, `serviceusage.serviceUsageConsumer`, `secretmanager.secretAccessor`.
- **Public access (MVP)**: Cloud Run allows unauthenticated invocation via `allUsers` IAM binding — no auth by design for single-user MVP.
- **Secret Manager**: Only creates the secret resources; actual values must be added manually post-apply (`gcloud secrets versions add`). Manages Vision API key and Gemini API key.
- **Cloud Run env vars** injected via Terraform: `NODE_ENV`, `STORAGE_BUCKET`, `GCP_PROJECT_ID` (plain values), `GEMINI_API_KEY` (from Secret Manager). Container image tag defaults to `latest`.
- **Container port**: 3000 (matches `src/entry.cloud-run.tsx` server).

## Important Notes

- **State file**: Local backend. `.tfstate` and `.tfvars` are git-ignored. Migrate to GCS backend before team collaboration.
- **Provider versions**: `hashicorp/google` and `hashicorp/google-beta` both pinned to `~> 5.0`. Terraform `>= 1.5` required.
- **Firestore**: Uses `google-beta` provider (required for `google_firestore_database`). Database name is `(default)` — cannot be changed without recreating.
- **Storage lifecycle**: Images auto-transition to Nearline after 365 days. CORS allows `GET`/`HEAD` from any origin for signed URL display.
