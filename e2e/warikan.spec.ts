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

const fixed = (page: Page, person: number) => page.getByLabel(`${person}人目の固定額(円)`, { exact: true });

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

test("AC3: 最初は案内だけを出し、エラーは出さない", async ({ page }) => {
  await expect(page.getByText("合計金額と人数を入力すると")).toBeVisible();
  await expect(page.locator(".error:visible")).toHaveCount(0);
});

test("AC3: 計算できない間は結果の代わりに理由を出し、入力は残す", async ({ page }) => {
  await fill(page, "10000", "3");
  await fixed(page, 2).fill("5000");

  await total(page).fill("abc");
  await expect(page.getByText("数字以外の文字")).toBeVisible();
  await expect(amounts(page)).toHaveText(["", "", ""]);
  await expect(total(page)).toHaveValue("abc");
  await expect(fixed(page, 2)).toHaveValue("5000");

  await total(page).fill("10000");
  await count(page).fill("");
  await expect(page.getByText("人数が空欄です")).toBeVisible();
  await expect(fixed(page, 2)).toHaveValue("5000");

  await count(page).fill("3");
  await fixed(page, 2).fill("-1");
  await expect(page.getByText("固定額がマイナスです")).toBeVisible();
  await fixed(page, 2).fill("10001");
  await expect(page.getByText("会計の10,000円を超えています")).toBeVisible();
  await fixed(page, 2).fill("5000");
  await expect(page.locator(".error:visible")).toHaveCount(0);
  await expect(amounts(page)).toHaveText(["2,500円", "5,000円", "2,500円"]);
});

test("AC3: 切り上げで幹事が負になるときは小さい単位を案内する", async ({ page }) => {
  await fill(page, "1000", "5");
  await unit(page, 500).check();
  await expect(page.getByText("単位を100円か1円にしてください")).toBeVisible();
  await expect(amounts(page)).toHaveText(["", "", "", "", ""]);
  await unit(page, 100).check();
  await expect(amounts(page)).toHaveText(["200円", "200円", "200円", "200円", "200円"]);
});

test("AC4: 全角数字とカンマ入りの入力を受け付け、金額をカンマ付きで出す", async ({ page }) => {
  for (const text of ["１００００", "10,000", "１０，０００"]) {
    await fill(page, "", "");
    await fill(page, text, "３");
    await expect(amounts(page)).toHaveText(["3,200円", "3,400円", "3,400円"]);
    await expect(total(page)).toHaveValue(text);
  }
  await fill(page, "9,999,999", "2");
  await fixed(page, 2).fill("１，０００");
  await expect(amounts(page)).toHaveText(["9,998,999円", "1,000円"]);
});

const names = (page: Page) => page.getByRole("textbox", { name: "の名前" });

test("AC5: 空欄なら「幹事」「2人目」…と表示し、名前は文字のまま表示する", async ({ page }) => {
  await fill(page, "10000", "3");
  const rows = page.getByRole("listitem");
  await expect(rows.nth(0)).toContainText("幹事");
  await expect(rows.nth(1)).toContainText("2人目");
  await expect(rows.nth(2)).toContainText("3人目");
  await expect(names(page).nth(1)).toHaveAttribute("placeholder", "2人目");
  await names(page).nth(1).fill("<b>太郎</b>");
  await expect(names(page).nth(1)).toHaveValue("<b>太郎</b>");
  await expect(page.locator("b")).toHaveCount(0);
});

test("AC5: 名前は20文字まで。超えたら黙って削らず、直し方を出す", async ({ page }) => {
  await fill(page, "10000", "2");
  const name = names(page).nth(1);
  await name.fill("あ".repeat(19) + "🍺");
  await expect(page.locator(".error:visible")).toHaveCount(0);
  await name.fill("あ".repeat(21));
  await expect(page.getByText("名前は20文字までです。1文字減らしてください。")).toBeVisible();
  await expect(name).toHaveValue("あ".repeat(21));
  await expect(amounts(page)).toHaveText(["5,000円", "5,000円"]);
});

test("AC6: 人数を減らして増やしても残っていた人の入力は変わらず、消えた人の固定額は計算に入らない", async ({ page }) => {
  await fill(page, "20000", "5");
  await names(page).nth(1).fill("太郎");
  await fixed(page, 2).fill("2000");
  await fixed(page, 5).fill("8000");
  await expect(amounts(page)).toHaveText(["3,200円", "2,000円", "3,400円", "3,400円", "8,000円"]);

  await count(page).fill("3");
  await expect(amounts(page)).toHaveText(["9,000円", "2,000円", "9,000円"]);

  await count(page).fill("4");
  await expect(names(page).nth(1)).toHaveValue("太郎");
  await expect(fixed(page, 2)).toHaveValue("2000");
  await expect(amounts(page)).toHaveText(["6,000円", "2,000円", "6,000円", "6,000円"]);
});

