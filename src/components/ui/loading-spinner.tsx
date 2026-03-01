import { component$ } from "@builder.io/qwik";
import styles from "./loading-spinner.module.css";

interface LoadingSpinnerProps {
  size?: "sm" | "md" | "lg";
  label?: string;
}

export const LoadingSpinner = component$<LoadingSpinnerProps>(
  ({ size = "md", label }) => {
    return (
      <div
        class={styles.wrapper}
        role="status"
        aria-label={label ?? "読み込み中"}
      >
        <div class={[styles.spinner, styles[size]].join(" ")} />
        {label && <span class={styles.label}>{label}</span>}
      </div>
    );
  },
);
