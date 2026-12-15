# ✨ Split the bill

## 🎯 Outcome

A signed-in shopper opens Dividir la cuenta from Proceder al Pago, picks 2 to 4 people (phone, username, or themselves), then Proceder al pago sends an equal-share CoDi push to each. The page polls every 5 seconds. When every share is `PAID`, they land on `/payment/{transactionId}`. La Ruleta is not in this feature.

## 🚶 Flow

```mermaid
flowchart TD
  A["Proceder al Pago → Dividir"] --> B["/split/slug"]
  B --> C[Add 2 to 4 people]
  C --> D[Proceder al pago]
  D --> E[One Order + push per share]
  E --> F{All PAID?}
  F -->|no| G[Poll 5s + status UI]
  G --> F
  F -->|yes| H["/payment/initiatorTxId"]
```

```mermaid
sequenceDiagram
  participant Page as split page
  participant API as checkout
  participant Pey as pey.ts
  Page->>API: createSplit
  API->>Pey: createCodiPush per share
  loop Every 5s
    Page->>API: getSplitStatus
    API->>Pey: getTransaction each share
  end
  API-->>Page: all PAID
  Page->>Page: /payment/id
```

## 🗄️ Data

One `Order` for the full cart total (same fields as today). Split legs live only in `Order.metadata`:

```json
{
  "split": {
    "shares": [
      {
        "key": "self",
        "label": "@ada",
        "phone": "5512345678",
        "userId": "clx…",
        "amount": 33.33,
        "peyTransactionId": "01…",
        "status": "PENDING"
      }
    ]
  }
}
```

Equal parts: non-initiators each get `round(total / N, 2)`. The initiator’s share is `total - share * (N - 1)` so the sum equals the cart total. Cart stays in `hixy:carts:v1` until every share is `PAID`, then clear that store’s cart (same moment as navigation).

No new Prisma model. `peyTransactionId` on the Order is the initiator’s push id. Other ids stay in `metadata.split.shares`.

## 🔌 API

`user.searchIndex` — `protectedProcedure`. Prefetched on the split page. Up to 400 people with a `username`, each `{ id, username, phone, name, image, handle, storeName }`. The `@` combobox filters this list on the client (accent-folded username / name / store handle / store name) so suggestions update without a per-keystroke round trip.

`user.search` — `protectedProcedure`. Input `{ mode: "username" | "phone", query: string }`. Tel mode (debounce ~60ms) prefixes `User.phone`. Username mode remains as a server fallback; the split UI uses `searchIndex` instead. Empty query returns `[]`.

`checkout.createSplit` — `protectedProcedure`.

```json
{
  "storeSlug": "ada-bakes",
  "amount": 100,
  "items": [{ "slug": "cafe", "name": "cafe", "price": "32.00", "quantity": 1 }],
  "people": [
    { "kind": "self" },
    { "kind": "user", "userId": "clx…" },
    { "kind": "phone", "phone": "5511112233" }
  ]
}
```

2 to 4 `people`. Exactly one `self` allowed; it uses `user.me` phone. Username picks must be `kind: "user"`. Unknown phones are `kind: "phone"`. Creates one `PENDING` Order for `amount`, writes `metadata.split`, calls `createCodiPush` per share for that share’s amount. Returns `{ orderId, shares: [{ key, label, amount, peyTransactionId, status }] }`. A Banxico / unregistered phone error on one share returns that share with `status: "ERROR"` and message "Este número no está en Banxico." without failing the whole create when others succeed. Bad people count: "Elige de 2 a 4 personas." Missing self phone: "Agrega tu teléfono en el perfil."

`checkout.getSplitStatus` — `protectedProcedure`. Input `{ orderId }`. Polls `getTransaction` for each share with a `peyTransactionId`, updates `metadata.split.shares[].status` and the Order to `PAID` only when every share is `PAID`. Returns the shares array. Not the owner → `FORBIDDEN`.

`checkout.retrySplitShare` — `protectedProcedure`. Input `{ orderId, key, method: "qr" | "push", phone?: string }`. For an `ERROR` or still-unpaid share: QR via `createCodiQr` for that share amount, or push via `createCodiPush` to `phone` (required for push). Updates that share in metadata. Error copy: "No se pudo reintentar el pago."

## 🖼️ Screens

New page `/split/[slug]` — server `src/app/split/[slug]/page.tsx`, client `src/app/_components/split-bill-page.tsx`. Signed in. Cart lines for that slug from localStorage; empty cart redirects to `/cart`. `/stores/*` stays public for profiles; this path stays off the public list so the JWT is required.

On Proceder al Pago (`proceed-to-pay-sheet.tsx`), add "Dividir la cuenta" next to Individual. It goes to `/split/[slug]`.

