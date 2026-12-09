# ✨ Link cart to the account

## 🎯 Outcome

A signed-in shopper’s carts live on their account and follow them across devices. A guest keeps carts in `localStorage` under `hixy:carts:v1`. On sign-in, guest lines merge into the account cart, then local guest storage clears. On sign-out, the UI reads the guest cart again.

## 🚶 Flow

```mermaid
flowchart TD
  A[Add to cart] --> B{Signed in?}
  B -->|no| C[localStorage hixy:carts:v1]
  B -->|yes| D[UserCart JSON + memory]
  E[Sign in] --> F{Guest carts nonempty?}
  F -->|yes| G[cart.mergeGuest]
  G --> H[Wipe guest localStorage]
  H --> I[Account backend]
  F -->|no| I
  J[Sign out] --> K[Guest backend]
```

## 🗄️ Data

```mermaid
erDiagram
  User ||--o| UserCart : "userId unique, Cascade"
```

`UserCart`:

- `id` cuid
- `userId` unique → `User`
- `carts` Json default `{}` — same shape as `CartsState` / guest `hixy:carts:v1` (`Record<storeSlug, StoreCart>`)
- `createdAt` / `updatedAt`

Deleting the user deletes the row.

## 🔌 API

Register router `cart` in `src/server/api/root.ts`. All procedures `protectedProcedure`.

`cart.get` — returns `{ carts }` from `UserCart`, or `{}` when missing.

`cart.replace` — input `{ carts }`. Upserts the row. Returns `{ carts }`.

`cart.mergeGuest` — input `{ carts }` (guest snapshot). Loads account carts, merges with `mergeCartStates(account, guest)`, upserts, returns `{ carts: merged }`.

Merge rules (same store): matching line (`slug` + `variant` + sorted `extras`) adds quantities capped at 99; new lines append; guest `storeName` / `storeHandle` win when present. Empty guest stores are skipped.

## 🖼️ Screens

No new route. `CartAccountSync` mounts in `src/app/layout.tsx` inside `TRPCReactProvider` with `signedIn={Boolean(session?.user)}`.

`src/lib/cart.ts`:

- Guest backend: read/write `localStorage` as today.
- Account backend: in-memory `CartsState`, debounce persist (~300ms) via `cart.replace`.
- `activateGuestCartBackend` / `activateAccountCartBackend`, `peekGuestCarts`, `wipeGuestCarts`, `mergeCartStates`, `cartsHaveItems`.
- Existing helpers (`addToStoreCart`, `subscribeCarts`, …) call the active backend.

`CartAccountSync` hydrates once per signed-in session: if guest has items → `mergeGuest` then wipe guest and activate account; else activate account from `cart.get`. On sign-out → guest backend.

## ✅ Done when

- [ ] Guest carts stay in `hixy:carts:v1` and work signed out.
- [ ] Signed-in adds/edits persist to `UserCart` and reload after a refresh on another device with the same account.
- [ ] Signing in with a guest cart merges lines into the account cart and clears guest localStorage.
- [ ] Signing out switches the UI back to guest carts (empty after a successful merge wipe).
- [ ] Cart bar and `/cart` use the active backend without a separate guest/account UI.

## 🧭 Decisions

- Merge guest into account, then clear guest (1-A / 2-A). Do not keep guest carts after a successful merge.
- Same JSON shape as today’s localStorage — no per-line Prisma rows.
- Debounced `replace` for signed-in edits; one-shot `mergeGuest` on login.
- Out of scope: realtime multi-tab sync across browsers, cart conflict UI, moving Pey checkout.

## ❓ Open questions

None.
