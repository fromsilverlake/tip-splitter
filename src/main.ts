import { calculate, readCount, type Errors } from "./calculate";
import { formatYen } from "./format";
import { buildMessage } from "./message";
import { checkName, defaultName } from "./name";

const $ = <T extends HTMLElement>(selector: string) => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing ${selector}`);
  return element;
};

const totalInput = $<HTMLInputElement>("#total");
const countInput = $<HTMLInputElement>("#count");
const people = $("#people");
const copyButton = $<HTMLButtonElement>("#copy");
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
  payment.append(isOrganizer ? create("p", "note", "端数を調整した残りを払います。") : fixed.element, amount);
  element.append(name.element, payment);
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

function showRows() {
  const count = readCount(countInput.value);
  if (typeof count === "number") shown = count;
  while (rows.length < shown) rows.push(createRow(rows.length));
  while (people.children.length > shown) people.lastElementChild?.remove();
  people.append(...rows.slice(people.children.length, shown).map((row) => row.element));
  return rows.slice(0, shown);
}

function render() {
  const visible = showRows();
  const result = calculate({
    total: totalInput.value,
    count: countInput.value,
    unit: Number($<HTMLInputElement>("#units input:checked").value),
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
  const copyable = result.ok && !names.some(checkName);
  setMessage(copyable ? buildMessage(result.total, names, result.amounts) : null);
  $("#copy-hint").hidden = copyable || untouched;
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

$("main").addEventListener("input", render);
copyButton.addEventListener("click", () => void copyResult());
render();
