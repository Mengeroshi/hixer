# ✨ Show the owner profile

## 🎯 Outcome

A signed-in person opens `/profile` and sees their username, name, description, and profile picture, creates a mix, edits the account, shares the public store, and switches among their mixes, the mixes they liked, and their history. An explorer’s history is purchases. A store account’s history is sales. Liking happens on the mix page and is stored. Anywhere a person or store face appears, a missing photo falls back to Blobatar with the same params as `/start`.

## 🚶 Flow

```mermaid
flowchart TD
  A[Open /profile] --> B{Signed in?}
  B -->|No| C[/login?callbackUrl=/profile]
  B -->|Yes| D[Own profile]
  D --> E{Section}
  E -->|Mixes| F[Their mixes]
  E -->|Likes| G[Mixes they liked]
  E -->|Historial| H{isStore?}
  H -->|No| I[Compras realizadas]
  H -->|Yes| J[Ventas realizadas]
  D --> K[+ goes to /mixes/new]
  D --> L[Edit profile goes to /start]
  D --> M[Share /stores/slug]
  N[Open a mix] --> O{Signed in?}
  O -->|No| P[Like sends them to login]
  O -->|Yes| Q[Heart toggles a Like row]
```

```mermaid
sequenceDiagram
  participant Page as Mix page
  participant API as mix.like
  participant DB as Like
  Page->>API: slug
  API->>DB: delete the row or create it
  DB-->>API: liked true or false
  API-->>Page: liked
```

## 🗄️ Data

Add `Like`. One row is one user liking one mix. Deleting the user or the mix deletes the row.

```mermaid
erDiagram
  User ||--o{ Like : userId
  Mix ||--o{ Like : mixId
  Like {
    string id
    string userId
    string mixId
    datetime createdAt
  }
```

`@@unique([userId, mixId])`. Index `userId` and `mixId`.

No change to `Order`, money, or `Store.bio`. Followers and following stay the display fields already on `Store`. The profile picture stays `User.image` for explorers and store owners.

## 🔌 API

`mix.bySlug` stays `publicProcedure`. Add `liked: boolean`. It is true when the caller has a session and a `Like` for that mix. Otherwise false. The nested `store` includes `image` from `owner.image` (or `null`).

`mix.feed` returns each store with `image` from `owner.image` the same way.

`mix.like` is `protectedProcedure`. It toggles.

```json
{ "slug": "jamaica-frio" }
```

```json
{ "liked": true }
```

Missing mix throws `NOT_FOUND` with `Mix not found`. A signed-out call is `UNAUTHORIZED`. A second call deletes the row and returns `{ "liked": false }`. If two creates race on the unique key, return `{ "liked": true }`. The author may like their own mix. `available` does not matter.

`mix.liked` is `protectedProcedure`. No input. Newest like first. Same tile as `mix.mine`:

```json
[
  {
    "slug": "jamaica-frio",
    "name": "Jamaica frío",
    "image": "",
    "house": false,
    "description": "Flor de jamaica."
  }
]
```

`checkout.mySales` is `protectedProcedure`. No input. **PAID** orders whose store owner is the caller, newest `paidAt` then `createdAt`. PENDING and REJECTED stay out of Historial. A caller with no store gets `[]`.

```json
[
  {
    "id": "clx",
    "peyTransactionId": "01J",
    "status": "PAID",
    "amount": 120,
    "currency": "MXN",
    "description": "",
    "numRef": "123",
    "items": [{ "slug": "jamaica-frio", "name": "Jamaica frío", "price": "120", "quantity": 1 }],
    "buyerName": "Xavier",
    "paidAt": "2026-12-03T00:00:00.000Z",
    "createdAt": "2026-12-03T00:00:00.000Z"
  }
]
```

`buyerName` is the buyer’s `User.name`, or `Customer` when the name is empty. Do not return the buyer’s email. The failure string on the profile is `Could not load sales`.

`checkout.myOrders` stays the purchase list and returns only `status: "PAID"`. Its failure string stays `Could not load orders`.

`store.bySlug` and `store.mine` include `image` from `owner.image`.

A failed like shows `notify("error", message)` from `src/app/_components/start-shared.tsx`. The heart stays as it was.

## 🖼️ Screens

`/profile` stays `src/app/profile/page.tsx`, a server component. It loads the session, `ensureOwnedStore`, `store.bySlug`, `mix.mine`, and the account’s `username` and `isStore` from the database. `StoreProfile` in `src/app/_components/store-profile.tsx` stays the client screen. Pass `own` so this route is the owner profile.

`/stores/[slug]` keeps using `StoreProfile` without `own`. It shows that store’s mixes, share, and edit when the visitor owns it. It does not show Likes or Historial.

Install `dropdown-menu` and `empty`. `tabs`, `button`, `avatar`, and `toast` are already in `src/components/ui`. `body` in `src/app/layout.tsx` already has `relative isolate`.

Paint the screen like `/start` (palette skill):

