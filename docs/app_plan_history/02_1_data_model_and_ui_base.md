# 実装プラン 04: データモデル変更・タイトル/概要フィールド・カテゴリフィルタUI改善

> 対象バージョン: v0.2
> 作成日: 2026-03-02
> 対象機能: 機能1（カテゴリフィルタUI改善）、機能3（タイトル・概要フィールド追加）

## 概要

v0.2 の基盤となるデータモデル変更（`title`・`summary` フィールド追加）と、それに伴う全画面の更新、およびカテゴリフィルタの選択状態UI改善を行う。後続のプラン（02_2, 02_3）はこのプランの完了を前提とする。

---

## Phase 1: データモデル・バリデーション・CRUD の更新

### 1-1. Firestore データモデルの拡張

- `documents` コレクションに以下のフィールドを追加:
  - `title: string` — タイトル（空文字 = 未設定）
  - `summary: string` — 概要（空文字 = 未設定、後に AI 生成で上書き可能）
- 既存ドキュメントとの後方互換性: 既存データに `title` / `summary` が存在しない場合は空文字として扱う

### 1-2. バリデーションスキーマの更新（`src/lib/validation.ts`）

- `documentSaveSchema` に `title`（string, optional）と `summary`（string, optional）を追加
- `documentUpdateSchema` にも同様に `title` と `summary` を追加

### 1-3. Firestore CRUD の更新（`src/lib/firestore.ts`）

- `createDocument()` の入力型に `title` と `summary` を追加
- `updateDocument()` の入力型に `title` と `summary` を追加
- `getDocument()` / `listDocuments()` の返却型に `title` と `summary` を含める
- 既存データ対応: `getDocument()` / `listDocuments()` で `title` / `summary` が `undefined` の場合は空文字にフォールバック

### 1-4. サーバー関数の更新（`src/lib/server-functions.ts`）

- `saveDocument()` の入力に `title` と `summary` を追加し、Firestore に保存

---

## Phase 2: カテゴリフィルタの UI 改善

### 2-1. 選択状態の視覚的改善（`src/routes/index.tsx`）

- 現状の問題: 「すべて」チップが常にアクティブ（青色）のまま
- 修正内容:
  - URL クエリパラメータ `?category=` の値と各チップを比較
  - 選択中のカテゴリチップのみに `active` クラスを付与（青色表示）
  - 未選択のチップは非アクティブ状態（グレー/白）にする
  - `?category=` が空（未指定）のときのみ「すべて」をアクティブにする

### 2-2. CSS の更新（`src/routes/index.module.css`）

- `.chipActive` / `.chip` のスタイルを明確に分離
- アクティブ状態: `background-color: var(--color-primary)`, `color: white`
- 非アクティブ状態: `background-color: var(--color-gray-100)`, `color: var(--color-gray-700)`

---

## Phase 3: タイトル・概要の全画面反映

### 3-1. 一覧画面（`src/routes/index.tsx`）

- カードにタイトルを表示
  - `title` が空の場合は `extractedText` の先頭部分をフォールバック表示（現行と同じ挙動）
  - `title` がある場合はタイトルを優先表示
- カードに概要を表示
  - `summary` が空の場合は `extractedText` の先頭部分をフォールバック表示
  - `summary` がある場合は概要を優先表示
- CSS 更新: タイトル表示用のスタイル追加

### 3-2. 新規登録画面（`src/routes/new/index.tsx`）

- ステップ2（テキスト編集画面）にフィールドを追加:
  - タイトル入力フィールド（`<input type="text">`、任意）
  - 概要入力フィールド（`<textarea>`、任意）
- フィールドの配置順: タイトル → 概要 → 抽出テキスト → カテゴリ → メモ
- `useSaveDocument` アクションに `title` と `summary` を送信

### 3-3. 詳細画面（`src/routes/documents/[id]/index.tsx`）

- タイトルをページ上部に表示（未設定の場合は非表示またはフォールバック）
- 概要を表示（未設定の場合は非表示）
- 表示順: タイトル → 概要 → 画像 → 抽出テキスト → カテゴリ → メモ → 日時

### 3-4. 編集画面（`src/routes/documents/[id]/edit/index.tsx`）

- タイトル入力フィールドを追加
- 概要入力フィールドを追加
- `useUpdateDocument` アクションに `title` と `summary` を送信

---

## 変更対象ファイル一覧

| ファイル                                         | 変更内容                                                          |
| ------------------------------------------------ | ----------------------------------------------------------------- |
| `src/lib/validation.ts`                          | `title`, `summary` フィールドをスキーマに追加                     |
| `src/lib/firestore.ts`                           | CRUD 操作の型・処理に `title`, `summary` を追加                   |
| `src/lib/server-functions.ts`                    | `saveDocument()` に `title`, `summary` を追加                     |
| `src/routes/index.tsx`                           | カテゴリチップの選択状態修正、カードにタイトル/概要表示           |
| `src/routes/index.module.css`                    | チップのアクティブ/非アクティブスタイル修正、タイトル表示スタイル |
| `src/routes/new/index.tsx`                       | タイトル・概要入力フィールド追加                                  |
| `src/routes/new/index.module.css`                | 新規フィールドのスタイル追加（必要に応じて）                      |
| `src/routes/documents/[id]/index.tsx`            | タイトル・概要の表示追加                                          |
| `src/routes/documents/[id]/index.module.css`     | タイトル・概要表示のスタイル追加                                  |
| `src/routes/documents/[id]/edit/index.tsx`       | タイトル・概要の編集フィールド追加                                |
| `src/routes/documents/[id]/edit/edit.module.css` | 新規フィールドのスタイル追加（必要に応じて）                      |

---

## 設計判断

- **既存データの後方互換性**: Firestore はスキーマレスのため、既存ドキュメントに `title` / `summary` フィールドは存在しない。マイグレーションスクリプトは作成せず、読み取り時に `undefined` → 空文字のフォールバックで対応する
- **タイトルのフォールバック表示**: 一覧画面でタイトル未設定のドキュメントが混在する場合の視認性を確保するため、`extractedText` の先頭部分を代替表示する。これにより既存データも自然に表示される
- **フィールド配置順**: ユーザーが最も重要な情報（タイトル）を最初に入力/確認できるよう、タイトルを最上部に配置する
