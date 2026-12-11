# ✨ Earn points on paid mixes

## 🎯 Outcome

When an order becomes `PAID`, the buyer earns points for each cart line, scaled by that mix’s exclusivity. The mix **author** (not the store) also earns points for those lines. Totals show on profile as a Points stat. Points are display-only; redeem is out of scope.

## 🚶 Flow

```mermaid
flowchart TD
  A[Pey marks Order PAID] --> B{pointsAwarded?}
  B -->|yes| C[Skip]
  B -->|no| D[Score each line by exclusive × qty]
  D --> E[Credit buyer]
  D --> F[Credit each distinct author if not the buyer]
  E --> G[Set Order.pointsAwarded]
  F --> G
```

## 🗄️ Data

```prisma
model User {
  // existing fields…
  points Int @default(0)
}

model Order {
  // existing fields…
  pointsAwarded Boolean @default(false)
}
```

No ledger table. `pointsAwarded` makes Pey re-polls idempotent. Recompute is not required; totals live on `User.points`.

Per **unit** (then × `quantity`):

| `Mix.exclusive` | Buyer | Author |
| --- | --- | --- |
| `null` (standard) | 10 | 5 |
| `limitada` | 20 | 15 |
| `exclusivo` | 40 | 30 |

Unknown slug on a line → that line awards **0** (order still pays). Missing `authorId` → buyer only. If `authorId === order.userId`, skip author credit for that line (buyer still earns).

## 🔌 API

No new public mutation. Awarding runs inside the existing PAID upsert path (`upsertOrderFromPeyTransaction` / any checkout path that first sets `status` to `PAID`), in one DB transaction with the status write:

1. Load mixes for item slugs (`exclusive`, `authorId`).
2. Sum buyer points; group author points by `authorId`.
3. `update` buyer `points: { increment }`; same for each author.
4. Set `pointsAwarded: true`.

If already `pointsAwarded`, do nothing.

`store.bySlug` includes the owner’s points:

```json
{ "points": 120 }
```

`user.me` (existing `protectedProcedure`) also returns `points` so `/profile` for explorers can show it without a new route.

Errors: awarding failure must not leave `PAID` without kitchen/order updates — wrap award + `pointsAwarded` with the PAID update; on failure the next poll retries until `pointsAwarded` is true.

## 🖼️ Screens

`/profile` and `/stores/[slug]` — `StoreProfile` (`src/app/_components/store-profile.tsx`, client). Stats row gains **Points** (label `Points`, value the integer). Keep Mixes / Followers / Following. Use a four-column grid (`grid-cols-4`). No new catalog install; same `dl` pattern. Empty is `0`. No redeem CTA.

`/profile` explorer: points from the signed-in `User` (page load / `user.me`). Store account or public store: points from the store **owner** `User.points` via `store.bySlug`.

No feed or mix-detail points UI in this feature.

## 🔐 Access

Awarding is server-only on PAID. Profile points are public on `store.bySlug` (same as followers). `user.me.points` needs a session. Store owners do not earn for being the store; only for being the mix `authorId`.

## 📁 Files

- `prisma/schema.prisma` — `User.points`, `Order.pointsAwarded`
- `src/server/orders.ts` — award helper called when status becomes `PAID`
- `src/server/api/routers/checkout.ts` — ensure every PAID transition goes through that path (no duplicate awards)
- `src/server/api/routers/store.ts` — `points` on `bySlug` / `presentStore` when owner is loaded
- `src/server/api/routers/user.ts` — `points` on `me`
- `src/app/profile/page.tsx` — pass points into `StoreProfile` when needed
- `src/app/_components/store-profile.tsx` — Points stat
- `src/lib/points.ts` — exclusive → per-unit table (single source)

## ✅ Done when

- [x] A first-time `PAID` order credits the buyer using the exclusivity table × quantity per line.
- [x] Each distinct mix author (not the store, not the buyer) gets author points for their lines on that order.
- [x] A second Pey poll / upsert for the same paid order does not double-credit (`pointsAwarded`).
- [x] `/profile` and public store profile show a Points stat that matches `User.points`.
- [x] No redeem control appears.

## 🧭 Decisions

- Amounts are fixed per exclusivity tier (above); not per peso.
- Credit only on `PAID`; PENDING / REJECTED earn nothing.
- Author-only for “bought my mix”; store owner earns only if they are also `authorId`.
- Display-only; redeem is a later feature.
- Idempotency via `Order.pointsAwarded` instead of a ledger table (simpler for v1).
- Points sit in the existing stats strip, not a new page.

## ❓ Open questions

None.
