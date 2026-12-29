---
name: approve
description: The user's approval to merge a pull request. Waits for CI, merges, deletes the branch, updates local main and checks main afterwards.
argument-hint: "[PR number]"
disable-model-invocation: true
---
The user approved pull request $ARGUMENTS by typing this command. A hook recorded the exact commit they approved. Do the rest:

1. Tell the user in one line which pull request this is, by number and title. Then run `node scripts/merge-approved.mjs <number>` in the background, because CI can take a while. It waits for CI, merges only the approved commit, and tidies the branches.
2. If it reports `MERGE REQUESTED`, wait a few minutes and run it again. If CI failed because of an outage or a network error, rerun the failed jobs and then the script: the approval stays valid. If it reports `NOT MERGED` because of CI or a conflict, fix the cause on the pull request's branch. For a conflict, merge `origin/main` into the branch; don't rebase, because force pushes are blocked. Run `npm run check` and `npm run e2e`, and push. The code is then different from what the user approved, so say briefly what changed and ask them to type `/approve` again. Never merge another way.
3. After `MERGED`, find the CI run for the commit it printed (`gh run list --commit <sha>`; it can take a minute to appear) and watch it with `gh run watch <id> --exit-status` in the background. If it fails, open a pull request with the fix.
4. Report in a few lines: what was merged, the state of `main`, how to open the app now (commands and address), where its data is stored, what is still needed before other people can use it, and the next spec with `Status: approved`, if there is one. Don't start it.
