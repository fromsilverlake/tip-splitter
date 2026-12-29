---
name: approve
description: The user's approval to merge a pull request. Waits for CI, merges, deletes the branch, updates local main and checks main afterwards.
argument-hint: "[PR number]"
disable-model-invocation: true
---
The user approved pull request $ARGUMENTS by typing this command. A hook recorded the exact commit they approved. Do the rest:

1. Run `node scripts/merge-approved.mjs` in the background, because CI can take a while. It waits for CI, merges only the approved commit, and tidies the branches.
2. If it reports `NOT MERGED` because of CI or a conflict, fix the cause on the pull request's branch. For a conflict, merge `origin/main` into the branch; don't rebase, because force pushes are blocked. Run `npm run check` and `npm run e2e`, and push. The code is then different from what the user approved, so say briefly what changed and ask them to type `/approve` again. Never merge another way.
3. After `MERGED`, find the CI run for the commit it printed (`gh run list --commit <sha>`; it can take a minute to appear) and watch it with `gh run watch <id> --exit-status` in the background. If it fails, open a pull request with the fix.
4. Report in a few lines: what was merged, the state of `main`, and the next spec with `Status: approved`, if there is one. Don't start it.
