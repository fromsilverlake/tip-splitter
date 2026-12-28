---
name: build
description: Build an approved spec end to end without supervision - implement, test, evaluate in a real browser, review, and open a pull request. Use when given a file in specs/ to implement.
argument-hint: "specs/NNN-name.md"
---
Spec: $ARGUMENTS

Take the spec to an open pull request without checking in. When something is unclear, choose the simplest reading that fits the spec and `docs/`, record it under "Defaults and assumptions" in the spec, and carry on. Stop only if you need a credential or an irreversible action, and finish everything that doesn't depend on it first.

1. **Start.** If the spec isn't `Status: approved`, stop and say so. If the repo has no commits, commit the existing setup files on `main`. Create a branch `feat/<spec name>` unless you are already on a branch for this spec. If that branch has work on it, read its git log and the spec's checkboxes and continue from there. Run `node scripts/check-env.mjs`: it names missing keys without showing values.
2. **Foundation**, for a new app only. Scaffold it with the npm scripts from CLAUDE.md, including a Playwright config that starts the app. Commit `package-lock.json`. Once it runs, record the exact steps to build, launch, seed and drive it in `.claude/skills/verify/SKILL.md` (frontmatter: name `verify`, and a description saying it launches this app and checks a change works). Later sessions reuse it.
3. **Implement.** Work through the acceptance criteria. Each gets an automated test that would fail without the feature. Use the running app as you go, not just the tests. Commit at each working point.
4. **Simplify.** Run the simplify skill on the branch. Keep a cleanup only if it makes the code easier to follow without changing behaviour.
5. **Evaluate.** Run `npm run check` and `npm run e2e`. When both pass, give the `evaluator` agent the spec path and how to start the app, and wait for its verdict. Don't describe your implementation or tell it what you believe works. Fix every FAIL and send it back to a fresh evaluator. If a criterion still fails after three rounds, leave it unchecked and explain why in the pull request.
6. **Review.** Run the code-review skill on the branch and fix the real bugs it finds. If the change touches auth, user input, payments, uploads or secrets, run the security-review skill too, or review against `docs/SECURITY.md` yourself if there is no `origin` remote. Rerun `npm run check` and `npm run e2e` after fixes. If the fixes changed behaviour, get a verdict from a fresh evaluator on the final code.
7. **Hand over.** Tick only criteria the evaluator passed, and set the spec to `Status: built`, or `Status: partial` if any are open. Commit. If there is an `origin` remote, push the branch and open a pull request containing: what changed, a table of each criterion with its evidence, assumptions you made, and anything unfinished. If there is no remote, give that report as your reply instead. Never merge. End by telling the user they can merge with `/approve <number>`.
