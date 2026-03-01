import { ImageAnnotatorClient } from "@google-cloud/vision";

let client: ImageAnnotatorClient | null = null;

function getClient(): ImageAnnotatorClient {
  if (!client) {
    client = new ImageAnnotatorClient();
  }
  return client;
}

export interface OcrResult {
  text: string;
  rawResult: Record<string, unknown>;
}

/**
 * Cloud Vision API で画像からテキストを抽出する。
 * TEXT_DETECTION を使用（印刷文字向け）。
 */
export async function detectText(imageBuffer: Buffer): Promise<OcrResult> {
  const visionClient = getClient();

  const [result] = await visionClient.textDetection({
    image: { content: imageBuffer },
  });

  const fullText = result.fullTextAnnotation?.text ?? "";
  const rawResult = JSON.parse(JSON.stringify(result)) as Record<
    string,
    unknown
  >;

  return { text: fullText, rawResult };
}
