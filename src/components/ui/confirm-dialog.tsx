import {
  component$,
  type QRL,
  useVisibleTask$,
  useSignal,
} from "@builder.io/qwik";
import styles from "./confirm-dialog.module.css";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "primary";
  onConfirm$: QRL<() => void>;
  onCancel$: QRL<() => void>;
}

export const ConfirmDialog = component$<ConfirmDialogProps>(
  ({
    open,
    title,
    message,
    confirmLabel = "確認",
    cancelLabel = "キャンセル",
    variant = "danger",
    onConfirm$,
    onCancel$,
  }) => {
    const dialogRef = useSignal<HTMLDialogElement>();

    // eslint-disable-next-line qwik/no-use-visible-task
    useVisibleTask$(({ track }) => {
      track(() => open);
      const el = dialogRef.value;
      if (!el) return;
      if (open && !el.open) {
        el.showModal();
      } else if (!open && el.open) {
        el.close();
      }
    });

    if (!open) return null;

    return (
      <dialog ref={dialogRef} class={styles.dialog} onClose$={onCancel$}>
        <div class={styles.content}>
          <h3 class={styles.title}>{title}</h3>
          <p class={styles.message}>{message}</p>
          <div class={styles.actions}>
            <button type="button" class={styles.cancelBtn} onClick$={onCancel$}>
              {cancelLabel}
            </button>
            <button
              type="button"
              class={[
                styles.confirmBtn,
                variant === "danger" ? styles.danger : styles.primary,
              ].join(" ")}
              onClick$={onConfirm$}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </dialog>
    );
  },
);
