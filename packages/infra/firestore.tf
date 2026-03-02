# --------------------------------------------------
# Firestore（ネイティブモード）
# --------------------------------------------------
resource "google_firestore_database" "default" {
  provider    = google-beta
  name        = "(default)"
  location_id = var.region
  type        = "FIRESTORE_NATIVE"

  depends_on = [google_project_service.apis]
}

# --------------------------------------------------
# Firestore 複合インデックス
# --------------------------------------------------

# カテゴリ絞り込み + 作成日降順ソート用
resource "google_firestore_index" "documents_category_created_at" {
  project    = var.project_id
  database   = google_firestore_database.default.name
  collection = "documents"

  fields {
    field_path = "category"
    order      = "ASCENDING"
  }

  fields {
    field_path = "createdAt"
    order      = "DESCENDING"
  }

  depends_on = [google_firestore_database.default]
}
