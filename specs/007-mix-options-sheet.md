# ✨ Pick variants and extras in a sheet

## 🎯 Outcome

On `/mixes/[slug]`, the existing bottom cart Sheet becomes a stepped form: pick one variant, then any extras, then quantity. The resume shows photo, name, live unit price, and badges for the chosen options. Continuar advances; StepBack returns. The last step says Agregar al carrito with the line total. Eliminar can remove a matching cart line.

## 🚶 Flow

```mermaid
flowchart TD
  A[Open same bottom Sheet] --> B{Has variants?}
  B -->|yes| C[Step Variante]
  B -->|no| D{Has extras?}
  C -->|Continuar| D
  C -->|StepBack from later| C
  D -->|yes| E[Step Extras]
  D -->|no| F[Step Cantidad]
  E -->|Continuar| F
  E -->|StepBack| C
  F -->|StepBack| E
  F -->|Agregar al carrito| G[Cart line]
  F -->|Eliminar confirm| H[Remove matching line if any, close]
```

## 🗄️ Data

No schema change. A variant stays `{ "name", "price" }`. An extra stays `{ "name", "price" }`. Cart line identity stays slug + variant + extras in `hixy:carts:v1`.

## 🔌 API

No new procedures. Checkout validation stays as in `specs/005-add-mix.md`.

## 🖼️ Screens

Do not add a second sheet or a new route. Rewrite the Sheet already opened by `cartOpen` in `src/app/_components/mix-actions.tsx`.

Install nothing. `sheet`, `toggle-group`, `toggle`, `alert-dialog`, `button`, and `progress` are already installed. Use Toggle Group for one variant. Use wrapping Toggle chips for extras. Drop the all-at-once Radio / Checkbox list and the Cancelar footer button.

Open that same Sheet when:

1. The person taps a variant row on the mix accordion (preselect that name, start on Variante if that step exists).
2. They tap the fixed "Agregar al carrito" CTA and the mix has variants and none is chosen yet.
3. They tap that CTA and the mix has extras and none is chosen yet (and variants are already satisfied or absent).

If the mix has neither variants nor extras, the CTA still adds quantity 1 with no sheet (`specs/006-mix-detail.md`).

Inside the Sheet, pinned above the steps (resume):

- Mix photo (`image` or first media still)
- Name
- Live unit price (updates on variant/extra)
- Badges for the chosen variant and each chosen extra (palette surfaces, `w-fit`)

Steps, one at a time, with Progress. Skip a step when that list is empty. After the first step, StepBack returns to the previous step.

1. "Variante" / "Elige una opción". Toggle Group of name + price. One required. Pressed: surface-2 + sunk shadow. Unpressed: surface-5 + shadow. Continuar disabled until one is pressed.
2. "Extras" / "Suma lo que quieras". Toggle tokens in a wrapping row. Same pressed / unpressed look. None required.
3. "Cantidad" / "Cuántos quieres". `+` / `-` (minimum 1). "Eliminar" opens Alert Dialog: title "¿Quitar del carrito?", confirm "Eliminar", cancel "Cancelar". Confirm removes the matching cart line if one exists, then closes the Sheet without adding. If none, it only closes.

Pinned bottom button on the Sheet:

- Steps before Cantidad: "Continuar"
- Cantidad: "Agregar al carrito · $total" — writes the line, then closes

Empty: first required step. Error: disabled Continuar on Variante. Success: line in `hixy:carts:v1`.

Mix detail accordion mounts after client hydration (`useHasMounted`) so Base UI ids do not mismatch SSR.

## 🔐 Access

Public mix page. Adding to the cart needs no session. Checkout stays `protectedProcedure`.

## 📁 Files

- `src/app/_components/mix-actions.tsx` — stepped Sheet, resume, Continuar / Agregar, Eliminar dialog
- `src/app/_components/mix-detail.tsx` — variant row opens that Sheet; accordion after mount

## ✅ Done when

- [x] The stepped form is the same bottom Sheet on `/mixes/[slug]`, not a new dialog.
- [x] Tapping a variant on the mix opens that Sheet with the variant selected.
- [x] The fixed CTA opens that Sheet when variants or extras still need a choice.
- [x] Resume shows photo, name, live unit price, and selection badges.
- [x] Variante → Extras → Cantidad are one step at a time; StepBack returns; Continuar then Agregar al carrito · $total.
- [x] Extras are wrapping toggle tokens with pressed / unpressed look.
- [x] Eliminar confirms, removes a matching cart line when present, and closes.
- [x] A mix with no variants and no extras still adds with no Sheet.

## 🧭 Decisions

- The product surface is the current `Sheet` in `mix-actions.tsx`. Same open state, same bottom side. Only the contents change.
- No photo or description on variants. Only name and price. The summary photo is the mix image.
- Eliminar removes a matching cart line when present, then closes (option B).
- This replaces the one-screen body described in `specs/006-mix-detail.md`. Accordion rows on the card stay read-only lists that open the Sheet when a variant is tapped.
- Create/edit mix fields stay on `specs/005-add-mix.md`.
- Resume shows unit price only; line total appears on the Cantidad CTA.

## ❓ Open questions

None.

## Deltas

- Anchor is the existing cart Sheet on the mix page (`sheet-content` in `mix-actions`), not a new surface.
- Remove Cancelar from that Sheet footer; Continuar / Agregar al carrito own the pinned action.
- StepBack returns to the previous step.
- Resume badges for selected variant and extras; live unit price updates on each toggle.
- Variant and extra toggles use the pressed / unpressed shadow sink (surface-2 / surface-5).
- CTA includes the line total; Total label stays off the resume.
- Mix detail accordion waits for `useHasMounted` to avoid Base UI hydration id mismatch.
