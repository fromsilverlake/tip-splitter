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

- Work on a branch, never on `main`. The user approves a merge by typing `/approve <number>`. Never merge any other way.
- Report evidence, not claims: the command you ran and its output, or a screenshot.
- Fix the code, not the test. Change a test only when the spec changed, and say so in the pull request.
- Prefer the simplest thing that meets the spec. No speculative options, layers or dependencies.
- Non-secret local defaults go in `.env.development` (committed). Real secrets go in `.env.local`, which you can't read: add the name to `.env.example` and ask the user to fill it in. `node scripts/check-env.mjs` names the missing ones.

# Gotchas

- Keep shell commands plain: no `( … )` subshells and at most one `cd`. The folder limits can't analyse those, so they stop to ask the user.

Add a line here when the same mistake has been corrected twice. Remove lines that stop being true.
