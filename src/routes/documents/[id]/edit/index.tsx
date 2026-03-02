import { component$, useVisibleTask$ } from "@builder.io/qwik";
import {
  routeLoader$,
  routeAction$,
  Form,
  Link,
  useNavigate,
  useLocation,
  type DocumentHead,
} from "@builder.io/qwik-city";
import { getDocument, updateDocument, getCategories } from "~/lib/firestore";
import { Button } from "~/components/ui/button";
import { CategorySuggest } from "~/components/ui/category-suggest";
import styles from "./index.module.css";

export const useDocument = routeLoader$(async (requestEvent) => {
  const id = requestEvent.params.id;
  const doc = await getDocument(id);

  if (!doc) {
    throw requestEvent.redirect(302, "/");
  }

  return {
    ...doc,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
});

export const useCategories = routeLoader$(async () => {
  return getCategories();
});

export const useUpdateDocument = routeAction$(async (data, requestEvent) => {
  const id = requestEvent.params.id;
  const extractedText = data.extractedText as string;
  const category = (data.category as string) ?? "";
  const memo = (data.memo as string) ?? "";
  const title = (data.title as string) ?? "";
  const summary = (data.summary as string) ?? "";

  if (!extractedText) {
    return requestEvent.fail(400, { error: "テキストは必須です" });
  }

  try {
    await updateDocument(id, { title, summary, extractedText, category, memo });
    return { success: true };
  } catch (err) {
    console.error("Update failed:", err);
    return requestEvent.fail(500, { error: "更新に失敗しました" });
  }
});

export default component$(() => {
  const doc = useDocument();
  const categories = useCategories();
  const updateAction = useUpdateDocument();
  const nav = useNavigate();
  const loc = useLocation();

  // 更新成功時に詳細ページへ遷移
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    const result = track(() => updateAction.value);
    if (result && "success" in result && result.success) {
      nav(`/documents/${loc.params.id}`);
    }
  });

  return (
    <div class={styles.page}>
      <h1 class={styles.pageTitle}>ドキュメント編集</h1>

      <div class={styles.formCard}>
        <Form action={updateAction}>
          <div class={styles.formGroup}>
            <label for="title" class={styles.label}>
              タイトル
            </label>
            <input
              id="title"
              name="title"
              type="text"
              class={styles.input}
              value={doc.value.title}
              placeholder="タイトルを入力（任意）"
            />
          </div>

          <div class={styles.formGroup}>
            <label for="summary" class={styles.label}>
              概要
            </label>
            <textarea
              id="summary"
              name="summary"
              rows={3}
              class={styles.textarea}
              value={doc.value.summary}
              placeholder="概要を入力（任意）"
            />
          </div>

          <div class={styles.formGroup}>
            <label for="extractedText" class={styles.label}>
              抽出テキスト
            </label>
            <textarea
              id="extractedText"
              name="extractedText"
              rows={10}
              class={styles.textarea}
              value={doc.value.extractedText}
            />
          </div>

          <div class={styles.formGroup}>
            <label for="category" class={styles.label}>
              カテゴリ
            </label>
            <CategorySuggest
              categories={categories.value}
              value={doc.value.category}
            />
          </div>

          <div class={styles.formGroup}>
            <label for="memo" class={styles.label}>
              メモ
            </label>
            <textarea
              id="memo"
              name="memo"
              rows={3}
              class={styles.textarea}
              value={doc.value.memo}
              placeholder="補足情報"
            />
          </div>

          <div class={styles.formActions}>
            <Link href={`/documents/${loc.params.id}`}>
              <Button variant="secondary" type="button">
                キャンセル
              </Button>
            </Link>
            <Button type="submit" disabled={updateAction.isRunning}>
              {updateAction.isRunning ? "保存中…" : "保存"}
            </Button>
          </div>
        </Form>
      </div>

      {updateAction.value &&
        "error" in updateAction.value &&
        updateAction.value.error && (
          <p class={styles.errorMessage} role="alert">
            {updateAction.value.error}
          </p>
        )}
    </div>
  );
});

export const head: DocumentHead = {
  title: "ドキュメント編集 — 情報集約アプリ",
};
