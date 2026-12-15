# ✨ Search stores and people

## 🎯 Outcome

Anyone opens `/search` from the bottom nav, sees a search field and suggested stores and explorers, types to filter those accounts, and opens a store on `/stores/[slug]` or an explorer on `/u/[username]`. No explore mix grid.

## 🚶 Flow

```mermaid
flowchart TD
  A[Open /search] --> B[Field + Sugeridos]
  B --> C{Query length >= 1?}
  C -->|no| B
  C -->|yes| D[Matched stores + explorers]
  D --> E{Tap}
  E -->|store| F["/stores/slug"]
  E -->|explorer| G["/u/username"]
```

## 🗄️ Data

No schema change. Recent searches stay in `localStorage` key `hixy:search:recent:v1` as up to 8 `{ kind: "store" | "user", id, label, image, href }` rows (newest first). Clear one or clear all from the UI.

## 🔌 API

Add router `search` in `src/server/api/routers/search.ts`, register in `src/server/api/root.ts`. Leave `user.search` (split Tel/@) alone.

`search.suggest` — `publicProcedure`. No input. Returns up to 6 stores and up to 6 explorers for the empty state:

```json
{
  "stores": [
    {
      "slug": "ada-bakes",
      "name": "Ada Bakes",
      "handle": "adabakes",
      "image": null
    }
  ],
  "users": [
    {
      "username": "ada",
      "name": "Ada",
      "image": null
    }
  ]
}
```

Stores: newest `createdAt` that have a non-empty `handle`. Explorers: `isStore: false`, `profileReady: true`, non-null `username`, newest first. Omit the signed-in user from `users` when a session exists.

`search.accounts` — `publicProcedure`. Input `{ "query": "ada" }`. Trim, strip a leading `@`, require at least 1 character after that or return `{ "stores": [], "users": [] }`. Debounce ~200ms on the client. Stores: prefix on `handle` / case-insensitive prefix on `name`. Explorers: lowercase `contains` on `username` or case-insensitive `contains` on `name`. Take 8 stores and 8 explorers. Same row shape as suggest. Store accounts (`User.isStore`) appear only under `stores`, never duplicated under `users`.

`user.byUsername` — `publicProcedure`. Input `{ "username": "ada" }`. Normalize lowercase. Returns null when missing or `isStore` (store faces live on `/stores/[slug]`):

```json
{
  "username": "ada",
  "name": "Ada",
  "image": null,
  "mixes": [
    { "slug": "cafe", "name": "cafe", "image": "https://…" }
  ]
}
```

`mixes` are authored by that user (`authorId`), newest first, max 30. Failure on the page: notFound when null.

## 🖼️ Screens

**`/search`** — add `src/app/search/page.tsx` (server shell) + `src/app/_components/search-page.tsx` (client). Wire AppBottomNav Search to `href: "/search"` and mark current on `/search`.

Install nothing. Use existing `input`, `button`, `empty`. Faces: `ProfileAvatar`.

- Top: search field placeholder "Buscar".
- Empty query: section title "Recientes" when local history exists (row + clear-one + "Borrar todo"); then "Sugeridos" from `search.suggest` (stores then users). Each row: avatar, primary `@handle` or `@username`, secondary name.
- Non-empty query: loading skeleton or quiet empty; results list stores then users. Empty matches: Empty "Sin resultados".
- Tap store → `/stores/{slug}`; tap user → `/u/{username}`. Persist that account into Recientes.
- Keep `AppBottomNav`.

**`/u/[username]`** — add `src/app/u/[username]/page.tsx` (server) + thin client body if needed. Header: `ProfileAvatar`, `@username`, name. Grid of authored mix thumbs linking to `/mixes/{slug}`. Empty mixes: "Aún no hay mixes". Missing user: `notFound()`.

Spanish copy as quoted. Error: procedure/network → "No se pudo buscar." Success: navigate to the profile.

## 🔐 Access

Add `/search` and `/u/` to the public list in `src/middleware.ts`. Procedures are `publicProcedure`. No ownership checks on suggest/accounts. Store sessions may open search (do not force `/profile` here).

## 📁 Files

- `src/app/search/page.tsx` — new
- `src/app/_components/search-page.tsx` — new
- `src/app/u/[username]/page.tsx` — new
- `src/app/_components/explorer-public-profile.tsx` — new (optional if page stays small)
- `src/server/api/routers/search.ts` — new `suggest` + `accounts`
- `src/server/api/routers/user.ts` — add `byUsername`
- `src/server/api/root.ts` — register `search`
- `src/app/_components/app-bottom-nav.tsx` — Search → `/search`
- `src/middleware.ts` — public `/search`, `/u/`
- `src/lib/search-recent.ts` — optional localStorage helpers

## ✅ Done when

- [ ] Bottom nav Search opens `/search` with field, Recientes (after taps), and Sugeridos.
- [ ] Typing lists matching stores and explorers; tap opens `/stores/[slug]` or `/u/[username]`.
- [ ] `/u/[username]` shows explorer face, name, and authored mixes (or empty).
- [ ] Signed-out works; store owners are not listed twice as users.

## 🧭 Decisions

- Instagram-like accounts search only: no Explore photo grid, no mix-name search, no hashtags (user choice + cut).
- Thin public explorer at `/u/[username]` instead of bloating `/profile`; store accounts stay on `/stores/[slug]`.
- Recientes in `localStorage` only — no SearchHistory model.
- Suggestions = newest eligible stores/explorers, not a relevance algorithm.
- Reuse `input` / `button` / `empty`; not `command` (full page, not a palette).

## ❓ Open questions

None.

## Deltas

- Client debounce ~80ms; keep previous `accounts` results while the next query loads.
- Store handle match prefers `@` + lowercase prefix (index-friendly); name stays insensitive prefix.
- Explorer match uses `contains` on username or case-insensitive `contains` on name.
