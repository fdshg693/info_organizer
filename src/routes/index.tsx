import { component$ } from "@builder.io/qwik";
import { routeLoader$, type DocumentHead, Link } from "@builder.io/qwik-city";
import { listDocuments, getCategories } from "~/lib/firestore";
import { getSignedUrl } from "~/lib/storage";

export const useDocuments = routeLoader$(async (requestEvent) => {
  const category = requestEvent.url.searchParams.get("category") ?? undefined;
  const docs = await listDocuments(category);

  // 各ドキュメントの署名付き URL を取得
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

export default component$(() => {
  const documents = useDocuments();
  const categories = useCategories();

  return (
    <div>
      <header>
        <h1>情報集約アプリ</h1>
        <Link href="/new">新規登録</Link>
      </header>

      <nav>
        <label for="category-filter">カテゴリ:</label>
        <select
          id="category-filter"
          onChange$={(_, el) => {
            const cat = el.value;
            const url = cat ? `/?category=${encodeURIComponent(cat)}` : "/";
            window.location.href = url;
          }}
        >
          <option value="">すべて</option>
          {categories.value.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </nav>

      {documents.value.length === 0 ? (
        <p>登録されたドキュメントはありません。</p>
      ) : (
        <ul>
          {documents.value.map((doc) => (
            <li key={doc.id}>
              <Link href={`/documents/${doc.id}`}>
                {doc.signedImageUrl && (
                  <img
                    src={doc.signedImageUrl}
                    alt="サムネイル"
                    width={80}
                    height={80}
                  />
                )}
                <div>
                  <span>{doc.category || "未分類"}</span>
                  <p>
                    {doc.extractedText.length > 100
                      ? doc.extractedText.slice(0, 100) + "…"
                      : doc.extractedText}
                  </p>
                  <time>
                    {new Date(doc.createdAt).toLocaleDateString("ja-JP")}
                  </time>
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
