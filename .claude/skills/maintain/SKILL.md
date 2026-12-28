---
name: maintain
description: Do one focused maintenance pass on the codebase and open a pull request - flaky tests, dead code, dependencies, performance, docs, or security. Use for scheduled upkeep or when asked for a maintenance pass.
argument-hint: "[flaky | dead-code | deps | perf | docs | security]"
---
Area: $ARGUMENTS (if empty, pick the one with the most evidence of need)

Find real problems of this kind, fix the root causes, and prove the result:

- **flaky**: use CI history (`gh run list`, failed logs) and repeated local runs. Fix the race or shared state. Never add a retry, a longer timeout or a skip.
- **dead-code**: remove code, files, dependencies and flags nothing uses. Check for dynamic references first.
- **deps**: apply security fixes and minor updates. Read the changelog for anything major and give each major update its own pull request.
- **perf**: measure first, fix the largest cost, then measure again the same way. Report both numbers.
- **docs**: correct `CLAUDE.md`, `docs/` and the verify skill where they no longer match the code. Delete more than you add.
- **security**: check the code against `docs/SECURITY.md`. Prove a finding is reachable before fixing it, and add a test.

Keep the pull request small enough to review in ten minutes, and list what you left for next time. `npm run check` and `npm run e2e` must pass. If a pull request from an earlier pass on this area is still open, or nothing is worth changing, say so and open nothing.
