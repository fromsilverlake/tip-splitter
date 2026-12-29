/**
 * 1人ずつの支払額。1人目が幹事で、幹事の固定額は常に null。
 * 端数は幹事以外を切り上げ、幹事が残りを払う。
 */
export function split(total: number, fixed: readonly (number | null)[], unit: number): number[] {
  const rest = fixed.reduce<number>((left, yen) => left - (yen ?? 0), total);
  const sharing = fixed.filter((yen) => yen === null).length;
  const share = Math.ceil(rest / sharing / unit) * unit;
  return fixed.map((yen, i) => (i === 0 ? rest - share * (sharing - 1) : (yen ?? share)));
}
