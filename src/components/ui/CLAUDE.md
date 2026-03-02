# UI Components (`src/components/ui/`)

Shared, reusable UI components. Each component has a co-located CSS Module file.

## Components

### Button (`button.tsx`)

- Variants: `primary` (blue), `secondary` (outlined), `danger` (red)
- Props: `variant`, `disabled`, `type`, `onClick$`, plus spread `HTMLAttributes`
- Uses Qwik `Slot` for children content

### LoadingSpinner (`loading-spinner.tsx`)

- Sizes: `sm` (1rem), `md` (1.5rem), `lg` (2.5rem)
- Optional `label` prop displayed below spinner
- `role="status"` and `aria-label` for accessibility

### ConfirmDialog (`confirm-dialog.tsx`)

- Uses native `<dialog>` element with `showModal()` / `close()`
- Controlled by `open` boolean prop
- Callbacks: `onConfirm$`, `onCancel$`
- Variants: `danger`, `primary` (affects confirm button color)
- Auto-closes on backdrop click via `onClose$`

### CategorySuggest (`category-suggest.tsx`)

- Combobox pattern with dropdown suggestion list
- Props: `categories` (string array), `value`, `name`, `id`, `placeholder`, `onInput$`
- Keyboard navigation: ArrowUp/Down to move, Enter to select, Escape to close
- Filters categories case-insensitively on input
- ARIA: `role="combobox"`, `aria-expanded`, `aria-autocomplete="list"`, `role="listbox"`, `role="option"`
- Blur handler uses `setTimeout(150ms)` to allow click on suggestions before closing

## Conventions

- All styles use CSS custom properties from `src/global.css`
- Components are Qwik `component$` with typed props interfaces
- CSS class composition uses `[cls1, cls2].join(" ")` pattern
