# ✨ Run the store kitchen queue

## 🎯 Outcome

A store owner always sees a kitchen bar, opens `/orders` to work sales FIFO through Por atender → En preparación → orden lista → orden entregada, sets the ready estimate when moving to PREPARING, adds time, and clears the shopper’s live-order cart bar once the order is delivered.

## 🚶 Flow

```mermaid
flowchart TD
  A[PAID → kitchenStatus RECEIVED] --> B[Store bar + /orders]
  B --> C{Tab}
  C -->|Pendientes| D[RECEIVED FIFO]
  C -->|En preparación| E[PREPARING FIFO]
  C -->|Orden lista| F[READY + DELIVERED]
  D --> G[Stepper → PREPARING]
  G --> H[Estimate sheet 10/20/30 + slider]
  H --> I[updateKitchen]
  E --> J[Add time sheet]
  E --> K[Ver detalles sheet]
  E --> L[Orden lista confirm sheet]
  L --> M[READY]
  M --> N[Orden entregada CTA]
  N --> O[DELIVERED stays on Orden lista]
  O --> P[Buyer activeOrders drops it]
```

## 🗄️ Data

No new Prisma columns. `Order.kitchenStatus`: `RECEIVED` | `PREPARING` | `READY` | `DELIVERED`. Reuse `Order.estimatedReadyAt` from `specs/008-cart-orders.md`.

Extend order line JSON / `OrderCartItem` with optional `image: string` snapshotted from the cart at checkout. Lines without `image` show a surface placeholder.

Store labels: Por atender = `RECEIVED`, En preparación = `PREPARING`, orden lista = `READY`, orden entregada = `DELIVERED`.

`OPEN_KITCHEN_STATUSES` = RECEIVED | PREPARING | READY (buyer `activeOrders` and store bar counts). Store `kitchenQueue` returns all four statuses. `DELIVERED` stays under the Orden lista tab.

## 🔌 API

Router `checkout`.

`checkout.kitchenQueue` — `protectedProcedure`. Caller must own a store (`isStore` + owned `Store`). Else `FORBIDDEN`. FIFO by `paidAt` asc then `createdAt` asc. Returns RECEIVED | PREPARING | READY | DELIVERED.

```json
{
  "id": "clx…",
  "buyerName": "Mina",
  "amount": 120,
  "kitchenStatus": "RECEIVED",
  "estimatedReadyAt": null,
  "paidAt": "…",
  "items": [
    {
      "slug": "…",
      "name": "…",
      "price": "80",
      "quantity": 1,
      "image": "https://…",
      "variant": "Grande",
      "extras": ["Extra shot"]
    }
  ]
}
```

`checkout.activeOrders` — buyer only; `kitchenStatus` in `OPEN_KITCHEN_STATUSES` (excludes `DELIVERED`).

Reuse `checkout.updateKitchen` (store owner only). Rules:

- Moving to `PREPARING` requires `estimatedReadyAt` in the same call. Error: "Elige el tiempo aproximado."
- Moving to `READY` allowed from `PREPARING`. Direct `RECEIVED` → `READY` refused. Error: "Pasa el pedido a preparación primero."
- Moving to `DELIVERED` only from `READY`. Error: "Marca el pedido como listo primero."
- Add-time calls send a later `estimatedReadyAt` only.

Snapshot `image` on create/upsert order items: optional `image` on `cartItemSchema` and `OrderCartItem`.

## 🖼️ Screens

**Fixed bar** — `src/app/_components/store-orders-bar.tsx`. Layout mounts it when `session.user.isStore`; shopper `ViewCartBar` for everyone else.

- Fixed above `AppBottomNav` (`bottom-28` / `bottom-4`). Hide on `/orders`, `/login`, `/start`, `/edit-profile`, mix create/edit.
- Always visible for store sessions. Empty copy: "Pedidos en curso". With work: "{n} en preparación / pendientes · {m} productos" (counts RECEIVED + PREPARING only).
- Pulse: red if any `RECEIVED`; yellow if every active row is `PREPARING`; quiet black bar when empty.
- Tap → `/orders`.

**`/orders`** — `src/app/orders/page.tsx` + `src/app/_components/store-orders-page.tsx`. Not public. Non-store signed-in users redirect to `/`.

- Tabs + badges: Pendientes (`RECEIVED`) | En preparación (`PREPARING`) | Orden lista (`READY` + `DELIVERED`).
- Empty tab: `empty` "No hay pedidos".

**Pendientes** — FIFO: buyer name; stepper Por atender | En preparación | orden lista; estimate sheet (non-dismissible, slider + 10/20/30) before PREPARING; details sheet.

**En preparación** — FIFO: buyer, amount, countdown, add-time sheet (+5/+10/+15), details, confirm orden lista sheet → READY.

**Orden lista** — READY cards: stepper, details, CTA "Orden entregada". DELIVERED cards: badge "orden entregada", product-count badge (`N productos`), details only (no stepper / deliver CTA).

Buyer Pedidos / cart bar: hide countdown when `READY`; drop live-order bar when `DELIVERED`.

Catalog: `tabs`, `badge`, `sheet`, `button`, `empty`, `toggle-group`, `slider`.

## 🔐 Access

- `/orders` and `kitchenQueue` / `updateKitchen`: store owner session only.
- Shoppers: `FORBIDDEN` / redirect away from `/orders`.
- Unsigned: middleware → `/login?callbackUrl=/orders`.

## 📁 Files

- `src/server/orders.ts` / `checkout` — `kitchenQueue`; `OPEN_KITCHEN_STATUSES`; `image` on lines; `updateKitchen` rules
- `src/lib/kitchen.ts` — labels, pulse, `DELIVERED`
- `src/app/layout.tsx` — store bar when `isStore`
- `src/app/orders/page.tsx`, `store-orders-bar.tsx`, `store-orders-page.tsx`
- `store-profile.tsx` — Historial kitchen editors removed
- Checkout callers — pass `image`; cart bar / Pedidos — READY timer / DELIVERED exit

## ✅ Done when

- [ ] Store session always shows the kitchen bar; with RECEIVED/PREPARING it pulses and shows counts; tap opens `/orders`.
- [ ] Pendientes lists RECEIVED FIFO; moving to En preparación forces the estimate sheet before save.
- [ ] En preparación lists PREPARING FIFO with countdown, add-time, details, and confirm-orden-lista → READY.
- [ ] Orden lista lists READY and DELIVERED; Orden entregada only from that tab; DELIVERED shows badge + product count.
- [ ] DELIVERED drops the order from buyer `activeOrders` so the cart bar returns to normal cart state.
- [ ] Order details sheets show photo, name, variant, extras, combined price, quantity.
- [ ] Non-store users cannot open `/orders` or call `kitchenQueue`.

## 🧭 Decisions

- Dedicated `/orders` replaces kitchen controls on store Historial from 008.
- Store bar replaces cart bar for `isStore` sessions only; always visible (empty → "Pedidos en curso").
- Combined line price = unit `price` × `quantity`.
- No push notifications, no auto READY/DELIVERED.
- `DELIVERED` stays on Orden lista for the store; buyer live surface ends.

## ❓ Open questions

None.

## Deltas

- Third tab Orden lista; `DELIVERED` status and CTA; product-count badge on delivered cards.
- Store bar always on; buyer countdown hidden at READY; live bar clears at DELIVERED.
- Kitchen / cart / success live polls use 30s and `refetchIntervalInBackground: false`. Prisma caps Neon pool (`connection_limit`, `pool_timeout`, `pgbouncer` on pooler hosts).