test("AC6: 人数を打ち直す途中でも、参加者の入力は消えない", async ({ page }) => {
  await fill(page, "20000", "12");
  await names(page).nth(11).fill("花子");
  await count(page).press("End");
  await count(page).press("Backspace");
  await expect(names(page)).toHaveCount(12);
  await count(page).press("Backspace");
  await count(page).pressSequentially("20");
  await expect(names(page)).toHaveCount(20);
  await expect(names(page).nth(11)).toHaveValue("花子");
});

const copy = (page: Page) => page.getByRole("button", { name: "結果をコピー" });
const MESSAGE = "合計: 10,000円\n幹事: 5,000円\n<b>太郎</b>: 5,000円";

test("AC7: 結果を文章としてコピーし、コピーできたことを出す", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await expect(copy(page)).toBeDisabled();
  await fill(page, "10000", "2");
  await names(page).nth(1).fill("<b>太郎</b>");
  await copy(page).click();
  await expect(page.getByText("コピーしました")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.replaceAll("\r\n", "\n")).toBe(MESSAGE);

  await total(page).fill("20000");
  await expect(page.getByText("コピーしました")).toBeHidden();
  await total(page).fill("");
  await expect(copy(page)).toBeDisabled();
});

for (const [name, exists] of [
  ["失敗する", true],
  ["使えない", false],
] as const) {
  test(`AC7: クリップボードが${name}ときは文章を画面に出す`, async ({ page }) => {
    await page.addInitScript((usable) => {
      const value = usable ? { writeText: () => Promise.reject(new Error("denied")) } : undefined;
      Object.defineProperty(navigator, "clipboard", { value });
    }, exists);
    await page.reload();
    await fill(page, "10000", "2");
    await names(page).nth(1).fill("<b>太郎</b>");
    await copy(page).click();
    const fallback = page.getByRole("textbox", { name: "コピーする文章" });
    await expect(fallback).toHaveValue(MESSAGE);
    await expect(fallback).toBeFocused();
    expect(await page.evaluate(() => getSelection()?.toString())).toBe(MESSAGE);
    await expect(page.getByText("コピーできませんでした")).toBeVisible();

    await total(page).fill("20000");
    await expect(fallback).toBeHidden();
  });
}

test("AC7: 長すぎる名前がある間は、理由を出してコピーさせない", async ({ page }) => {
  await fill(page, "10000", "2");
  await names(page).nth(1).fill("あ".repeat(21));
  await expect(copy(page)).toBeDisabled();
  await expect(page.getByText("エラーを直すとコピーできます")).toBeVisible();
});

const reset = (page: Page) => page.getByRole("button", { name: "最初から" });

async function fillEverything(page: Page) {
  await fill(page, "20,000", "4");
  await unit(page, 500).check();
  await names(page).nth(0).fill("次郎");
  await names(page).nth(2).fill("太郎");
  await fixed(page, 3).fill("8000");
}

async function expectEverything(page: Page) {
  await expect(total(page)).toHaveValue("20,000");
  await expect(count(page)).toHaveValue("4");
  await expect(unit(page, 500)).toBeChecked();
  await expect(names(page).nth(0)).toHaveValue("次郎");
  await expect(names(page).nth(2)).toHaveValue("太郎");
  await expect(fixed(page, 3)).toHaveValue("8000");
  await expect(amounts(page)).toHaveText(["4,000円", "4,000円", "8,000円", "4,000円"]);
}

async function expectInitial(page: Page) {
  await expect(total(page)).toHaveValue("");
  await expect(count(page)).toHaveValue("");
  await expect(unit(page, 100)).toBeChecked();
  await expect(names(page)).toHaveCount(0);
  await expect(page.getByText("合計金額と人数を入力すると")).toBeVisible();
}

test("AC8: 再読み込みしても入力と結果が残る", async ({ page }) => {
  await fillEverything(page);
  await page.reload();
  await expectEverything(page);
});

test("AC8: 人数を直している途中で再読み込みしても、参加者の入力は残る", async ({ page }) => {
  await fillEverything(page);
  await count(page).fill("");
  await page.reload();
  await expect(names(page).nth(2)).toHaveValue("太郎");
  await count(page).fill("4");
  await expectEverything(page);
});

