import type { RequestHandler } from "@builder.io/qwik-city";
import { generateDocumentSummary } from "~/lib/server-functions";

/**
 * POST /api/summary
 * 抽出テキストを受け取り、Gemini API で概要を生成して返す。
 */
export const onPost: RequestHandler = async ({ request, json }) => {
  let body: { text?: string };
  try {
    body = await request.json();
  } catch {
    json(400, { success: false, error: "不正なリクエストです" });
    return;
  }

  const text = body.text?.trim();
  if (!text) {
    json(400, {
      success: false,
      error: "テキストを入力してから生成してください",
    });
    return;
  }

  try {
    const summary = await generateDocumentSummary(text);
    json(200, { success: true, data: { summary } });
  } catch (err) {
    console.error("Summary generation failed:", err);
    json(500, {
      success: false,
      error: "概要の生成に失敗しました。もう一度お試しください。",
    });
  }
};
