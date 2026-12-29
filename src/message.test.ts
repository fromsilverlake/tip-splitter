import { expect, test } from "vitest";
import { buildMessage } from "./message";

test("AC7: 合計と全員の名前と支払額を1人1行にする", () => {
  expect(buildMessage(20000, ["", "太郎", " ", "<b>花子</b>"], [3000, 8000, 4500, 4500])).toBe(
    "合計: 20,000円\n幹事: 3,000円\n太郎: 8,000円\n3人目: 4,500円\n<b>花子</b>: 4,500円",
  );
});
