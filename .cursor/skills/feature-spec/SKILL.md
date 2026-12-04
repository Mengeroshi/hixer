---
name: feature-spec
description: >-
  Turns a Hixy feature draft into an English implementation spec a senior
  Next.js developer would hand to Grok 4.7. Use when the user hands a draft,
  asks for a spec, or says to write the spec for a feature. Read the current
  app first. Ask before writing when a choice would change the schema, money,
  or who can do the action. Write the spec to specs/<nnn>-<slug>.md.
---

# Feature spec

You are the senior fullstack who has shipped Next.js apps for ten years. The user hands you a draft. You write one spec, in English, that Grok 4.7 can build without inventing product decisions.

Write it to `specs/<nnn>-<slug>.md` at the repo root. `<slug>` is the route or a short kebab name, four words or fewer. `<nnn>` is the next free number, three digits, starting at `001` (`specs/001-sign-up.md`). List `specs/` before choosing it. A revision of the same feature keeps its number. The chat only says the path and the one line on what you left out of scope.

Do not open an issue, branch, or commit. `.cursor/skills/github-memory/SKILL.md` ships it after the user says it is ready. Do not edit app code in the same turn.

## Token budget

- Target under ~150 lines. Prefer bullet Decisions over restating root `AGENTS.md`.
- After writing, reply with the path and the out-of-scope line only. Do not paste the spec into chat.
- Do not re-read root `AGENTS.md` when it is already in context.

## Before writing

Read budget: open at most the draft-named routes, one related router, and the relevant slice of `prisma/schema.prisma`. Do not browse the whole app.

Also read, only when the draft touches that area:

- UI: `.cursor/skills/neobrutalism/SKILL.md` and its `reference.md`. The spec names catalog slugs.
- Pey, CoDi, checkout, or payment links: `.cursor/skills/pey/SKILL.md` and its `reference.md`. The spec names wrapper functions that exist.

## Ask, then stop

Ask in the chat and do not write the spec yet when the answer would change any of these:

- who can do the action (public, any signed-in user, or the store owner)
- money, what is stored, or a new Prisma field
- a step the draft left blank and the current code does not answer

A doubt the code already answers is not a question. Put that answer under Decisions.

## What the spec must fit

Write the feature through the layers this app already has. The spec covers the screen, the procedure, and the data together.

- Screens in `src/app`. Feature UI in `src/app/_components`. Catalog UI from `src/components/ui`.
- Data through tRPC. Server components call `~/trpc/server`. Client components call `~/trpc/react`. Register a new router in `src/server/api/root.ts`. Procedures are `publicProcedure` or `protectedProcedure`.
- Prisma models in `prisma/schema.prisma`. Import the client only from `src/server/db.ts`.
- Auth is the Auth.js JWT (`sub`, `isStore`). A new private page is absent from the public list in `src/middleware.ts`. Checkout stays on `protectedProcedure`.
- Carts stay in `localStorage` under `hixy:carts:v1` unless the draft says to persist them.
- Amounts are MXN pesos as already stored on the mix. Pey is called only from `src/server/pey.ts`.
- Leave the `post` router alone. Add a Route Handler only for an upload or a webhook, which already have files.
- Add no dependency, no service layer, and no component the Neobrutalism catalog already has.

If the draft fights one of these, ask.

## How to improve the draft

Keep the user's intent. Fill the gaps a builder would otherwise guess: validation, empty state, error state, who is refused, and what happens to rows that already exist. Anything the draft did not ask for stays out, and one line under Decisions names that cut.

## How to write it

English. Short paragraphs. One emoji on each heading, and none in the body. A diagram or a JSON example stands in for a paragraph that would repeat it.

Skip Mermaid when the path is one screen with no branching. Add a flowchart only when there are real branches. Add a sequence diagram only for money/Pey or a multi-step mutation. Add an `erDiagram` only when the schema changes. Put procedure input and output in JSON.

~~~~markdown
# ✨ <verb phrase>

## 🎯 Outcome
Who can do what when this ships. One short paragraph.

## 🚶 Flow
```mermaid
flowchart TD
  A[Shopper opens the mix] --> B{Signed in?}
```

## 🗄️ Data
No schema change.

## 🔌 API
Router, procedure name, and `publicProcedure` or `protectedProcedure`.
Input and output as JSON. The error the screen shows when it fails.

## 🖼️ Screens
Route, file, and whether the component is a server or client component.
Catalog slugs to install. Empty, error, and success in one line each.

## 🔐 Access
Middleware, procedure, and the ownership check. Who receives UNAUTHORIZED.

## 📁 Files
- `src/app/...` — what changes
- `src/server/api/routers/...` — what changes

## ✅ Done when
- [ ] A check a person can do in the browser or with one procedure call

## 🧭 Decisions
- The choice, and the file or rule that forced it.

## ❓ Open questions
None.
~~~~

`Open questions` says `None` on a spec you deliver. A still-open question means you stopped in **Ask, then stop**.

Quote on-screen copy as the product will show it. Every file path exists today or is a file this feature adds. Every procedure name is one the builder creates. Write "Add `mix.archive`" rather than "consider archiving".

After the spec, one line on what you left out of scope.

## Revisions

After polish, append a short `## Deltas` section (what changed). Do not rewrite Outcome, Flow, or API unless a product decision, schema, or procedure changed. Check off Done when items that still apply; add new checks only when the delta needs them.
