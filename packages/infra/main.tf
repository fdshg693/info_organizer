provider "google" {
  project = var.project_id
  region  = var.region
}

provider "google-beta" {
  project = var.project_id
  region  = var.region
}

# --------------------------------------------------
# GCP API の有効化
# --------------------------------------------------
resource "google_project_service" "apis" {
  for_each = toset([
    "vision.googleapis.com",
    "firestore.googleapis.com",
    "storage.googleapis.com",
    "run.googleapis.com",
    "artifactregistry.googleapis.com",
    "secretmanager.googleapis.com",
    "generativelanguage.googleapis.com",
  ])

  service            = each.value
  disable_on_destroy = false
}
