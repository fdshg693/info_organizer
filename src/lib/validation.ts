import { z } from "zod";

/** 対応する画像 MIME タイプ */
const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png"] as const;

/** ファイルサイズ上限 (10MB) */
const MAX_FILE_SIZE = 10 * 1024 * 1024;

/** MIME タイプから拡張子へのマッピング */
const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
};

/** 画像アップロードのバリデーションスキーマ */
export const imageUploadSchema = z.object({
  file: z
    .any()
    .refine(
      (f): f is File =>
        f != null &&
        typeof f === "object" &&
        typeof f.size === "number" &&
        typeof f.type === "string" &&
        typeof f.arrayBuffer === "function",
      "有効なファイルではありません",
    )
    .refine((f: File) => f.size > 0, "ファイルが空です")
    .refine(
      (f: File) => f.size <= MAX_FILE_SIZE,
      `ファイルサイズは${MAX_FILE_SIZE / 1024 / 1024}MB以下にしてください`,
    )
    .refine(
      (f: File) => (ALLOWED_MIME_TYPES as readonly string[]).includes(f.type),
      "対応形式はJPEGまたはPNGのみです",
    ),
});

/** ドキュメント保存のバリデーションスキーマ */
export const documentSaveSchema = z.object({
  extractedText: z.string().min(1, "テキストが空です"),
  category: z.string().default(""),
  memo: z.string().default(""),
  imageUrl: z.string().min(1, "画像URLが必要です"),
  ocrRawResult: z.record(z.string(), z.unknown()).default({}),
});

/** ドキュメント更新のバリデーションスキーマ */
export const documentUpdateSchema = z.object({
  extractedText: z.string().min(1, "テキストが空です"),
  category: z.string().default(""),
  memo: z.string().default(""),
});

/** MIME タイプから拡張子を取得 */
export function getExtFromMime(mimeType: string): string {
  return MIME_TO_EXT[mimeType] ?? "jpg";
}

export { ALLOWED_MIME_TYPES, MAX_FILE_SIZE };
