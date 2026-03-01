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
import { Button } from "~/components/ui/button";
import { LoadingSpinner } from "~/components/ui/loading-spinner";
import { CategorySuggest } from "~/components/ui/category-suggest";
import styles from "./index.module.css";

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
    <div class={styles.page}>
      <h1 class={styles.pageTitle}>新規登録</h1>

      {/* Step 1: 画像アップロード + OCR */}
      <section class={styles.step}>
        <h2 class={styles.stepTitle}>
          <span
            class={[
              styles.stepNumber,
              hasOcrResult ? styles.stepCompleted : "",
            ].join(" ")}
          >
            1
          </span>
          画像を選択してテキストを抽出
        </h2>

        <div class={styles.uploadArea}>
          <label class={styles.uploadLabel}>
            <span class={styles.uploadIcon} aria-hidden="true">
              📷
            </span>
            <span>クリックして画像を選択</span>
            <span class={styles.uploadHint}>JPEG / PNG（最大 10MB）</span>
            <input
              type="file"
              name="file"
              accept="image/jpeg,image/png"
              class={styles.fileInput}
              onChange$={handleFileSelect}
            />
          </label>
        </div>

        {previewUrl.value && (
          <div class={styles.previewContainer}>
            <img
              src={previewUrl.value}
              alt="プレビュー"
              class={styles.previewImage}
              width={600}
              height={400}
            />
          </div>
        )}

        {ocrState.value.loading ? (
          <div class={styles.loadingWrapper}>
            <LoadingSpinner size="lg" label="テキストを抽出中…" />
          </div>
        ) : (
          previewUrl.value && (
            <Button
              variant="primary"
              onClick$={handleOcr}
              disabled={ocrState.value.loading}
              class={styles.ocrButton}
            >
              テキストを抽出
            </Button>
          )
        )}

        {ocrState.value.error && (
          <p class={styles.errorMessage} role="alert">
            {ocrState.value.error}
          </p>
        )}
      </section>

      {/* Step 2: 抽出結果の確認・編集・保存 */}
      {hasOcrResult && (
        <section class={styles.step}>
          <h2 class={styles.stepTitle}>
            <span class={styles.stepNumber}>2</span>
            内容を確認して保存
          </h2>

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

            <div class={styles.formGroup}>
              <label for="extractedText" class={styles.label}>
                抽出テキスト
              </label>
              <textarea
                id="extractedText"
                name="extractedText"
                rows={10}
                class={styles.textarea}
                value={ocrState.value.extractedText}
                onInput$={(_, el) => {
                  ocrState.value = {
                    ...ocrState.value,
                    extractedText: el.value,
                  };
                }}
              />
            </div>

            <div class={styles.formGroup}>
              <label for="category" class={styles.label}>
                カテゴリ
              </label>
              <CategorySuggest categories={categories.value} />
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
                placeholder="補足情報"
              />
            </div>

            <div class={styles.formActions}>
              <Button type="submit" disabled={saveAction.isRunning}>
                {saveAction.isRunning ? "保存中…" : "保存"}
              </Button>
            </div>
          </Form>

          {saveAction.value &&
            "error" in saveAction.value &&
            saveAction.value.error && (
              <p class={styles.errorMessage} role="alert">
                {saveAction.value.error}
              </p>
            )}
        </section>
      )}
    </div>
  );
});

export const head: DocumentHead = {
  title: "新規登録 — 情報集約アプリ",
};
