# 実装プラン 06: AI 概要生成機能（Gemini API）

> 対象バージョン: v0.2
> 作成日: 2026-03-02
> 前提: プラン 04（02_1）の完了（`summary` フィールドの存在）
> 対象機能: 機能5（AI概要生成機能）

## 概要

抽出されたテキストを元に Gemini API でドキュメントの概要を自動生成する機能を追加する。生成された概要は `summary` フィールドに反映され、ユーザーが保存前に確認・編集できる。

---

## Phase 1: Gemini API の基盤構築

### 1-1. Gemini API クライアントの実装（`src/lib/gemini.ts`）

- `@google-cloud/vertexai` または `@google/generative-ai` パッケージを導入
  - GCP 上での運用を考慮し、Vertex AI 経由の Gemini API を推奨
  - ローカル開発では API キー認証、本番では サービスアカウント認証
- シングルトンパターンでクライアントインスタンスを管理（既存の `vision.ts` と同様のパターン）
- `generateSummary(text: string): Promise<string>` 関数を実装
  - 入力: 抽出テキスト
  - 出力: 生成された概要テキスト
  - モデル: `gemini-2.0-flash`（コスト・速度のバランスが良い）

### 1-2. プロンプト設計

- 学校からの連絡文書の概要生成に最適化したプロンプト:
  - 日本語で概要を生成するよう指示
  - 重要な日時・場所・持ち物などのキー情報を含めるよう指示
  - 概要の長さを 2〜3 文程度に制限
  - 元テキストが短い場合はそのまま返すよう指示
- プロンプトはコード内に定数として定義（MVP ではハードコード、将来的に外部化も可能）

### 1-3. エラーハンドリング

- API 呼び出し失敗時のエラーメッセージ返却
- レート制限超過時のハンドリング
- テキストが空の場合は API を呼び出さずにエラーを返す

---

## Phase 2: API ルートの実装

### 2-1. API エンドポイントの作成（`src/routes/api/summary/index.ts`）

- `onPost` ハンドラを実装
- リクエストボディ: `{ text: string }`（抽出テキスト）
- レスポンス: `{ success: boolean, summary?: string, error?: string }`
- バリデーション: `text` が空でないことを検証

### 2-2. サーバー関数の追加（`src/lib/server-functions.ts`）

- `generateDocumentSummary(text: string): Promise<string>` を追加
- `gemini.ts` の `generateSummary()` を呼び出すラッパー
- エラーハンドリングを含む

---

## Phase 3: UI の実装

### 3-1. 新規登録画面への「AI で概要を生成」ボタン追加（`src/routes/new/index.tsx`）

- 概要入力フィールド（プラン 04 で追加済み）の近くにボタンを配置
- ボタンの挙動:
  1. クリック時、抽出テキスト（または手入力テキスト）を取得
  2. テキストが空の場合はエラーメッセージを表示（「テキストを入力してから生成してください」）
  3. `POST /api/summary` にリクエスト送信
  4. 生成中はボタンをローディング状態に変更（`LoadingSpinner` コンポーネントを活用）
  5. 生成完了後、概要フィールドに結果を反映
  6. ユーザーが内容を確認・編集した後に保存
- ボタンスタイル: セカンダリボタンに AI アイコン的な表示（テキストのみでも可）

### 3-2. 編集画面への「AI で概要を生成」ボタン追加（`src/routes/documents/[id]/edit/index.tsx`）

- 新規登録画面と同様の「AI で概要を生成」ボタンを配置
- 既存の概要テキストがある場合:
  - ボタンクリックで上書き確認なしに生成結果で概要フィールドを更新
  - ユーザーが保存前に内容を確認・編集できるため、別途確認ダイアログは不要

### 3-3. 共通コンポーネント化の検討

- 新規登録画面と編集画面で「AI 概要生成」のロジックが共通するため、必要に応じて共通化
  - ただし MVP ではシンプルさを優先し、各画面で個別実装でも可
  - ロジックが複雑化した場合はカスタムフック or コンポーネントに抽出

---

## Phase 4: 環境変数・設定

### 4-1. 環境変数の追加

- `.env.local` に Gemini API 関連の設定を追加:
  - `GEMINI_MODEL`（モデル名、デフォルト: `gemini-2.0-flash`）
  - Vertex AI 利用の場合: `GCP_PROJECT_ID`（既存）と `GCP_LOCATION`（`asia-northeast1`）
  - API キー利用の場合: `GEMINI_API_KEY`
- `.env.local.example` を更新

### 4-2. Terraform / インフラの更新（必要に応じて）

- Vertex AI API の有効化（`packages/infra/` の Terraform 定義に追加）
- Cloud Run サービスアカウントに Vertex AI 呼び出し権限を付与
- または Gemini API キーを Secret Manager に追加

---

## 変更対象ファイル一覧

| ファイル                                         | 変更内容                                                |
| ------------------------------------------------ | ------------------------------------------------------- |
| `src/lib/gemini.ts`                              | 新規作成: Gemini API クライアント + `generateSummary()` |
| `src/lib/server-functions.ts`                    | `generateDocumentSummary()` 追加                        |
| `src/routes/api/summary/index.ts`                | 新規作成: AI 概要生成 API エンドポイント                |
| `src/routes/new/index.tsx`                       | 「AI で概要を生成」ボタン追加                           |
| `src/routes/new/index.module.css`                | ボタンのスタイル追加                                    |
| `src/routes/documents/[id]/edit/index.tsx`       | 「AI で概要を生成」ボタン追加                           |
| `src/routes/documents/[id]/edit/edit.module.css` | ボタンのスタイル追加                                    |
| `.env.local.example`                             | Gemini API 関連の環境変数追加                           |
| `package.json`                                   | Gemini API クライアントパッケージ追加                   |

---

## ライブラリ・ツール選定

| 領域                    | 候補                     | 選定理由・備考                                                                 |
| ----------------------- | ------------------------ | ------------------------------------------------------------------------------ |
| Gemini API クライアント | `@google-cloud/vertexai` | GCP ネイティブ。サービスアカウント認証でシームレス。Cloud Run との親和性が高い |
| 代替                    | `@google/generative-ai`  | API キー認証。セットアップが簡単だが、GCP のIAM管理から外れる                  |

---

## 設計判断

- **Vertex AI vs Generative AI SDK**: GCP 上での運用を前提とするため、Vertex AI 経由を推奨する。サービスアカウント認証により API キーの管理が不要になり、IAM での権限管理に統一できる。ただし、ローカル開発の簡便さを考慮して `@google/generative-ai`（API キー方式）を採用する選択肢もある。実装時に判断する
- **API ルート vs `server$`**: 概要生成は非同期のユーザーアクション（ボタンクリック）で呼び出されるため、`server$` でも API ルートでも実装可能。OCR エンドポイントとの一貫性を考慮し、API ルート（`/api/summary`）で実装する
- **プロンプトのハードコード**: MVP ではプロンプトをコード内に直接記述する。将来的にプロンプトの調整が頻繁になった場合は Firestore や環境変数に外部化を検討
- **概要生成時の上書き確認**: 既存の概要がある状態で「AI で概要を生成」を押した場合、確認ダイアログなしで概要フィールドを更新する。ユーザーは保存前に内容を確認・編集できるため、二重の確認は不要と判断
- **画像の Gemini API への送信**: v0.2 仕様では「元画像がある場合は画像も送信」とあるが、MVP ではテキストのみの送信で開始する。画像送信は後続バージョンで対応を検討
