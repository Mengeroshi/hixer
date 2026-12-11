# ✨ Show cart and live orders

## 🎯 Outcome

Shoppers see a fixed bar for either an active paid order or their cart, open `/cart` for every store cart and in-progress orders, and tap an order to reopen the payment-success receipt. Store owners set kitchen status and an estimated ready time on their sales.

## 🚶 Flow

```mermaid
flowchart TD
  A[Add to cart or PAID order] --> B{Active kitchen order?}
  B -->|yes| C[Fixed bar: store + status + timer]
  B -->|no cart items| D[Hide bar]
  B -->|cart only| E[Fixed bar: count + total]
  C --> F["/cart Pedidos"]
  E --> G["/cart Carrito"]
  F --> H[Tap order]
  H --> I[Sheet with PaymentSuccess]
  G --> J["Proceder al pago · $total"]
  J --> K["/stores/slug/cart Pey"]
  L[Store Historial sale] --> M[Set estimate + kitchen status]
```

## 🗄️ Data

Add on `Order` (keep Pey `status` as today):

- `kitchenStatus` `String?` — `RECEIVED` | `PREPARING` | `READY`. Set to `RECEIVED` when payment becomes `PAID`. Null while unpaid.
- `estimatedReadyAt` `DateTime?` — store owner estimate. Null until they set it.

In-progress for the buyer = `status === "PAID"` and `kitchenStatus` in `RECEIVED` | `PREPARING` | `READY`.

Spanish labels: `orden recibida`, `en preparación`, `Listo`.

## 🔌 API

Router `checkout`.

`checkout.activeOrders` — `protectedProcedure`. Buyer’s PAID orders with a kitchen status. Newest first.

```json
{
  "id": "clx…",
  "peyTransactionId": "01…",
  "storeName": "Afterglow",
  "storeSlug": "afterglow",
  "kitchenStatus": "PREPARING",
  "estimatedReadyAt": "2026-12-05T21:00:00.000Z",
  "amount": 120,
  "createdAt": "…"
}
```

`checkout.updateKitchen` — `protectedProcedure`. Store owner of `order.storeId` only. Otherwise `FORBIDDEN`.

```json
{
  "orderId": "clx…",
  "kitchenStatus": "PREPARING",
  "estimatedReadyAt": "2026-12-05T21:00:00.000Z"
}
```

Both fields optional per call; at least one required. Reject if order is not `PAID` or caller is not the store owner. Error copy: "No se pudo actualizar el pedido."

When Pey marks `PAID` (existing upsert paths), set `kitchenStatus` to `RECEIVED` if still null. Extend `mySales` / `myOrders` / `getOrderByTransaction` selects with the new fields.

Cart stays `hixy:carts:v1` — no cart API.

## 🖼️ Screens

**Fixed bar** — extend `src/app/_components/view-cart-bar.tsx` (still mounted from `layout.tsx` with `signedIn`).

- Fixed above `AppBottomNav` (`bottom-28` when the nav is present, else `bottom-4`). On mix detail (`/mixes/[slug]`) sit above the Agregar al carrito CTA (`bottom-24`). Same hide rules as today on forms, login, payment page, and `/cart`.
- If any `activeOrders` row exists (signed in): show that order’s `storeName`, Spanish kitchen label, countdown to `estimatedReadyAt` (or "Sin tiempo" when null). Pulse yellow on `PREPARING`, green on `READY`. Tap → `/cart?tab=orders`.
- Else if any cart has items: show total item count across carts and peso total of those lines. Tap → `/cart`.
- Orders beat cart. Empty both → hide.

**`/cart`** — new public page `src/app/cart/page.tsx` + client `src/app/_components/cart-orders-page.tsx`. Add `/cart` to middleware public paths.

