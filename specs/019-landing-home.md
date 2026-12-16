# 🏠 Landing page

## 🎯 Outcome

A visitor opens `/home`, picks "Soy un negocio" or "Quiero pagar con Hixy", sees what Hixy does for that side, and goes to `/sign-up`.

## 🚶 Flow

```mermaid
flowchart TD
  A["/home"] --> B{Tab}
  B -->|Soy un negocio| C["/home?para=negocios"]
  B -->|Quiero pagar con Hixy| D["/home?para=clientes"]
  C -->|Registra tu negocio| E["/sign-up?role=store"]
  D -->|Crea tu cuenta y explora| F["/sign-up"]
  A -->|Entrar| G["/login"]
  A -->|Ir a Hixy, signed in| H["/"]
```

## 🗄️ Data

No schema change. The page reads no data from the database. Every product, price, like count, and person in the demos is sample content written in the components.

## 🔌 API

None.

## 🖼️ Screens

`/home` has a sticky header (logo, tab switch, "Entrar") over one panel per side. The switch replaces the URL without a navigation, so each side can be linked. `negocios` is the default. On phones only the switch stays pinned while scrolling.

Soy un negocio:

1. "¿Escanear un QR para ver el menú?" / "Mejor que te busquen en @hixy". A printed QR gives way to a search for @tufonda.
2. "¿Comisiones por cobrar con punto de venta?" / "Cobra con 0% de comisión con CoDi y Pey". A paid ticket with the Pey and CoDi logo.
3. "¿Solo precios y letras en tu menú digital?" / "Dale vida con Hixy". A hand taps through a text menu on its own, and each line shows its mix card. Picking a line stops the hand. Resting the mouse on the menu pauses it.
4. "Para cafeterías, restaurantes y fuentes de sodas".
5. Three step cards: "Crea tu cuenta", "Agrega tus productos", "Listo para cobrar con CoDi y Pey".
6. "Míralo en una cafetería" / "Crea tu cuenta, agrega tus productos y cobra". The promo video.
7. "Empieza a cobrar con CoDi hoy", button "Registra tu negocio".

Quiero pagar con Hixy:

1. "Sáltate la fila con Hixy" / "Ordena y paga desde tu mesa". One person hops from the line to their table.
2. "Paga en un toque con CoDi y Pey" / "Sin tarjetas, NIP ni efectivo". A pay button that confirms in one tap.
3. "¿Problemas dividiendo la cuenta?" / "Hazlo fácil pagando en Hixy". Split $360.00 between 2, 3, or 4.
4. "Adiós a los menús con QR" / "Busca tu restaurante, cafetería, fonda o taquería favorita en @hixy".
5. "Míralo en una cafetería" / "Pide, paga y divide la cuenta sin hacer fila". The same video.
6. "Encuentra tu restaurante, cafetería, fonda o taquería favorita en Hixy", button "Crea tu cuenta y explora".

Motion, besides one entrance in the first section of each side:

- The black highlight is drawn over each answer when it scrolls into view. "Dale vida con Hixy" ends with ✨, which fades.
- The letters and photos of "Para cafeterías, restaurantes y fuentes de sodas" rise in a wave. Photos grow under the mouse.
- The three step cards come up one after another.
- 👋 waves next to "Adiós a los menús con QR" and disappears.
- The sign-up buttons lift like a sticker and press back on every six seconds, except under the mouse or with keyboard focus.

With reduced motion the page shows the final state, without emojis, and the menu waits for the visitor.

The switch is one raised control with a lime pill that slides to the side you pick.

## 🔐 Access

`/home` is public, signed in or not. The cart bar and the store orders bar stay hidden there.

## 📁 Files

- `src/app/home/page.tsx` — route, metadata, side from `?para=`
- `src/app/_components/landing-shell.tsx` — header and tab switch
- `src/app/_components/landing-sections.tsx` — both panels
- `src/app/_components/landing-demos.tsx` — menu, pay, and split demos
- `src/app/_components/landing-reveal.tsx` — marks an element when it scrolls into view
- `src/app/_components/landing-video.tsx` — poster and YouTube player
- `public/landing/*.jpg` — video posters, frames of the same video
- `src/app/_components/landing.module.css` — entrances, hop, ticket edge
- `public/pey/pey-codi.svg` — official logo from https://docs.pey.mx/brand-assets/, unmodified
- `src/app/sign-up/page.tsx`, `src/app/_components/sign-up-form.tsx` — `?role=store` preselects the sell option
- `src/middleware.ts` — `/home` is public
- `src/app/_components/view-cart-bar.tsx`, `src/app/_components/store-orders-bar.tsx` — hidden on `/home`
- `AGENTS.md` — route table and public paths

## ✅ Done when

- [x] `/home` opens signed out and shows the business side.
- [x] The switch changes the side and the URL, and `/home?para=clientes` opens on the customer side.
- [x] "Registra tu negocio" opens `/sign-up` with the sell option selected.
- [x] "Crea tu cuenta y explora" opens `/sign-up` with the explore option selected.
- [x] The video plays inside the page on both sides, and changing sides stops it.
- [x] The menu runs on its own, pauses under the mouse, and stops when the visitor picks a line.
- [x] No horizontal scroll from 320 to 1440 px.
- [x] With reduced motion every section shows its final state.

## 🧭 Decisions

- Stacked sections, not a carousel: every message is visible without waiting or swiping.
- `/home` is separate from `/`, which stays the feed.
- Built from the installed catalog components and the five surface colors. No new dependency.
- The video (https://www.youtube.com/shorts/Q4xr0RRvc-I) goes right before the last button. YouTube loads only after the visitor presses play.
- The QR in the first section is decorative and does not scan.

## ❓ Open questions

- Confirm "0% de comisión" is the exact claim to publish.
- Confirm "Empieza a cobrar con CoDi hoy": registering a payout account in Pey can take days.
