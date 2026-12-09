# ✨ Show operation success

## 🎯 Outcome

After a paid order, anyone who may see that order opens `/operation-success/[orderId]` and gets a ticket (store, date, one or many payers’ transactions, products, total) plus an animated kitchen status outside the ticket. The same body opens as a bottom Sheet on `/cart` under Pedidos. Old `/payment/[peyTransactionId]` URLs redirect here.

## 🚶 Flow

```mermaid
flowchart TD
  A[PAID Order] --> B["/operation-success/orderId"]
  B --> C[Ticket + kitchen status]
  D["/cart Pedidos"] --> E[Sheet with same body]
  F["/payment/peyTxId"] --> G[Resolve Order.id]
  G --> B
```

## 🗄️ Data

No schema change. Use existing `Order` (`items`, `amount`, `numRef`, `peyTransactionId`, `paidAt`, `kitchenStatus`, store snapshots, `metadata.split` / `metadata.roulette` for extra legs).

## 🔌 API

Add `checkout.getOrderById` — `protectedProcedure`.

```json
{ "orderId": "clx…" }
```

Returns the order when the caller is the buyer or the store owner. Include store `name` / `handle`, `items`, `amount`, `paidAt`, `kitchenStatus`, `estimatedReadyAt`, `numRef`, `peyTransactionId`, and payers:

```json
{
  "id": "clx…",
  "storeName": "Ada Bakes",
  "storeHandle": "@adabakes",
  "paidAt": "2026-12-08T22:00:00.000Z",
  "amount": 100,
  "kitchenStatus": "RECEIVED",
  "items": [
    {
      "slug": "cafe",
      "name": "cafe",
      "price": "32.00",
      "quantity": 2,
      "variant": "grande",
      "extras": ["matcha"],
      "image": "https://utfs.io/…"
    }
  ],
  "transactions": [
    {
      "peyTransactionId": "01…",
      "numRef": "1234567",
      "payerLabel": "@ada"
    }
  ]
}
```

Build `transactions` from `metadata.split.shares` (each paid share) or `metadata.roulette` (winner) when present; otherwise one row from `peyTransactionId` / `numRef` and the buyer’s `@username` or phone. For each item, set `image` from the current `Mix.image` (or first still in `media`) by `slug` at read time — do not snapshot the photo on the Order. Missing mix → `image: ""`. Missing order → `null` (page 404). Wrong user → `FORBIDDEN`.

Keep `getOrderByTransaction` for the redirect: look up by `peyTransactionId`, then send the client to `/operation-success/{order.id}`.

Success navigations (`proceed-to-pay`, split, roulette) push `/operation-success/{orderId}` once the Order is `PAID`.

## 🖼️ Screens

**Page** — `/operation-success/[orderId]` replaces `/payment/[transactionId]`. Files: `src/app/operation-success/[orderId]/page.tsx` (server) and rename/reuse the client body from `payment-success.tsx` as `operation-success.tsx` (`OperationSuccess` / `OperationSuccessBody`). Title "Operación Exitosa".

`src/app/payment/[transactionId]/page.tsx` only redirects to the order route (resolve via `getOrderByTransaction`).

Ticket (reuse `ReceiptPrinter` chrome):

- Store name and store username (`handle`)
- Date `DD/MM/YYYY, HH:MM AM/PM` from `paidAt` (Mexico City)
- Each transaction: id, reference id (`numRef`), payer username or phone
- Products: above the tear-off ticket, same line layout as `/cart` Carrito (read-only): photo (`next/image`), name, labeled "Variante", extras as chips, line price, quantity. No `+/-` and no trash.
- Ticket paper keeps store, date, transaction rows, a productos subtotal line, TOTAL, and thank-you. Badge `#` is the last six characters of `Order.id`.

Outside the ticket: kitchen status with animation — "orden recibida", "en preparación", "Listo" via existing `kitchenStatusLabel` / `kitchenPulseClass`. Poll or refetch so store updates appear.

**Sheet** — on `/cart` Pedidos (`cart-orders-page.tsx`), tapping an active order opens the bottom Sheet with `OperationSuccessBody` and `orderId` (not pey id). Same Sheet pattern as today.

Install nothing. `sheet`, `badge`, `empty`, and `receipt-printer` already exist.

Empty: loading ticket. Error: FORBIDDEN / missing → notFound or "No se encontró la operación." Success: ticket + status.

## 🔐 Access

`/operation-success/*` stays off the public middleware list (JWT required). Signed out → `/login?callbackUrl=/operation-success/{id}`. Buyer or store owner only. `/payment/*` may stay public only long enough to redirect into the private success route after login if needed; prefer redirect after session.

## 📁 Files

- `src/app/operation-success/[orderId]/page.tsx` — new page
- `src/app/_components/operation-success.tsx` — ticket + kitchen (from `payment-success.tsx`)
- `src/app/payment/[transactionId]/page.tsx` — redirect to order id
- `src/app/_components/payment-redirect.tsx` — resolve pey id → order id
- `src/server/api/routers/checkout.ts` — `getOrderById`; enrich item `image`; present `transactions`
- `src/app/_components/cart-orders-page.tsx` — Pedidos Sheet uses `orderId`
- `src/app/_components/proceed-to-pay-sheet.tsx`, `split-bill-page.tsx`, `roulette-sheet.tsx` — navigate to `/operation-success/{orderId}`
- `src/app/_components/view-cart-bar.tsx` — hide on the new path like `/payment/`
- `src/middleware.ts` — do not list `/operation-success` as public

## ✅ Done when

- [ ] A PAID checkout opens `/operation-success/{orderId}` with title "Operación Exitosa", ticket fields, and animated kitchen status outside the ticket.
- [ ] Split or roulette shows every payer transaction row on the ticket; a single pay shows one.
- [ ] Date is `DD/MM/YYYY, HH:MM AM/PM`.
- [ ] `/cart` Pedidos opens the same body in a bottom Sheet by `orderId`.
- [ ] `/payment/{peyTransactionId}` lands on the matching `/operation-success/{orderId}`.
- [ ] A stranger gets FORBIDDEN / no ticket.
- [ ] Each product row matches the cart look: photo, name, Variante label, extras chips, line price, quantity (read-only).
- [ ] Product photos come from the live mix by `slug`, not from a stored snapshot on the Order.

## 🧭 Decisions

- Replaces `/payment/[transactionId]` (A). `:id` is `Order.id` (A). Auto Sheet surface is `/cart` Pedidos (B), not the feed.
- Kitchen labels stay from `src/lib/kitchen.ts`. Store owners still change status on Historial (`specs/008-cart-orders.md`).
- No new Prisma fields. Payer lines come from existing order metadata when present.
- Product rows mirror `/cart` Carrito UI (`specs/008-cart-orders.md`) without qty controls.
- Mix photo is resolved at read time by `slug` (option B). Order `items` JSON stays without `image`.

## ❓ Open questions

None.

## Deltas

- Product rows use the cart layout (photo, name, Variante, extras chips, price, qty) above the ticket paper.
- `getOrderById` fills `image` from the current mix; nothing new is written on checkout.
- Ticket `#XXXXXX` stays the short suffix of `Order.id` (no search-by-id in this feature).
