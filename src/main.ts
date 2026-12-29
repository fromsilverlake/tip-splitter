import { calculate, readCount, type Errors } from "./calculate";
import { describe } from "./describe";
import { formatYen } from "./format";
import { buildMessage } from "./message";
import { checkName, defaultName } from "./name";
import { clearState, loadState, saveState, type State } from "./state";

const $ = <T extends HTMLElement>(selector: string) => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing ${selector}`);
  return element;
};

const totalInput = $<HTMLInputElement>("#total");
const countInput = $<HTMLInputElement>("#count");
const people = $("#people");
const copyButton = $<HTMLButtonElement>("#copy");
const announcement = $("#announcement");
const copyStatus = $("#copy-status");
const copyText = $<HTMLTextAreaElement>("#copy-text");

interface Row {
  element: HTMLElement;
  name: HTMLInputElement;
  nameError: HTMLElement;
  /** 幹事の額は固定できないので null。 */
  fixed: HTMLInputElement | null;
  fixedError: HTMLElement;
  amount: HTMLElement;
}
const rows: Row[] = [];
/** 表示中の人数。人数の欄を直している間は、直前の正しい人数のまま。 */
let shown = 0;
/** コピーする文章。コピーできない間は null。 */
let message: string | null = null;

function create<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = "") {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

/** 見出し、入力欄、エラーの組を作る。 */
function createField(id: string, label: string, accessibleName: string) {
  const element = create("div", "field");
  const labelElement = create("label", "", label);
  const input = create("input", "");
  const error = create("p", "error");
  input.type = "text";
  input.autocomplete = "off";
  input.id = labelElement.htmlFor = id;
  input.ariaLabel = accessibleName;
  error.id = `${id}-error`;
  input.setAttribute("aria-describedby", error.id);
  element.append(labelElement, input, error);
  return { element, input, error };
}

function createRow(index: number): Row {
  const person = defaultName(index);
  const element = create("li", "person");
  const name = createField(`name-${index}`, person, `${person}の名前`);
  name.input.placeholder = person;
  const fixed = createField(`fixed-${index}`, "固定額(円)", `${person}の固定額(円)`);
  fixed.input.inputMode = "numeric";
  const amount = create("p", "amount");
  amount.dataset.testid = "amount";

  const isOrganizer = index === 0;
  const payment = create("div", "payment");
  payment.append(isOrganizer ? create("p", "note", "残りを払います") : fixed.element, amount);
  // 金額の列が狭いので、固定額のエラーは行の幅いっぱいに出す。
  element.append(name.element, payment, fixed.error);
  return {
    element,
    name: name.input,
    nameError: name.error,
    fixed: isOrganizer ? null : fixed.input,
    fixedError: fixed.error,
    amount,
  };
}

function showError(element: HTMLElement, message: string | undefined, input?: HTMLInputElement | null) {
  element.textContent = message ?? "";
  element.hidden = !message;
  input?.setAttribute("aria-invalid", String(Boolean(message)));
}

function addRows(count: number) {
  while (rows.length < count) rows.push(createRow(rows.length));
}

function showRows() {
  const count = readCount(countInput.value);
  if (typeof count === "number") shown = count;
  addRows(shown);
  while (people.children.length > shown) people.lastElementChild?.remove();
  people.append(...rows.slice(people.children.length, shown).map((row) => row.element));
  return rows.slice(0, shown);
}

const selectedUnit = () => Number($<HTMLInputElement>("#units input:checked").value);

function render() {
  const visible = showRows();
  const result = calculate({
    total: totalInput.value,
    count: countInput.value,
    unit: selectedUnit(),
    fixed: visible.map((row) => row.fixed?.value ?? ""),
  });
  const untouched = shown === 0 && !totalInput.value.trim() && !countInput.value.trim();
  const errors: Errors = result.ok || untouched ? { fixed: [] } : result.errors;

  $("#guide").hidden = !untouched;
  showError($("#total-error"), errors.total, totalInput);
  showError($("#count-error"), errors.count, countInput);
  showError($("#unit-error"), errors.unit);
  showError($("#fixed-sum-error"), errors.fixedSum);
  visible.forEach((row, i) => {
    showError(row.nameError, checkName(row.name.value), row.name);
    showError(row.fixedError, errors.fixed[i], row.fixed);
    row.amount.textContent = result.ok ? formatYen(result.amounts[i] ?? 0) : "";
  });

  const names = visible.map((row) => row.name.value);
  const nameErrors = names.map(checkName);
  const isFixed = visible.map((row) => Boolean(row.fixed?.value.trim()));
  announce(untouched ? "" : describe(result, isFixed, nameErrors));

  const copyable = result.ok && !nameErrors.some(Boolean);
  setMessage(copyable ? buildMessage(result.total, names, result.amounts) : null);
  $("#copy-hint").hidden = copyable || untouched;
}

let announcing: number | undefined;

/** 読み上げソフトに伝える。打っている途中の結果は読み上げない。 */
function announce(text: string) {
  clearTimeout(announcing);
  announcing = setTimeout(() => (announcement.textContent = text), 600);
}

function setMessage(next: string | null) {
  if (next === message) return;
  message = next;
  copyButton.disabled = message === null;
  // 前の結果についての表示を残さない。
  copyStatus.textContent = "";
  copyText.hidden = true;
}

async function copyResult() {
  const text = message;
  if (text === null) return;
  copyStatus.textContent = "";
  copyText.hidden = true;
  let copied = true;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    copied = false;
  }
  if (text !== message) return; // 待つ間に入力が変わった
  if (copied) {
    copyStatus.textContent = "コピーしました。";
    return;
  }
  copyStatus.textContent = "コピーできませんでした。下の文章を選んでコピーしてください。";
  copyText.value = text;
  copyText.rows = text.split("\n").length;
  copyText.hidden = false;
  copyText.focus();
  copyText.select();
}

const currentState = (): State => ({
  total: totalInput.value,
  count: countInput.value,
  unit: selectedUnit(),
  shown,
  people: rows.map((row) => ({ name: row.name.value, fixed: row.fixed?.value ?? "" })),
});

function applyState(state: State) {
  totalInput.value = state.total;
  countInput.value = state.count;
  $<HTMLInputElement>(`#units input[value="${state.unit}"]`).checked = true;
  shown = state.shown;
  rows.length = 0;
  people.replaceChildren();
  addRows(state.people.length);
  state.people.forEach(({ name, fixed }, i) => {
    const row = rows[i];
    if (row) row.name.value = name;
    if (row?.fixed) row.fixed.value = fixed;
  });
  render();
}

function reset() {
  if (!confirm("すべての入力を消して、最初からやり直しますか？")) return;
  clearState();
  applyState({ total: "", count: "", unit: 100, shown: 0, people: [] });
  totalInput.focus();
}

$("main").addEventListener("input", () => {
  render();
  saveState(currentState());
});
copyButton.addEventListener("click", () => void copyResult());
$("#reset").addEventListener("click", reset);

const saved = loadState();
if (saved) applyState(saved);
else render();
