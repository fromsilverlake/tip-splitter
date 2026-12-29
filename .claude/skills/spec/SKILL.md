---
name: spec
description: Turn an idea into a buildable spec with testable acceptance criteria by interviewing the user. Use when the user wants a new app or feature and no spec exists yet.
argument-hint: "[idea]"
disable-model-invocation: true
---
Idea: $ARGUMENTS

This is the one stage where the user's judgment is needed, so get everything the build will need. The build runs unattended and can't ask.

1. Read the existing code, `docs/` and `specs/` first. Don't ask what they already answer. If there is no `origin` remote, offer to set GitHub up now, as described in `WORKFLOW.md`: without it there is no pull request and `/approve` can't work. If the idea builds on work that is only in an open pull request, ask the user to approve that one first.
2. Interview the user with AskUserQuestion until you could write the spec without guessing. Cover what matters for this idea: who uses it and why, the core flows, data and who may see it, external services and credentials, what it should look and feel like, what is out of scope. Recommend an answer for each question. Skip questions with an obvious default and list those defaults in the spec instead.
3. For a new app, also ask on which devices and by whom it will be used, and whether it should be reachable from the internet. Choose the stack yourself and list it under the defaults, unless the user brings it up. The usual choice is TypeScript, Next.js, Drizzle, Vitest and Playwright, with SQLite for a single server or hosted Postgres for serverless. Check current versions and docs instead of relying on memory.
4. For a new app, write these from the interview, each under a page:
   - `docs/PRODUCT.md`: users, purpose, principles for deciding between options.
   - `docs/DESIGN.md`: visual direction, tone, layout and accessibility expectations, specific enough to judge a screenshot against.
   - `docs/SECURITY.md`: the threat model. What is worth protecting, who might attack it, trust boundaries, rules that follow.
5. Write `specs/NNN-short-name.md` (next free number) in the format below. Stay at the level of behaviour and high-level design. Wrong low-level detail in a spec spreads into the code.
6. If the spec needs keys, add each name to `.env.example` with an empty value and a comment saying where to get it, ending in `# optional` if the app works without it. Ask the user to put the values in `.env.local` themselves, never in the chat, and only test-mode keys and a separate development database: the tests and the evaluator will try to break things. Production keys go straight to the hosting service.
7. Show the user the acceptance criteria and out-of-scope list in plain words, with an example for each rule that involves numbers. Also say where data is stored, who can see it, and what will cost money. Revise until they approve. Then set `Status: approved` and tell them to start a fresh session with `/build specs/NNN-short-name.md`.

If the idea is too big for one reviewable pull request, split it into several specs in build order. The first should be a thin end-to-end slice that runs.

```markdown
# <Title>
Status: draft

## Why
## What the user can do
## Design
Data model, main components, external services. High level only.
## Acceptance criteria
- [ ] AC1: <observable behaviour, including the failure and empty cases>. Verify: <test, command or browser steps>
## Out of scope
## Defaults and assumptions
## Needed from the user
Credentials, accounts, assets, and any secrets CI or production will need. "None" if none.
```