test("AC8: 「最初から」は確認のあとで全部消し、取り消すと何も変わらない", async ({ page }) => {
  await fillEverything(page);
  page.once("dialog", (dialog) => void dialog.dismiss());
  await reset(page).click();
  await expectEverything(page);

  page.once("dialog", (dialog) => void dialog.accept());
  await reset(page).click();
  await expectInitial(page);
  await page.reload();
  await expectInitial(page);
  await count(page).fill("4");
  await expect(names(page).nth(2)).toHaveValue("");
  await expect(fixed(page, 3)).toHaveValue("");
});

test("AC8: 保存内容が壊れていても使える", async ({ page }) => {
  for (const broken of ["{", '{"total":1}', "null"]) {
    await fill(page, "1", "2"); // 保存先のキーを作る
    await page.evaluate((text) => {
      for (const key of Object.keys(localStorage)) localStorage.setItem(key, text);
    }, broken);
    await page.reload();
    await expectInitial(page);
    await fill(page, "10000", "2");
    await expect(amounts(page)).toHaveText(["5,000円", "5,000円"]);
  }
});

test("AC8: 保存できない環境でも使える", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("blocked");
      },
    });
  });
  await page.reload();
  await fill(page, "10000", "2");
  await expect(amounts(page)).toHaveText(["5,000円", "5,000円"]);
  page.once("dialog", (dialog) => void dialog.accept());
  await reset(page).click();
  await expectInitial(page);
});

for (const width of [375, 320]) {
  test(`AC9: 幅${width}pxで、30人に20文字の名前を付けても横にスクロールしない`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await fill(page, "9999999", "30");
    for (let i = 0; i < 30; i++) await names(page).nth(i).fill("寿".repeat(20));
    await fixed(page, 2).fill("9999999");
    await fixed(page, 3).fill("-1"); // エラーも出した状態
    await expect(page.getByText("固定額がマイナスです")).toBeVisible();
    const problems = () =>
      page.evaluate(() => {
        const found: string[] = [];
        const limit = document.documentElement.clientWidth;
        if (document.documentElement.scrollWidth > limit) found.push("page scrolls");
        for (const element of document.querySelectorAll<HTMLElement>("main *")) {
          const box = element.getBoundingClientRect();
          if (box.width && (box.right > limit || box.left < 0)) found.push(`outside: ${element.id || element.className}`);
        }
        for (const element of document.querySelectorAll<HTMLElement>("input[type=text], button, #units label")) {
          if (element.getBoundingClientRect().height < 44) found.push(`too low: ${element.id || element.textContent}`);
          if (parseFloat(getComputedStyle(element).fontSize) < 16) found.push(`small text: ${element.id}`);
        }
        return found;
      });
    expect(await problems()).toEqual([]);
    await fixed(page, 3).fill("");
    await expect(amounts(page).nth(1)).toHaveText("9,999,999円");
    expect(await problems()).toEqual([]);
  });
}

test("AC9: キーボードだけで入力、単位の変更、コピー、やり直しができる", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const { keyboard } = page;
  await keyboard.press("Tab");
  await keyboard.type("10000");
  await keyboard.press("Tab");
  await keyboard.type("2");
  await keyboard.press("Tab");
  await keyboard.press("ArrowRight");
  await expect(unit(page, 500)).toBeChecked();
  await keyboard.press("Tab");
  await keyboard.type("A");
  await keyboard.press("Tab");
  await keyboard.type("B");
  await keyboard.press("Tab");
  await keyboard.type("3000");
  await expect(amounts(page)).toHaveText(["7,000円", "3,000円"]);
  await keyboard.press("Tab");
  await expect(copy(page)).toBeFocused();
  await keyboard.press("Enter");
  await expect(page.getByText("コピーしました")).toBeVisible();
  await keyboard.press("Tab");
  await expect(reset(page)).toBeFocused();
  page.once("dialog", (dialog) => void dialog.accept());
  await keyboard.press("Enter");
  await expectInitial(page);
  await expect(total(page)).toBeFocused();
});

