# ✨ Spin who pays

## 🎯 Outcome

On `/split/[slug]`, after 2 to 4 people are set, the shopper opens La Ruleta. Everyone is on the wheel; one spin picks who pays. The shopper confirms with "Enviar notificación push", which sends a CoDi push for cart total ÷ 1000. If they pay within 60 seconds, the app opens `/operation-success/{orderId}` (ticket). If the minute runs out or Banxico rejects the number, they can close the sheet or spin again on the same Order.

## 🚶 Flow

```mermaid
flowchart TD
  A["Split page · 2–4 people"] --> B[Sheet La Ruleta]
  B --> C[Gira]
  C --> D[Wheel lands on winner]
  D --> E["Enviar notificación push"]
  E --> F[Push amount = cart/1000]
  F --> G{PAID in 60s?}
  G -->|yes| H["/operation-success/orderId"]
  G -->|timeout or Banxico| I[Regresar / Volver a girar / Enviar de nuevo]
  I -->|girar| C
  I -->|regresar| J[Close sheet]
```

```mermaid
sequenceDiagram
  participant Sheet as Ruleta sheet
  participant API as checkout
  participant Pey as pey.ts
  Sheet->>Sheet: Gira (client picks winnerKey)
  Sheet->>API: createRouletteSpin with winnerKey
  API->>Pey: createCodiPush amount/1000
  loop Until 60s or PAID
    Sheet->>API: getRouletteStatus
    API->>Pey: getTransaction
  end
```

## 🗄️ Data

One `Order` for the roulette total (`cartSubtotal / 1000`). Roulette state lives in `Order.metadata`:

```json
{
  "roulette": {
    "people": [
      { "key": "self", "label": "@ada", "phone": "5512345678" },
      { "key": "p2", "label": "5599990000", "phone": "5599990000" }
    ],
    "winnerKey": "p2",
    "peyTransactionId": "01…",
    "spinStartedAt": "2026-12-06T05:00:00.000Z",
    "status": "PENDING"
  }
}
```

No new Prisma model. First confirmed push creates the `PENDING` Order. A later spin keeps that Order `PENDING` and replaces `winnerKey`, `peyTransactionId`, and `spinStartedAt` (option B). The wheel always includes every person again (option A).

## 🔌 API

`checkout.createRouletteSpin` — `protectedProcedure`.

```json
{
  "storeSlug": "ada-bakes",
  "amount": 55050,
  "items": [{ "slug": "cafe", "name": "cafe", "price": "32.00", "quantity": 1 }],
  "people": [
    { "kind": "self" },
    { "kind": "phone", "phone": "5599990000" }
  ],
  "orderId": null,
  "winnerKey": "self"
}
```

`people` is the same 2–4 list as the split page. Optional `winnerKey` must match a resolved person (the wheel landing); if omitted, the server picks at random. Charges `amount / 1000` (MXN to Pey), not `toPeyAmount`. Calls `createCodiPush` to that person’s phone (`user.me` when `self`). With `orderId` null, creates the Order and sets `metadata.roulette`. With `orderId` set, the Order must be `PENDING`, owned by the session user, and already a roulette Order; replaces the push fields only. Returns `{ orderId, winnerKey, label, peyTransactionId, spinStartedAt, status }`. Banxico / unregistered phone: `"Este número no está en Banxico."` and `status: "ERROR"` without marking the Order `REJECTED`. Bad people count: "Elige de 2 a 4 personas." Missing phone on self: "Agrega tu teléfono en el perfil."

`checkout.getRouletteStatus` — `protectedProcedure`. Input `{ orderId }`. Reads `getTransaction` for `metadata.roulette.peyTransactionId`. On `PAID`, sets Order to `PAID` and returns `{ status: "PAID", peyTransactionId }`. Otherwise returns `{ status: "PENDING" | "ERROR", secondsLeft }` where `secondsLeft` is `max(0, 60 - elapsed)` from `spinStartedAt`. Not owner → `FORBIDDEN`.

Stores without payout fields fall back to `DEFAULT_PAYOUT` in `src/lib/payout.ts` (same as seed). New stores from `ensureOwnedStore` get that payout on create.

