import { Firestore, FieldValue, Timestamp } from "@google-cloud/firestore";

let db: Firestore | null = null;

function getDb(): Firestore {
  if (!db) {
    const projectId = process.env.GCP_PROJECT_ID;
    db = projectId ? new Firestore({ projectId }) : new Firestore();
  }
  return db;
}

const COLLECTION = "documents";

/** Firestore に保存されたドキュメントの型 */
export interface DocumentData {
  id: string;
  title: string;
  summary: string;
  extractedText: string;
  category: string;
  memo: string;
  imageUrl: string;
  ocrRawResult: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

/** 新規ドキュメント作成の入力型 */
export interface CreateDocumentInput {
  id: string;
  title: string;
  summary: string;
  extractedText: string;
  category: string;
  memo: string;
  imageUrl: string;
  ocrRawResult: Record<string, unknown>;
}

/** ドキュメント更新の入力型 */
export interface UpdateDocumentInput {
  title: string;
  summary: string;
  extractedText: string;
  category: string;
  memo: string;
}

function toDocumentData(
  id: string,
  data: FirebaseFirestore.DocumentData,
): DocumentData {
  return {
    id,
    title: data.title ?? "",
    summary: data.summary ?? "",
    extractedText: data.extractedText ?? "",
    category: data.category ?? "",
    memo: data.memo ?? "",
    imageUrl: data.imageUrl ?? "",
    ocrRawResult: data.ocrRawResult ?? {},
    createdAt: (data.createdAt as Timestamp)?.toDate() ?? new Date(),
    updatedAt: (data.updatedAt as Timestamp)?.toDate() ?? new Date(),
  };
}

/** ドキュメントを作成する */
export async function createDocument(
  input: CreateDocumentInput,
): Promise<DocumentData> {
  const docRef = getDb().collection(COLLECTION).doc(input.id);
  const now = FieldValue.serverTimestamp();

  await docRef.set({
    title: input.title,
    summary: input.summary,
    extractedText: input.extractedText,
    category: input.category,
    memo: input.memo,
    imageUrl: input.imageUrl,
    ocrRawResult: input.ocrRawResult,
    createdAt: now,
    updatedAt: now,
  });

  const snap = await docRef.get();
  return toDocumentData(input.id, snap.data()!);
}

/** ドキュメントを1件取得する */
export async function getDocument(
  id: string,
): Promise<DocumentData | null> {
  const snap = await getDb().collection(COLLECTION).doc(id).get();
  if (!snap.exists) return null;
  return toDocumentData(id, snap.data()!);
}

/** ドキュメント一覧を取得する（createdAt 降順） */
export async function listDocuments(
  category?: string,
): Promise<DocumentData[]> {
  let query: FirebaseFirestore.Query = getDb()
    .collection(COLLECTION)
    .orderBy("createdAt", "desc");

  if (category) {
    query = query.where("category", "==", category);
  }

  const snapshot = await query.get();
  return snapshot.docs.map((doc) => toDocumentData(doc.id, doc.data()));
}

/** ドキュメントを更新する */
export async function updateDocument(
  id: string,
  input: UpdateDocumentInput,
): Promise<DocumentData> {
  const docRef = getDb().collection(COLLECTION).doc(id);

  await docRef.update({
    title: input.title,
    summary: input.summary,
    extractedText: input.extractedText,
    category: input.category,
    memo: input.memo,
    updatedAt: FieldValue.serverTimestamp(),
  });

  const snap = await docRef.get();
  return toDocumentData(id, snap.data()!);
}

/** ドキュメントを削除する */
export async function deleteDocument(id: string): Promise<void> {
  await getDb().collection(COLLECTION).doc(id).delete();
}

/** 使用済みカテゴリの一覧を取得する（重複排除） */
export async function getCategories(): Promise<string[]> {
  const snapshot = await getDb().collection(COLLECTION).get();
  const categories = new Set<string>();

  for (const doc of snapshot.docs) {
    const cat = doc.data().category as string;
    if (cat) {
      categories.add(cat);
    }
  }

  return Array.from(categories).sort();
}
