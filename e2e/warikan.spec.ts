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

const fixed = (page: Page, person: number) => page.getByLabel(`${person}人目の固定額`);

test("AC2: 固定額を除いた残りをほかの人で分ける", async ({ page }) => {
  await fill(page, "20000", "5");
  await fixed(page, 3).fill("8000");
  await expect(amounts(page)).toHaveText(["3,000円", "3,000円", "8,000円", "3,000円", "3,000円"]);
  await fixed(page, 3).fill("0");
  await expect(amounts(page)).toHaveText(["5,000円", "5,000円", "0円", "5,000円", "5,000円"]);
  await fixed(page, 3).fill("");
  await expect(amounts(page)).toHaveText(["4,000円", "4,000円", "4,000円", "4,000円", "4,000円"]);
});

test("AC2: 幹事以外を全員固定すると幹事が残り全部を払い、幹事は固定できない", async ({ page }) => {
  await fill(page, "10000", "3");
  await expect(page.getByLabel("幹事の固定額")).toHaveCount(0);
  await fixed(page, 2).fill("3000");
  await fixed(page, 3).fill("2500");
  await expect(amounts(page)).toHaveText(["4,500円", "3,000円", "2,500円"]);
});
