import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("アプリが開く", async ({ page }) => {
  await expect(page.getByRole("heading", { name: "割り勘" })).toBeVisible();
});
