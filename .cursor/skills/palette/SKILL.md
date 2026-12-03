---
name: palette
description: >-
  Paints a Hixy screen with every surface in the palette, the way the start
  form does. Use when adding or changing a screen, form, step, list, or
  review, or when the user mentions colors, the palette, pink, or white.
---

# Palette

A Hixy screen shows all five surfaces at once. Pink and white alone is unfinished.

Read the colors from `:root` in `src/styles/globals.css` before painting. Do not add hex values. Do not change `--main` to recolor one screen.

| Token | Use |
| --- | --- |
| `surface-3` | The column the person is looking at |
| `surface-4` | Back and other quiet chrome |
| `surface-1` | A thin accent, such as a progress fill |
| `surface-5` | Tracks, fields, and other quiet fills |
| `surface-2` | The primary action |

White (`secondary-background`) stays outside that column. Text and borders stay black. These surfaces are light, so the text stays black.

Catalog components already paint themselves pink (`bg-main`) or white (`bg-secondary-background`). Override on the screen with `bg-surface-N!`. A descendant that has no className of its own, such as a progress fill or slider range, takes the color with `[&_[data-slot=...]]:bg-surface-N`.

Repeated pieces cycle the five surfaces in order: `bg-surface-1!` through `bg-surface-5!`, then start again. Accordion headers, choice rows, and list rows do this. The start form in `src/app/_components/start-shared.tsx` is the reference.

Leave the shared Button, Progress, Accordion, and Input components alone. Neobrutalism still supplies the components. This skill only assigns colors.
