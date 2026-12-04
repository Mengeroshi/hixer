# ✨ Edit the finished profile

## 🎯 Outcome

A signed-in person with `profileReady` opens Edit profile on `/edit-profile` and gets the filled form for their account. An explorer edits name, username, sex, phone, birth date, language, and city. A store edits the business name, username, phone, city, and language. Confirming saves and returns to `/profile`. They can delete the account from that screen. `/start` is only the first-time finish after sign-up.

## 🚶 Flow

```mermaid
flowchart TD
  A["Edit profile on /profile"] --> B["/edit-profile"]
  B --> C{User.isStore}
  C -->|false| D[Explorer accordion]
  C -->|true| E[Store accordion]
  D --> F[user.saveStart]
  E --> G[store.saveStart]
  F --> H["/profile"]
  G --> H
  D --> I[Delete account]
  E --> I
  I --> J[user.deleteAccount]
  J --> K["/api/auth/clear-session"]
  L["/start when profileReady"] --> H
```

## 🗄️ Data

Add `User.locale`, `en` or `es`, default `es`. `Store.locale` already exists. Sex stays `mujer`, `hombre`, or `otro`. Age stays `User.birthDate`. Place stays city, state, and country. No coordinates.

```json
{ "User": { "locale": "es" } }
```

Deleting the account deletes the owned `Store` first when present (cascades mixes and store orders), then the `User` (cascades accounts, sessions, likes, and that user’s orders).

## 🔌 API

`user.saveStart` gains optional `locale`: `"en"` or `"es"`.

When `locale` is sent, write `User.locale` and set the `hixy-locale` cookie the same way `store.saveStart` does (`httpOnly`, `sameSite: lax`, `path: /`, one year, `secure` in production). When it is omitted, leave `User.locale` and the cookie alone. The other explorer checks stay: "Escribe un número de 10 dígitos.", "Ese teléfono ya existe.", "Elige una fecha de nacimiento.", "Usa de 3 a 20 letras, números o puntos.", "Ese username ya existe." A store account still gets UNAUTHORIZED.

`store.saveStart` is unchanged. It already saves `Store.locale` and the cookie.

`user.deleteAccount` is `protectedProcedure` with no input. It deletes the session user’s store when they own one, then deletes the user, clears the `hixy-locale` cookie, and returns `{ "ok": true }`. Works for explorers and stores.

## 🖼️ Screens

Edit profile is `/edit-profile` (`src/app/edit-profile/page.tsx`). The link on `/profile` goes there. `/start` stays first-run only: if `profileReady` is true, `/start` redirects to `/profile`. If `/edit-profile` is opened with `profileReady` false, it redirects to `/start`.

The finished form reuses `start-explorer-form.tsx` or `start-store-form.tsx` with `profileReady` true. Install `alert-dialog`. `accordion`, `button`, `toggle-group`, `radio-group`, `date-picker`, `input`, and `toast` were already installed.

The finished form shows every section open (mounted after hydrate so Base UI ids do not mismatch). Back is the left icon, labeled "Regresar", and links to `/profile` without saving. Confirm is the right icon, labeled "Listo". It stays disabled until a field or the photo changes. It validates, then saves. A failure leaves the accordion open and toasts the field message.

Explorer sections, in order: "Nombre", "Username", "Foto", "Sexo" ("Mujer", "Hombre", "Otro"), "Teléfono" (`+52`, 10 digits), "Edad" (date picker, age in years under it), "Idioma", "Ciudad".

"Idioma" / "English o Spanish" is `LocaleToggle`: both options use raised `surface-5` when unpressed and pressed `surface-2` with the inset shadow. Values "English" (`en`) and "Spanish" (`es`). It is only on the finished explorer accordion. The first-run steps do not gain a step.

"Ciudad" / "Activar ubicación llena ciudad, estado y país". "Activar ubicación" fills city, state, and country. While it runs the label is "Buscando…". A denial toasts "Permite la ubicación para llenar la ciudad." Any other failure toasts "No se pudo leer la ubicación." The three fields stay editable.

