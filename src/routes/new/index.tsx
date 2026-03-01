import { component$, useSignal, useVisibleTask$, $ } from "@builder.io/qwik";
import {
  server$,
  routeAction$,
  Form,
  useNavigate,
  type DocumentHead,
} from "@builder.io/qwik-city";
import { imageUploadSchema } from "~/lib/validation";
import { uploadAndOcr, saveDocument } from "~/lib/server-functions";
import { getCategories } from "~/lib/firestore";

/** サーバーサイドで OCR を実行する */
const performOcr = server$(async function (formData: FormData) {
  const file = formData.get("file") as File | null;
  if (!file) {
    return { success: false as const, error: "ファイルが選択されていません" };
  }

  const parsed = imageUploadSchema.safeParse({ file });
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => i.message).join(", ");
    return { success: false as const, error: msg };
  }

  try {
    const result = await uploadAndOcr(file);
    return { success: true as const, data: result };
  } catch (err) {
    console.error("OCR failed:", err);
    return {
      success: false as const,
      error: "テキスト抽出に失敗しました。もう一度お試しください。",
    };
  }
});

/** サーバーサイドでカテゴリ一覧を取得する */
const fetchCategories = server$(async function () {
  return getCategories();
});

/** ドキュメント保存アクション */
export const useSaveDocument = routeAction$(async (data, requestEvent) => {
  const documentId = data.documentId as string;
  const extractedText = data.extractedText as string;
  const category = (data.category as string) ?? "";
  const memo = (data.memo as string) ?? "";
  const imageUrl = data.imageUrl as string;
  const ocrRawResult = JSON.parse(
    (data.ocrRawResult as string) || "{}",
  ) as Record<string, unknown>;

  if (!documentId || !extractedText || !imageUrl) {
    return requestEvent.fail(400, {
      error: "必須項目が不足しています",
    });
  }

  try {
    await saveDocument({
      id: documentId,
      extractedText,
      category,
      memo,
      imageUrl,
      ocrRawResult,
    });
    return { success: true };
  } catch (err) {
    console.error("Save failed:", err);
    return requestEvent.fail(500, {
      error: "保存に失敗しました",
    });
  }
});

export default component$(() => {
  const nav = useNavigate();
  const saveAction = useSaveDocument();

  // OCR 結果の状態
  const ocrState = useSignal<{
    loading: boolean;
    documentId: string;
    extractedText: string;
    imageUrl: string;
    ocrRawResult: string;
    error: string;
  }>({
    loading: false,
    documentId: "",
    extractedText: "",
    imageUrl: "",
    ocrRawResult: "{}",
    error: "",
  });

  const previewUrl = useSignal("");
  const categories = useSignal<string[]>([]);

  // カテゴリ一覧を取得
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    categories.value = await fetchCategories();
  });

  // 保存成功時に一覧へ遷移
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    const result = track(() => saveAction.value);
    if (result && "success" in result && result.success) {
      nav("/");
    }
  });

  const handleFileSelect = $((e: Event) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      previewUrl.value = URL.createObjectURL(file);
    }
  });

  const handleOcr = $(async () => {
    const fileInput = document.querySelector(
      'input[name="file"]',
    ) as HTMLInputElement;
    const file = fileInput?.files?.[0];
    if (!file) {
      ocrState.value = {
        ...ocrState.value,
        error: "ファイルを選択してください",
      };
      return;
    }

    ocrState.value = { ...ocrState.value, loading: true, error: "" };

    const formData = new FormData();
    formData.append("file", file);

    const result = await performOcr(formData);

    if (result.success) {
      ocrState.value = {
        loading: false,
        documentId: result.data.documentId,
        extractedText: result.data.extractedText,
        imageUrl: result.data.imageUrl,
        ocrRawResult: JSON.stringify(result.data.ocrRawResult),
        error: result.data.extractedText
          ? ""
          : "テキストが検出されませんでした。画像を確認してください。",
      };
    } else {
      ocrState.value = {
        ...ocrState.value,
        loading: false,
        error: result.error,
      };
    }
  });

  const hasOcrResult = ocrState.value.documentId !== "";

  return (
    <div>
      <header>
        <h1>新規登録</h1>
      </header>

      {/* Step 1: 画像アップロード + OCR */}
      <section>
        <h2>1. 画像を選択してテキストを抽出</h2>

        <input
          type="file"
          name="file"
          accept="image/jpeg,image/png"
          onChange$={handleFileSelect}
        />

        {previewUrl.value && (
          <div>
            <img
              src={previewUrl.value}
              alt="プレビュー"
              width={300}
              height={225}
            />
          </div>
        )}

        <button
          type="button"
          onClick$={handleOcr}
          disabled={ocrState.value.loading}
        >
          {ocrState.value.loading ? "抽出中…" : "テキストを抽出"}
        </button>

        {ocrState.value.error && <p role="alert">{ocrState.value.error}</p>}
      </section>

      {/* Step 2: 抽出結果の確認・編集・保存 */}
      {hasOcrResult && (
        <section>
          <h2>2. 内容を確認して保存</h2>

          <Form action={saveAction}>
            <input
              type="hidden"
              name="documentId"
              value={ocrState.value.documentId}
            />
            <input
              type="hidden"
              name="imageUrl"
              value={ocrState.value.imageUrl}
            />
            <input
              type="hidden"
              name="ocrRawResult"
              value={ocrState.value.ocrRawResult}
            />

            <div>
              <label for="extractedText">抽出テキスト</label>
              <textarea
                id="extractedText"
                name="extractedText"
                rows={10}
                value={ocrState.value.extractedText}
                onInput$={(_, el) => {
                  ocrState.value = {
                    ...ocrState.value,
                    extractedText: el.value,
                  };
                }}
              />
            </div>

            <div>
              <label for="category">カテゴリ</label>
              <input
                id="category"
                type="text"
                name="category"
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
              <textarea id="memo" name="memo" rows={3} placeholder="補足情報" />
            </div>

            <button type="submit" disabled={saveAction.isRunning}>
              {saveAction.isRunning ? "保存中…" : "保存"}
            </button>
          </Form>

          {saveAction.value &&
            "error" in saveAction.value &&
            saveAction.value.error && (
              <p role="alert">{saveAction.value.error}</p>
            )}
        </section>
      )}
    </div>
  );
});

export const head: DocumentHead = {
  title: "新規登録 — 情報集約アプリ",
};
