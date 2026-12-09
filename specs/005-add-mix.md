# ✨ Add a mix

## 🎯 Outcome

A signed-in person opens `/mixes/new` and creates a mix for a store: name, reel, description, ingredients, preparation, availability, store of origin, variants, extras, and tags. After the steps, a review accordion confirms everything. The price is the variant the buyer later picks, plus the extras they check. A range is only the spread between those variant prices.

## 🚶 Flow

```mermaid
flowchart TD
  A["/mixes/new steps"] --> B{User.isStore}
  B -->|yes| C[Skip Tienda]
  B -->|no| D[Combobox or custom storeName]
  C --> E[Review accordion]
  D --> E
  E --> F[mix.create]
  F --> G[Buyer picks one variant and any extras]
  G --> H[Cart line is that sum]
```

## 🗄️ Data

Add JSON `media`, `variants`, and `extras`, and nullable `exclusive` (`exclusivo` or `limitada`). `image` stays the first photo URL, or `""`. `price` stays the display string the server writes: one variant is `formatMoney` of that price; two or more is `formatMoney(min)–formatMoney(max)`. `house` is unchanged.

```json
{
  "media": [
    { "type": "image", "url": "https://utfs.io/a.jpg" },
    { "type": "video", "url": "https://utfs.io/a.mp4" }
  ],
  "variants": [{ "name": "Mediano", "price": "120.00" }],
  "extras": [
    { "name": "Boba", "price": "15.00" },
    { "name": "Sin azúcar", "price": "0.00" }
  ],
  "exclusive": "limitada"
}
```

A variant price is a peso string `parsePrice` reads as that amount. An extra with no price is `"0.00"`. At most 4 `image` items and 1 `video`. Existing mixes keep empty `variants` until someone saves the edit form.

## 🔌 API

`mix.create` and `mix.update` stay `protectedProcedure`. Drop `price` and `image` from the input. Add `media`, `variants`, `extras`, and `exclusive`. The server writes `price` and `image`.

`variants` needs one item, each with a name and a price greater than zero. Empty variants returns "Agrega una variante con nombre y precio." A bad price returns "Escribe un precio mayor a cero." More than 4 photos returns "Puedes agregar 4 fotos." A second video returns "Puedes agregar 1 video." `exclusive` is `null`, `exclusivo`, or `limitada`.

`mix.bySlug` returns those fields plus `likeCount`. Create still returns the presented mix. A store account uses `ensureOwnedStore`. An explorer sends `storeSlug` or `storeName`. A missing shop is still "Store not found". Missing both is still "Pick a store for this mix". A new `storeName` creates an unowned store (or reuses the same name). Update still returns FORBIDDEN unless the caller is the author or the store owner.

`checkout.createQr`, `createPush`, and `createPaymentLink` accept optional `variant` and `extras` on each item. When the mix has variants, the line price must equal that variant plus the named extras, compared in centavos. Otherwise it must equal `parsePrice(mix.price)`. A wrong total returns "El total no coincide." An unknown variant returns "Elige una variante." An unknown extra returns "Ese extra no está en el mix." Pey still receives the cart total divided by 100.

## 🖼️ Screens

`/mixes/new` stays a server page and renders the client form in `src/app/_components/mix-edit.tsx`. One step at a time, with a title, a subtitle, and Progress. "Siguiente" is pinned and disabled until the step is valid. After the last step, a review accordion shows every section; confirm is the check icon (Listo). The first back link goes to `/profile`.

Install `carousel`, `checkbox`, `switch`, `select`, `command`, `popover`, `dialog`, and `textarea`. `progress`, `accordion`, `radio-group`, `button`, and `input` are already installed. Tienda uses Combobox (Command + Popover).

Steps:

- "Nombre" / "Cómo se llama el mix".
- "Reel de fotos" / "Máximo 4 fotos y 1 video de 30 segundos." Local files only until confirm. A video whose duration is over 30 seconds is not kept: "El video dura 30 segundos como máximo."
- "Descripción" / "Qué incluye el mix".
- "Ingredientes" / "Qué lleva el mix". Name rows like Extras, without price. At least one.
- "Preparación" / "Opcional. Uno por línea." May be empty.
- "Disponibilidad" / "Si alguien puede pedirlo". Switch, default on, label "Disponible".
- "Tienda de origen" / "De qué tienda sale". Store accounts skip this step (`ensureOwnedStore`). An explorer uses a Combobox over `store.listShops` and can add a custom store name when none matches.
- "Variantes" / "El comprador elige una (radio). Cada una lleva precio." Creator types name and price rows. On the mix page they become a Radio Group.
- "Extras" / "El comprador marca las que quiera (checkbox). Precio opcional." Creator types name rows with optional price. On the mix page they become Checkboxes.
- "Tags" / "Palabras para encontrar el mix". Name rows like Extras, without price. May be empty.

