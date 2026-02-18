#!/usr/bin/env bash
set -euo pipefail

# ============================================
# 手動デプロイスクリプト
# 使用方法: ./scripts/deploy.sh
# ============================================

# 設定
PROJECT_ID="${GCP_PROJECT_ID:?GCP_PROJECT_ID 環境変数を設定してください}"
REGION="${GCP_REGION:-asia-northeast1}"
APP_NAME="info-organizer"
REPO="${REGION}-docker.pkg.dev/${PROJECT_ID}/${APP_NAME}/${APP_NAME}"
TAG="${1:-latest}"
IMAGE="${REPO}:${TAG}"

echo "=== ビルド開始 ==="
echo "Project: ${PROJECT_ID}"
echo "Region:  ${REGION}"
echo "Image:   ${IMAGE}"
echo ""

# Docker イメージのビルド
echo ">>> Docker イメージをビルド中..."
docker build -t "${IMAGE}" .

# Artifact Registry へプッシュ
echo ">>> Artifact Registry へプッシュ中..."
docker push "${IMAGE}"

# Cloud Run へデプロイ
echo ">>> Cloud Run へデプロイ中..."
gcloud run deploy "${APP_NAME}" \
  --image "${IMAGE}" \
  --region "${REGION}" \
  --project "${PROJECT_ID}" \
  --platform managed \
  --allow-unauthenticated

echo ""
echo "=== デプロイ完了 ==="
gcloud run services describe "${APP_NAME}" \
  --region "${REGION}" \
  --project "${PROJECT_ID}" \
  --format "value(status.url)"