Title "Dividir la cuenta". Subtitle "Selecciona con quién dividir la cuenta (mín. 2, máx. 4 personas)".

Add-person rows (max 4). Each open row: input + Toggle Group `Tel` | `@` | (first row only) `Yo`. Tel/@ use the same pressed/unpressed shadow settle as the start locale toggle (`surface-5` idle, `surface-2` pressed). Combobox-style suggestions with `ProfileAvatar` while typing (debounce). One selection per row. Username mode is valid only when a suggestion is chosen. Phone mode may keep a 10-digit number with no user. `Yo` fills the session user and locks that row. After a valid pick (user, 10-digit phone, or Yo), the row collapses to a compact chip like Yo: `ProfileAvatar` (photo or Blobatar) + label + optional phone + ×. × always clears that chip (back to Tel/@ search); when more than one row exists it also removes the row. Person rows and share cards cycle `surface-1`…`surface-5`. After a valid row, show control to add the next person until 4.

From 2 valid people, show "Proceder al pago". "La Ruleta" is omitted. The floating cart bar sits at `bottom-24` on `/split/*` so it does not cover that CTA (same clearance idea as mix detail).

After create: list each person with label, share amount, and animated status (Pendiente / Exitosa / error). Check icon beside the label when that share is `PAID`. Poll `getSplitStatus` every 5 seconds. On Banxico error for a share, show "Este número no está en Banxico." and actions "Pagar con código QR" or "Enviar notificación push" (phone input). When every share is `PAID`, go to `/payment/{initiator peyTransactionId}`.

Prefer existing `toggle-group` + `input` + suggestion list. `button`, `badge`, `ProfileAvatar` already exist.

Empty: one blank row. Error: sentence under the row or share. Success: payment page when all paid.

## 🔐 Access

`/split/[slug]` is absent from the public middleware list. Signed out → `/login?callbackUrl=/split/{slug}`. All procedures `protectedProcedure`. Split order `userId` is the initiator only.

## 📁 Files

- `src/app/split/[slug]/page.tsx` — server page
- `src/app/_components/split-bill-page.tsx` — form, polling, retry UI
- `src/app/_components/proceed-to-pay-sheet.tsx` — Dividir la cuenta entry
- `src/server/api/routers/user.ts` — `user.searchIndex`, `user.search`; `user.me` also returns `image` for Yo’s `ProfileAvatar`
- `src/lib/search-fold.ts` — shared accent fold for client `@` filter and server fallback
- `src/server/api/routers/checkout.ts` — `createSplit`, `getSplitStatus`, `retrySplitShare`
- `src/app/_components/view-cart-bar.tsx` — raise bar on `/split/*`

## ✅ Done when

- [ ] Dividir la cuenta from Proceder al Pago opens `/split/[slug]`.
- [ ] Shopper adds 2–4 people with Tel / @ / Yo, debounced search + avatar, one pick per row.
- [ ] `@` finds people by username, accent-folded name, or store handle/name; only rows with a username; client filters `user.searchIndex`.
- [ ] × on a selected chip always clears that person (and removes the row when more than one exists).
- [ ] Username without a DB hit is invalid; unknown 10-digit phone is allowed.
- [ ] Proceder al pago creates one Order and equal-share pushes; initiator absorbs the cent difference.
- [ ] Status animates and polls every 5s; check appears when a share is `PAID`.
- [ ] Banxico failure on a share shows QR and push retry for that share.
- [ ] Only when all shares are `PAID` does the app open `/payment/{id}` and clear that store cart.
- [ ] La Ruleta is not shown.

## 🧭 Decisions

- Confirmation waits for every share (A). One Order for the full total; legs only in metadata (C). Same rounded share for others; initiator pays the remainder (B).
- Extends `specs/009-proceed-to-pay.md` by adding the Dividir entry; Individual stays as in 009.
- La Ruleta is a future spec.
- Pey only through `createCodiPush`, `createCodiQr`, and `getTransaction` in `src/server/pey.ts`.

## ❓ Open questions

None.

## Deltas

- Selected people (user / 10-digit phone / Yo) collapse to the same compact chip; Yo uses `ProfileAvatar` from `user.me` image + username.
- Tel/@ toggles get pressed/unpressed palette treatment; person and share rows cycle the five surfaces.
- Cart bar clears the pinned Proceder al pago CTA on `/split/*` via `bottom-24` and extra scroll padding.
- `@` search matches people with a username (username, accent-folded name) and store handle/name that resolve to such a person (e.g. `@angel.peralta.may`); placeholder "@user, nombre o tienda"; suggestions show `@username` + name · phone.
- Split page prefetches `user.searchIndex` and filters it on the client so `@` suggestions stay snappy; Tel still hits `user.search`.
- `/search` explorers use `contains` on username or case-insensitive name (`specs/017-search.md`).
