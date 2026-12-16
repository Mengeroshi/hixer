<!-- intent-skills:start -->

## Skill Loading

Use the repository’s installed Intent. If it is unavailable, report the missing dependency instead of downloading a replacement.
Before editing files for a substantial task:

- Run `pnpm exec --no -- intent list` from the workspace root to see available local skills.
- If a listed skill matches the task, run `pnpm exec --no -- intent load <package>#<skill>` before changing files.
- Use the loaded `SKILL.md` guidance while making the change.
- Monorepos: when working across packages, run the skill check from the workspace root and prefer the local skill for the package being changed.
- Multiple matches: prefer the most specific local skill for the package or concern you are changing; load additional skills only when the task spans multiple packages or concerns.

<!-- intent-skills:end -->

# Hixy

Shoppers browse store mixes, keep one cart per store, and pay in MXN through Pey (CoDi QR, CoDi push, or a payment link). A user with `isStore` owns one store profile and its mixes.

## Commands

Use pnpm. The `preinstall` script exits when the package manager is npm or yarn.

```bash
pnpm dev          # next dev --turbo
pnpm run check    # next lint && tsc --noEmit
pnpm db:push      # prisma db push
pnpm db:seed      # node --experimental-strip-types prisma/seed.ts
pnpm db:studio
pnpm build
```

`pnpm db:generate` runs `prisma migrate dev`, not `prisma generate`. `postinstall` already runs `prisma generate`. There is no test script.

`vercel-build` is `prisma db push && prisma db seed && next build`. Sync production config with `node scripts/sync-vercel-env.mjs`. It refuses a SQLite `DATABASE_URL`.

## Environment

Validated in `src/env.js`. Server: `AUTH_SECRET` (required in production), `DATABASE_URL` (Postgres URL), `PEY_API_KEY`, `UPLOADTHING_TOKEN`. `PEY_BANK_ACCOUNT_ID` is optional. Local development uses the Neon Postgres URL. The Prisma client is generated to `generated/prisma` and imported only through `src/server/db.ts`.

Keep `@tailwindcss/postcss` and `tailwindcss` on 4.3.3. 4.3.5 pulls an ESM-only `magic-string` that breaks the PostCSS build.

## App

Next.js 15 App Router, React 19, tRPC 11, Auth.js 5 beta (JWT credentials), Prisma 6, Tailwind 4. Imports use `~/*` → `src/*`.

| Path                               | Who         | What                                                                                                                                       |
| ---------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `/`                                | public      | Shopper feed (`mix.feed`). Store sessions redirect to `/profile`.                                                                          |
| `/home`                            | public      | Landing. `?para=negocios` or `?para=clientes` picks the side.                                                                              |
| `/stores/[slug]`                   | public      | Store profile and its mixes.                                                                                                               |
| `/stores/[slug]/cart`              | public page | That store's cart. Checkout calls require a session.                                                                                       |
| `/mixes/[slug]`                    | public      | Mix detail.                                                                                                                                |
| `/mixes/new`, `/mixes/[slug]/edit` | signed in   | Create and edit.                                                                                                                           |
| `/profile`                         | signed in   | Store owner or customer. Store users get a store from `ensureOwnedStore`.                                                                  |
| `/payment/[transactionId]`         | public      | Pey receipt.                                                                                                                               |
| `/login`                           | public      | Email and password, plus Google when those keys are set.                                                                                   |
| `/sign-up`                         | public      | New account. Explore or sell, then email or Google.                                                                                        |
| `/sign-up/continue`                | signed in   | New accounts go to `/start`. Existing accounts go to `/` or `/profile`.                                                                    |
| `/start`                           | signed in   | Finish the account. Explorers save and go to `/`. Stores save and go to `/profile`. Signed-out requests go to `/login?callbackUrl=/start`. |

`src/middleware.ts` runs on the Node.js runtime. Public paths are `/`, `/home`, `/login`, `/sign-up`, `/stores/*`, `/payment/*`, `/api/*`, and mix pages except create and edit. `/sign-up/continue` and `/start` need a JWT. On HTTPS, `getToken` must set `secureCookie: true` so it reads `__Secure-authjs.session-token`. `callbackUrl` must never be `/login` or `/api/auth`.

Auth is email and password, and Google when `AUTH_GOOGLE_ID` is set. Missing provider keys must not stop `pnpm dev`. The JWT stores `sub` (user id) and `isStore`. The `jwt` callback must return the token. Returning `null` makes middleware bounce `/login` and `/profile`. After a database reset, `ensureOwnedStore` signs out a session whose user id is gone instead of inserting a store.

## Data and API

Carts are not in the database. They live in `localStorage` under `hixy:carts:v1` (`src/lib/cart.ts`). `VerificationToken` has no relations. Auth sessions are JWTs, so login does not read the `Session` table. `Post` is leftover T3 scaffolding.

```mermaid
erDiagram
  User |o--o| Store : "ownerId unique, SetNull"
  Store ||--o{ Mix : "storeId required, Cascade"
  User |o--o{ Mix : "authorId optional, SetNull"
  Store ||--o{ Order : "storeId required, Cascade"
  User ||--o{ Order : "userId required, Cascade"
  User ||--o{ Account : "userId required, Cascade"
  User ||--o{ Session : "userId required, Cascade"
  User ||--o{ Post : "createdById required"
```

`User.isStore` marks a store account. That user has at most one `Store`. Deleting the user nulls `Store.ownerId` and `Mix.authorId`. Deleting a store deletes its mixes and orders. An `Order` is one Pey checkout in MXN: `items` is JSON `[{ slug, name, price, quantity }]`, and `storeSlug`, `storeName`, and `storeHandle` are snapshots beside `storeId`.

tRPC routers are `post`, `store`, `mix`, and `checkout` in `src/server/api/root.ts`. Register a new router there. Server components call `~/trpc/server`. Client components call `~/trpc/react`. `post` is leftover T3 scaffolding.

Pey calls live in `src/server/pey.ts`. Read `.cursor/skills/pey/SKILL.md` before changing them. `checkout.createQr`, `createPush`, and `createPaymentLink` create the Pey payable and an `Order`. Amounts are the peso values already on the mix. Mix photos upload through UploadThing (`src/app/api/uploadthing`, `src/server/uploadthing.ts`).

Screens live in `src/app`. Feature UI is in `src/app/_components`. Shared UI is in `src/components/ui`. Read `.cursor/skills/neobrutalism/SKILL.md` before adding UI, and install the catalog component that matches. Do not add a custom component when that catalog already has one.

A new form is one step at a time, with a descriptive title, a subtitle, and a Progress bar. A form that already has answers shows every field, grouped into Accordion sections the person can open and close, with back and confirm as icon buttons in the top corners.

Features ship through `.cursor/skills/github-memory/SKILL.md`: an issue exists before the branch, one commit closes it, then the pull request merges. Leave the spec in chat until the user says it is ready.
