# ✨ Show the mix like a card

## 🎯 Outcome

Anyone opens `/mixes/[slug]` and sees the mix as a trading-card layout: reel, name, description, price or range, like count, availability, badges, store, and accordion sections for ingredients, preparation, tags, variants, and extras. Special mixes use a holo frame. A fixed bottom CTA adds to the cart, or opens a sheet when the mix has variants or extras.

## 🚶 Flow

```mermaid
flowchart TD
  A["Open /mixes/slug"] --> B{Variants or extras?}
  B -->|no| C[CTA adds quantity 1]
  B -->|yes| D[CTA opens Sheet]
  D --> E[Pick variant radio and extras]
  E --> F[Confirm adds that line]
```

## 🗄️ Data

No schema change. Special look is derived:

| Look | Rule | Label |
| --- | --- | --- |
| Edición limitada | `exclusive === "limitada"` | "Edición limitada" |
| Hixy exclusive | `exclusive === "exclusivo"` | "hixy exclusive" |
| Aceptado | `authorId` set and `authorId !== store.ownerId` | "Aceptado por la tienda" |
| Ordinario | none of the above | no special badge |

A mix can show more than one badge. `exclusive` values stay `limitada` and `exclusivo` from `specs/005-add-mix.md`.

## 🔌 API

`mix.bySlug` stays `publicProcedure`. It returns `store.ownerId` and a boolean `accepted` (`authorId` set and `authorId !== store.ownerId`). Keep `liked`, `likeCount`, `media`, `variants`, `extras`, and `exclusive`.

Like stays `mix.like` (`protectedProcedure`). Signed-out like goes to `/login?callbackUrl=/mixes/{slug}`.

Cart and checkout stay as in `specs/005-add-mix.md`. No new procedures. Extras without variants still add to the base price in `lineTotalFromSelection`.

## 🖼️ Screens

`/mixes/[slug]` stays `src/app/mixes/[slug]/page.tsx` (server) and `src/app/_components/mix-detail.tsx` (client). Actions stay in `src/app/_components/mix-actions.tsx`.

Install nothing from the catalog. `carousel`, `accordion`, `sheet`, `radio-group`, `checkbox`, and `button` are already installed.

Add dependency `react-holo-card-effect` with `pnpm add react-holo-card-effect`. Use `HoloCard` with `url`, optional `height`, `width`, and `showSparkles`.

The page reads as one card composition, not a dashboard. Palette surfaces match `/start`: column `surface-3`, chrome `surface-4`, primary action `surface-2`, quiet fills `surface-5`. Accordion headers and list rows cycle `surface-1` through `surface-5`.

Card body:

- Reel: existing Carousel always. On a special mix, each still slide uses `HoloCard` with `showSparkles` true; videos stay flat. Ordinary mixes keep the flat reel with no holo package.
- Name, then description under the title, then `mix.price` (single or range).
- Like control and `likeCount` on the card face. Signed-in toggles; signed-out links to login.
- Availability: "Available" or "Sold out".
- Special badges when the rules above match. The "hixy exclusive" badge also uses the photo holo glow (`.mix-holo-badge` in `globals.css`).
- Store of origin with `ProfileAvatar`, linking to `/stores/{slug}`.
- Accordion sections, in order: "Ingredientes", "Preparación", "Tags", "Variantes", "Extras". Empty preparation, tags, variants, or extras omit that section. Variantes and Extras on the card are read-only name + price rows; Extras chips are `w-fit`. Selection pickers stay in the cart sheet.

Fixed bottom CTA, label "Agregar al carrito" when available, hidden when sold out:

- No variants and no extras: adds quantity 1 with the mix price and closes with no sheet.
- Any variants or extras: opens the bottom `Sheet`. Inside: Radio Group for variants (first selected), Checkboxes for extras (none checked), quantity steppers, confirm "Agregar {n} · {chargedPrice}". Cancel closes without adding.

Share and edit stay in the FAB. They are not part of the bottom CTA.

Empty reel: name placeholder in the frame. Error like: toast from `notify`. Success add: the line is in `hixy:carts:v1`.

## 🔐 Access

The mix page stays public. `mix.like` and checkout stay `protectedProcedure`. Edit stays author or store owner.

## 📁 Files

- `package.json` — `react-holo-card-effect`
- `src/styles/globals.css` — `.mix-holo-badge` glow for "hixy exclusive"
- `src/lib/mix-pricing.ts` — extras add to base price when there are no variants
- `src/server/api/routers/mix.ts` — `ownerId` and `accepted` on `bySlug`
- `src/app/_components/mix-detail.tsx` — card layout, holo reel, accordions, like on card
- `src/app/_components/mix-actions.tsx` — fixed CTA, sheet only when options exist

## ✅ Done when

- [x] `/mixes/[slug]` shows name, reel, description under the title, price or range, like + count, availability, store, and accordion Ingredientes / Preparación / Tags / Variantes / Extras.
- [x] `exclusive === "limitada"` shows "Edición limitada" and the holo frame on stills.
- [x] `exclusive === "exclusivo"` shows "hixy exclusive" with badge glow and the holo frame on stills.
- [x] An explorer-authored mix on a store the author does not own shows "Aceptado por la tienda" and the holo frame.
- [x] An ordinary mix has no special badge and no holo.
- [x] With no variants or extras, "Agregar al carrito" adds one line with no sheet.
- [x] With variants or extras, the CTA opens the sheet; confirm adds the charged sum; the scroll body shows read-only lists, not pickers.
- [x] Sold out does not add to the cart.
- [x] Like still toggles for a signed-in person and shows `likeCount`.
- [x] Ordinary mix reel stills show the photo with no grayscale/sepia filter or tint overlays.

## 🧭 Decisions

- Mapping C: limitada / exclusivo on `exclusive`; accepted is `authorId !== store.ownerId` when `authorId` is set. No new Prisma field.
- Holo is the npm package `react-holo-card-effect`, an allowed exception to the usual no-new-dependency rule because the product called for that effect.
- Options mean variants or extras. Quantity-only is not an option sheet when neither exists.
- Accordion on this view page covers ingredients, preparation, tags, variants, and extras. Create/edit stay on `specs/005-add-mix.md`.
- Fixed bottom CTA only (no FAB). Like stays on the card face.
- Feed cards and `/stores/[slug]` stay ordinary lists. This spec is the mix page only.
- Edit (pencil) and Share sit on the reel corners; Edit only when `canManageMix`.
- Back uses in-app history (referrer), else `/`.

## ❓ Open questions

None.

## Deltas

- Keep the Carousel for special mixes; holo wraps each still slide instead of replacing the reel.
- Accordion list rows cycle the five palette surfaces.
- Description sits under the title, before the price.
- Accordion order ends with Variantes, then Extras; extras chips are `w-fit`.
- Exclusivo badge copy is "hixy exclusive" with `.mix-holo-badge` sparkle glow.
- Removed the + FAB; Share and Edit moved onto the reel.
- Back no longer hard-links to `/profile`.
- Ordinary reel stills use plain `object-cover` only (no grayscale/sepia/saturate/contrast, no multiply/soft-light overlays).
