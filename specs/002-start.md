# ✨ Finish the account on /start

## 🎯 Outcome

A signed-in person who just chose explore or sell opens `/start` and fills one step at a time. The last data step opens a review of every field. Confirming saves. An explorer lands on `/`. A store lands on `/profile`. The back control on the first step goes to `/sign-up`.

## 🚶 Flow

```mermaid
flowchart TD
  A["/start"] --> B{User row exists}
  B -->|no| C["/api/auth/clear-session"]
  B -->|yes| D{User.isStore}
  D -->|false| E[Explorer steps]
  D -->|true| F[Business steps]
  E --> G[Review accordion]
  F --> G
  G --> H[user.saveStart or store.saveStart]
  H --> I["Toast Listo"]
  I --> J["/ or /profile"]
```

```mermaid
sequenceDiagram
  participant Page as /start
  participant API as tRPC
  participant DB as Postgres
  Page->>API: saveStart
  API->>DB: update User or Store
  API->>DB: set profileReady true
  API->>Page: ok
  Page->>Page: toast Listo, then explorer to / or store to /profile
```

## 🗄️ Data

`User.name` and `Store.name` already exist. `Store.handle` is the business username. `ensureOwnedStore` already created that store, including for explorers, before `/start`. The profile picture is `User.image` for both.

Add columns:

```json
{
  "User": {
    "username": "ada",
    "sex": "mujer",
    "phone": "5512345678",
    "countryCode": "+52",
    "birthDate": "1998-04-12",
    "city": "Guadalajara",
    "state": "Jalisco",
    "country": "México",
    "profileReady": false
  },
  "Store": {
    "handle": "@ada.bakes",
    "phone": "5512345678",
    "countryCode": "+52",
    "city": "Guadalajara",
    "state": "Jalisco",
    "country": "México",
    "locale": "es"
  }
}
```

`sex` is `mujer`, `hombre`, or `otro`. `birthDate` is a date. `locale` is `en` or `es`. `username` is unique. `Store.handle` is unique. `User` and `Store` are each unique on `[countryCode, phone]`. `countryCode` defaults to `+52`. `profileReady` defaults to `true` so people who already have accounts are finished. A new account sets it to `false`: email sign-up, a new Google user, or a sign-in whose email is not in the database yet. That last sign-in creates an explorer and opens `/start`. An email that is already stored follows the login callback and does not open `/start`.

## 🔌 API

No new router. Add `user.saveStart` and `store.saveStart` as `protectedProcedure`. Register `user` in `src/server/api/root.ts`.

Explorer input:

```json
{
  "name": "Ada",
  "username": "ada",
  "sex": "mujer",
  "phone": { "phone": "5512345678", "countryCode": "+52" },
  "birthDate": "1998-04-12",
  "city": "Guadalajara",
  "state": "Jalisco",
  "country": "México",
  "image": "data:image/jpeg;base64,..."
}
```

`user.saveStart` writes those fields on the session user, stores the picture on `User.image`, sets `profileReady` to `true`, and returns `{ ok: true }`. It refuses a store account. A taken username returns "Ese username ya existe." A phone that is not `+52` and 10 digits returns "Escribe un número de 10 dígitos." A phone already on a user or a store returns "Ese teléfono ya existe." A birth date that is today or in the future, in `America/Mexico_City`, returns "Elige una fecha de nacimiento." A username outside 3 to 20 letters, numbers, or dots returns "Usa de 3 a 20 letras, números o puntos." A missing session is UNAUTHORIZED. `image` is optional and is the cropped JPEG. Omit it to keep the current picture.

Business input:

```json
{
  "name": "Ada Bakes",
  "handle": "@ada.bakes",
  "phone": { "phone": "5512345678", "countryCode": "+52" },
  "city": "Guadalajara",
  "state": "Jalisco",
  "country": "México",
  "locale": "es",
  "image": "data:image/jpeg;base64,..."
}
```

`store.saveStart` updates the store whose `ownerId` is the session user, writes the picture on that user's `User.image`, sets `profileReady` to `true`, and returns `{ ok: true }`. It refuses an explorer. A taken handle returns "Ese username ya existe." The phone errors are the same. A missing owned store is NOT_FOUND. The root layout sets `<html lang>` from the `hixy-locale` cookie this procedure writes.

## 🖼️ Screens

`/start` stays `src/app/start/page.tsx`, a server page. It reads the session and `profileReady`. `isStore` false renders `src/app/_components/start-explorer-form.tsx`. `isStore` true renders `src/app/_components/start-store-form.tsx`. Both are client components and share `src/app/_components/start-shared.tsx`.

Install `progress`, `radio-group`, `date-picker`, `accordion`, `slider`, and `toast`. `button`, `input`, `label`, `field`, and `toggle-group` are already installed. Mount `Toaster` once in `src/app/layout.tsx`. The viewport is top center.

