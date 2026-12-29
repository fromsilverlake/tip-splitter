import type { Result } from "./calculate";
import { formatYen } from "./format";
import { defaultName } from "./name";

type Messages = readonly (string | undefined)[];

const withPerson = (errors: Messages): Messages => errors.map((error, i) => error && `${defaultName(i)}の${error}`);

function describeAmounts(amounts: readonly number[], isFixed: readonly boolean[]): string {
  const organizer = `幹事は${formatYen(amounts[0] ?? 0)}`;
  const share = amounts.find((_, i) => i > 0 && !isFixed[i]);
  if (share === undefined) return `${organizer}、ほかの人は固定額のとおりです。`;
  const others = isFixed.includes(true) ? "固定していない人" : "ほかの人";
  return `${organizer}、${others}は${formatYen(share)}です。`;
}

/** 読み上げ用の短い文。配列はどれも参加者の並び。 */
export function describe(result: Result, isFixed: readonly boolean[], nameErrors: Messages): string {
  const parts: Messages = result.ok
    ? [describeAmounts(result.amounts, isFixed)]
    : [
        result.errors.total,
        result.errors.count,
        result.errors.unit,
        result.errors.fixedSum,
        ...withPerson(result.errors.fixed),
      ];
  return [...parts, ...withPerson(nameErrors)].filter(Boolean).join("");
}
