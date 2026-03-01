import { component$ } from "@builder.io/qwik";
import {
  routeLoader$,
  routeAction$,
  Link,
  useNavigate,
  useLocation,
  type DocumentHead,
} from "@builder.io/qwik-city";
import { getDocument, deleteDocument } from "~/lib/firestore";
import { getSignedUrl, deleteImage } from "~/lib/storage";

export const useDocument = routeLoader$(async (requestEvent) => {
  const id = requestEvent.params.id;
  const doc = await getDocument(id);

  if (!doc) {
    throw requestEvent.redirect(302, "/");
  }

  const signedImageUrl = doc.imageUrl
    ? await getSignedUrl(doc.imageUrl).catch(() => "")
    : "";

  return {
    ...doc,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
    signedImageUrl,
  };
});

export const useDeleteDocument = routeAction$(async (_, requestEvent) => {
  const id = requestEvent.params.id;
  const doc = await getDocument(id);

  if (!doc) {
    return requestEvent.fail(404, { error: "ドキュメントが見つかりません" });
  }

  try {
    await Promise.all([
      deleteDocument(id),
      doc.imageUrl ? deleteImage(doc.imageUrl) : Promise.resolve(),
    ]);
    return { success: true };
  } catch (err) {
    console.error("Delete failed:", err);
    return requestEvent.fail(500, { error: "削除に失敗しました" });
  }
});

export default component$(() => {
  const doc = useDocument();
  const deleteAction = useDeleteDocument();
  const nav = useNavigate();
  const loc = useLocation();

  return (
    <div>
      <header>
        <Link href="/">← 一覧に戻る</Link>
        <h1>ドキュメント詳細</h1>
      </header>

      {doc.value.signedImageUrl && (
        <div>
          <img
            src={doc.value.signedImageUrl}
            alt="元画像"
            width={400}
            height={300}
          />
        </div>
      )}

      <dl>
        <dt>カテゴリ</dt>
        <dd>{doc.value.category || "未分類"}</dd>

        <dt>抽出テキスト</dt>
        <dd>
          <pre>{doc.value.extractedText}</pre>
        </dd>

        <dt>メモ</dt>
        <dd>{doc.value.memo || "（なし）"}</dd>

        <dt>作成日時</dt>
        <dd>{new Date(doc.value.createdAt).toLocaleString("ja-JP")}</dd>

        <dt>更新日時</dt>
        <dd>{new Date(doc.value.updatedAt).toLocaleString("ja-JP")}</dd>
      </dl>

      <nav>
        <Link href={`/documents/${loc.params.id}/edit`}>編集</Link>

        <button
          type="button"
          onClick$={async () => {
            if (!confirm("このドキュメントを削除しますか？")) return;
            const result = await deleteAction.submit();
            if (result.value && "success" in result.value) {
              nav("/");
            }
          }}
          disabled={deleteAction.isRunning}
        >
          {deleteAction.isRunning ? "削除中…" : "削除"}
        </button>
      </nav>

      {deleteAction.value &&
        "error" in deleteAction.value &&
        deleteAction.value.error && (
          <p role="alert">{deleteAction.value.error}</p>
        )}
    </div>
  );
});

export const head: DocumentHead = {
  title: "ドキュメント詳細 — 情報集約アプリ",
};
