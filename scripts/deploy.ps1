#Requires -Version 5.1

<#
.SYNOPSIS
    Cloud Run への手動デプロイスクリプト

.DESCRIPTION
    packages/infra/terraform.tfvars を設定の source of truth として読み取り、
    Docker イメージのビルド・プッシュ・Cloud Run デプロイを行います。
    -GenerateEnv を指定すると .env.local を tfvars の値から自動生成します。

.USAGE
    .\scripts\deploy.ps1                        # ビルド＆デプロイ
    .\scripts\deploy.ps1 -NoCache               # Docker キャッシュ無効でビルド
    .\scripts\deploy.ps1 -Tag v1.0.0            # タグを手動指定
    .\scripts\deploy.ps1 -GenerateEnv           # .env.local を生成（デプロイなし）
    .\scripts\deploy.ps1 -GenerateEnv -Deploy   # .env.local 生成 + デプロイ

.PARAMETER Tag
    Docker イメージのタグ (デフォルト: git SHA + タイムスタンプ)

.PARAMETER NoCache
    Docker ビルドキャッシュを無効化 (docker build --no-cache)

.PARAMETER GenerateEnv
    terraform.tfvars の値から .env.local を生成する。
    単独指定時はデプロイを行わない。-Deploy と併用可能。

.PARAMETER Deploy
    -GenerateEnv と併用した場合に .env.local 生成後にデプロイも実行する。
    -GenerateEnv なしの場合は暗黙的にデプロイされるため不要。
#>

param(
    [string]$Tag,
    [switch]$NoCache,
    [switch]$GenerateEnv,
    [switch]$Deploy
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

# ============================================
# terraform.tfvars を読み取る
# ============================================
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent $ScriptDir
$TfVarsPath = Join-Path $RepoRoot "packages\infra\terraform.tfvars"

if (-not (Test-Path $TfVarsPath)) {
    Write-Error "terraform.tfvars が見つかりません: ${TfVarsPath}"
    exit 1
}

function Read-TfVars {
    param([string]$Path)
    $vars = @{}
    Get-Content $Path | ForEach-Object {
        if ($_ -match '^\s*(\w+)\s*=\s*"([^"]*)"') {
            $vars[$Matches[1]] = $Matches[2]
        }
    }
    return $vars
}

$TfVars = Read-TfVars $TfVarsPath

$ProjectId = $TfVars["project_id"]
$Region    = $TfVars["region"]
$AppName   = $TfVars["app_name"]

if (-not $ProjectId) { Write-Error "terraform.tfvars に project_id が未設定です"; exit 1 }
if (-not $Region)    { $Region = "asia-northeast1" }
if (-not $AppName)   { $AppName = "info-organizer" }

$StorageBucket = "${ProjectId}-${AppName}-images"

Write-Host "=== terraform.tfvars ==="
Write-Host "project_id: ${ProjectId}"
Write-Host "region:     ${Region}"
Write-Host "app_name:   ${AppName}"
Write-Host "bucket:     ${StorageBucket}"
Write-Host ""

# ============================================
# -GenerateEnv: .env.local を生成
# ============================================
if ($GenerateEnv) {
    $EnvPath = Join-Path $RepoRoot ".env.local"
    $EnvContent = @"
# ============================================
# ローカル開発用の環境変数
# terraform.tfvars から自動生成 (deploy.ps1 -GenerateEnv)
# ============================================

# GCP プロジェクト ID
GCP_PROJECT_ID=${ProjectId}

# Cloud Storage バケット名
STORAGE_BUCKET=${StorageBucket}

# Firestore エミュレータ（ローカル開発時）
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080

# Cloud Storage エミュレータ（ローカル開発時）
STORAGE_EMULATOR_HOST=127.0.0.1:9199

# ============================================
# VITE_ プレフィックスの変数はクライアントに露出します
# API キーなどの機密情報には絶対に使わないでください
# ============================================
"@
    Set-Content -Path $EnvPath -Value $EnvContent -Encoding UTF8
    Write-Host ">>> .env.local を生成しました: ${EnvPath}"
    Write-Host ""

    # -GenerateEnv 単独なら終了
    if (-not $Deploy) {
        Write-Host "=== 完了 (デプロイは -Deploy を追加してください) ==="
        exit 0
    }
}

# ============================================
# Docker ビルド & デプロイ
# ============================================
$Repo = "${Region}-docker.pkg.dev/${ProjectId}/${AppName}/${AppName}"

if (-not $Tag) {
    $GitSha = (git rev-parse --short HEAD 2>$null)
    if (-not $GitSha) { $GitSha = "nogit" }
    $Timestamp = Get-Date -Format "yyyyMMddHHmmss"
    $Tag = "${GitSha}-${Timestamp}"
}

$Image = "${Repo}:${Tag}"
$ImageLatest = "${Repo}:latest"

Write-Host "=== ビルド開始 ==="
Write-Host "Image:    ${Image}"
Write-Host "NoCache:  ${NoCache}"
Write-Host ""

# Docker イメージのビルド
Write-Host ">>> Docker イメージをビルド中..."
$buildArgs = @("-t", $Image, "-t", $ImageLatest, ".")
if ($NoCache) {
    $buildArgs = @("--no-cache") + $buildArgs
}
docker build @buildArgs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# Artifact Registry へプッシュ (ユニークタグ + latest)
Write-Host ">>> Artifact Registry へプッシュ中..."
docker push $Image
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
docker push $ImageLatest
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# Cloud Run へデプロイ (ユニークタグを指定して確実に新リビジョン作成)
Write-Host ">>> Cloud Run へデプロイ中..."
gcloud run deploy $AppName `
    --image $Image `
    --region $Region `
    --project $ProjectId `
    --platform managed `
    --allow-unauthenticated
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host ""
Write-Host "=== デプロイ完了 ==="
Write-Host "Tag: ${Tag}"
gcloud run services describe $AppName `
    --region $Region `
    --project $ProjectId `
    --format "value(status.url)"
