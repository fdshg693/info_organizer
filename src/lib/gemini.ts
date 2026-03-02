/**
 * Gemini API クライアント。
 * 抽出テキストから概要を自動生成する。
 */
import { GoogleGenerativeAI, type GenerativeModel } from "@google/generative-ai";

let model: GenerativeModel | null = null;

function getModel(): GenerativeModel {
  if (!model) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY が設定されていません");
    }
    const genAI = new GoogleGenerativeAI(apiKey);
    const modelName = process.env.GEMINI_MODEL || "gemini-3-pro-preview";
    model = genAI.getGenerativeModel({ model: modelName });
  }
  return model;
}

const SUMMARY_PROMPT = `あなたは学校からの連絡文書を整理する保護者向けアシスタントです。
以下のテキストの概要を日本語で作成してください。

ルール:
- 2〜3文で簡潔にまとめる
- 重要な日時・場所・持ち物などのキー情報は必ず含める
- 元テキストが非常に短い（50文字以下）場合はそのまま返す
- 概要のみを出力し、余計な前置きや説明は不要

テキスト:
`;

/**
 * Gemini API でテキストの概要を生成する。
 */
export async function generateSummary(text: string): Promise<string> {
  if (!text.trim()) {
    throw new Error("テキストが空です");
  }

  const geminiModel = getModel();
  const result = await geminiModel.generateContent(SUMMARY_PROMPT + text);
  const response = result.response;
  const summary = response.text().trim();

  return summary;
}
