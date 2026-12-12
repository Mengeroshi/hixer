# ✨ Add sign-up with explore or sell

## 🎯 Outcome

A signed-out person opens `/sign-up`, sees "Registrate.", and picks who they are. "Quiero explorar Hixy" is already selected. "Quiero vender en Hixy (tengo un negocio)" marks the new account as a store. They sign up with Google or email. A new account then opens `/start`. That page is a form with its own spec. This spec only gets them there, already signed in, with `User.isStore` set.

## 🚶 Flow

```mermaid
flowchart TD
  A["/sign-up"] --> B{"Quiero explorar Hixy"}
  B -->|default| C[explore]
  B -->|other option| D[store]
  C --> E{Google or Email}
  D --> E
  E -->|Email| F[Email and password form]
  E -->|Google| G[Provider]
  F --> H["/sign-up/continue"]
  G --> H
  H --> I{New account?}
  I -->|yes| J["/start"]
  I -->|no, store| K["/profile"]
  I -->|no, explorer| L["/"]
```

```mermaid
sequenceDiagram
  participant Page as /sign-up
  participant Action as auth action
  participant Provider as Google
  participant Auth as Auth.js callback
  participant DB as Postgres
  Page->>Action: sign up, role store or explore
  Action->>Action: set cookie hixy-signup-role
  Action->>Provider: signIn
  Provider->>Auth: callback
  Auth->>DB: create User and Account
  Auth->>DB: set isStore from the cookie when the user is new
  Auth->>DB: ensureOwnedStore
  Auth->>Page: /sign-up/continue
  Page->>Page: new account to /start
```

## 🗄️ Data

No schema change. `User.isStore` and `Account` already exist.

A new seller who used Google:

```json
{
  "email": "ada@hixy.local",
  "isStore": true,
  "passwordHash": null,
  "accounts": [{ "provider": "google", "providerAccountId": "1099..." }]
}
```

A new explorer who used email:

```json
{
  "email": "mina@hixy.local",
  "isStore": false,
  "passwordHash": "<bcrypt>",
  "accounts": []
}
```

The OAuth round trip keeps the switch in an httpOnly cookie, `SameSite=Lax`, path `/`, ten minutes:

```json
{ "hixy-signup-role": "store" }
```

`"explore"` is the other value. The email form posts `isStore` and does not need the cookie.

A second cookie, same flags, tells `/sign-up/continue` that this session just created the account:

```json
{ "hixy-just-signed-up": "1" }
```

Set it in the `jwt` callback when `isNewUser` is true, and in `authenticateWithEmail` before `signIn` on signup. `continue` reads it, deletes it, and redirects to `/start`.

## 🔌 API

No new tRPC procedure. Auth stays in `src/server/auth/actions.ts` and `src/server/auth/config.ts`.

Email reuses `authenticateWithEmail`. From `/sign-up` the form posts:

```json
{
  "mode": "signup",
  "email": "ada@hixy.local",
  "password": "at-least-8",
  "isStore": true,
  "callbackUrl": "/sign-up/continue"
}
```

That action already creates the user, calls `ensureOwnedStore`, and signs them in. An email that exists returns "An account with this email already exists. Sign in instead." A short password returns "Password must be at least 8 characters".

Add `signInWithGoogle`. On `/sign-up` it sets `hixy-signup-role`, then calls `signIn("google", { redirectTo: "/sign-up/continue" })`. On `/login` it skips the cookie and uses the page’s `callbackUrl` (default `/profile`). If `AUTH_GOOGLE_ID` is missing, the action returns "Google sign-in is not configured yet."

In `src/server/auth/config.ts`, add the Auth.js Google provider. Leave `allowDangerousEmailAccountLinking` off. In the `jwt` callback, when `user` is present:

- Credentials keep using `user.isStore` from `authorize`.
- For Google, when `isNewUser` is true, write `User.isStore` from `hixy-signup-role` (`store` is true, anything else is false), call `ensureOwnedStore`, set `hixy-just-signed-up`, then delete `hixy-signup-role`.
- Then set `token.isStore` from that user row so the JWT matches the database on the first response.

