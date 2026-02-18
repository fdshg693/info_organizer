terraform {
  required_version = ">= 1.5"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.0"
    }
    google-beta = {
      source  = "hashicorp/google-beta"
      version = "~> 5.0"
    }
  }

  # MVP初期はローカルstate。早い段階でGCSバックエンドに移行推奨
  # backend "gcs" {
  #   bucket = "info-organizer-tf-state"
  #   prefix = "terraform/state"
  # }
}
