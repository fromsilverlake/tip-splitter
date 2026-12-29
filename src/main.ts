import { formatYen } from "./format";
import { split } from "./split";

const $ = <T extends HTMLElement>(selector: string) => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing ${selector}`);
  return element;
};

const totalInput = $<HTMLInputElement>("#total");
const countInput = $<HTMLInputElement>("#count");
const units = $("#units");
const people = $("#people");

interface Row {
  element: HTMLElement;
  fixed: HTMLInputElement | null;
  amount: HTMLElement;
}
const rows: Row[] = [];

const defaultName = (index: number) => (index === 0 ? "幹事" : `${index + 1}人目`);

function createRow(index: number): Row {
  const element = document.createElement("li");
  const title = document.createElement("span");
  title.textContent = defaultName(index);
  const amount = document.createElement("span");
  amount.dataset.testid = "amount";

  let fixed: HTMLInputElement | null = null;
  if (index > 0) {
    fixed = document.createElement("input");
    fixed.type = "text";
    fixed.inputMode = "numeric";
    fixed.autocomplete = "off";
    fixed.ariaLabel = `${defaultName(index)}の固定額(円)`;
  }
  element.append(title, ...(fixed ? [fixed] : []), amount);
  return { element, fixed, amount };
}

function render() {
  const count = Number(countInput.value);
  while (rows.length < count) rows.push(createRow(rows.length));
  const visible = rows.slice(0, count);
  while (people.children.length > count) people.lastElementChild?.remove();
  people.append(...visible.slice(people.children.length).map((row) => row.element));

  const unit = Number($<HTMLInputElement>("#units input:checked").value);
  const fixed = visible.map((row) => (row.fixed?.value ? Number(row.fixed.value) : null));
  const amounts = split(Number(totalInput.value), fixed, unit);
  visible.forEach((row, i) => (row.amount.textContent = formatYen(amounts[i] ?? 0)));
}

$("main").addEventListener("input", render);
