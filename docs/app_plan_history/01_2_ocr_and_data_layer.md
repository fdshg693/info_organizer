# 実装プラン 02: OCR 処理・データ層の構築

> 対象バージョン: MVP1
> 作成日: 2026-02-18

## 概要

Cloud Vision API による OCR 処理のサーバーサイド実装と、Firestore / Cloud Storage を用いたデータの永続化層を構築する。

---

## Phase 1: Cloud Vision API による OCR 処理

### 1-1. サーバーサイド API エンドポイントの実装

- Qwik City の `server$` を使い、API キーをクライアントに露出させない構成にする
- エンドポイントの役割: 画像バイナリを受け取り → Cloud Vision API を呼び出し → 抽出テキストを返却

### 1-2. Cloud Vision API の呼び出し

- `TEXT_DETECTION` を既定のフィーチャーとして使用
- レスポンスの `fullTextAnnotation.text` からテキスト全文を取得
- 生レスポンス（`ocrRawResult`）もそのまま保持（デバッグ・将来の再解析用）

### 1-3. 画像のバリデーション

- 対応フォーマット: JPEG, PNG
- ファイルサイズ上限の設定（Cloud Vision API の制限は 20MB だが、MVP では 10MB 程度に制限）
- MIME タイプのサーバーサイドでの検証

### 1-4. エラーハンドリング

- API 呼び出し失敗時のリトライ戦略（MVP では 1 回リトライ程度）
- テキストが検出されなかった場合のユーザーへのフィードバック
- API クォータ超過時のハンドリング

---

## Phase 2: Cloud Storage への画像保存

### 2-1. アップロード処理

- `server$` 内で画像を Cloud Storage にアップロード
- パス構成: `gs://{bucket}/images/{documentId}/original.{ext}`
- `documentId` は Firestore ドキュメント作成前に事前生成する（UUID v4 等）

### 2-2. 画像の取得（表示用）

- 署名付き URL を生成して一覧・詳細画面で表示
- 署名付き URL の有効期限設定（1 時間程度）
- URL のキャッシュ戦略（同一セッション中の再生成を避ける）

---

## Phase 3: Firestore データ層

### 3-1. データモデルの実装

- `documents` コレクションの CRUD 操作を実装
- ドキュメントスキーマ:
  - `extractedText` (string) — 抽出・編集済みテキスト
  - `category` (string) — カテゴリ名（空文字 = 未分類）
  - `memo` (string) — ユーザーメモ
  - `imageUrl` (string) — Cloud Storage 上のパス
  - `ocrRawResult` (map) — Vision API 生レスポンス
  - `createdAt` (timestamp) — 作成日時
  - `updatedAt` (timestamp) — 更新日時

### 3-2. サーバーアクション / ローダーの実装

- **保存処理** (`routeAction$`): テキスト・カテゴリ・メモ・画像パスを受け取り Firestore に書き込み
- **一覧取得** (`routeLoader$`): `createdAt` 降順で取得。カテゴリフィルタ対応
- **詳細取得** (`routeLoader$`): `documentId` 指定で 1 件取得
- **更新処理** (`routeAction$`): テキスト・カテゴリ・メモの編集
- **削除処理** (`routeAction$`): ドキュメント削除 + Cloud Storage の画像削除

### 3-3. カテゴリサジェスト用のデータ取得

- 過去に使用されたカテゴリ名の一覧を取得するクエリ
- 重複排除した一意なカテゴリリストを返す

---

## Phase 4: 処理フロー全体の結合

### 4-1. 新規登録フロー

1. 画像アップロード → Cloud Storage 保存（`documentId` を事前生成）
2. Cloud Vision API で OCR 実行
3. 抽出テキストをクライアントに返却（ユーザーが確認・編集）
4. 保存ボタンで Firestore にドキュメント作成

### 4-2. 編集フロー

1. 既存ドキュメントの読み込み
2. テキスト・カテゴリ・メモの編集
3. 保存で Firestore を更新（`updatedAt` を更新）

### 4-3. 削除フロー

1. 確認ダイアログ表示
2. Firestore ドキュメント削除
3. Cloud Storage の関連画像を削除

---

## 追加の考慮事項

### ライブラリ・ツール選定

| 領域                       | 候補                                     | 選定理由・備考                                                  |
| -------------------------- | ---------------------------------------- | --------------------------------------------------------------- |
| Vision API クライアント    | `@google-cloud/vision`                   | GCP 公式 Node.js クライアント。型定義付き                       |
| Firestore クライアント     | `@google-cloud/firestore` (Admin SDK)    | サーバーサイド専用。`server$` 内で使用するため Admin SDK が適切 |
| Cloud Storage クライアント | `@google-cloud/storage`                  | 署名付き URL 生成、ファイルアップロード/削除に使用              |
| ID 生成                    | `crypto.randomUUID()` (Node.js 組み込み) | 外部ライブラリ不要。Firestore の doc ID として使用              |
| バリデーション             | `zod`                                    | リクエストボディのスキーマ検証。Qwik との相性も良い             |
| 画像処理                   | `sharp`（必要に応じて）                  | サムネイル生成が必要な場合のみ。MVP では不要の可能性あり        |

### 設計判断

- **Admin SDK vs Client SDK**: `server$` 内ではサーバーサイドで実行されるため、Firebase Client SDK（ブラウザ用）ではなく Admin SDK を使用する。これにより認証なしでの Firestore アクセスが可能になり、MVP の「認証なし単一ユーザー」要件に合致する
- **`server$` による API キー保護**: Cloud Vision API の呼び出しをすべてサーバーサイドに閉じ込めることで、API キーのクライアント露出を防ぐ。`routeAction$` / `routeLoader$` も同様にサーバーサイドで実行される
- **`ocrRawResult` の保存**: OCR の生レスポンスをそのまま保存しておくことで、将来的にテキスト領域の座標情報や信頼度スコアを活用した機能追加が可能になる。ストレージコストは Firestore の料金体系上、無視できるレベル
- **`documentId` の事前生成**: 画像アップロード（Cloud Storage）とドキュメント作成（Firestore）を同一の ID で紐づけるため、フローの最初に ID を生成する。Firestore の `doc()` による自動 ID 生成ではなく、サーバー側で UUID を生成してパスに埋め込む
- **TEXT_DETECTION vs DOCUMENT_TEXT_DETECTION**: 印刷文字が主な入力（学校のプリント等）のため `TEXT_DETECTION` を既定とする。手書きが多い場合は `DOCUMENT_TEXT_DETECTION` への切り替えを検討するが、MVP では固定で進める
- **署名付き URL の有効期限**: セキュリティとユーザビリティのバランスで 1 時間に設定。ページをリロードすれば新しい URL が発行されるため、実用上問題ない
