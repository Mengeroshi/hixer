# ✨ Delete a mix

## 🎯 Outcome

A person who can already edit a mix opens `/mixes/[slug]/edit`, confirms an alert, and permanently deletes that mix. They land on `/profile`. Likes on the mix go with it.

## 🚶 Flow

```mermaid
flowchart TD
  A["/mixes/slug/edit"] --> B[Eliminar mix]
  B --> C{Alert dialog}
  C -->|Cancelar| A
  C -->|Eliminar| D[mix.delete]
  D -->|ok| E["/profile"]
  D -->|error| F[Toast and stay]
```

## 🗄️ Data

No schema change. Hard-delete the `Mix` row. `Like` rows cascade (`onDelete: Cascade`). Order line JSON keeps its slug snapshot; past orders stay readable. Cart lines that still hold that slug stay until the shopper clears them; `/mixes/[slug]` becomes not found.

## 🔌 API

Add `mix.delete` as `protectedProcedure`.

```json
{ "slug": "jamaica-frio" }
```

```json
{ "ok": true }
```

Load the mix with `store.ownerId`. Missing mix → `NOT_FOUND` with "Mix not found". Caller must be `authorId` or `store.ownerId`; otherwise `FORBIDDEN` with "No se pudo eliminar el mix." Delete with `ctx.db.mix.delete`. Any other failure shows "No se pudo eliminar el mix."

## 🖼️ Screens

`/mixes/[slug]/edit` stays the client accordion form in `src/app/_components/mix-edit.tsx` (`MixEditForm`). Pin a full-width `button` labeled "Eliminar mix" at the bottom of the shell (same place as Siguiente on create), `bg-surface-1!` `h-12`, disabled while delete is pending. It only opens the dialog; it does not delete yet.

Use the installed `alert-dialog` (same pattern as cart remove in `mix-actions.tsx`):

- Title: "¿Eliminar este mix?"
- Description: "Se borra del perfil y del feed. Los pedidos ya pagados no cambian."
- Cancel: "Cancelar" (`bg-surface-4!`)
- Confirm: "Eliminar" (`bg-surface-1!`), disabled while pending

On success, `router.push("/profile")`. On error, `notify("error", …)` and keep the edit screen open. Create (`/mixes/new`) has no delete control.

## 🔐 Access

`/mixes/[slug]/edit` stays off the public middleware list. `mix.delete` is `protectedProcedure`. Same ownership as `mix.update`: author or store owner. Anyone else gets `FORBIDDEN`. Signed out → `UNAUTHORIZED`.

## 📁 Files

- `src/server/api/routers/mix.ts` — add `mix.delete`
- `src/app/_components/mix-edit.tsx` — Eliminar mix button + alert-dialog on `MixEditForm`

## ✅ Done when

- [x] On edit, "Eliminar mix" opens the alert; Cancelar leaves the mix in place.
- [x] Confirming deletes the mix, removes its likes, and opens `/profile`.
- [x] A caller who is neither author nor store owner cannot delete.
- [x] A failed delete shows "No se pudo eliminar el mix." and stays on edit.

## 🧭 Decisions

- Hard delete, not soft delete: likes already cascade; orders store line snapshots, not a Mix FK.
- Ownership matches `mix.update` (`authorId` or `store.ownerId`).
- Reuse `alert-dialog` already used for cart remove; no new catalog install.
- Redirect to `/profile`, not the missing mix detail.
- Do not purge cart localStorage or rewrite past orders.
- Create flow stays untouched.

## ❓ Open questions

None.

## Deltas

- Pin "Eliminar mix" at the bottom of the edit shell (same slot as Siguiente on create).
