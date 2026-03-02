import { component$ } from "@builder.io/qwik";
import {
  routeLoader$,
  useLocation,
  type DocumentHead,
  Link,
} from "@builder.io/qwik-city";
import { listDocuments, getCategories } from "~/lib/firestore";
import { getSignedUrl } from "~/lib/storage";
import styles from "./index.module.css";

export const useDocuments = routeLoader$(async (requestEvent) => {
  const category = requestEvent.url.searchParams.get("category") ?? undefined;
  const docs = await listDocuments(category);

  const docsWithUrls = await Promise.all(
    docs.map(async (doc) => ({
      ...doc,
      createdAt: doc.createdAt.toISOString(),
      updatedAt: doc.updatedAt.toISOString(),
      signedImageUrl: doc.imageUrl
        ? await getSignedUrl(doc.imageUrl).catch(() => "")
        : "",
    })),
  );

  return docsWithUrls;
});

export const useCategories = routeLoader$(async () => {
  return getCategories();
});

/** 相対日時を表示する */
function formatRelativeDate(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return "今日";
  if (diffDays === 1) return "昨日";
  if (diffDays < 7) return `${diffDays}日前`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)}週間前`;
  return date.toLocaleDateString("ja-JP");
}

export default component$(() => {
  const documents = useDocuments();
  const categories = useCategories();
  const loc = useLocation();

  const currentCategory = loc.url.searchParams.get("category") || "";

  return (
    <div class={styles.page}>
      {/* Category filter chips */}
      {categories.value.length > 0 && (
        <nav class={styles.filterSection} aria-label="カテゴリフィルタ">
          <span class={styles.filterLabel}>カテゴリ:</span>
          <Link
            href="/"
            class={[
              styles.chip,
              currentCategory === "" ? styles.chipActive : "",
            ].join(" ")}
          >
            すべて
          </Link>
          {categories.value.map((cat) => (
            <Link
              key={cat}
              href={`/?category=${encodeURIComponent(cat)}`}
              class={[
                styles.chip,
                currentCategory === cat ? styles.chipActive : "",
              ].join(" ")}
            >
              {cat}
            </Link>
          ))}
        </nav>
      )}

      {/* Document list or empty state */}
      {documents.value.length === 0 ? (
        <div class={styles.emptyState}>
          <div class={styles.emptyIcon} aria-hidden="true">
            📄
          </div>
          <h2 class={styles.emptyTitle}>ドキュメントがありません</h2>
          <p class={styles.emptyDescription}>
            画像をアップロードしてテキストを抽出しましょう
          </p>
          <Link href="/new" class={styles.emptyLink}>
            + 新規登録
          </Link>
        </div>
      ) : (
        <ul class={styles.documentList}>
          {documents.value.map((doc) => (
            <li key={doc.id} class={styles.documentCard}>
              <Link href={`/documents/${doc.id}`} class={styles.cardLink}>
                {doc.signedImageUrl ? (
                  doc.imageUrl.endsWith(".pdf") ? (
                    <div class={styles.thumbnailPdf}>PDF</div>
                  ) : (
                    <img
                      src={doc.signedImageUrl}
                      alt=""
                      class={styles.thumbnail}
                      width={80}
                      height={80}
                    />
                  )
                ) : (
                  <div class={styles.thumbnailPlaceholder}>
                    <span aria-hidden="true">Aa</span>
                  </div>
                )}
                <div class={styles.cardContent}>
                  <div class={styles.cardHeader}>
                    <span
                      class={[
                        styles.categoryBadge,
                        !doc.category ? styles.uncategorized : "",
                      ].join(" ")}
                    >
                      {doc.category || "未分類"}
                    </span>
                    <time class={styles.cardDate}>
                      {formatRelativeDate(doc.createdAt)}
                    </time>
                  </div>
                  <h3 class={styles.cardTitle}>
                    {doc.title ||
                      (doc.extractedText.length > 50
                        ? doc.extractedText.slice(0, 50) + "…"
                        : doc.extractedText || "無題")}
                  </h3>
                  <p class={styles.cardText}>
                    {(doc.summary || doc.extractedText).length > 100
                      ? (doc.summary || doc.extractedText).slice(0, 100) + "…"
                      : doc.summary || doc.extractedText}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});

export const head: DocumentHead = {
  title: "情報集約アプリ",
  meta: [
    {
      name: "description",
      content:
        "スクリーンショット・PDF・テキストから重要情報を抽出・管理するアプリ",
    },
  ],
};