- Column: `bg-surface-3` inside `bg-secondary-background`
- Header: `bg-surface-4`
- `+`: `bg-surface-2!`
- Menu / sign-in trigger: `bg-surface-5!`
- Stats, unselected tabs, empty states, order cards, menu popup: `bg-surface-5`
- Edit profile: `bg-surface-5!`
- Share profile: `bg-surface-1!`
- Selected tab and liked heart: `bg-surface-2!`
- Text and borders stay black

Header, left to right:

- `+` is `buttonVariants` on `next/link` to `/mixes/new`, `size="icon"`, label `New mix`. Render it only when `store.ownerId` is the signed-in user. Remove the floating `+` above the bottom nav.
- On `/profile` (`own`), an explorer’s title is `@` + `User.username`. A store account’s title is `store.handle`. On `/stores/[slug]`, the title stays `store.handle`.
- A signed-in user gets `dropdown-menu` with one item, `Sign out`. That item calls `requestSubmit()` on a form outside the menu that posts `signOutAction` (do not nest a `<button>` in the menu item’s `render`). A signed-out visitor on a public store keeps the link to `/login`, label `Sign in`.

Under the header:

- Profile picture via `ProfileAvatar` (`src/app/_components/profile-avatar.tsx`). Image is `User.image` (through `store.image` / session). Missing image shows Blobatar with `animate="always"`, `background="circle"`, and `profileBlobatarTraits`, seeded by the explorer username or the store handle (`profilePhotoName`). The same component is used on the feed store chip and the mix detail store row. Do not use initials circles or house icons for identity.
- Mixes / Followers / Following counts, `store.name`, and `store.bio`.

`Edit profile` is `buttonVariants` on a link to `/start`. Only the owner sees it. `Share profile` shares `{origin}/stores/{store.slug}` with title `store.name`, using `navigator.share` and then the clipboard, the same as a mix. Cancelling the share sheet does nothing. If the clipboard write fails, `notify("error", "Could not share profile")`.

On the owner profile, `tabs` with visible labels `Mixes`, `Likes`, and `Historial`. The selected tab looks pressed: `translate` into the shadow and `shadow-none`, same as a pressed button.

- Mixes uses the grid already on the screen. Store accounts get `store.mixes`. Explorers get `mix.mine` (authored mixes on any store). Each tile with a description links to `/mixes/{slug}`. Empty: `empty` with `No mixes yet`.
- Likes calls `mix.liked` when that tab is open. Same grid. Empty: `No likes yet`. Error: `Could not load likes` plus the procedure message.
- Historial calls `checkout.myOrders` when `user.isStore` is not true, and `checkout.mySales` when it is. Both return only `status: "PAID"`. The heading is `Compras realizadas` or `Ventas realizadas`. Each row is a multi-band palette card that links to `/operation-success/{order.id}`: `surface-4` header with `ProfileAvatar` (store handle or buyer name), title, handle when present, paid date, `surface-2` amount and chevron; `surface-1` status strip with kitchen and PAID badges; `surface-5` body with item chips that cycle `formSectionClass`. A purchase shows the store name; a sale shows `buyerName`. Empty: `No orders yet` or `No sales yet`. Loading: `Loading orders…` or `Loading sales…`.

`AppBottomNav` stays. Its Add button stays unwired.

On the mix page, `src/app/mixes/[slug]/page.tsx` passes `liked` from `mix.bySlug` into `MixDetail`, then into `MixActions`. The heart sits in the open action stack, above Share. Signed out, it is a link to `/login?callbackUrl=/mixes/{slug}`, label `Like`. Signed in, it is a `button` with `aria-pressed`, label `Like`. Pressed uses `bg-surface-2!`. A successful toggle updates the heart from `{ "liked" }`.

## 🔐 Access

`/profile` is already absent from the public list in `src/middleware.ts`, and the page redirects to `/login?callbackUrl=/profile`. Do not add it to the public list.

`mix.like`, `mix.liked`, `checkout.myOrders`, and `checkout.mySales` are `protectedProcedure`. A missing session is `UNAUTHORIZED`. `mySales` returns only orders for a store owned by `ctx.session.user.id`. Liking does not check mix ownership.

`/stores/[slug]` and `/mixes/[slug]` stay public. The like control sends a signed-out person to login instead of calling `mix.like`.

## 📁 Files

