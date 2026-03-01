import { Storage } from "@google-cloud/storage";

let storage: Storage | null = null;

function getStorage(): Storage {
  if (!storage) {
    const projectId = process.env.GCP_PROJECT_ID;
    storage = projectId ? new Storage({ projectId }) : new Storage();
  }
  return storage;
}

function getBucketName(): string {
  const bucket = process.env.STORAGE_BUCKET;
  if (!bucket) {
    throw new Error("STORAGE_BUCKET environment variable is not set");
  }
  return bucket;
}

/**
 * 画像を Cloud Storage にアップロードする。
 * パス: images/{documentId}/original.{ext}
 */
export async function uploadImage(
  documentId: string,
  imageBuffer: Buffer,
  ext: string,
  mimeType: string,
): Promise<string> {
  const bucketName = getBucketName();
  const filePath = `images/${documentId}/original.${ext}`;

  const bucket = getStorage().bucket(bucketName);
  const file = bucket.file(filePath);

  await file.save(imageBuffer, {
    metadata: { contentType: mimeType },
  });

  return filePath;
}

/**
 * 署名付き URL を生成する（有効期限: 1 時間）。
 */
export async function getSignedUrl(filePath: string): Promise<string> {
  const bucketName = getBucketName();
  const file = getStorage().bucket(bucketName).file(filePath);

  const [url] = await file.getSignedUrl({
    action: "read",
    expires: Date.now() + 60 * 60 * 1000, // 1 hour
  });

  return url;
}

/**
 * Cloud Storage から画像を削除する。
 */
export async function deleteImage(filePath: string): Promise<void> {
  const bucketName = getBucketName();
  const file = getStorage().bucket(bucketName).file(filePath);

  try {
    await file.delete();
  } catch (err: unknown) {
    const error = err as { code?: number };
    // ファイルが存在しない場合は無視
    if (error.code !== 404) {
      throw err;
    }
  }
}
