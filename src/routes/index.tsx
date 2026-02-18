import { component$ } from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";

export default component$(() => {
  return (
    <>
      <h1>情報集約アプリ</h1>
      <p>スクリーンショット・PDF・テキストから重要情報を抽出・管理します。</p>
    </>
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
