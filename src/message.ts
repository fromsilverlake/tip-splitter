import { formatYen } from "./format";
import { defaultName } from "./name";

/** 参加者に送る文章。names と amounts は同じ並び。 */
export function buildMessage(total: number, names: readonly string[], amounts: readonly number[]): string {
  const lines = amounts.map((yen, i) => `${names[i]?.trim() || defaultName(i)}: ${formatYen(yen)}`);
  return [`合計: ${formatYen(total)}`, ...lines].join("\n");
}
