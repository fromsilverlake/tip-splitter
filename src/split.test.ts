import { expect, test } from "vitest";
import { split } from "./split";

const sum = (amounts: number[]) => amounts.reduce((a, b) => a + b, 0);
const free = (people: number) => Array<null>(people).fill(null);

test.each([
  [1, [3332, 3334, 3334]],
  [100, [3200, 3400, 3400]],
  [500, [3000, 3500, 3500]],
])("AC1: 10,000円を3人、%d円単位", (unit, expected) => {
  expect(split(10000, free(3), unit)).toEqual(expected);
});

test("AC1: 合計は会計と必ず一致し、幹事以外は単位の倍数で同額", () => {
  for (const unit of [1, 100, 500]) {
    for (let people = 2; people <= 30; people++) {
      for (const total of [1, 999, 10000, 33333, 123457, 9999999]) {
        const amounts = split(total, free(people), unit);
        const [organizer, ...others] = amounts;
        expect(amounts).toHaveLength(people);
        expect(sum(amounts)).toBe(total);
        expect(new Set(others).size).toBe(1);
        expect((others[0] ?? NaN) % unit).toBe(0);
        expect(organizer).toBeLessThanOrEqual(others[0] ?? NaN);
      }
    }
  }
});

test.each([
  ["1人を固定", 20000, [null, 8000, null, null, null], [3000, 8000, 3000, 3000, 3000]],
  ["幹事以外を全員固定", 10000, [null, 3000, 2500], [4500, 3000, 2500]],
  ["0円で固定", 10000, [null, 0, null], [5000, 0, 5000]],
  ["固定額は単位に合わせない", 10000, [null, 1234, null], [4366, 1234, 4400]],
])("AC2: %s", (_name, total, fixed, expected) => {
  expect(split(total, fixed, 100)).toEqual(expected);
});
