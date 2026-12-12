# Demo accounts

Local / Neon fake users for Hixy. Sign in at `/login`.

Passwords for **seed** accounts are reset whenever you run `pnpm db:seed` (`prisma/seed.ts`). Manual accounts are not in the seed.

## Seed stores

| Name | Email | Password | Handle | Public URL |
| --- | --- | --- | --- | --- |
| Afterglow | `afterglow@hixy.local` | `afterglow1` | `@afterglow.scoop` | `/stores/afterglow` |
| Moonbeam | `moonbeam@hixy.local` | `moonbeam1` | `@moonbeam.cup` | `/stores/moonbeam` |
| Velvet Cone | `velvetcone@hixy.local` | `velvetcone1` | `@velvet.cone` | `/stores/velvet-cone` |
| El Moro | `elmoro@hixy.local` | `elmoro1` | `@elmoro.churro` | `/stores/el-moro` |
| Nevería Roxy | `roxy@hixy.local` | `roxy1` | `@roxy.nieve` | `/stores/roxy` |
| La Michoacana | `michoacana@hixy.local` | `michoacana1` | `@michoacana.nieve` | `/stores/michoacana` |

## Seed shoppers

Explorers (`isStore: false`). Login autofills Mina’s password when you type her email.

| Name | Email | Password | Handle |
| --- | --- | --- | --- |
| Mina | `mina@hixy.local` | `mina12345` | `@mina` |
| Joel | `joel@hixy.local` | `joel12345` | `@joel` |
| Rio | `rio@hixy.local` | `rio12345` | `@rio` |

## Manual / start-flow accounts

Created while testing sign-up and `/start`. Not restored by seed.

| Label | Email | Password | Role | Store |
| --- | --- | --- | --- | --- |
| Ada Bakes | `store.start@hixy.local` | `adabakes1` | Store | `/stores/store-start` (`@adabakes`) |
| Ada (explorer) | `explorer.start@hixy.local` | unknown | Explorer | username `ada.start` |
| Explorer signup | `explorer.signup@hixy.local` | unknown | Explorer | `/stores/explorer-signup` |
| Explorer taken | `explorer.taken@hixy.local` | unknown | Explorer | `/stores/explorer-taken` |
| Explorer two | `explorer.two@hixy.local` | unknown | Explorer | `/stores/explorer-two` |
| Seller one | `seller.one@hixy.local` | unknown | Store | `/stores/seller-one` |

Ada Bakes password was reset locally for testing (`adabakes1`). Re-seed does not touch that row.

## Notes

- Domain `@hixy.local` is fake; nothing is delivered there.
- Store sessions land on `/profile`. Shoppers land on `/` after login when that is the callback.
- To recreate seed users only: `pnpm db:seed`.
