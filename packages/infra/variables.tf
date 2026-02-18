variable "project_id" {
  description = "GCP プロジェクト ID"
  type        = string
}

variable "region" {
  description = "GCP リージョン"
  type        = string
  default     = "asia-northeast1"
}

variable "app_name" {
  description = "アプリケーション名（リソースの命名に使用）"
  type        = string
  default     = "info-organizer"
}
