# How work happens here

- `/spec <idea>` writes `specs/NNN-name.md`. `/build <spec>` turns it into a reviewed pull request.
- For anything bigger than a small fix, there is a spec first. The spec's acceptance criteria are the definition of done.
- Read `docs/PRODUCT.md`, `docs/DESIGN.md` and `docs/SECURITY.md` when they exist. They hold decisions the code can't show you.

# Commands

Every app in this repo exposes the same npm scripts. Create them when scaffolding, and keep them working:

- `npm run check`: typecheck, lint and unit/integration tests. Must finish without a server or browser running. A Stop hook and CI both run it.
- `npm run e2e`: Playwright tests against the real app. The Playwright config starts the server itself.
- `npm run dev`: local dev server.
- New checkout or worktree: `npm ci` first.

# Conventions

- The user reads Japanese and isn't a developer. Write what they read in plain Japanese: questions, acceptance criteria, pull requests, reports. Code, commits and skills stay in English.
- Work on a branch, never on `main`. The user approves a merge by typing `/approve <number>`. Never merge any other way.
- Report evidence, not claims: the command you ran and its output, or a screenshot.
- Fix the code, not the test. Change a test only when the spec changed, and say so in the pull request.
- Prefer the simplest thing that meets the spec. No speculative options, layers or dependencies.
- Non-secret local defaults go in `.env.development` (committed). Real secrets go in `.env.local`, which you can't read: add the name to `.env.example` and ask the user to fill it in. `node scripts/check-env.mjs` names the missing ones.

# Gotchas

- Git Bash paths like `/c/Users/...` inside Node code → Node can't resolve them → use `C:/Users/...`.
- Git Bash arguments that start with `/`, such as `claude -p "/name"` → rewritten into a Windows path → prefix the command with `MSYS_NO_PATHCONV=1`, or use PowerShell.
- `blockReadsOutsideWorkingDirectories` in the settings → asks for permission constantly, even in bypass mode → leave it out; `.claude/hooks/guard.mjs` covers the critical commands.
- Stopping a backgrounded `npx` or `npm run` in Git Bash → the server behind it keeps running → stop the process that listens on the port, by its ID.

When an approach fails, add a line here straight away: what fails → why → what works instead. Only if you confirmed the cause, it is likely to come up again, and the code doesn't show it. Keep about ten lines: merge similar ones and remove those that stop being true.