No equal-share pushes on this path. Split equal pay stays on `createSplit` in `specs/010-split-bill.md`.

## 🖼️ Screens

Bottom Sheet on the split page (`src/app/_components/split-bill-page.tsx`), component `src/app/_components/roulette-sheet.tsx`. Title "La Ruleta". Subtitle "Participan todos pero solo uno paga la cuenta". Amount shown is `formatMoney(cartSubtotal / 1000)`.

From 2 valid people, show "La Ruleta" beside "Proceder al pago". Opening the Sheet puts every person on a `react-custom-roulette` wheel (client-only via `next/dynamic`, `ssr: false`). Segments cycle `--surface-1`…`--surface-5`. Pointer fill is `surface-2` with border stroke. Small center hub (`innerRadius` 4).

"Gira" spins locally and picks `winnerKey`. When the wheel stops, show the winner and "Enviar notificación push" (and "Volver a girar"). That button calls `createRouletteSpin` with `winnerKey`. Push is not sent during the spin.

While waiting: 60-second timer, Pendiente badge, poll `getRouletteStatus` about every 2 seconds. On `PAID`, go to `/operation-success/{orderId}` then close the sheet. Cart clear happens on the success page (do not clear on the split page first — empty cart would bounce to `/cart` while roulette still owns the order id).

On timeout or Banxico `ERROR`: "Enviar notificación push", "Volver a girar", and "Regresar".

Hide the floating cart bar on `/split/*`. Person `@` search uses a prefetched `user.searchIndex` filtered on the client; Tel debounce ~60ms.

## 🔐 Access

Sheet only for a signed-in initiator on `/split/[slug]`. Procedures are `protectedProcedure`. Respin only on that user’s `PENDING` roulette Order.

## 📁 Files

- `src/app/_components/roulette-sheet.tsx` — Sheet, wheel, timer, Gira / Enviar / Regresar / Volver a girar
- `src/app/_components/split-bill-page.tsx` — La Ruleta entry; faster `user.search`
- `src/app/_components/view-cart-bar.tsx` — hide on `/split/*`
- `src/server/api/routers/checkout.ts` — `createRouletteSpin`, `getRouletteStatus`; payout fallback
- `src/lib/payout.ts` — `DEFAULT_PAYOUT`
- `src/server/owned-store.ts` — seed new stores with default payout
- `package.json` — `react-custom-roulette`

## ✅ Done when

- [ ] With 2–4 people on the split page, "La Ruleta" opens a Sheet titled "La Ruleta" with that subtitle and every person on the wheel.
- [ ] "Gira" picks one person on the wheel; "Enviar notificación push" sends CoDi for cart total ÷ 1000.
- [ ] Payment within 60s opens `/operation-success/{orderId}`; the ticket page clears the store cart.
- [ ] Timeout or Banxico error shows Regresar, Volver a girar, and Enviar notificación push.
- [ ] Volver a girar can pick the same person again and reuses the same PENDING Order with a new push.
- [ ] Equal split Proceder al pago is unchanged.

## 🧭 Decisions

- Extends `specs/010-split-bill.md`. La Ruleta is no longer deferred.
- Charge is cart subtotal ÷ 1000, not equal shares and not `toPeyAmount`.
- Respin pool is everyone (A). Same Order stays PENDING; only the push is replaced (B).
- Closing with Regresar does not call `rejectPending`.
- Wheel uses `react-custom-roulette` (not `motion`). Push waits for the confirm button after the wheel stops.
- Missing store payout uses the shared default CoDi account.

## ❓ Open questions

None.

## Deltas

- Client picks `winnerKey` during Gira; `createRouletteSpin` accepts optional `winnerKey`.
- Confirm step "Enviar notificación push" before Pey.
- Palette pointer (`surface-2`), small hub, Helvetica labels, `spinDuration` 0.18.
- Cart bar hidden on split; `@` search via prefetched `user.searchIndex` (client filter).
- On roulette `PAID`, navigate to `/operation-success/{orderId}` before closing; do not clear the cart on the split page (avoids empty-cart → `/cart` race). `getRouletteStatus` short-circuits when the Order is already `PAID`.
