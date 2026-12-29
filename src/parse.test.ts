import { expect, test } from "vitest";
import { parseInteger } from "./parse";

test.each([
  ["10000", 10000],
  ["１００００", 10000],
  ["10,000", 10000],
  ["１０，０００", 10000],
  ["1,234,567", 1234567],
  [" 10000 ", 10000],
  ["　１００００　", 10000],
  ["－５", -5],
  ["-0", 0],
  ["−5", -5],
])("AC4: 「%s」を数として読む", (text, value) => {
  expect(parseInteger(text).value).toBe(value);
});

test.each([
  ["1,00", "カンマ"],
  ["1,5", "カンマ"],
  ["10,,000", "カンマ"],
  ["10,000,", "カンマ"],
  ["10,000.5", "小数"],
  ["１．５", "小数"],
  ["①", "数字以外"],
  ["10²", "数字以外"],
])("AC3/AC4: 「%s」を別の金額として読まない", (text, reason) => {
  const parsed = parseInteger(text);
  expect(parsed.value).toBeUndefined();
  expect(parsed.value === undefined && parsed.problem).toContain(reason);
});
