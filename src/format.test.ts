import { expect, test } from "vitest";
import { formatYen } from "./format";

test("AC4: 金額に3桁ごとのカンマを付ける", () => {
  expect(formatYen(0)).toBe("0円");
  expect(formatYen(999)).toBe("999円");
  expect(formatYen(9999999)).toBe("9,999,999円");
});
