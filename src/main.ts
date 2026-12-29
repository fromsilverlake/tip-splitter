import { calculate, readCount, type Errors } from "./calculate";
import { formatYen } from "./format";

const $ = <T extends HTMLElement>(selector: string) => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing ${selector}`);
  return element;
};

const totalInput = $<HTMLInputElement>("#total");
const countInput = $<HTMLInputElement>("#count");
const people = $("#people");

interface Row {
  element: HTMLElement;
  fixed: HTMLInputElement | null;
  fixedError: HTMLElement;
  amount: HTMLElement;
}
const rows: Row[] = [];
/** 表示中の人数。人数の欄を直している間は、直前の正しい人数のまま。 */
let shown = 0;

const defaultName = (index: number) => (index === 0 ? "幹事" : `${index + 1}人目`);

function createRow(index: number): Row {
  const element = document.createElement("li");
  const title = document.createElement("span");
  title.textContent = defaultName(index);
  const amount = document.createElement("span");
  amount.dataset.testid = "amount";
  const fixedError = document.createElement("p");
  fixedError.className = "error";
  fixedError.id = `fixed-error-${index}`;

  let fixed: HTMLInputElement | null = null;
  if (index > 0) {
    fixed = document.createElement("input");
    fixed.type = "text";
    fixed.inputMode = "numeric";
    fixed.autocomplete = "off";
    fixed.ariaLabel = `${defaultName(index)}の固定額(円)`;
    fixed.setAttribute("aria-describedby", fixedError.id);
  }
  element.append(title, ...(fixed ? [fixed] : []), amount, fixedError);
  return { element, fixed, fixedError, amount };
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
    showError(row.fixedError, errors.fixed[i], row.fixed);
    row.amount.textContent = result.ok ? formatYen(result.amounts[i] ?? 0) : "";
  });
}

$("main").addEventListener("input", render);
render();