Store sections stay: "Nombre del negocio", "Username", "Foto", "Teléfono", "Ciudad", "Idioma".

Under the accordion: "Delete account" opens an alert dialog ("Delete account?", "This permanently deletes your account and cannot be undone.", "Cancel", "Delete"). Confirming deletes, then clears the session via `/api/auth/clear-session`.

Empty: the accordion with stored values. Error: the message under the field and the surface-1 toast. Success: "Listo" in the surface-2 toast, then `/profile` for both accounts. A first finish (`profileReady` was false) still follows `specs/002-start.md`: the explorer goes to `/`, the store to `/profile`.

## 🔐 Access

`/start` and `/edit-profile` stay off the public list. Signed-out `/edit-profile` goes to `/login?callbackUrl=/edit-profile`. Signed-out `/start` goes to `/login?callbackUrl=/start`. Procedures stay `protectedProcedure` and write or delete only the session user’s rows. An explorer who calls `store.saveStart`, or a store who calls `user.saveStart`, gets UNAUTHORIZED.

## 📁 Files

- `prisma/schema.prisma` — `User.locale` default `es`
- `src/app/edit-profile/page.tsx` — finished edit route
- `src/app/start/page.tsx` — first-run only; ready users go to `/profile`
- `src/app/_components/store-profile.tsx` — Edit profile → `/edit-profile`
- `src/app/_components/start-explorer-form.tsx` — Idioma, dirty Listo, delete control
- `src/app/_components/start-store-form.tsx` — dirty Listo, LocaleToggle, delete control
- `src/app/_components/start-shared.tsx` — LocaleToggle, DeleteAccountControl, CornerActions `confirmDisabled`, client mount helper
- `src/components/ui/alert-dialog.tsx` — catalog install
- `src/server/api/routers/user.ts` — optional `locale`, cookie, `deleteAccount`

## ✅ Done when

- [x] Edit profile on `/profile` opens `/edit-profile` with the accordion filled.
- [x] An explorer can change name, username, sex, phone, birth date, English or Spanish, and city, then "Listo" stores them and opens `/profile`.
- [x] Choosing English sets `User.locale` to `en` and `<html lang>` to `en`. Spanish sets both to `es`.
- [x] A store can change the business name, `@handle`, phone, city, and English or Spanish, then "Listo" opens `/profile`.
- [x] "Regresar" on a finished form opens `/profile` and does not save.
- [x] "Listo" stays disabled until something on the form changes.
- [x] "Activar ubicación" fills city, state, and country. Denying it toasts "Permite la ubicación para llenar la ciudad."
- [x] A taken username still toasts "Ese username ya existe." A bad phone still toasts "Escribe un número de 10 dígitos."
- [x] A first-run explorer still has no Idioma step and still lands on `/` after the first save. `/start` with `profileReady` redirects to `/profile`.
- [x] "Delete account" confirms, deletes explorer or store account, and lands on login.

## 🧭 Decisions

- Edit profile is `/edit-profile`. `/start` stays the first-run finish from `specs/002-start.md`.
- "Idioma" is a Toggle Group with pressed/unpressed surfaces matching profile tabs. The catalog Switch is on or off.
- The explorer language is `User.locale` plus the `hixy-locale` cookie, the same pair the store already writes. First-run omits `locale`, so that save does not change the column or the cookie.
- Foto stays on the accordion.
- A finished back goes to `/profile`. The first-run back control still goes to `/sign-up`, and the first-run review still returns to the last step.
- A finished save returns both accounts to `/profile`. The first-run explorer still goes to `/`.
- Account delete is on the finished edit screen for both account types. It removes the store when owned, then the user, then clears the session.
- Bio, followers, and the public store page stay out. `specs/003-profile.md` owns those.

## ❓ Open questions

None.

## Deltas

- Accordion mounts after hydrate to avoid Base UI `useId` hydration mismatches.
- `github-memory` ship step 1 updates the working spec before the issue and commit.
