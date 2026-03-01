import { component$, Slot } from "@builder.io/qwik";
import { Link, useLocation } from "@builder.io/qwik-city";
import styles from "./layout.module.css";

export default component$(() => {
  const loc = useLocation();
  const isHome = loc.url.pathname === "/";

  return (
    <div class={styles.wrapper}>
      <header class={styles.header}>
        <div class={styles.headerInner}>
          <Link href="/" class={styles.logo}>
            情報集約アプリ
          </Link>
          {isHome ? (
            <Link href="/new" class={styles.newButton}>
              + 新規登録
            </Link>
          ) : (
            <Link href="/" class={styles.backLink}>
              ← 一覧に戻る
            </Link>
          )}
        </div>
      </header>
      <main class={styles.main}>
        <Slot />
      </main>
    </div>
  );
});
