import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("アプリが開く", async ({ page }) => {
  await expect(page.getByRole("heading", { name: "割り勘" })).toBeVisible();
});

const total = (page: Page) => page.getByLabel("合計金額");
const count = (page: Page) => page.getByLabel("人数");
const unit = (page: Page, yen: number) => page.getByRole("radio", { name: `${yen}円`, exact: true });
const amounts = (page: Page) => page.getByTestId("amount");

async function fill(page: Page, totalText: string, countText: string) {
  await total(page).fill(totalText);
  await count(page).fill(countText);
}

test("AC1: 入力するだけで全員の支払額が出て、単位を変えるとすぐ変わる", async ({ page }) => {
  await expect(unit(page, 100)).toBeChecked();
  await fill(page, "10000", "3");
  await expect(amounts(page)).toHaveText(["3,200円", "3,400円", "3,400円"]);
  await unit(page, 1).check();
  await expect(amounts(page)).toHaveText(["3,332円", "3,334円", "3,334円"]);
  await unit(page, 500).check();
  await expect(amounts(page)).toHaveText(["3,000円", "3,500円", "3,500円"]);
});