An existing Google account keeps the `isStore` already stored. The switch does not change it. Clear `hixy-signup-role` and do not set `hixy-just-signed-up`.

## 🖼️ Screens

`/sign-up` is a public page, `src/app/sign-up/page.tsx`. The form is a client component, `src/app/_components/sign-up-form.tsx`. A signed-in visitor whose account is finished (`profileReady` is not false) is redirected to `/sign-up/continue`. A signed-in visitor with `profileReady` false stays, so the back link from `/start` can return here.

Install `toggle`, `toggle-group`, `input`, `label`, `field`, and `alert`. `button` is already in `src/components/ui`. This screen does not use Tabs.

White (`bg-secondary-background`) stays outside both columns. The two screens do not share a column color. `/sign-up` is a lilac column (`bg-surface-4`, `max-w-[430px]`) with a blue title card (`bg-surface-3`, black border, `shadow-shadow`). `/login` is a blue column (`bg-surface-3`) with a lilac title card (`bg-surface-4`, black border, `shadow-shadow`). Text and borders stay black. Google is pink (`bg-surface-1`). The sign-in button, "Create account", and the pressed choice are green (`bg-surface-2`). Fields are peach (`bg-surface-5`). Do not change `--main`.

The switch is a horizontal Toggle Group (`toggle-group`, `orientation="horizontal"`), full width, one pressed option, both items the same height. The track is peach (`bg-surface-5`) with a black border. The resting option is plain text: no fill, no border, no shadow. The pressed option is a green card (`bg-surface-2`) with a black border and `shadow-shadow`. Default value `explore`. The two labels are "👀 Quiero explorar Hixy" and "🏪 Quiero vender en Hixy (tengo un negocio)". Under that, the line "Sign up con", then two full-width Buttons: "Google" (pink) and "Email" (blue, `bg-surface-3`). The Google button includes the mark from `src/app/_components/auth-provider-marks.tsx`.

Email starts hidden. Pressing "Email" shows the Field, Label, and Input for email and password together, then a green Button labeled "Create account". Google leaves for the provider immediately.

Empty: the default switch and the two buttons. Error: an Alert on peach (`bg-surface-5`) with the action’s message. Success: the browser goes to `/sign-up/continue`, then `/start`. Under the buttons, "Already have an account? Sign in" links to `/login`.

`/sign-up/continue` is a server page with no UI. With `hixy-just-signed-up`, it redirects to `/start`. Without that cookie, a store goes to `/profile` and anyone else goes to `/`.

`/start` is a protected server page, `src/app/start/page.tsx`. It requires a session. This spec renders an empty shell. The next spec replaces that body with the form. A signed-out request is sent to `/login?callbackUrl=/start`.

`/login` only signs in. The header is always first: `HixyBrand` (mascot + "Hixy"), then "Sign in to follow stores, save mixes, or run your own shop." There is no role switch on this page.

Add a pink "Google" button with the same mark. The email field is always on the form, on a peach fill. The password field appears only when the address matches a normal email (`name@domain.tld`). `mina@` stays hidden. This is a shape check, not a lookup of whether the account exists. Sign in starts with an empty email. Typing `mina@hixy.local` fills the password with `mina12345`. The submit button says "Sign in" and is green. An error sits in a lilac box (`bg-surface-4`).

"No account yet? Create one" links to `/sign-up`. "Back to Hixy" links to `/`. A failed provider attempt still returns to `/login?error=`, which already renders Access denied and Configuration. Add `OAuthAccountNotLinked` to that map: "An account with this email already exists. Sign in with email." Login does not open `/start`.

## 🔐 Access

`/sign-up` is public. Add `pathname === "/sign-up"` next to `/login` in `src/middleware.ts`. `/sign-up/continue` and `/start` stay off that list, so both need a JWT. There is no new procedure and no UNAUTHORIZED from tRPC. A Google account with no `passwordHash` cannot use the email form. `authorize` already returns null in that case, and the screen shows "Invalid email or password".

The provider callback is `http://localhost:3000/api/auth/callback/google`. Add optional server keys in `src/env.js`: `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`. Missing keys must not stop `pnpm dev`.

## 📁 Files