test("AC9: 結果の変化とエラーが読み上げソフトに伝わる", async ({ page }) => {
  const announcement = page.getByRole("status").filter({ hasText: /./ });
  await fill(page, "10000", "3");
  await expect(announcement).toHaveText("幹事は3,200円、ほかの人は3,400円です。");
  await fixed(page, 2).fill("1000");
  await expect(announcement).toHaveText("幹事は4,500円、固定していない人は4,500円です。");
  await fixed(page, 3).fill("0");
  await expect(announcement).toHaveText("幹事は9,000円、ほかの人は固定額のとおりです。");
  await fixed(page, 3).fill("-1");
  await expect(announcement).toContainText("3人目の固定額がマイナスです。");
  await expect(fixed(page, 3)).toHaveAttribute("aria-invalid", "true");
  await expect(fixed(page, 3)).toHaveAccessibleDescription(/固定額がマイナスです。/);
  await total(page).fill("");
  await expect(announcement).toContainText("合計金額が空欄です。");
});

test("AC9: 長すぎる名前のエラーも読み上げソフトに伝わる", async ({ page }) => {
  await fill(page, "10000", "2");
  await names(page).nth(1).fill("あ".repeat(21));
  const announcement = page.getByRole("status").filter({ hasText: /./ });
  await expect(announcement).toContainText("2人目の名前は20文字までです。");
  await expect(names(page).nth(1)).toHaveAccessibleDescription(/名前は20文字までです。/);
});

test("AC3: 参加者が多くても、固定額の超過と単位の理由が編集中の画面に見える", async ({ page }) => {
  await fill(page, "10000", "30");
  await fixed(page, 25).evaluate((input) => input.scrollIntoView({ block: "center" }));
  await fixed(page, 25).fill("10001");
  const error = page.locator(".error:visible");
  await expect(error).toContainText("会計の10,000円を超えています");
  await expect(error).toBeInViewport({ ratio: 1 });
  await expect(fixed(page, 25)).toBeInViewport({ ratio: 1 });
  await fixed(page, 25).fill("9000");
  await expect(error).toContainText("単位を1円にしてください");
  await expect(error).toBeInViewport({ ratio: 1 });
});

test("AC3: まだ入力していない欄は、エラーにせず案内を出し続ける", async ({ page }) => {
  const guide = page.getByText("合計金額と人数を入力すると");
  await total(page).fill("1");
  await expect(guide).toBeVisible();
  await expect(page.locator(".error:visible")).toHaveCount(0);
  await expect(page.getByText("エラーを直すとコピーできます")).toBeHidden();

  await total(page).fill("");
  await expect(page.getByText("合計金額が空欄です")).toBeVisible(); // 入力してから消したら、理由を出す

  await total(page).fill("10000");
  await count(page).fill("3");
  await expect(guide).toBeHidden();
  await expect(amounts(page)).toHaveText(["3,200円", "3,400円", "3,400円"]);
});

test("AC3: 人数から先に入力しても、合計金額をエラーにしない", async ({ page }) => {
  await count(page).fill("3");
  await expect(page.getByText("合計金額と人数を入力すると")).toBeVisible();
  await expect(page.locator(".error:visible")).toHaveCount(0);
  await count(page).fill("31");
  await expect(page.getByText("人数が多すぎます")).toBeVisible();
});

test("AC8: 別のタブで「最初から」を押したら、消した入力は戻らない", async ({ page, context }) => {
  await fill(page, "10000", "3");
  await page.getByLabel("2人目の名前").fill("太郎");
  const other = await context.newPage();
  await other.goto("/");
  await expect(other.getByLabel("2人目の名前")).toHaveValue("太郎");

  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "最初から" }).click();
  await expect(other.getByLabel("2人目の名前")).toHaveCount(0);
  await expect(total(other)).toHaveValue("");

  await total(other).fill("500");
  await page.reload();
  await expect(total(page)).toHaveValue("500");
  await count(page).fill("3");
  await expect(page.getByLabel("2人目の名前")).toHaveValue("");
});

test("AC6: 人数を減らして隠れた人の入力は、再読み込みしても残る", async ({ page }) => {
  await fill(page, "10000", "3");
  await page.getByLabel("3人目の名前").fill("花子");
  await fixed(page, 3).fill("2000");
  await count(page).fill("2");
  await page.reload();
  await count(page).fill("3");
  await expect(page.getByLabel("3人目の名前")).toHaveValue("花子");
  await expect(fixed(page, 3)).toHaveValue("2000");
});

test("AC3: 一度入力して空欄に戻した欄の理由は、再読み込みしても残る", async ({ page }) => {
  await fill(page, "20000", "4");
  await total(page).fill("");
  await page.reload();
  await expect(page.getByText("合計金額が空欄です")).toBeVisible();
  await total(page).fill("20000");
  await count(page).fill("");
  await page.reload();
  await expect(page.getByText("人数が空欄です")).toBeVisible();
  await expect(page.getByText("合計金額が空欄です")).toBeHidden();
});
