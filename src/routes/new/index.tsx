import { component$, useSignal, useVisibleTask$, $ } from "@builder.io/qwik";
import {
  server$,
  routeAction$,
  Form,
  useNavigate,
  type DocumentHead,
} from "@builder.io/qwik-city";
import { saveDocument } from "~/lib/server-functions";
import { getCategories } from "~/lib/firestore";
import { Button } from "~/components/ui/button";
import { LoadingSpinner } from "~/components/ui/loading-spinner";
import { CategorySuggest } from "~/components/ui/category-suggest";
import styles from "./index.module.css";

/** サーバーサイドでカテゴリ一覧を取得する */
const fetchCategories = server$(async function () {
  return getCategories();
});

/** ドキュメント保存アクション */
export const useSaveDocument = routeAction$(async (data, requestEvent) => {
  const documentId = (data.documentId as string) || crypto.randomUUID();
  const extractedText = data.extractedText as string;
  const category = (data.category as string) ?? "";
  const memo = (data.memo as string) ?? "";
  const title = (data.title as string) ?? "";
  const summary = (data.summary as string) ?? "";
  const imageUrl = (data.imageUrl as string) ?? "";
  const ocrRawResult = JSON.parse(
    (data.ocrRawResult as string) || "{}",
  ) as Record<string, unknown>;

  if (!extractedText) {
    return requestEvent.fail(400, {
      error: "テキストを入力してください",
    });
  }

  try {
    await saveDocument({
      id: documentId,
      title,
      summary,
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

  const textOnlyMode = useSignal(false);
  const previewUrl = useSignal("");
  const selectedFileIsPdf = useSignal(false);
  const selectedFileName = useSignal("");
  const categories = useSignal<string[]>([]);
  const summaryLoading = useSignal(false);
  const summaryError = useSignal("");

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
      const isPdf = file.type === "application/pdf";
      selectedFileIsPdf.value = isPdf;
      selectedFileName.value = file.name;
      previewUrl.value = isPdf ? "pdf" : URL.createObjectURL(file);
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

    try {
      const response = await fetch("/api/ocr", {
        method: "POST",
        body: formData,
      });
      const result = await response.json();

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
    } catch {
      ocrState.value = {
        ...ocrState.value,
        loading: false,
        error: "テキスト抽出に失敗しました。もう一度お試しください。",
      };
    }
  });

  const handleGenerateSummary = $(async () => {
    const textEl = document.getElementById(
      "extractedText",
    ) as HTMLTextAreaElement | null;
    const text = textEl?.value?.trim() ?? "";
    if (!text) {
      summaryError.value = "テキストを入力してから生成してください";
      return;
    }

    summaryLoading.value = true;
    summaryError.value = "";

    try {
      const response = await fetch("/api/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const result = await response.json();

      if (result.success) {
        const summaryEl = document.getElementById(
          "summary",
        ) as HTMLTextAreaElement | null;
        if (summaryEl) {
          summaryEl.value = result.data.summary;
        }
      } else {
        summaryError.value = result.error;
      }
    } catch {
      summaryError.value = "概要の生成に失敗しました。もう一度お試しください。";
    } finally {
      summaryLoading.value = false;
    }
  });

  const hasOcrResult = ocrState.value.documentId !== "";
  const showStep2 = hasOcrResult || textOnlyMode.value;

  return (
    <div class={styles.page}>
      <h1 class={styles.pageTitle}>新規登録</h1>

      {/* Step 1: ファイルアップロード + OCR */}
      <section class={styles.step}>
        <h2 class={styles.stepTitle}>
          <span
            class={[
              styles.stepNumber,
              showStep2 ? styles.stepCompleted : "",
            ].join(" ")}
          >
            1
          </span>
          ファイルを選択してテキストを抽出
        </h2>

        <div class={styles.uploadArea}>
          <label class={styles.uploadLabel}>
            <span class={styles.uploadIcon} aria-hidden="true">
              📄
            </span>
            <span>クリックしてファイルを選択</span>
            <span class={styles.uploadHint}>JPEG / PNG / PDF（最大 10MB）</span>
            <input
              type="file"
              name="file"
              accept="image/jpeg,image/png,application/pdf"
              class={styles.fileInput}
              onChange$={handleFileSelect}
            />
          </label>
        </div>

        {previewUrl.value &&
          (selectedFileIsPdf.value ? (
            <div class={styles.previewContainer}>
              <div class={styles.pdfPreview}>
                <span class={styles.pdfIcon} aria-hidden="true">
                  PDF
                </span>
                <span class={styles.pdfFileName}>{selectedFileName.value}</span>
              </div>
            </div>
          ) : (
            <div class={styles.previewContainer}>
              <img
                src={previewUrl.value}
                alt="プレビュー"
                class={styles.previewImage}
                width={600}
                height={400}
              />
            </div>
          ))}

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

        {!showStep2 && (
          <div class={styles.skipWrapper}>
            <button
              type="button"
              class={styles.skipButton}
              onClick$={() => {
                textOnlyMode.value = true;
              }}
            >
              画像なしでテキストを直接入力する
            </button>
          </div>
        )}
      </section>

      {/* Step 2: 抽出結果の確認・編集・保存 */}
      {showStep2 && (
        <section class={styles.step}>
          <h2 class={styles.stepTitle}>
            <span class={styles.stepNumber}>2</span>
            {textOnlyMode.value
              ? "テキストを入力して保存"
              : "内容を確認して保存"}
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
              <label for="title" class={styles.label}>
                タイトル
              </label>
              <input
                id="title"
                name="title"
                type="text"
                class={styles.input}
                placeholder="タイトルを入力（任意）"
              />
            </div>

            <div class={styles.formGroup}>
              <div class={styles.labelRow}>
                <label for="summary" class={styles.label}>
                  概要
                </label>
                <Button
                  variant="secondary"
                  type="button"
                  onClick$={handleGenerateSummary}
                  disabled={summaryLoading.value}
                  class={styles.aiButton}
                >
                  {summaryLoading.value ? (
                    <span class={styles.aiButtonInner}>
                      <LoadingSpinner size="sm" />
                      生成中…
                    </span>
                  ) : (
                    "AI で概要を生成"
                  )}
                </Button>
              </div>
              <textarea
                id="summary"
                name="summary"
                rows={3}
                class={styles.textarea}
                placeholder="概要を入力（任意）"
              />
              {summaryError.value && (
                <p class={styles.fieldError} role="alert">
                  {summaryError.value}
                </p>
              )}
            </div>

            <div class={styles.formGroup}>
              <label for="extractedText" class={styles.label}>
                {textOnlyMode.value ? "テキスト" : "抽出テキスト"}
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
