import { defineConfig, devices } from "@playwright/test";

const url = "http://localhost:4173";

export default defineConfig({
  testDir: "e2e",
  use: { ...devices["Desktop Chrome"], baseURL: url, actionTimeout: 5000, viewport: { width: 375, height: 812 } },
  webServer: { command: "npm run build && npx vite preview --port 4173 --strictPort", url },
});
