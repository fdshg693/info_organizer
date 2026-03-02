import { z } from "zod";

/** 対応するファイル MIME タイプ */
const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "application/pdf",
] as const;

/** ファイルサイズ上限 (10MB) */
const MAX_FILE_SIZE = 10 * 1024 * 1024;

/** MIME タイプから拡張子へのマッピング */
const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "application/pdf": "pdf",
};

/**
 * ファイルアップロードのバリデーションスキーマ。
 * superRefine で早期リターンし、エラーを1つずつ返す。
 */
export const imageUploadSchema = z.object({
  file: z.any().superRefine((f, ctx) => {
    if (
      f == null ||
      typeof f !== "object" ||
      typeof f.size !== "number" ||
      typeof f.type !== "string"
    ) {
      ctx.addIssue({ code: "custom", message: "有効なファイルではありません" });
      return;
    }

    if (f.size <= 0) {
      ctx.addIssue({ code: "custom", message: "ファイルが空です" });
      return;
    }

    if (f.size > MAX_FILE_SIZE) {
      ctx.addIssue({
        code: "custom",
        message: `ファイルサイズは${MAX_FILE_SIZE / 1024 / 1024}MB以下にしてください`,
      });
      return;
    }

    if (!(ALLOWED_MIME_TYPES as readonly string[]).includes(f.type)) {
      ctx.addIssue({
        code: "custom",
        message: "対応形式はJPEG、PNG、またはPDFのみです",
      });
      return;
    }
  }),
});

/** ドキュメント保存のバリデーションスキーマ */
export const documentSaveSchema = z.object({
  extractedText: z.string().min(1, "テキストが空です"),
  category: z.string().default(""),
  memo: z.string().default(""),
  title: z.string().default(""),
  summary: z.string().default(""),
  imageUrl: z.string().min(1, "画像URLが必要です"),
  ocrRawResult: z.record(z.string(), z.unknown()).default({}),
});

/** ドキュメント更新のバリデーションスキーマ */
export const documentUpdateSchema = z.object({
  extractedText: z.string().min(1, "テキストが空です"),
  category: z.string().default(""),
  memo: z.string().default(""),
  title: z.string().default(""),
  summary: z.string().default(""),
});

/** MIME タイプから拡張子を取得 */
export function getExtFromMime(mimeType: string): string {
  return MIME_TO_EXT[mimeType] ?? "jpg";
}

/** ファイルが PDF かどうか判定 */
export function isPdfFile(mimeTypeOrPath: string): boolean {
  return (
    mimeTypeOrPath === "application/pdf" || mimeTypeOrPath.endsWith(".pdf")
  );
}

export { ALLOWED_MIME_TYPES, MAX_FILE_SIZE };
