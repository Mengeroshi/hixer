---
name: github-memory
description: >-
  Keeps this repo's memory on GitHub and ships with GitHub flow. Use on every
  feature, fix, or decision that should outlive the chat, including when the
  user says remember, don't forget, issue, branch, commit, merge, ready, or
  starts work they will want later. Hold the issue until its context is
  complete. Publish it only then, before the commit, and then create the
  branch, commit, and merge to main. Do that only after the user says the
  feature is ready.
---

# GitHub memory

GitHub is the memory once an issue is published. Until then the spec file is the record. Do not create or update an issue, branch, commit, or pull request while the context is still incomplete.

## Full context

The issue is publishable when the user says it is ready ("ready", "ship it", "commit", or "merge") and the thin body below is filled in. "Looks good" and "keep going" are not ready. Open questions must be empty or answered. A half-specified feature is not published.

Issue body is a pointer, not a second spec:

```markdown
## Outcome
One sentence.

## Spec
`specs/00N-slug.md`

## Done when
- [ ] …copy from the spec checklist only…

## Open questions
None.
```

Title: `feat: <verb phrase>` or `fix: <verb phrase>`.

## While the context is open

Edit locally. Do not publish the issue. Do not create a branch. Do not commit or push.

A question, a review, or a typo inside the current feature does not get its own issue. A separate bug stays in the chat until that bug has full context, then it ships on its own.

Do not run the session-start scan mid-feature.

## Ship

When the context is full, do these in order. The issue exists before the commit.

1. Update the working `specs/<nnn>-<slug>.md` with every relevant change from this feature (routes, copy, API, schema, UI decisions, Done when). Append or refresh `## Deltas` for polish that did not change the product shape. Rewrite Outcome, Flow, Screens, API, or Data only when those actually changed. The issue Spec path must point at this file. Skip this step only when there is no feature spec (tooling/skills-only work).
2. Search `gh issue list --search "<words>" --state all`. Reuse a match only if it is this same feature. Otherwise `gh issue create` with the title and the thin body above (Done when copied from the updated spec).
3. From the current `main` work, `git checkout -b <n>-<slug>`. `<slug>` is the title after the prefix, kebab-case, four words or fewer. Example: issue 12 `feat: persist session on the issue` → `12-persist-session`.
4. One commit on that branch. Include the updated spec. Subject is the issue title. Body includes `Closes #<n>`.
5. Push, then `gh pr create` with that title and a short body: 1–3 Summary bullets and `Closes #<n>`. No Test plan unless the user asks. Then `gh pr merge`.
6. Stop if the merge fails. Do not force-push or skip hooks.

After merge, that issue is the record. Do not also write a changelog or a decision doc.

## Start of a session

Only at true session start, or when continuing a feature that already has a published issue: `gh issue list --state open --limit 30`, `git status`, and `git branch --show-current`. Read an open issue only to continue that published feature. In-progress work has no issue yet. If `gh` cannot see the repo, stop and say so.
