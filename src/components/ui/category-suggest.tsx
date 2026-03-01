import { component$, useSignal, $, type QRL } from "@builder.io/qwik";
import styles from "./category-suggest.module.css";

interface CategorySuggestProps {
  categories: string[];
  value?: string;
  name?: string;
  id?: string;
  placeholder?: string;
  onInput$?: QRL<(value: string) => void>;
}

export const CategorySuggest = component$<CategorySuggestProps>(
  ({
    categories,
    value = "",
    name = "category",
    id = "category",
    placeholder = "例: 学校、習い事、その他",
    onInput$,
  }) => {
    const inputValue = useSignal(value);
    const isOpen = useSignal(false);
    const activeIndex = useSignal(-1);

    const filtered = categories.filter(
      (cat) =>
        inputValue.value === "" ||
        cat.toLowerCase().includes(inputValue.value.toLowerCase()),
    );

    const selectCategory = $((cat: string) => {
      inputValue.value = cat;
      isOpen.value = false;
      activeIndex.value = -1;
      onInput$?.(cat);
    });

    const handleInput = $((e: Event) => {
      const el = e.target as HTMLInputElement;
      inputValue.value = el.value;
      isOpen.value = true;
      activeIndex.value = -1;
      onInput$?.(el.value);
    });

    const handleKeyDown = $((e: KeyboardEvent) => {
      if (!isOpen.value || filtered.length === 0) {
        if (e.key === "ArrowDown" && filtered.length > 0) {
          isOpen.value = true;
          activeIndex.value = 0;
          e.preventDefault();
        }
        return;
      }

      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          activeIndex.value =
            activeIndex.value < filtered.length - 1 ? activeIndex.value + 1 : 0;
          break;
        case "ArrowUp":
          e.preventDefault();
          activeIndex.value =
            activeIndex.value > 0 ? activeIndex.value - 1 : filtered.length - 1;
          break;
        case "Enter":
          e.preventDefault();
          if (activeIndex.value >= 0 && activeIndex.value < filtered.length) {
            selectCategory(filtered[activeIndex.value]);
          }
          break;
        case "Escape":
          isOpen.value = false;
          activeIndex.value = -1;
          break;
      }
    });

    const handleFocus = $(() => {
      if (filtered.length > 0) {
        isOpen.value = true;
      }
    });

    const handleBlur = $(() => {
      // Delay to allow click on suggestion
      setTimeout(() => {
        isOpen.value = false;
        activeIndex.value = -1;
      }, 150);
    });

    return (
      <div class={styles.wrapper}>
        <input
          id={id}
          type="text"
          name={name}
          class={styles.input}
          value={inputValue.value}
          placeholder={placeholder}
          autoComplete="off"
          role="combobox"
          aria-expanded={isOpen.value && filtered.length > 0}
          aria-autocomplete="list"
          aria-controls="category-listbox"
          onInput$={handleInput}
          onKeyDown$={handleKeyDown}
          onFocus$={handleFocus}
          onBlur$={handleBlur}
        />
        {isOpen.value && filtered.length > 0 && (
          <ul id="category-listbox" class={styles.dropdown} role="listbox">
            {filtered.map((cat, i) => (
              <li
                key={cat}
                role="option"
                class={[
                  styles.option,
                  i === activeIndex.value ? styles.active : "",
                ].join(" ")}
                aria-selected={i === activeIndex.value}
                onClick$={() => selectCategory(cat)}
              >
                {cat}
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  },
);
