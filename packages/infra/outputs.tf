output "cloud_run_url" {
  description = "Cloud Run サービスの URL"
  value       = google_cloud_run_v2_service.app.uri
}

output "storage_bucket_name" {
  description = "画像保存用 Cloud Storage バケット名"
  value       = google_storage_bucket.images.name
}

output "artifact_registry_repo" {
  description = "Docker イメージリポジトリ"
  value       = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.app.repository_id}"
}

output "service_account_email" {
  description = "Cloud Run サービスアカウント"
  value       = google_service_account.cloud_run.email
}
