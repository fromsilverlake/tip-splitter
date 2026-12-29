import { expect, test } from "vitest";
import { parseState } from "./state";

const state = {
  total: "１００００",
  count: "2",
  unit: 500,
  shown: 2,
  people: [
    { name: "幹事さん", fixed: "" },
    { name: "", fixed: "abc" },
  ],
};

test("AC8: 保存した入力をそのまま読み込む", () => {
  expect(parseState(JSON.stringify(state))).toEqual(state);
});

test.each([
  ["空", null],
  ["JSONでない", "{"],
  ["null", "null"],
  ["配列", "[]"],
  ["数値の合計", JSON.stringify({ ...state, total: 10000 })],
  ["改行入りの合計", JSON.stringify({ ...state, total: "1\n0" })],
  ["ない単位", JSON.stringify({ ...state, unit: 7 })],
  ["範囲外の表示人数", JSON.stringify({ ...state, shown: 31 })],
  ["整数でない表示人数", JSON.stringify({ ...state, shown: 1.5 })],
  ["参加者が配列でない", JSON.stringify({ ...state, people: {} })],
  ["参加者が多すぎる", JSON.stringify({ ...state, people: Array(31).fill(state.people[0]) })],
  ["参加者の形が違う", JSON.stringify({ ...state, people: [null] })],
  ["名前が文字でない", JSON.stringify({ ...state, people: [{ name: 1, fixed: "" }] })],
  ["名前に改行", JSON.stringify({ ...state, people: [{ name: "a\nb", fixed: "" }] })],
])("AC8/セキュリティ: おかしな保存内容は捨てる: %s", (_name, text) => {
  expect(parseState(text)).toBeNull();
});
