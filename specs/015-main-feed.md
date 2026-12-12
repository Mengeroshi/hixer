# ✨ Show the social feed

## 🎯 Outcome

Anyone opens `/` and scrolls a newest-first feed of mixes. Each post shows store (and co-author when accepted) with overlapping faces, Seguir for that store when the viewer does not follow it, a media carousel, like + count, add to cart, then `@handle` and description. `AppBottomNav` stays at the bottom. Store sessions still redirect to `/profile`.

## 🚶 Flow

```mermaid
flowchart TD
  A["Open /"] --> B{isStore session?}
  B -->|yes| C["/profile"]
  B -->|no| D[Feed newest first]
  D --> E{Seguir / Like / Cart}
  E -->|signed out| F["/login?callbackUrl=/"]
  E -->|signed in| G[Mutate and update post]
```

## 🗄️ Data

Add `Follow`:

```prisma
model Follow {
  id        String   @id @default(cuid())
  userId    String
  storeId   String
  createdAt DateTime @default(now())
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  store     Store    @relation(fields: [storeId], references: [id], onDelete: Cascade)

  @@unique([userId, storeId])
  @@index([userId])
  @@index([storeId])
}
```

Wire `User.follows` and `Store.follows`. Do not change `Store.followers` / `Store.following` display fields in this feature.

Co-author = existing `accepted` (`authorId` set and `authorId !== store.ownerId`). Media stays `Mix.media` (+ `image` fallback). Likes stay `Like`.

## 🔌 API

Extend `mix.feed` (`publicProcedure`). Newest first (`createdAt` desc, then `position` asc). Include for each row:

```json
{
  "slug": "cafe",
  "name": "cafe",
  "description": "lorem",
  "available": true,
  "createdAt": "2026-12-08T22:00:00.000Z",
  "image": "https://…",
  "media": [{ "type": "image", "url": "https://…" }],
  "likeCount": 12,
  "liked": false,
  "followingStore": false,
  "accepted": true,
  "store": {
    "slug": "ada-bakes",
    "name": "Ada Bakes",
    "handle": "adabakes",
    "image": "https://…",
    "ownerId": "clx…"
  },
  "author": {
    "username": "ada",
    "image": "https://…"
  }
}
```

`author` is null when there is no separate author. `liked` / `followingStore` are false when signed out. `followingStore` is true when the session already follows `storeId`.

Add `store.follow` — `protectedProcedure`, input `{ "storeSlug": "ada-bakes" }`. Creates the `Follow` row (idempotent if it exists). Returns `{ "following": true }`. Missing store → `NOT_FOUND`. Own store → `BAD_REQUEST` with "No puedes seguir tu tienda."

Add `store.unfollow` — same input. Deletes the row if present. Returns `{ "following": false }`.

Reuse `mix.like` (`protectedProcedure`). Signed-out Seguir or Like → `/login?callbackUrl=/`.

Cart stays client `hixy:carts:v1` / account cart as today. No relevance ranking API.

## 🖼️ Screens

`/` — `src/app/page.tsx` (server) loads `mix.feed` into `HomeFeed`. Rewrite `src/app/_components/home-feed.tsx` and `src/app/_components/feed-post.tsx` (client). Keep `AppBottomNav`.

Install nothing. Use existing `carousel`, `button`, `empty`, `sheet`. Faces use `ProfileAvatar` (not catalog `avatar`).

Each post, top to bottom:

- Header: overlapping `ProfileAvatar`s when `accepted` (store + author), else one store face. Labels: `@storeHandle y @authorUsername` when co-authored, else `@storeHandle` (strip duplicate `@`). Relative age from `createdAt` (es-MX short, e.g. `1 sem`) after a `·`. No verification badges. No `…` menu.
- `Seguir` (`button`) when signed-in viewer does not follow the store and is not the store owner; hide when already following or own store. Signed-out shows `Seguir` and sends to login.
- Carousel of `media` images (and video if present); if empty, single `image`.
- Like control + `likeCount` (same toggle behavior as mix detail).
- Add-to-cart control: same rules as `specs/006-mix-detail.md` / `mix-actions` — direct add when no options; otherwise open the options `sheet`. Label "Agregar al carrito". Hide or disable when `!available`.
- Below media: `@storeHandle` (and author when co-authored) plus `description`.

Empty: existing empty state, Spanish copy "Aún no hay mixes" / "Cuando las tiendas suban productos, aparecen aquí." Error: toast or inline mutation message from the procedure. Success: post updates in place (like count, Seguir gone, cart line added).

## 🔐 Access

`/` stays public. `store.follow` / `store.unfollow` / `mix.like` need a JWT. Store owners redirected away from `/` as today. Follow only targets a `Store`, never a lone explorer.

## 📁 Files

- `prisma/schema.prisma` — `Follow` + relations
- `src/server/api/routers/mix.ts` — richer `feed`
- `src/server/api/routers/store.ts` — `follow` / `unfollow`
- `src/app/page.tsx` — pass richer feed (if types change)
- `src/app/_components/home-feed.tsx` — types + empty copy
- `src/app/_components/feed-post.tsx` — social post layout
- Reuse `mix-actions` / options sheet patterns for cart; `ProfileAvatar`; `AppBottomNav`

## ✅ Done when

- [x] `/` lists mixes newest first with carousel, like + count, cart, handle + description, and bottom nav.
- [x] Co-authored mix shows overlapping avatars and `@store y @author`.
- [x] Seguir follows only that store and toggles to Siguiendo (unfollow); signed-out Seguir/Like go to login.
- [x] No save control. Own store never shows Seguir.
- [x] Store profile shows Seguir next to Share; Followers / Following are live Follow counts.
- [x] Feed media opens `/mixes/[slug]`; price range shows as a bottom-right badge on the media.
- [x] Home header shows the Hixy mascot logo beside the word Hixy.

## 🧭 Decisions

- Ranking stays newest first; relevance algorithm out of scope (draft TODO).
- Follow is store-only; Save/bookmark omitted.
- Dual header matches the Instagram-style reference (overlap + `y`); no blue checks (app has none); no overflow menu.
- Cart CTA keeps "Agregar al carrito" to match mix detail, not "cesta".
- Profile Followers / Following use live `Follow` counts on `bySlug` / `mine` (seed display strings are not the source of truth on those screens).
- ProfileAvatar for store handle / author username seeds.

## ❓ Open questions

None.

## Deltas

- Public store profile shows Seguir next to Share (same follow rules; shared `StoreFollowButton`). `store.bySlug` returns `followingStore`.
- Follow / unfollow toggles Seguir ↔ Siguiendo. Live counts: store Followers = Follow rows for that store; profile Following = Follow rows for that user (`store.bySlug` / `mine`). Mutations return `storeFollowers` and `viewerFollowing`.
- Siguiendo on the store profile matches Share profile styling (`noShadow`, `bg-surface-1`).
- Feed media (photo / empty) links to `/mixes/[slug]`; carousel prev/next stay above the link.
- Price (variant range from `mix.price`) shows on the media as a bottom-right badge.
- Home header uses `HixyBrand` (transparent `/hixy-logo.png` + "Hixy"), not plain text.