A person with `profileReady` false sees one step at a time. Each step has a title, a subtitle, and the Progress bar. "Siguiente" stays pinned to the bottom and is disabled until the step is valid. The first step's back link goes to `/sign-up`. Later steps go back one step. The last data step's button is still "Siguiente". It opens the review. It does not save.

Explorer steps:

- "Nombre" / "Cómo te llamas". Writes `User.name`. A Google sign-up prefills the Google name.
- "Username" / "Así te encuentran en Hixy". 3 to 20 letters, numbers, or dots. A Google sign-up prefills the email local-part, or the name with spaces turned into dots when the local-part cannot be a username.
- "Foto" / "Así te ven en Hixy". A Google picture when Google sent one. Otherwise a Blobatar seeded by the username. Circle crop, the photo contained in the frame, zoom from 1 to 2 on the Slider. No scroll-wheel zoom and no rotation. "Cambiar foto" and "Quitar foto" share one row. Removing the photo shows the Blobatar and hides the crop. "Quitar foto" is disabled while the Blobatar is showing. The JPEG uploads only when they confirm.
- "Sexo" / "Elige una opción". Radio Group: "Mujer", "Hombre", "Otro".
- "Teléfono" / "10 dígitos, México". The country code is a read-only "+52". There is no country picker.
- "Edad" / "Tu fecha de nacimiento". Date Picker. Under it, show the age in years from that date.
- "Ciudad" / "Activar ubicación llena ciudad, estado y país". A button labeled "Activar ubicación" calls the browser location API, then OpenStreetMap Nominatim, and fills city, state, and country. While it runs the label is "Buscando…". If they deny it, the toast and the field say "Permite la ubicación para llenar la ciudad." Any other failure says "No se pudo leer la ubicación." They can still type "Ciudad", "Estado", and "País".

Business steps:

- "Nombre del negocio" / "El nombre que ven en tu tienda". Writes `Store.name`.
- "Username" / "Es el handle de tu tienda". Saves `Store.handle`. Add a leading `@` when they leave it off.
- "Foto" / "Así te ven en Hixy". Same photo step. The Blobatar seed is the handle without `@`.
- "Teléfono" / "10 dígitos, México". Same `+52` field.
- "Ciudad" / "Activar ubicación llena ciudad, estado y país". Same location button and the same three fields.
- "Idioma" / "English o Spanish". Toggle Group, "English" and "Spanish". Default "Spanish" (`es`).

The review is the same accordion a finished account sees. Every section starts open. Back and confirm are icon buttons in the top corners. On a first visit, back returns to the last data step: "Ciudad" for an explorer, "Idioma" for a store. Confirm is the check, labeled "Listo". It validates every field, uploads the photo, then calls `saveStart`. A failed check jumps back to the first bad step. A finished account (`profileReady` true) opens this accordion immediately. That back link still goes to `/sign-up`.

Every step shows all five surfaces. The column is surface-3. Back is surface-4. The progress fill is surface-1 on a surface-5 track. Fields are surface-5. "Siguiente" and confirm are surface-2. Override the catalog pink and white with `bg-surface-N!`. Leave the shared Button, Progress, Accordion, and Input colors alone. Blobatar keeps its own colors.

Success toasts "Listo" in surface-2, then the route changes. Explorer success goes to `/`. Store success goes to `/profile`. An error toasts the same Spanish sentence the field shows, in surface-1. Photo failures toast "Espera a que cargue la foto." or "No se pudo guardar la foto."

Empty: step one and the progress bar. Error: the message under the field and the toast. Success: the toast, then the route above.

## 🔐 Access

`/start` stays off the public list in `src/middleware.ts`. A signed-out request still goes to `/login?callbackUrl=/start`. A JWT whose user row is gone redirects to `/api/auth/clear-session`, which signs out to `/login`. It must not redirect to `/login?callbackUrl=/start`, because the login page would send that JWT straight back.

Both procedures are `protectedProcedure` and write only the session user's row. An explorer who calls `store.saveStart`, or a store who calls `user.saveStart`, gets UNAUTHORIZED.

`/sign-up` currently sends every signed-in visitor to `/sign-up/continue`. Change that so a signed-in person with `profileReady` false stays on `/sign-up`. A finished account still redirects as it does today.

## 📁 Files

