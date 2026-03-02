# --------------------------------------------------
# Secret Manager — 機密情報の管理
# --------------------------------------------------

# Gemini API キー（AI 概要生成用）
resource "google_secret_manager_secret" "gemini_api_key" {
  secret_id = "${var.app_name}-gemini-api-key"

  replication {
    auto {}
  }

  depends_on = [google_project_service.apis]
}

# Gemini API キーの初期バージョン（プレースホルダー）
# terraform apply 後に gcloud で実際の値に差し替える
resource "google_secret_manager_secret_version" "gemini_api_key_initial" {
  secret      = google_secret_manager_secret.gemini_api_key.id
  secret_data = "REPLACE_ME"

  lifecycle {
    ignore_changes = [secret_data]
  }
}
