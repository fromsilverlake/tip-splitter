---
name: verify
description: Launches the 割り勘 app and drives it in a real browser to check that a change works. Use to run, screenshot or verify this app.
---

1. `npm ci` in a new checkout. If Chromium is missing: `npx playwright install chromium`.
2. Launch the built app: `npm run build && npx vite preview --port 4180 --strictPort` (run it in the background), then open http://localhost:4180. For live reload use `npm run dev` (http://localhost:5173). Stop this server before `npm run e2e`: Vite allows only one preview per project, even on another port.
3. Seed: nothing to seed. The state lives in `localStorage` under the key `warikan`; delete it, or press 「最初から」, for a clean start.
4. Drive: fill 「合計金額」 and 「人数」 and pick a unit. Results appear in the participant rows without pressing anything.
5. Automated checks: `npm run check` (types, lint, unit tests) and `npm run e2e` (builds and starts the app itself).

Stop the server you started when you are done.