- `prisma/schema.prisma` — `Like`, and the relations on `User` and `Mix`
- `src/server/api/routers/mix.ts` — `liked` on `bySlug`, store `image` on feed and `bySlug`, `mix.like`, `mix.liked`
- `src/server/api/routers/checkout.ts` — `mySales`
- `src/server/api/routers/store.ts` — `image` from owner on present store
- `src/app/profile/page.tsx` — pass `own`, username, `isStore`
- `src/app/_components/store-profile.tsx` — header, avatar, tabs, likes, historial, palette
- `src/app/_components/profile-avatar.tsx` — photo or Blobatar
- `src/app/_components/feed-post.tsx` — store face via `ProfileAvatar`
- `src/app/_components/mix-detail.tsx` — store face via `ProfileAvatar`, pass `liked` through
- `src/app/_components/mix-actions.tsx` — heart
- `src/app/_components/start-shared.tsx` — shared Blobatar params
- `src/lib/profile-photo.ts` — Blobatar source with circle background
- `src/app/mixes/[slug]/page.tsx` — pass `liked`
- `src/components/ui/dropdown-menu.tsx` — install `dropdown-menu`
- `src/components/ui/empty.tsx` — install `empty`
- `.cursor/rules/profile-avatar.mdc` — app-wide avatar rule
- `src/app/stores/[slug]/page.tsx` — no Likes or Historial; still passes the store mixes

## ✅ Done when

- [x] On `/profile`, `+` is at the top left and opens `/mixes/new`, Edit profile opens `/start`, and Share profile shares `/stores/{slug}`.
- [x] The menu’s only item signs out.
- [x] Mixes, Likes, and Historial are labeled. An explorer sees `Compras realizadas`. A store account sees `Ventas realizadas`.
- [x] A signed-in person likes a mix, sees the heart pressed, sees that mix under Likes, and a second tap removes it.
- [x] A signed-out person on a mix is sent to login by the heart, and `/stores/[slug]` shows that store’s mixes without Likes or Historial.
- [x] An empty list shows its empty line. A failed likes or sales load shows its error line.
- [x] Historial lists only PAID purchases or sales; PENDING and REJECTED do not appear.
- [x] An explorer’s header shows `@` + `User.username`. A store header shows `store.handle`.
- [x] Missing profile photos use Blobatar with the `/start` params on profile, feed, and mix detail.
- [x] An explorer’s Mixes tab lists mixes they authored for stores; a store account’s Mixes tab lists every mix on that store.
- [x] A store profile avatar never shows the signed-in visitor’s photo; missing store photos use Blobatar.
- [x] A visitor can Seguir / Siguiendo next to Share; Followers and Following update from live Follow counts.
- [x] Historial PAID cards use all five surfaces, avatar, status badges, item chips, and open `/operation-success/{order.id}`.

## 🧭 Decisions

- `/profile` is the owner screen. `/stores/[slug]` stays the public store. Both already render `StoreProfile`, so `own` splits the sections. Saved and the orders list leave the public store. History lives on the profile.
- On `/profile`, an explorer’s header title is `User.username` (with `@`). A store account’s title is `store.handle`. The name is `store.name`. The description is `store.bio`. The placeholder store from `ensureOwnedStore` is not rewritten when an explorer saves `/start`. Edit profile opens the existing `/start` form. This spec does not add a bio field to that form.
- Historial follows `User.isStore`, not “has a store”. `ensureOwnedStore` creates a store for every account. Explorers see purchases via `checkout.myOrders`. Store accounts see sales via `checkout.mySales`, not their own purchases. Both lists are PAID-only so abandoned or still-open checkouts do not appear.
- The like control toggles. One `Like` row per user and mix. The author may like their own mix.
- The menu item is `Sign out` only. Submit the form outside the menu so Base UI does not warn about a nested button.
- Follower and following counts stay as stored display values. There is no follow action.
- The bottom nav stays, including the unwired Add button. The create control is the header `+`.
- Copy that already exists stays in English. The new history headings use the requested Spanish lines.
- Profile faces always use `ProfileAvatar`. Photo when present; otherwise Blobatar with the same params as `/start`. Seed with username or handle. Mix photos are not profile pictures.
- On a public or store owner screen, the avatar is only `store.image` (owner). Do not fall back to the signed-in visitor’s `User.image`. Explorer `/profile` (`own` and not `isStore`) uses the explorer’s image.
- Palette matches `/start`: blue column, lilac header, cream fills, green only on `+`, selected tab, and liked heart. Edit and Share are not green.

## ❓ Open questions

None.

## Deltas

- `/profile` Mixes for a store account uses `store.mixes` (by `storeId`), same as `/stores/[slug]`. `mix.mine` for `isStore` also lists by owned `storeId` so guest-authored lines on the store still show.
- Explorer `/profile` Mixes uses `mix.mine` (`authorId`). Those mixes still live on the chosen store (`storeId`); checkout pays that store, not the author.
- `checkout.myOrders` and `checkout.mySales` filter `status: "PAID"` so Historial never lists PENDING/REJECTED rows.
- Profile tab queries wait for client mount (`useHasMounted`) before enabling.
- Store screens no longer fall back to the visitor’s `User.image` when `store.image` is missing.
- Public store profile shows Seguir next to Share when the visitor is not the owner (`store.bySlug.followingStore`).
- Followers / Following on profile are live Follow counts (not the seed display strings). Seguir becomes Siguiendo and can unfollow.
- Historial PAID cards are multi-band (avatar + date in the header, status strip, cycling item chips); paid date sits under the title, not in a footer meta row; tap opens `/operation-success/{order.id}`.
