---
name: build
description: Build an approved spec end to end without supervision - implement, test, evaluate in a real browser, review, and open a pull request. Use when given a file in specs/ to implement.
argument-hint: "specs/NNN-name.md"
---
Spec: $ARGUMENTS

Take the spec to an open pull request without checking in. When something is unclear, choose the simplest reading that fits the spec and `docs/`, record it under "Defaults and assumptions" in the spec, and carry on. Stop only if you need a credential or an irreversible action, and finish everything that doesn't depend on it first.

1. **Start or resume.**
   - The spec must be `Status: approved`. If it is `built` or `partial`, continue it when its branch or pull request isn't merged yet; otherwise say it is already done and stop.
   - If the repo has no commits, commit the setup files on `main`. For a new spec, fetch, then create `feat/<spec name>` from `origin/main` (from local `main` if there is no remote), carrying uncommitted files along. Commit everything pending in `specs/`, `docs/`, `.env.example` and the setup files.
   - If the branch exists, switch to it, read the spec's Build log and `git log`, and continue at the first step that isn't done. Rounds and tries already used still count.
   - Run `node scripts/check-env.mjs`: it names missing keys without showing values.
   - Keep a `## Build log` at the end of the spec: one line per finished step, evaluator round and CI try, with open failures. Also one line for each fix that didn't work and why, and read those before trying another. Commit it each time. It is how a restarted session knows where to go on.
2. **Foundation**, for a new app only. Scaffold it with the npm scripts from CLAUDE.md, including a Playwright config that starts the app. Commit `package-lock.json`. `npm run check` and `npm run e2e` must pass on a clean CI machine without real keys: use fakes for outside services, and if the app needs a database server, add it as a service container in `.github/workflows/ci.yml`. Once the app runs, record the exact steps to build, launch, seed and drive it in `.claude/skills/verify/SKILL.md` (frontmatter: name `verify`, and a description saying it launches this app and checks a change works). Later sessions reuse it. Whenever a later change alters how the app is started, seeded or driven, update that skill in the same commit.
3. **Implement.** Take the acceptance criteria one at a time:
   - Write its automated test from the spec alone, before the code. The expected values come from the spec, never from what the code outputs.
   - Run it and see it fail because the feature is missing, not because of a typo or a missing import. If it passes before the feature exists, break the code briefly to prove the test can fail.
   - Don't batch criteria: finish one before writing the next one's test.
   - Implement until it passes. You may adjust selectors and names in the test. If an expected value was wrong, correct it from the spec and list the change in the final report. Use the running app as you go, not just the tests. Commit at each working point.
4. **Review**, once, before any evaluation, so that the evaluator sees the final code.
   - Run the code-review skill on the branch. At the same time, have one agent look only for duplication, needless complexity and wasted work in the diff.
   - If the change touches auth, user input, payments, uploads or secrets, run the security-review skill too, or review against `docs/SECURITY.md` yourself if there is no `origin` remote. Put what it found, or that it found nothing, in the Build log.
   - Fix the real bugs, each with a test that failed first. Keep a cleanup only if it makes the code easier to follow without changing behaviour.
5. **Evaluate**, at most three rounds, with nothing else changing the code meanwhile.
   - Start a round only when `npm run check` and `npm run e2e` both pass. Give a fresh `evaluator` agent the spec path and how to start the app, and wait for its verdict. Don't describe your implementation, say what you believe works, or mention limits and exceptions it should accept.
   - For every failure it reports, first add a test that reproduces it and see that test fail. Then fix the cause. A fix must not make the app silently ignore something a user does on purpose. If a failure can't be tested automatically, such as a visual one, say so in the commit message.
   - Before the next round, have one fresh agent review only the diff since the last round: bugs, security holes, side effects on other actions, and fixes that cover just the reported steps. Fix the real ones, each with a test that failed first. Do this once per round, and skip it if the fixes were only visual.
   - If three real attempts don't fix a failure, mark its test as a known failure (`test.fail` in Playwright, `test.fails` in Vitest) with the criterion's ID in the title, and carry on. The criterion stays unchecked. Never do this to a test you haven't tried to satisfy.
   - In the next round, also give the new evaluator the steps to reproduce the earlier failures and the result the spec expects, as "check these first". Nothing about the fixes.
   - A round that stops early still counts. What fails in the third round stays unchecked. Then move on.
6. **Hand over.** First reread the Build log and move lessons that will help beyond this spec to Gotchas in `CLAUDE.md`, following the rule there. Often there are none. Tick only criteria an evaluator passed and that nothing changed afterwards. Without an `origin` remote, set the status as below, commit, reply with the report and stop. Otherwise push the branch and open a pull request containing: what changed, a table of each criterion with its evidence, assumptions you made, expected values you changed, problems the evaluator noticed outside the criteria, and anything unfinished, known failures first.
7. **Get CI green**, at most three tries. Watch it with `gh pr checks <number> --watch` in the background. If it fails, read the log, fix the cause and push. If `security` flags something that is certainly not a secret, add its fingerprint to `.gitleaksignore` and say so in the pull request. A real secret must be replaced by the user, because it stays in the history.
8. **Finish.** Set the spec to `Status: built`, or `Status: partial` if any criterion is open, commit, push, and let CI pass once more. Tell the user what doesn't work, if anything, and that they can merge with `/approve <number>`. Never merge.
