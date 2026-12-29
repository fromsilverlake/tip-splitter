const MAX_LENGTH = 20;
const segmenter = new Intl.Segmenter("ja");

export const defaultName = (index: number): string => (index === 0 ? "幹事" : `${index + 1}人目`);

/** 長すぎる名前なら、直し方を返す。絵文字も1文字と数える。 */
export function checkName(name: string): string | undefined {
  const extra = [...segmenter.segment(name.trim())].length - MAX_LENGTH;
  return extra > 0 ? `名前は${MAX_LENGTH}文字までです。${extra}文字減らしてください。` : undefined;
}