- `src/app/sign-up/page.tsx` — public screen and the signed-in redirect
- `src/app/sign-up/continue/page.tsx` — new accounts to `/start`, existing accounts to `/` or `/profile`
- `src/app/start/page.tsx` — protected empty shell for the next spec
- `src/app/_components/sign-up-form.tsx` — switch, Google and email, email fields, link to `/login`
- `src/app/_components/auth-provider-marks.tsx` — Google mark
- `src/app/_components/login-form.tsx` — Google button, password after a valid email, "Create one" links to `/sign-up`
- `src/app/login/page.tsx` — `OAuthAccountNotLinked` copy
- `src/server/auth/actions.ts` — Google action, role cookie, just-signed-up cookie on email signup
- `src/server/auth/config.ts` — providers, and the `jwt` callback writes `isStore` for a new provider user
- `src/middleware.ts` — `/sign-up` is public
- `src/env.js` — two optional Google keys
- `src/components/ui/toggle.tsx`, `toggle-group.tsx`, `input.tsx`, `label.tsx`, `field.tsx`, `alert.tsx` — installed from the catalog

## ✅ Done when

- [ ] Signed out, `/sign-up` shows "Registrate." on a lilac column with a blue title. "👀 Quiero explorar Hixy" is the only green card. Choosing "🏪 Quiero vender en Hixy (tengo un negocio)" moves that card. Google and Email are shown, and "Already have an account? Sign in" opens `/login`.
- [ ] Email signup with the explorer option opens `/start` and the user row has `isStore: false`.
- [ ] Email signup with the seller option opens `/start` and the user row has `isStore: true` and one store.
- [ ] A second signup with the same email shows "An account with this email already exists. Sign in instead."
- [ ] With provider keys set, Google from `/sign-up` as a seller opens `/start` and `Account.provider` is `google`.
- [ ] That same Google user, signing in again from `/sign-up` with the explorer option, stays `isStore: true` and opens `/profile`.
- [ ] `/login` is a blue column with a lilac title. The password stays hidden until the email is a normal address. `mina@hixy.local` shows the password filled with `mina12345`.
- [x] `/login` and `/sign-up` show the Hixy mascot beside "Hixy"; sign-up still shows "Registrate."
- [ ] "No account yet? Create one" opens `/sign-up`. "Back to Hixy" opens `/`. Google and email are the only methods on both pages.
- [ ] `/login` signs in with Google, and email sign-in still opens the login callback, which defaults to `/profile`.
- [ ] A signed-out visit to `/start` opens `/login?callbackUrl=/start`.

## 🧭 Decisions

- Both new accounts open the same `/start`. The switch is already stored on `User.isStore` for the form spec to read.
- `/login` only signs in. "Create one" opens `/sign-up`. The role switch lives only on `/sign-up`, as a horizontal Toggle Group.
- Google and email are the only methods.
- On `/login`, the password waits for a well-formed email. The `/sign-up` email form shows email and password together after "Email" is pressed. The demo email is not prefilled. The check does not ask the database if that person exists.
- White stays outside the 430px column. `/login` is a blue column with a lilac title. `/sign-up` is a lilac column with a blue title. On the switch, the track is peach and only the pressed option is a green card with a black border and shadow. The resting option is plain text. Google is pink. Do not change `--main`.
- The role cookie exists because the Google redirect drops React state. `isStore` is written once, for a new user, in the `jwt` callback while `user` is still in hand.
- `hixy-just-signed-up` is what sends a new account to `/start`. An existing account never gets that cookie, so a second Google visit from `/sign-up` stays a sign-in.
- Every new account still calls `ensureOwnedStore`, including explorers, because `authenticateWithEmail` already does that. The store row exists before `/start`. The form spec can update that row.
- Provider buttons on `/login` do not set either cookie. A first-time Google user from `/login` stays `isStore: false` and follows `callbackUrl`.

## ❓ Open questions

None.

## Deltas

- `/login` and `/sign-up` headers use shared `HixyBrand` (`/hixy-logo.png` with white removed + "Hixy"). Sign-up keeps "Registrate." under the brand.

Left out of scope: the fields on `/start`, linking a Google account to an existing password user, and the colors on the feed, cart, mix, and payment screens. `/start` is an empty protected page until the next spec.
