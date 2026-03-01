import type { RequestHandler } from "@builder.io/qwik-city";
import { imageUploadSchema } from "~/lib/validation";
import { uploadAndOcr } from "~/lib/server-functions";

/**
 * POST /api/ocr
 * multipart/form-data でファイルを受け取り、Storage アップロード + OCR を実行する。
 * server$ では File オブジェクトが正しくシリアライズされないため、
 * 標準 HTTP エンドポイントで multipart を直接処理する。
 */
export const onPost: RequestHandler = async ({ request, json }) => {
  const formData = await request.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    json(400, { success: false, error: "ファイルが選択されていません" });
    return;
  }

  const parsed = imageUploadSchema.safeParse({ file });
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => i.message).join(", ");
    json(400, { success: false, error: msg });
    return;
  }

  try {
    const result = await uploadAndOcr(file);
    json(200, { success: true, data: result });
  } catch (err) {
    console.error("OCR failed:", err);
    json(500, {
      success: false,
      error: "テキスト抽出に失敗しました。もう一度お試しください。",
    });
  }
};