- `prisma/schema.prisma` — the new columns and the phone uniqueness
- `src/app/start/page.tsx` — picks the explorer or store form, or clears a stale session
- `src/app/_components/start-explorer-form.tsx` — explorer steps and the review
- `src/app/_components/start-store-form.tsx` — business steps and the review
- `src/app/_components/start-shared.tsx` — shell, photo, phone, place, and the toast helper
- `src/app/sign-up/page.tsx` — unfinished accounts stay on the page
- `src/app/layout.tsx` — `lang` from `hixy-locale`, and the top-center Toaster
- `src/app/api/auth/clear-session/route.ts` — signs out a deleted user
- `src/server/api/routers/user.ts` — `user.saveStart`
- `src/server/api/routers/store.ts` — `store.saveStart`
- `src/server/api/root.ts` — register `user`
- `src/lib/phone.ts` and `src/server/account-phone.ts` — `+52` and ten digits, unique across users and stores
- `src/server/profile-image.ts` — stores the cropped JPEG
- `src/server/auth/actions.ts` and `src/server/auth/config.ts` — new accounts set `profileReady` false
- `src/server/auth/google-profile.ts` — username from the Google email
- `src/components/ui/toast.tsx`, `progress.tsx`, `radio-group.tsx`, `date-picker.tsx`, `accordion.tsx`, `slider.tsx` — installed from the catalog

## ✅ Done when

- [ ] An explorer on `/start` finishes Nombre, username, Foto, Sexo, phone, birth date, and city, then "Siguiente" opens the review. The check saves and opens `/` with those values stored.
- [ ] The review's back arrow returns to "Ciudad" without saving. A store's review returns to "Idioma".
- [ ] A Google sign-up opens `/start` with the name, the username from the email, and the Google photo when Google sent one. With no photo, Foto shows a Blobatar.
- [ ] "Quitar foto" shows the Blobatar and hides the crop. "Quitar foto" is disabled on the Blobatar.
- [ ] "Activar ubicación" fills city, state, and country, and the button says "Buscando…" while it runs. Denying it toasts "Permite la ubicación para llenar la ciudad." and leaves the three fields.
- [ ] A birth date shows an age in years. A future date shows "Elige una fecha de nacimiento."
- [ ] The phone field is "+52" and 10 digits. A number already stored shows "Ese teléfono ya existe."
- [ ] A store on `/start` saves the business name, `@handle`, photo, phone, place, and English or Spanish, then opens `/profile`.
- [ ] Choosing English sets `Store.locale` to `en` and `<html lang>` to `en`.
- [ ] Saving toasts "Listo" at the top center. A failed save toasts the same Spanish message the field shows.
- [ ] The first step's back link opens `/sign-up` and does not bounce a half-finished account away.
- [ ] A second visit to `/start` shows the accordion form. Seeded accounts are `profileReady` and are not forced through the steps.
- [ ] A taken username shows "Ese username ya existe."
- [ ] A deleted user's old session on `/start` lands on `/login` with the cookie cleared.
- [ ] Each step shows the blue column, lilac back, pink progress, cream fields, and the green action.

## 🧭 Decisions

- The last data step stays "Siguiente" and opens the review. "Listo" is the check on that review, because a first visit has to show the filled fields before anything is saved.
- The explorer username is `User.username`. The business username is `Store.handle`, because that is the handle the store already shows.
- Foto sits after Username. The Google picture is used when Google sent one. Otherwise Blobatar, seeded by the username. The crop is a circle, contained, zoom 1 to 2, with no wheel zoom and no rotation. The file uploads on confirm, through the picture field on `saveStart`.
- Sexo stores `mujer`, `hombre`, or `otro`. Edad stores `birthDate`. The screen shows the age from that date.
- Place stores city, state, and country. Nominatim turns a granted location into those three names. No new package and no API key. Coordinates are not stored. A denial and a lookup failure both toast, and the three fields stay editable.
- Phone is `{ phone, countryCode }`, fixed to Mexico `+52` and 10 digits. There is no country picker. The pair is unique on `User` and on `Store`, and one number cannot sit on both. Pey checkout is unchanged.
- The language control is a Toggle Group. The catalog uses that for one of two labels. It saves `Store.locale` and the `hixy-locale` cookie.
- Success and error use the catalog toast, top center. Success is surface-2 and says "Listo". Error is surface-1 and repeats the field message. The field error stays under the input.
- Every step uses all five surfaces at once. Pink and white alone is unfinished. The column is surface-3, back is surface-4, the progress fill is surface-1, fields and the track are surface-5, and the primary action is surface-2. Do not change `--main` or the shared catalog components to recolor this screen.
- `profileReady` defaults to true so current accounts stay finished. Email sign-up, a new Google user, and a sign-in for an email that is not in the database start at false and open `/start`.
- Google sign-in asks only for identity, the public profile, and the email. Do not add People API scopes. The consent screen's public-profile line is Google's text for that scope.
- A missing user row cannot be signed out from the server page. `/api/auth/clear-session` does it, because sending that JWT to `/login?callbackUrl=/start` loops.
- The explorer form does not edit the placeholder store `ensureOwnedStore` already created. The store form writes the picture on `User.image`, the same column the explorer uses.
- `/` and `/profile` stay open before the form is finished. `/start` is the path after signup, not a lock on the rest of the app.

## ❓ Open questions

None.
