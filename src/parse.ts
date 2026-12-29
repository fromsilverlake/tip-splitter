type Parsed = { value: number } | { value?: undefined; problem: (name: string) => string };

const problem = (describe: (name: string) => string): Parsed => ({ problem: describe });

/** 入力された文字を整数として読む。 */
export function parseInteger(text: string): Parsed {
  const normalized = text.trim();
  if (normalized === "") return problem((name) => `${name}が空欄です。`);
  if (/^-?\d+$/.test(normalized)) return { value: Number(normalized) };
  if (/^-?\d*\.\d*$/.test(normalized)) return problem((name) => `${name}に小数は使えません。`);
  return problem((name) => `${name}に数字以外の文字が入っています。`);
}
