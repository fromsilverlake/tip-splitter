# How this setup works

You decide what to build and approve the result. Claude does everything in between.

```text
 YOU               CLAUDE, UNATTENDED                                                     YOU
/spec idea  ->  /build: branch > code + tests > simplify > evaluator > review > PR  ->  /approve
(interview)               ^                                     |
                          +---------- fix what failed <---------+
```

## Build something

1. **Spec.** In Claude Code, type `/spec a booking app for my barber shop`. Claude interviews you, then writes `specs/001-....md` with testable acceptance criteria. Read the criteria carefully: this is where your time matters most.
2. **Build.** Pick one:
   - In a fresh session (`/clear`), in auto mode: `/build specs/001-....md`
   - From a terminal, with nobody watching: `node scripts/autopilot.mjs specs/001-....md --budget 25`
3. **Approve.** Read the pull request's evidence table and try the app. Then type `/approve 12` (the pull request number). Claude waits for CI, merges, deletes the branch, updates your local `main` and checks it. The approval covers only the commit you saw: if the code changes afterwards, you're asked again.

**Keys.** `/spec` lists the names it needs in `.env.example`. You put the values in `.env.local`, which stays out of git. Autopilot won't start while a required key is missing. Production, CI and cloud sessions each need their own copy.

Small fixes don't need a spec. Just ask.

## What keeps it honest

| Layer | What it does | Can Claude skip it? |
| :- | :- | :- |
| `CLAUDE.md` | Commands and conventions | Yes, it's guidance |
| `evaluator` agent | Uses the running app in a browser and passes or fails each criterion. It never sees how the code was written | It's a step in `/build` |
| Stop hook | Claude can't finish while `npm run check` fails. Lets go after three failures on unchanged code, and says so | No |
| Deny rules | No reading real `.env` files. Blocks the usual forms of force push, push to `main` and PR merge | Matches command text, so not airtight |
| Folder limits | Claude's file tools can't read or write outside this project, in any permission mode. A complex shell command may ask first | Shell writes aren't covered |
| Command guard | Blocks deleting outside the project, discarding uncommitted work, running code from the internet, and production deploys | Reads command text, so not airtight |
| CI and GitHub branch protection | Same checks on a clean machine before a merge, plus a scan for leaked secrets and vulnerable dependencies | No, once you turn protection on |

## Set up once

1. **Put the repo on GitHub** after the first commit: `gh repo create <name> --private --source . --push`
2. **Protect `main`.** On GitHub: Settings > Rules > Rulesets. Require a pull request and the `check` and `security` statuses. This is the only hard barrier between an agent and your main branch. GitHub may require a paid plan for this on private repos.
3. **Know what bypass mode gives up.** The deny rules, folder limits and command guard still work in it, but the safety classifier doesn't, and `/ship` can't watch pull requests. Autopilot always runs in auto mode. Keep a backup of your files, and only use test keys in `.env.local`.

## Do more at once

- **Several features:** run `claude -w feature-name` in separate terminals. Each gets its own checkout.
- **One change across many files:** `/batch <change>`
- **With your computer off:** use Projects or cloud sessions at claude.ai/code. Project threads load this repo's `CLAUDE.md`, skills and agents, but not its hooks or deny rules, so CI and branch protection do that job there.
- **Upkeep on a schedule:** `/schedule every Monday at 7am, use the maintain skill for flaky tests`. Other areas: `dead-code`, `deps`, `perf`, `docs`, `security`. Start with one and watch its first few runs.

## Keep it working

- When Claude makes the same mistake twice, add a line to "Gotchas" in `CLAUDE.md`. If it must never happen, make it a hook or deny rule.
- After a new model comes out, run `/doctor prompt-audit` and delete what's no longer needed.
- `/usage` shows where your usage goes.

## Where the design comes from

- [Claude Code best practices](https://code.claude.com/docs/en/best-practices): interview then spec, short `CLAUDE.md`, checks Claude can run, hooks for hard rules, and the list of outdated advice
- [`/goal`](https://code.claude.com/docs/en/goal): how autopilot keeps going until the work is done
- [Anthropic: harness design for long-running apps](https://www.anthropic.com/engineering/harness-design-long-running-apps): the separate, skeptical evaluator that uses the live app, and one evaluation at the end instead of per sprint
- [Andrej Karpathy, Sequoia Ascent 2026](https://karpathy.bearblog.dev/sequoia-ascent-2026/): people own the spec and plan, and automation reaches as far as you can verify
- [Boris Cherny, creator of Claude Code, December 2026](https://x.com/bcherny/status/2135821781680509089) (read through [this write-up](https://explainx.ai/blog/boris-cherny-how-i-use-claude-code-12-tips-december-2026)): auto mode, a `verify` skill, product, design and security docs, scheduled maintenance

Left out as outdated: long `CLAUDE.md` files, teams of role-play agents (architect, frontend dev, backend dev), ALL-CAPS rules, "think harder" prompts, and custom "keep going" loops.
