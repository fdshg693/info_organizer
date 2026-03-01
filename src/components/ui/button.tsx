import {
  component$,
  type QRL,
  type HTMLAttributes,
  Slot,
} from "@builder.io/qwik";
import styles from "./button.module.css";

type ButtonVariant = "primary" | "secondary" | "danger";

interface ButtonProps extends HTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  disabled?: boolean;
  type?: "button" | "submit" | "reset";
  onClick$?: QRL<(e: Event) => void>;
}

export const Button = component$<ButtonProps>(
  ({ variant = "primary", disabled, type = "button", ...rest }) => {
    const className = [styles.button, styles[variant]].join(" ");

    return (
      <button type={type} class={className} disabled={disabled} {...rest}>
        <Slot />
      </button>
    );
  },
);
