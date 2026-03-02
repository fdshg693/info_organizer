import { component$, useSignal } from "@builder.io/qwik";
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
import { Button } from "~/components/ui/button";
import { ConfirmDialog } from "~/components/ui/confirm-dialog";
import styles from "./index.module.css";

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
  const showDeleteDialog = useSignal(false);

  return (
    <div class={styles.page}>
      <h1 class={styles.pageTitle}>
        {doc.value.title || "ドキュメント詳細"}
      </h1>

      {doc.value.summary && (
        <p class={styles.summaryText}>{doc.value.summary}</p>
      )}

      {doc.value.signedImageUrl &&
        (doc.value.imageUrl.endsWith(".pdf") ? (
          <div class={styles.imageSection}>
            <a
              href={doc.value.signedImageUrl}
              target="_blank"
              rel="noopener noreferrer"
              class={styles.pdfLink}
            >
              <span class={styles.pdfBadge} aria-hidden="true">
                PDF
              </span>
              元ファイルを開く
            </a>
          </div>
        ) : (
          <div class={styles.imageSection}>
            <img
              src={doc.value.signedImageUrl}
              alt="元画像"
              class={styles.documentImage}
              width={600}
              height={400}
            />
          </div>
        ))}

      <div class={styles.detailCard}>
        <div class={styles.detailItem}>
          <div class={styles.detailLabel}>カテゴリ</div>
          <div class={styles.detailValue}>
            <span
              class={[
                styles.categoryBadge,
                !doc.value.category ? styles.uncategorized : "",
              ].join(" ")}
            >
              {doc.value.category || "未分類"}
            </span>
          </div>
        </div>

        <div class={styles.detailItem}>
          <div class={styles.detailLabel}>抽出テキスト</div>
          <div class={styles.detailValue}>
            <pre class={styles.extractedText}>{doc.value.extractedText}</pre>
          </div>
        </div>

        <div class={styles.detailItem}>
          <div class={styles.detailLabel}>メモ</div>
          <div class={styles.detailValue}>
            {doc.value.memo ? (
              doc.value.memo
            ) : (
              <span class={styles.muted}>（なし）</span>
            )}
          </div>
        </div>

        <div class={styles.detailItem}>
          <div class={styles.detailLabel}>作成日時</div>
          <div class={[styles.detailValue, styles.dateValue].join(" ")}>
            {new Date(doc.value.createdAt).toLocaleString("ja-JP")}
          </div>
        </div>

        <div class={styles.detailItem}>
          <div class={styles.detailLabel}>更新日時</div>
          <div class={[styles.detailValue, styles.dateValue].join(" ")}>
            {new Date(doc.value.updatedAt).toLocaleString("ja-JP")}
          </div>
        </div>
      </div>

      <div class={styles.actions}>
        <Link href={`/documents/${loc.params.id}/edit`}>
          <Button variant="secondary">編集</Button>
        </Link>
        <Button
          variant="danger"
          onClick$={() => {
            showDeleteDialog.value = true;
          }}
          disabled={deleteAction.isRunning}
        >
          {deleteAction.isRunning ? "削除中…" : "削除"}
        </Button>
      </div>

      <ConfirmDialog
        open={showDeleteDialog.value}
        title="ドキュメントを削除"
        message="このドキュメントを削除しますか？この操作は取り消せません。"
        confirmLabel="削除する"
        cancelLabel="キャンセル"
        variant="danger"
        onConfirm$={async () => {
          showDeleteDialog.value = false;
          const result = await deleteAction.submit();
          if (result.value && "success" in result.value) {
            nav("/");
          }
        }}
        onCancel$={() => {
          showDeleteDialog.value = false;
        }}
      />

      {deleteAction.value &&
        "error" in deleteAction.value &&
        deleteAction.value.error && (
          <p class={styles.errorMessage} role="alert">
            {deleteAction.value.error}
          </p>
        )}
    </div>
  );
});

export const head: DocumentHead = {
  title: "ドキュメント詳細 — 情報集約アプリ",
};
