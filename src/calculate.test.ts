import { expect, test } from "vitest";
import { calculate } from "./calculate";

const input = { total: "10000", count: "3", unit: 100, fixed: ["", "", ""] };

test("AC3: 正しい入力ならエラーなしで支払額を返す", () => {
  expect(calculate(input)).toEqual({ ok: true, total: 10000, amounts: [3200, 3400, 3400] });
});

test.each([
  ["", /空欄.*入力/],
  ["0", /1円以上/],
  ["-100", /1円以上/],
  ["100.5", /小数.*整数/],
  ["一万", /数字/],
  ["10000円", /数字/],
  ["1e4", /数字/],
  ["10000000", /9,999,999円以下/],
  ["99999999999999999999999", /9,999,999円以下/],
])("AC3: 合計「%s」は計算しない", (total, message) => {
  const result = calculate({ ...input, total });
  expect(result).toMatchObject({ ok: false, errors: { total: expect.stringMatching(message) } });
});

test("AC3: 合計の上限ちょうどは計算できる", () => {
  expect(calculate({ ...input, total: "9999999" }).ok).toBe(true);
});

test.each(["", "0", "1", "31", "-2", "2.5", "三"])("AC3: 人数「%s」は計算しない", (count) => {
  const result = calculate({ ...input, count });
  expect(result).toMatchObject({ ok: false, errors: { count: expect.stringMatching(/2〜30/) } });
});

test.each(["-1", "10.5", "千円"])("AC3: 固定額「%s」は計算しない", (text) => {
  const result = calculate({ ...input, fixed: ["", "", text] });
  expect(result).toMatchObject({ ok: false, errors: { fixed: [undefined, undefined, expect.stringMatching(/整数|数字/)] } });
});

test("AC3: 固定額の合計が会計を超えたら計算しない。ちょうどなら計算する", () => {
  expect(calculate({ ...input, fixed: ["", "6000", "4001"] })).toMatchObject({
    ok: false,
    errors: { fixedSum: expect.stringMatching(/10,001円.*10,000円.*超え.*減らす/) },
  });
  expect(calculate({ ...input, fixed: ["", "6000", "4000"] })).toMatchObject({ ok: true, amounts: [0, 6000, 4000] });
});

test("AC3: 切り上げで幹事が負になるなら、使える小さい単位を案内する", () => {
  const five = { count: "5", fixed: ["", "", "", "", ""] };
  expect(calculate({ ...five, total: "1000", unit: 500 })).toMatchObject({
    ok: false,
    errors: { unit: expect.stringMatching(/マイナス.*100円か1円/) },
  });
  // 100円単位でも負になるので、1円だけを案内する
  expect(calculate({ ...five, total: "102", unit: 500 })).toMatchObject({
    ok: false,
    errors: { unit: expect.not.stringMatching(/100円/) },
  });
});

test("AC3: 1円単位でも幹事が負になるなら、単位ではない直し方を案内する", () => {
  expect(calculate({ total: "2", count: "5", unit: 1, fixed: ["", "", "", "", ""] })).toMatchObject({
    ok: false,
    errors: { unit: expect.stringMatching(/マイナス.*合計金額か人数/) },
  });
});
