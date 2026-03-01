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

  if (!extractedText) {
    return requestEvent.fail(400, { error: "テキストは必須です" });
  }

  try {
    await updateDocument(id, { extractedText, category, memo });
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
    <div>
      <header>
        <Link href={`/documents/${loc.params.id}`}>← 詳細に戻る</Link>
        <h1>ドキュメント編集</h1>
      </header>

      <Form action={updateAction}>
        <div>
          <label for="extractedText">抽出テキスト</label>
          <textarea
            id="extractedText"
            name="extractedText"
            rows={10}
            value={doc.value.extractedText}
          />
        </div>

        <div>
          <label for="category">カテゴリ</label>
          <input
            id="category"
            type="text"
            name="category"
            value={doc.value.category}
            placeholder="例: 学校、習い事、その他"
            {...{ list: "category-suggestions" }}
          />
          <datalist id="category-suggestions">
            {categories.value.map((cat) => (
              <option key={cat} value={cat} />
            ))}
          </datalist>
        </div>

        <div>
          <label for="memo">メモ</label>
          <textarea
            id="memo"
            name="memo"
            rows={3}
            value={doc.value.memo}
            placeholder="補足情報"
          />
        </div>

        <button type="submit" disabled={updateAction.isRunning}>
          {updateAction.isRunning ? "保存中…" : "保存"}
        </button>
      </Form>

      {updateAction.value &&
        "error" in updateAction.value &&
        updateAction.value.error && (
          <p role="alert">{updateAction.value.error}</p>
        )}
    </div>
  );
});

export const head: DocumentHead = {
  title: "ドキュメント編集 — 情報集約アプリ",
};
