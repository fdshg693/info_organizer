# --------------------------------------------------
# Cloud Storage — 画像保存用バケット
# --------------------------------------------------
resource "google_storage_bucket" "images" {
  name          = "${var.project_id}-${var.app_name}-images"
  location      = var.region
  storage_class = "STANDARD"

  uniform_bucket_level_access = true

  # ライフサイクル（将来的な容量管理の土台）
  lifecycle_rule {
    condition {
      age = 365
    }
    action {
      type          = "SetStorageClass"
      storage_class = "NEARLINE"
    }
  }

  # CORS 設定（署名付き URL での画像表示に必要）
  cors {
    origin          = ["*"]
    method          = ["GET", "HEAD"]
    response_header = ["Content-Type"]
    max_age_seconds = 3600
  }

  depends_on = [google_project_service.apis]
}
