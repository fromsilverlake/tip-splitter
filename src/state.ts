import { MAX_PEOPLE, UNITS } from "./calculate";

/** 入力欄の内容そのまま。計算結果は含めない。 */
export interface State {
  total: string;
  count: string;
  /** 一度でも入力した欄か。空欄に戻したときだけ、理由を出すため。 */
  totalUsed: boolean;
  countUsed: boolean;
  unit: number;
  /** 表示中の人数。people には、人数を減らして隠れた人も入る。 */
  shown: number;
  people: { name: string; fixed: string }[];
}

export const EMPTY: State = {
  total: "",
  count: "",
  totalUsed: false,
  countUsed: false,
  unit: 100,
  shown: 0,
  people: [],
};

const KEY = "warikan";

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
/** 1行の入力欄に入りうる文字か。 */
const isLine = (value: unknown): value is string => typeof value === "string" && !/[\r\n]/.test(value);

/** 保存内容を確かめて読む。おかしければ null。 */
export function parseState(text: string | null): State | null {
  let data: unknown;
  try {
    data = JSON.parse(text ?? "");
  } catch {
    return null;
  }
  if (!isRecord(data)) return null;
  const { total, count, unit, shown, people } = data;
  if (!isLine(total) || !isLine(count)) return null;
  if (typeof unit !== "number" || !UNITS.includes(unit)) return null;
  if (typeof shown !== "number" || !Number.isInteger(shown) || shown < 0 || shown > MAX_PEOPLE) return null;
  if (!Array.isArray(people) || people.length > MAX_PEOPLE) return null;
  const checked: State["people"] = [];
  for (const person of people as unknown[]) {
    if (!isRecord(person) || !isLine(person.name) || !isLine(person.fixed)) return null;
    checked.push({ name: person.name, fixed: person.fixed });
  }
  // 以前の版の保存内容には totalUsed と countUsed がない。
  const totalUsed = data.totalUsed === true;
  const countUsed = data.countUsed === true;
  return { total, count, totalUsed, countUsed, unit, shown, people: checked };
}

// 保存できない環境では localStorage に触れるだけで例外になる。その場合は保存せずに使う。

export function loadState(): State | null {
  try {
    return parseState(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function saveState(state: State): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // 保存せずに続ける
  }
}

export function clearState(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // 保存されていない
  }
}

/** 別のタブで保存内容が消されたときに呼ぶ。 */
export function onCleared(callback: () => void): void {
  addEventListener("storage", (event) => {
    if ((event.key === KEY || event.key === null) && event.newValue === null) callback();
  });
}
