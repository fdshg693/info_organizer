# --------------------------------------------------
# Secret Manager — 機密情報の管理
# --------------------------------------------------

# Cloud Vision API キーなどの機密情報用シークレット
# 実際の値は Terraform 外で手動設定する（terraform apply 後に gcloud コマンドで追加）
resource "google_secret_manager_secret" "vision_api_key" {
  secret_id = "${var.app_name}-vision-api-key"

  replication {
    auto {}
  }

  depends_on = [google_project_service.apis]
}

# Gemini API キー（AI 概要生成用）
# 実際の値は terraform apply 後に手動設定:
#   gcloud secrets versions add {app_name}-gemini-api-key --data-file=- <<< "YOUR_API_KEY"
resource "google_secret_manager_secret" "gemini_api_key" {
  secret_id = "${var.app_name}-gemini-api-key"

  replication {
    auto {}
  }

  depends_on = [google_project_service.apis]
}