- Tabs (`tabs`): "Carrito" | "Pedidos en curso". If there are no active orders (signed out or empty query), do not render the Pedidos tab — only Carrito.
- **Carrito:** group `listStoreCarts()` by store. Store header links to `/stores/[slug]`. Each line: photo (`next/image`), name, labeled Variante, extras as chips, combined line price, quantity with `+/-` and trash (`button` icon). Photo + details link to `/mixes/[slug]`; quantity controls stay outside that link. Under each store, sticky "Proceder al pago · $total" → `/stores/[slug]/cart`. One store only → that CTA sticks to the page bottom. No multi-store chip strip on the per-store cart page.
- Empty cart: `empty` "Tu carrito está vacío".
- **Pedidos:** one row per active order (store name, status, timer, pulse). Tap opens `sheet` with `PaymentSuccessBody` for `peyTransactionId` (shared body for page + sheet; sheet skips page chrome / bottom nav).
- Signed-out Pedidos: no tab. No toast spam (`activeOrders` only when signed in).

**Mix detail** — extra bottom padding (`pb-48`) so the last accordion clears the cart bar and Agregar CTA.

**Store Historial** — on `/profile` when `isStore`, each PAID sale gets kitchen controls: `toggle-group` for the three Spanish labels, and +15/30/45/60m buttons that write `estimatedReadyAt`. Saves via `updateKitchen`.

Install if missing: `badge`. Already in repo: `tabs`, `sheet`, `button`, `empty`, `toggle-group`.

## 🔐 Access

- `/cart` public (cart is localStorage).
- `activeOrders` / order sheet data: session required; `UNAUTHORIZED` when signed out.
- `updateKitchen`: store owner only; buyer gets `FORBIDDEN`.

## 📁 Files

- `prisma/schema.prisma` — `kitchenStatus`, `estimatedReadyAt`
- `src/lib/kitchen.ts` — labels, countdown, pulse classes
- `src/server/orders.ts` / `src/server/api/routers/checkout.ts` — PAID → `RECEIVED`; `activeOrders`; `updateKitchen`; select fields
- `src/middleware.ts` — public `/cart`
- `src/app/layout.tsx` — pass `signedIn` into `ViewCartBar`
- `src/app/cart/page.tsx` — new
- `src/app/_components/cart-orders-page.tsx` — new
- `src/app/_components/view-cart-bar.tsx` — cart + orders bar
- `src/app/_components/payment-success.tsx` — `PaymentSuccessBody` for page + sheet
- `src/app/_components/store-profile.tsx` — store kitchen controls on Historial
- `src/app/_components/store-cart.tsx` — labeled variant/extras; drop multi-store strip
- `src/app/_components/mix-detail.tsx` — bottom padding for bar + CTA
- `src/components/ui/badge.tsx` — installed

## ✅ Done when

- [x] With cart items and no active orders, the fixed bar shows count + total and opens `/cart`.
- [x] With an active PAID order, the bar shows store, status, timer, and the correct pulse; it beats the cart.
- [x] `/cart` lists every store cart with line details, qty controls, and sticky "Proceder al pago · $total" into that store’s cart page.
- [x] Pedidos tab lists active orders; tap opens a sheet of the existing payment-success UI.
- [x] Store owner can set kitchen status and estimated ready time on Historial sales; buyer countdown uses that time.
- [x] Cart line photo and details open `/mixes/[slug]`; quantity controls do not.

## 🧭 Decisions

- Kitchen state is separate from Pey `status` so CoDi stays untouched.
- Checkout / Pey stays on `/stores/[slug]/cart`; `/cart` only aggregates and deep-links pay.
- Reuse `PaymentSuccessBody` in a sheet, not a new receipt.
- Replace the single-store wording on today’s `ViewCartBar` with count + total for the cart mode.
- No push notifications, no auto status advances, no clearing READY orders from the list in this feature.

## ❓ Open questions

None.

## Deltas

- Store header on `/cart` links to the store; lines show labeled Variante and extras chips.
- Removed the multi-store chip strip from `/stores/[slug]/cart`.
- Cart bar sits at `bottom-24` on mix detail so it does not cover Agregar al carrito; mix scroll uses `pb-48`.
- Cart line photo + details open `/mixes/[slug]`; `+/-` and trash stay as controls only.