Exclusividad is not a create step. Existing `exclusive` values stay on edit payload when unchanged.

`/mixes/[slug]/edit` is the same fields, already filled. Accordion opens one section at a time; a section the person edited stays open. Back and "Listo" are sticky icon buttons. "Listo" is disabled until the draft differs from the saved mix. Back returns to the mix.

On `/mixes/[slug]`, the reel is a Carousel. The price is the variant range, or the single variant price. Variants are a Radio Group, first one selected. Extras are Checkboxes, none checked. "Add to cart" sends one peso amount: selected variant plus checked extras. The heart from `specs/003-profile.md` stays, with `likeCount` beside it. "Available" and "Sold out" stay. "Exclusivo" or "Edición limitada" shows when set.

The cart line keeps `hixy:carts:v1`. Two lines match only when slug, variant, and extras match. The line `price` is one number string, never the range. Old lines with no variant still match on slug.

Empty: step one. Error: the sentence under the field. Success: the new mix at `/mixes/[slug]`.

## 🔐 Access

`/mixes/new` and `/mixes/[slug]/edit` stay off the public list. Signed out is UNAUTHORIZED. Update by anyone else is FORBIDDEN. Checkout procedures stay `protectedProcedure`.

## 📁 Files

- `prisma/schema.prisma` — `media`, `variants`, `extras`, `exclusive`
- `src/lib/mix-pricing.ts` — parse/normalize media, variants, extras, price range
- `src/server/api/routers/mix.ts` — create, update, and `bySlug`
- `src/server/api/routers/store.ts` — `listShops` includes unowned custom stores
- `src/server/api/routers/checkout.ts` — line check and the extra item fields
- `src/server/orders.ts` — order item `variant` / `extras`
- `src/app/api/uploadthing/core.ts` — `mixImage` also accepts one video, max 16MB
- `src/app/_components/mix-edit.tsx` — steps, review accordion, edit accordion
- `src/app/_components/mix-detail.tsx` — reel, range, tags, variant radio, extra checkboxes, like count
- `src/app/_components/mix-actions.tsx` — charged price and like count
- `src/lib/cart.ts` — line identity
- `src/components/ui/carousel.tsx`, `checkbox.tsx`, `switch.tsx`, `select.tsx`, `command.tsx`, `dialog.tsx`, `textarea.tsx` — installed from the catalog

## ✅ Done when

- [x] `/mixes/new` walks Nombre, Reel de fotos, Descripción, Ingredientes, Preparación, Disponibilidad, Tienda de origen, Variantes, Extras, and Tags, then a review accordion. Confirm opens the mix.
- [x] The Reel step shows "Máximo 4 fotos y 1 video de 30 segundos." A fifth photo and a video longer than 30 seconds are refused.
- [x] Two variants show a price range. One variant shows that price. There is no separate price field.
- [x] On the mix, picking Mediano and Boba adds one cart line whose price is the sum. A second variant is a second line.
- [x] A store account skips Tienda de origen. An explorer picks from the Combobox or adds a custom store name.
- [x] "Edición limitada" or "Exclusivo" shows on the mix. "Ninguno" shows neither.
- [x] Edit opens one accordion section at a time; edited sections stay open. "Listo" is disabled until something changed, then saves. Back returns to the mix without saving.
- [x] A checkout total that is not the variant plus extras returns "El total no coincide."
- [x] The like control still toggles, and the number next to it is `likeCount`.

## 🧭 Decisions

- The range is not typed. It is the lowest and highest variant price. The buyer’s radio replaces the mix price. Checked extras add to it. That is the cart amount.
- The creator types every variant and extra. Radio Group and Checkbox are the buyer’s controls on the mix, because a radio on the create step would save only one variant.
- Create ends in a review accordion (same rule as `/start`). Edit opens one section at a time and keeps edited sections open.
- Ingredients and tags are name rows. Preparation stays a free textarea and may be empty.
- Likes are not a create step. The mix page already has the heart. This adds the count beside it.
- `exclusive` is separate from `house`. This form does not write `house`. Exclusividad is not a create step.
- The cart stays in `localStorage`. The order snapshot gains `variant` and `extras` inside the existing items JSON.
- The Reel duration check runs in the browser before upload. The UploadThing route does not read duration.
- Form media (reel photos/videos, profile photos) stays local until Listo/confirm. UploadThing runs only on that final save, never on pick or Siguiente.
- Explorer Tienda is a Combobox. A custom name creates an unowned store reused by case-insensitive name match. Store accounts skip Tienda.
- Feed cards, the Pey ÷100 conversion, and a mix with no variants yet keep the current price string.

## ❓ Open questions

None.

## Deltas

- Edit accordion: one section at a time; edited sections stay open.
- Edit "Listo" disabled until dirty. Corner actions are sticky.
