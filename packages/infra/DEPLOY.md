# デプロイ手順

## 前提条件

- Docker Desktop が起動していること
- `gcloud` CLI がインストール済みで、ログイン済みであること
- `packages/infra/terraform.tfvars` が設定済みであること（全設定の source of truth）

```bash
# GCP ログイン（初回のみ）
gcloud auth login

# Artifact Registry への Docker 認証（初回のみ）
gcloud auth configure-docker asia-northeast1-docker.pkg.dev
```

## 初回セットアップ

> **重要:** Terraform は Cloud Run サービス定義に `:latest` タグを指定します。
> Artifact Registry にイメージが存在しない状態で `terraform apply` すると
> Cloud Run の起動に失敗します。必ず以下の順序で実行してください。

### 1. terraform.tfvars を作成

```bash
cd packages/infra
cp terraform.tfvars.example terraform.tfvars
# terraform.tfvars の project_id を自分の GCP プロジェクト ID に書き換える
```

### 2. Terraform でインフラ構築（Cloud Run 以外）

```bash
terraform init
terraform plan     # 内容を確認
terraform apply    # リソース作成（Cloud Run はイメージ未存在で起動失敗するが正常）
```

### 3. Secret Manager に実際の API キーを設定

> **重要:** Terraform はシークレットにプレースホルダー値（`REPLACE_ME`）で初期バージョンを
> 作成します。Cloud Run が正常に動作するには、**実際の API キーで上書き**する必要があります。
> `lifecycle { ignore_changes }` により、gcloud で値を更新しても Terraform が差分を検出することはありません。

```bash
# Gemini API キー（AI 概要生成に必要）
echo -n "YOUR_GEMINI_API_KEY" | gcloud secrets versions add info-organizer-gemini-api-key --data-file=-
```

> **Note:** Cloud Vision API（OCR）は API キーではなく ADC（Application Default Credentials）で認証します。
> Cloud Run のサービスアカウントに付与された IAM ロールで自動認証されるため、Secret Manager への登録は不要です。

### 4. 初回イメージをビルド＆デプロイ

```powershell
# リポジトリルートで実行
.\scripts\deploy.ps1 -NoCache
```

deploy.ps1 が `:latest` とユニークタグの両方をプッシュし、Cloud Run にデプロイします。
これにより Terraform で失敗していた Cloud Run が正常に起動します。

### 5. ローカル開発用 .env.local を生成

```powershell
.\scripts\deploy.ps1 -GenerateEnv
```

terraform.tfvars の値から `.env.local` を自動生成します。

## 2回目以降のデプロイ

何を変更したかに応じて、実行するコマンドが異なります。

### アプリコード（src/ 配下）を変更した場合

deploy.ps1 だけで完了します。Terraform の再適用は不要です。

```powershell
.\scripts\deploy.ps1
```

### Dockerfile を変更した場合

キャッシュ無効でビルドしてください。Terraform の再適用は不要です。

```powershell
.\scripts\deploy.ps1 -NoCache
```

### インフラ設定（.tf ファイル）を変更した場合

Terraform の再適用が必要です。アプリコードに変更がなければ deploy.ps1 は不要です。

```bash
cd packages/infra
terraform plan     # 差分を確認
terraform apply
```

### terraform.tfvars の値を変更した場合

Terraform と deploy.ps1 の両方が tfvars を参照しているため、両方の再適用が必要です。

```bash
# 1. インフラ更新
cd packages/infra && terraform apply

# 2. ローカル環境変数を再生成
.\scripts\deploy.ps1 -GenerateEnv

# 3. アプリを再デプロイ
.\scripts\deploy.ps1
```

## deploy.ps1 オプション一覧

| オプション             | 説明                                                      |
| ---------------------- | --------------------------------------------------------- |
| (なし)                 | ビルド＆デプロイ（タグは自動生成）                        |
| `-NoCache`             | Docker ビルドキャッシュを無効化                           |
| `-Tag <tag>`           | イメージタグを手動指定                                    |
| `-GenerateEnv`         | `.env.local` を terraform.tfvars から生成（デプロイなし） |
| `-GenerateEnv -Deploy` | `.env.local` 生成 + デプロイ                              |

## 設定の管理

`packages/infra/terraform.tfvars` が唯一の設定元です。

```
terraform.tfvars  ──→  deploy.ps1 が読み取り
     │                    ├── Docker イメージの命名
     │                    ├── gcloud deploy 先の指定
     │                    └── .env.local の生成 (-GenerateEnv)
     │
     └──────────────→  Terraform が読み取り
                          ├── GCP リソース作成
                          └── Cloud Run 環境変数の設定
```

## トラブルシューティング

### イメージが反映されない

Cloud Run がキャッシュ済みイメージを使っている可能性があります。`-NoCache` でビルドし直してください。deploy.ps1 はデプロイごとにユニークタグ（例: `c6a5775-20260301153000`）を使用するため、Cloud Run は確実に新しいイメージをプルします。

```powershell
.\scripts\deploy.ps1 -NoCache
```

### terraform apply でイメージタグの差分が出る

`cloud_run.tf` に `lifecycle { ignore_changes = [image] }` を設定済みのため、通常は発生しません。もし差分が出る場合は Terraform のバージョンを確認してください。

### terraform apply で Secret not found エラーが出る

Cloud Run がシークレットの `versions/latest` を参照するため、シークレットに1つもバージョンがないとエラーになります。Terraform はプレースホルダー初期バージョンを自動作成しますが、既存環境でバージョンが削除されている場合は手動で追加してください。

```bash
echo -n "REPLACE_ME" | gcloud secrets versions add info-organizer-gemini-api-key --data-file=-
```

### Artifact Registry に認証できない

```bash
gcloud auth configure-docker asia-northeast1-docker.pkg.dev
```
