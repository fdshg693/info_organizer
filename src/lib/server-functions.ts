/**
 * サーバーサイド処理の統合モジュール。
 * 新規登録フロー（アップロード → OCR → 保存）の処理を提供する。
 */
import { detectText, detectTextFromPdf } from "./vision";
import { uploadImage, getSignedUrl, deleteImage } from "./storage";
import {
  createDocument,
  deleteDocument as deleteDoc,
  type CreateDocumentInput,
} from "./firestore";
import { getExtFromMime, isPdfFile } from "./validation";
import { generateSummary } from "./gemini";

export interface UploadAndOcrResult {
  documentId: string;
  extractedText: string;
  imageUrl: string;
  ocrRawResult: Record<string, unknown>;
}

/**
 * 新規登録フロー Phase 1: 画像アップロード + OCR 実行
 * 1. documentId を事前生成
 * 2. Cloud Storage に画像を保存
 * 3. Cloud Vision API で OCR 実行
 * 4. 抽出テキストを返却
 */
export async function uploadAndOcr(
  file: File,
): Promise<UploadAndOcrResult> {
  const documentId = crypto.randomUUID();
  const ext = getExtFromMime(file.type);
  const buffer = Buffer.from(await file.arrayBuffer());

  // Cloud Storage にアップロード
  const imageUrl = await uploadImage(documentId, buffer, ext, file.type);

  // OCR 実行（PDF は batchAnnotateFiles、画像は textDetection）
  const ocrResult = isPdfFile(file.type)
    ? await detectTextFromPdf(buffer)
    : await detectText(buffer);

  return {
    documentId,
    extractedText: ocrResult.text,
    imageUrl,
    ocrRawResult: ocrResult.rawResult,
  };
}

/**
 * 新規登録フロー Phase 2: ドキュメント保存
 */
export async function saveDocument(input: CreateDocumentInput) {
  return createDocument(input);
}

/**
 * 削除フロー: Firestore ドキュメント + Cloud Storage 画像を削除
 */
export async function deleteDocumentWithImage(
  documentId: string,
  imageUrl: string,
): Promise<void> {
  await Promise.all([deleteDoc(documentId), deleteImage(imageUrl)]);
}

/**
 * AI 概要生成: 抽出テキストから Gemini API で概要を生成する
 */
export async function generateDocumentSummary(text: string): Promise<string> {
  return generateSummary(text);
}

/**
 * 画像の署名付き URL を取得する
 */
export { getSignedUrl };
