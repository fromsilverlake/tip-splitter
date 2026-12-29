/** problem は、項目の名前に続けて読む文。 */
type Parsed = { value: number } | { value?: undefined; problem: string };

/** 全角の英数字と記号を半角にする。NFKCは「²」や「①」も数字に変えるので使わない。 */
const toHalfWidth = (text: string) =>
  text
    .replace(/[\uFF01-\uFF5E]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/^[\u2212\u30FC]/, "-");

/** 入力された文字を整数として読む。全角数字と、3桁ごとのカンマを受け付ける。 */
export function parseInteger(text: string): Parsed {
  const normalized = toHalfWidth(text.trim());
  if (normalized === "") return { problem: "が空欄です。" };
  if (/^-?(\d+|\d{1,3}(,\d{3})+)$/.test(normalized)) {
    return { value: Number(normalized.replaceAll(",", "")) || 0 }; // 「-0」も0にする
  }
  if (/^-?[\d,]*,[\d,]*$/.test(normalized)) return { problem: "のカンマの位置が正しくありません。" };
  if (/^-?[\d,]*\.\d*$/.test(normalized)) return { problem: "に小数は使えません。" };
  return { problem: "に数字以外の文字が入っています。" };
}
