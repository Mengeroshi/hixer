---
name: neobrutalism
description: Picks the Neobrutalism component that already matches a Hixy feature and installs it. Use when adding or changing any UI, screen, form, dialog, list, or control. Do not build a custom component when the library already has one.
---

# Neobrutalism

Before writing UI for a feature, read every row in [reference.md](reference.md). That file is the full current catalog from [neobrutalism.dev/docs](https://www.neobrutalism.dev/docs). Pick the library component for each visual piece. The registry is Base UI, not Radix and not `v3.neobrutalism.dev`.

A feature file in `src/app/_components` composes those components. It does not reimplement a button, field, card, dialog, menu, table, badge, or empty state with raw elements and Tailwind. If a catalog row covers the piece, install that component and use it. A new file under `src/components` is only for behavior the catalog does not have, such as the receipt printer or a CoDi QR, and that file still uses catalog components for its chrome.

When two rows are close, use the choice in reference.md. Open `https://www.neobrutalism.dev/docs/<slug>` and follow those props. Do not invent a third component.

A new form shows one step at a time, with a title, a subtitle, and `progress`. A form that already has answers shows every field inside `accordion` sections, and uses `button` at `size="icon"` for back (top left) and confirm (top right).

## Already in this repo

`src/styles/globals.css` already has the palette, `shadow-shadow`, and `rounded-base`. Do not run `shadcn init` and do not add a styling registry over that file.

`src/components/ui/button.tsx` and `src/components/ui/sheet.tsx` are already installed. Import them. `receipt-printer.tsx` is a custom component, not a registry component.

`@base-ui/react` is installed. Keep `tailwindcss` and `@tailwindcss/postcss` on `4.3.3`.

## Install

From the repo root, with pnpm:

```bash
pnpm dlx shadcn@latest add https://neobrutalism.dev/r/<slug>.json
```

`<slug>` is the docs path: the Button page is `/docs/button`, so the file is `button.json`. `components.json` writes files to `src/components/ui` and imports `~/components/ui` and `~/lib/utils`. If a generated file imports `@/`, change it to `~/`.

Install only the component the feature needs. If `src/components/ui/<slug>.tsx` already exists, use it.

## Use

- Import from `~/components/ui/<slug>`.
- There is no `asChild`. A trigger takes Base UI's `render` prop, and the children stay on the trigger.
- A link that should look like a button uses `buttonVariants` on `next/link`. Do not pass a link to `Button` through `render`. `Button` always has `role="button"`.
- Button variants are `default`, `neutral`, `reverse`, and `noShadow`. Sizes are `xs`, `sm`, `default`, `lg`, and the icon sizes `icon-xs`, `icon-sm`, `icon`, `icon-lg`.
- Popup state is `data-open`, `data-checked`, and `data-active`.
- Before the first new dialog, menu, popover, select, or tooltip, add `relative isolate` to `<body>` in `src/app/layout.tsx`. Base UI portals need it. The body does not have it yet.
