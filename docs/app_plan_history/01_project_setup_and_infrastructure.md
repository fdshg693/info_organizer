# 実装プラン 01: プロジェクト基盤・インフラ構築

> 対象バージョン: MVP1
> 作成日: 2026-02-18

## 概要

Qwik + Qwik City によるフロントエンド/サーバーサイドの基盤構築と、Terraform による GCP インフラのコード管理を行う。

---

## Phase 1: Qwik プロジェクトのセットアップ

### 1-1. モノレポ構成の整備

- pnpm workspace を活用し、アプリケーション本体とインフラ定義を分離する
- 想定ディレクトリ構成:
  - `packages/app/` — Qwik アプリケーション
  - `packages/infra/` — Terraform 定義ファイル

### 1-2. Qwik City プロジェクトの初期化

- `create-qwik` CLI でプロジェクトを生成
- Cloud Run アダプター（`@qwik-city-plan` の SSR 対応）を導入
- Vite の設定を調整（ビルド出力先、環境変数の取り扱い）

### 1-3. 開発環境の整備

- ESLint + Prettier の設定
- TypeScript strict mode の有効化
- 環境変数管理（`.env.local` / `.env.production`）の仕組みを用意

---

## Phase 2: GCP インフラの Terraform 定義

### 2-1. GCP プロジェクト・基本リソース

- GCP プロジェクトの作成（または既存プロジェクトの参照）
- 必要な API の有効化:
  - Cloud Vision API
  - Cloud Firestore API
  - Cloud Storage API
  - Cloud Run API
  - Artifact Registry API

### 2-2. Firestore

- Firestore をネイティブモードでプロビジョニング
- ロケーション選定（`asia-northeast1` を想定）
- セキュリティルール: MVP では単一ユーザー前提のため、全許可で開始し段階的に絞る方針

### 2-3. Cloud Storage

- 画像保存用バケットの作成
- バケットのライフサイクルポリシー（将来的な容量管理の土台）
- CORS 設定（クライアントからの直接アップロードは行わないが、署名付き URL での画像表示に必要）

### 2-4. Cloud Run

- サービスの定義（CPU / メモリ / 同時実行数）
- Artifact Registry リポジトリの作成（Docker イメージ格納先）
- サービスアカウントの作成と最小権限の付与:
  - Firestore の読み書き
  - Cloud Storage の読み書き
  - Cloud Vision API の呼び出し

### 2-5. シークレット管理

- Cloud Vision API キーなどの機密情報は Secret Manager で管理
- Cloud Run からの参照設定

---

## Phase 3: CI/CD パイプラインの構築

### 3-1. ビルド・デプロイフロー

- Dockerfile の作成（Qwik SSR の本番ビルド）
- Artifact Registry へのプッシュ → Cloud Run へのデプロイ
- 手動デプロイ用のスクリプトを整備（MVP では GitHub Actions は利用しない）

### 3-2. ローカル開発のエミュレーション

- Firebase Emulator Suite（Firestore エミュレータ）をローカル開発で活用
- Cloud Vision API はエミュレータがないため、開発時はモック or 実 API 呼び出し

---

## 追加の考慮事項

### ライブラリ・ツール選定

| 領域                 | 候補                        | 選定理由・備考                                                     |
| -------------------- | --------------------------- | ------------------------------------------------------------------ |
| フレームワーク       | Qwik v1.x + Qwik City       | README で確定済み。Resumable なアーキテクチャにより初期ロード高速  |
| ビルドツール         | Vite 7.x                    | Qwik が Vite ベースのため必然                                      |
| パッケージマネージャ | pnpm                        | ワークスペース対応、ディスク効率が良い                             |
| IaC                  | Terraform + Google Provider | GCP リソースのコード管理。`google` / `google-beta` provider を使用 |
| Linter/Formatter     | ESLint + Prettier           | Qwik 用の ESLint プラグイン（`eslint-plugin-qwik`）を併用          |
| 型チェック           | TypeScript 5.x              | strict mode 推奨。Qwik のコンポーネント型に対応                    |

### 設計判断

- **モノレポ構成の採用**: アプリとインフラを同一リポジトリで管理することで、変更の追跡とデプロイの整合性を担保する。pnpm workspace で依存関係を分離する
- **Cloud Run の選定**: Qwik City の SSR はサーバーサイドレンダリングを前提とするため、静的ホスティング（Firebase Hosting 単体）ではなく Cloud Run を採用。コールドスタートは `min-instances: 0` で許容（MVP は低トラフィック前提）
- **Firestore ネイティブモード**: Datastore モードではなくネイティブモードを選択。リアルタイムリスナー機能は MVP では不要だが、将来的な拡張性を考慮
- **環境変数戦略**: `VITE_` プレフィックスの変数はクライアントに露出するため、API キー等の機密情報には使わない。サーバーサイド専用の環境変数は `server$` 関数内でのみ参照する
- **Terraform state 管理**: MVP 初期はローカル state でも可だが、早い段階で GCS バックエンドに移行することを推奨
