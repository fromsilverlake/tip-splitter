# How this setup works

You decide what to build and approve the result. Claude does everything in between.

```text
 YOU               CLAUDE, UNATTENDED                                                     YOU
/spec idea  ->  /build: branch > code + tests > review > evaluator > PR  ->  /approve
(interview)               ^                              |
                          +----- fix what failed <-------+
```

## Build something

1. **Spec.** In Claude Code, type `/spec a booking app for my barber shop`. Claude interviews you, then writes `specs/001-....md` with testable acceptance criteria. Read the criteria carefully: this is where your time matters most.
2. **Build.** Pick one:
   - In a fresh session (`/clear`), in auto or bypass mode: `/build specs/001-....md`
   - From a terminal, with nobody watching: `node scripts/autopilot.mjs specs/001-....md --budget 25`
3. **Approve.** Read the pull request's evidence table and try the app. Then type `/approve 12` (the pull request number). Claude waits for CI, merges, deletes the branch, updates your local `main` and checks it. The approval covers the pull request as it is when you type it: if the code changes afterwards, you're asked again.

**Keys.** `/spec` lists the names it needs in `.env.example`. You put the values in `.env.local`, which stays out of git. Autopilot won't start while a required key is missing. Production, CI and cloud sessions each need their own copy.

Small fixes don't need a spec. Just ask.

## When something fails

| What fails | What happens | Limit |
| :- | :- | :- |
| A test during the build | Claude fixes the code, not the expected value | None, except autopilot's budget |
| The review, before the evaluator | Each real bug gets a failing test, then the fix | Runs once |
| The evaluator | Claude turns the failure into a test, fixes it, passes every test, has another agent review just the fix, then starts a fresh evaluator that checks the old failures first | 3 rounds |
| The session itself, for example no internet | Run the same `/build` or autopilot command again. It continues from the spec's Build log | None |
| CI on the pull request | Claude fixes it before handing over to you | 3 tries |
| CI or a conflict after `/approve` | Claude fixes it and asks you to approve again | None |

When the evaluator's limit is reached, the test is kept as a known failure and the pull request still opens, marked `partial`, saying what doesn't work. You decide whether to merge it.

## What keeps it honest

| Layer | What it does | Can Claude skip it? |
| :- | :- | :- |
| `CLAUDE.md` | Commands and conventions | Yes, it's guidance |
| `evaluator` agent | Uses the running app in a browser and passes or fails each criterion. It doesn't see the conversation the code came from | It's a step in `/build` |
| Stop hook | Claude can't finish while `npm run check` fails. Lets go after three failures on unchanged code, and says so | Not in a normal run. It waits while subagents work, and CI is the backstop |
| Deny rules | Claude can't open real `.env` files or `secrets/` | A script it runs could still read them, so only use test keys |
| Command guard | Blocks a few commands outright: deleting the whole project, its git history or anything outside the project; force push, push to `main`, merging without `/approve`, deleting the repo; publishing and production deploys | Can't see inside scripts, so not airtight |
| CI and GitHub branch protection | Same checks on a clean machine before a merge, plus a scan for leaked secrets. Vulnerable dependencies show as a warning | No, once you turn protection on |

## Set up once

1. **Put the repo on GitHub** after the first commit: `gh repo create <name> --private --source . --push`
2. **Protect `main`.** On GitHub: Settings > Rules > Rulesets. Require a pull request and the `check` and `security` statuses. This is the only hard barrier between an agent and your main branch. GitHub may require a paid plan for this on private repos. Under Advanced Security, also turn on Dependabot alerts and, on a public repo, secret scanning with push protection.
3. **Trust the folder.** Run `claude` in it once and accept the trust question. Until then the evaluator's browser tools don't load.
4. **Know what bypass mode gives up.** Everything runs without asking, except what the command guard blocks and Claude Code's own question before a few dangerous deletes. That includes discarding uncommitted work, changing files outside the project and running installers from the internet. Keep a backup of your files. Autopilot runs in auto mode, where a safety classifier checks each action.

## Do more at once

- **Several features:** run `claude -w feature-name` in separate terminals. Each gets its own checkout, so run both `/spec` and `/build` inside it.
- **One change across many files:** `/batch <change>`
- **With your computer off:** use Projects or cloud sessions at claude.ai/code. Project threads load this repo's `CLAUDE.md`, skills and agents, but not its hooks or deny rules, so CI and branch protection do that job there.
- **Upkeep on a schedule:** `/schedule every Monday at 7am, use the maintain skill for flaky tests`. Other areas: `dead-code`, `deps`, `perf`, `docs`, `security`. Start with one and watch its first few runs.

## Keep it working

- Claude records approaches that failed, and what works instead, under "Gotchas" in `CLAUDE.md`, which every session reads. New lines arrive in the pull request, so check them there. If something must never happen, make it a hook or deny rule.
- After a new model comes out, run `/doctor prompt-audit` and delete what's no longer needed.
- `/usage` shows where your usage goes.

## Where the design comes from

- [Claude Code best practices](https://code.claude.com/docs/en/best-practices): interview then spec, short `CLAUDE.md`, checks Claude can run, hooks for hard rules, and the list of outdated advice
- [`/goal`](https://code.claude.com/docs/en/goal): how autopilot keeps going until the work is done
- [Anthropic: harness design for long-running apps](https://www.anthropic.com/engineering/harness-design-long-running-apps): the separate, skeptical evaluator that uses the live app, and one evaluation at the end instead of per sprint
- [Andrej Karpathy, Sequoia Ascent 2026](https://karpathy.bearblog.dev/sequoia-ascent-2026/): people own the spec and plan, and automation reaches as far as you can verify
- [Boris Cherny, creator of Claude Code, December 2026](https://x.com/bcherny/status/2135821781680509089) (read through [this write-up](https://explainx.ai/blog/boris-cherny-how-i-use-claude-code-12-tips-december-2026)): auto mode, a `verify` skill, product, design and security docs, scheduled maintenance

Left out as outdated: long `CLAUDE.md` files, teams of role-play agents (architect, frontend dev, backend dev), ALL-CAPS rules, "think harder" prompts, and custom "keep going" loops.
