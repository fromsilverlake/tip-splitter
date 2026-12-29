import { formatYen } from "./format";
import { parseInteger } from "./parse";
import { split } from "./split";

export const MAX_TOTAL = 9_999_999;
export const MAX_PEOPLE = 30;
export const UNITS: readonly number[] = [1, 100, 500];

export interface Input {
  total: string;
  count: string;
  unit: number;
  /** 表示中の参加者の固定額。人数が正しければ、その人数分ある。1人目(幹事)は使わない。 */
  fixed: readonly string[];
}

export interface Errors {
  total?: string;
  count?: string;
  fixed: (string | undefined)[];
  fixedSum?: string;
  unit?: string;
}

export type Result = { ok: true; total: number; amounts: number[] } | { ok: false; errors: Errors };

/** 正しい整数ならその値、そうでなければ理由と直し方を返す。 */
function readNumber(text: string, name: string, min: number, max: number, howToFix: string, tooMuch = "大きすぎます"): number | string {
  const parsed = parseInteger(text);
  const value = parsed.value;
  if (value === undefined) return `${name}${parsed.problem}${howToFix}`;
  if (value < 0) return `${name}がマイナスです。${howToFix}`;
  if (value < min) return `${name}が少なすぎます。${howToFix}`;
  if (value > max) return `${name}が${tooMuch}。${howToFix}`;
  return value;
}

const readTotal = (text: string) =>
  readNumber(text, "合計金額", 1, MAX_TOTAL, `1円以上、${formatYen(MAX_TOTAL)}以下の整数で入力してください。`);

export const readCount = (text: string) =>
  readNumber(text, "人数", 2, MAX_PEOPLE, `2〜${MAX_PEOPLE}の整数で入力してください。`, "多すぎます");

const readFixed = (text: string) =>
  text.trim() === ""
    ? null
    : readNumber(text, "固定額", 0, MAX_TOTAL, `0円以上、${formatYen(MAX_TOTAL)}以下の整数で入力するか、空欄にしてください。`);

export function calculate({ total: totalText, count: countText, unit, fixed: fixedTexts }: Input): Result {
  const total = readTotal(totalText);
  const count = readCount(countText);
  const fixed = fixedTexts.map((text, i) => (i === 0 ? null : readFixed(text)));

  const errors: Errors = { fixed: fixed.map((value) => (typeof value === "string" ? value : undefined)) };
  if (typeof total === "string") errors.total = total;
  if (typeof count === "string") errors.count = count;
  const amountsFixed = fixed.filter((value) => typeof value !== "string");
  if (typeof total === "string" || typeof count === "string" || amountsFixed.length < fixed.length) {
    return { ok: false, errors };
  }

  const fixedSum = amountsFixed.reduce<number>((sum, yen) => sum + (yen ?? 0), 0);
  if (fixedSum > total) {
    errors.fixedSum = `固定額の合計${formatYen(fixedSum)}が、会計の${formatYen(total)}を超えています。固定額を減らすか、合計金額を確かめてください。`;
    return { ok: false, errors };
  }

  const amounts = split(total, amountsFixed, unit);
  const works = (candidate: number) => (split(total, amountsFixed, candidate)[0] ?? -1) >= 0;
  if (!works(unit)) {
    const smaller = UNITS.filter((candidate) => candidate < unit && works(candidate)).reverse();
    const howToFix = smaller.length
      ? `単位を${smaller.map(formatYen).join("か")}にしてください。`
      : "合計金額か人数、固定額を見直してください。";
    errors.unit = `端数の切り上げで、幹事の支払額がマイナスになります。${howToFix}`;
    return { ok: false, errors };
  }
  return { ok: true, total, amounts };
}
