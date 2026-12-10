# ✨ Proceed to pay in a sheet

## 🎯 Outcome

A shopper taps "Proceder al pago" and gets a bottom Sheet titled "Proceder al Pago" with the amount due. They pay as Individual with CoDi QR or CoDi push. Push uses their saved account phone (no number field while signed in). A successful Pey payment opens `/payment/{transactionId}`. Dividir la cuenta is not in this feature.

## 🚶 Flow

```mermaid
flowchart TD
  A["Proceder al pago"] --> B[Sheet: amount]
  B --> C{QR or push}
  C -->|QR| D[createCodiQr + reuse or create PENDING Order]
  C -->|push| E[createCodiPush + reuse or create PENDING Order]
  D --> F{Pey status}
  E --> F
  F -->|PAID| G["/payment/transactionId"]
  F -->|user abandons PENDING| H[Order REJECTED]
```

```mermaid
sequenceDiagram
  participant Sheet
  participant API as checkout
  participant Pey as pey.ts
  Sheet->>API: createQr or createPush
  API->>Pey: createCodiQr or createCodiPush
  API-->>Sheet: payable + Order PENDING
  loop Poll
    Sheet->>API: getCodiQrTransactions or getTransaction
  end
  API-->>Sheet: PAID
  Sheet->>Sheet: /payment/id
```

## 🗄️ Data

No new columns. `Order.status` already stores Pey’s string. Allowed UI values:

| UI | Stored `Order.status` | When |
| --- | --- | --- |
| Pendiente | `PENDING` | After createQr / createPush until paid or abandoned |
| Exitosa | `PAID` | Pey returns paid; then route to `/payment/{id}` |
| Rechazada | `REJECTED` | Shopper closes the Sheet while the order is still `PENDING` |

Pey’s GET transaction only returns `PENDING` or `PAID`. Hixy writes `REJECTED` on abandon. Do not invent other Pey statuses.

## 🔌 API

Reuse `checkout.createQr`, `createPush`, `getTransaction`, and `getCodiQrTransactions` (`protectedProcedure`). Wrappers stay `createCodiQr` and `createCodiPush` in `src/server/pey.ts`.

Add `checkout.rejectPending` as `protectedProcedure`:

```json
{ "orderId": "clx…" }
```

Sets that order to `REJECTED` only when `status` is `PENDING` and `userId` is the session user. Otherwise `FORBIDDEN` or `NOT_FOUND`. Screen copy on failure: "No se pudo cancelar el pago."

Add `user.me` as `protectedProcedure` returning `{ phone, countryCode }` from the session user so the Sheet can send push to that number. Signed-out callers get UNAUTHORIZED.

Payment link (`createPaymentLink`) stays in the router but is not offered in this Sheet.

## 🖼️ Screens

Shared bottom Sheet in `src/app/_components/proceed-to-pay-sheet.tsx` (`data-slot="sheet-content"`, side bottom). Title "Proceder al Pago". Under it, the amount with `formatMoney(subtotal)`.

"Proceder al pago · $total" on `/cart` (`cart-orders-page.tsx`) opens this Sheet for that store instead of only navigating to `/stores/[slug]/cart`. The store cart page opens the same Sheet. Do not build a second Sheet.

Install nothing new. `sheet`, `button`, and `badge` are already installed.

Individual (only path in this Sheet):

- "Pagar con QR" — calls `createQr`, shows the CoDi QR, polls until `PAID`, then `/payment/{id}`.
- "Pagar con notificación push" — uses `user.me` phone (10 digits). No phone input while signed in; shows where the push will go, or prompts to add a phone in the profile if missing. Calls `createPush` when the account phone is 10 digits. Poll until `PAID`, then `/payment/{id}`.

Subtle status `badge` while a payable is open: "Pendiente" on `PENDING`, "Rechazada" if reject just ran, "Exitosa" briefly on `PAID` before navigation. Do not dominate the layout.

Closing the Sheet on `PENDING` calls `rejectPending` for that order, then clears the local QR/push state.

Empty: choose QR or push. Error: mutation message in the Sheet. Success: `/payment/[transactionId]` (`PaymentSuccess`).

## 🔐 Access

Checkout mutations stay `protectedProcedure`. A signed-out "Proceder al pago" goes to `/login?callbackUrl=` the cart or store cart. `rejectPending` only for the buyer’s own `PENDING` order.

## 📁 Files

- `src/app/_components/proceed-to-pay-sheet.tsx` — shared Proceder al Pago Sheet, QR + push only, status badge, abandon → reject
- `src/app/_components/store-cart.tsx` — CTA opens that Sheet; login redirect when signed out
- `src/app/_components/cart-orders-page.tsx` — CTA opens that Sheet for the store
- `src/app/stores/[slug]/cart/page.tsx` — passes `signedIn` into `StoreCart`
- `src/server/api/routers/checkout.ts` — `rejectPending`
- `src/server/api/routers/user.ts` — `user.me` phone for push

## ✅ Done when

- [ ] "Proceder al pago" opens a Sheet titled "Proceder al Pago" with the amount under the title.
- [ ] Individual offers "Pagar con QR" and "Pagar con notificación push".
- [ ] Push uses the signed-in user’s phone with no editable number field.
- [ ] A paid QR or push lands on `/payment/{transactionId}`.
- [ ] While waiting, the Sheet shows a subtle "Pendiente" badge; on abandon the order becomes `REJECTED`.
- [ ] Payment link and Dividir la cuenta are not in the Sheet.
- [x] A second QR, push, or payment-link attempt for the same shopper, store, and amount updates the existing PENDING Order instead of creating another.

## 🧭 Decisions

- Dividir la cuenta is a future spec. Omit the button.
- Drop payment link from this Sheet. QR and push match the draft.
- `REJECTED` is Hixy’s abandon marker. Pey never returns it.
- `/cart` opens this Sheet rather than only deep-linking to the store cart for pay (`specs/008-cart-orders.md` pay entry).
- Amounts stay MXN pesos; Pey only through `src/server/pey.ts`.
- Signed-in push hides the phone input; the account number from `user.me` is enough.
- Failed or still-PENDING pay attempts are the same checkout operation: reuse the open PENDING row; do not treat each QR/push/link as a new Order.

## ❓ Open questions

None.

## Deltas

- Extracted one shared `ProceedToPaySheet` used by `/cart` and the store cart page.
- Push no longer shows an editable phone field when the shopper is signed in; it sends to `user.me` and surfaces the number in the subtitle.
- `createPendingOrder` reuses one PENDING Order for the same shopper + store + amount on QR/push/link retries (no split/roulette metadata). A new payable updates that row instead of stacking unpaid Orders.
