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

function render() {
  const unit = Number($<HTMLInputElement>("#units input:checked").value);
  const amounts = split(Number(totalInput.value), Array<null>(Number(countInput.value)).fill(null), unit);
  people.replaceChildren(
    ...amounts.map((yen) => {
      const row = document.createElement("li");
      row.dataset.testid = "amount";
      row.textContent = formatYen(yen);
      return row;
    }),
  );
}

for (const element of [totalInput, countInput, units]) element.addEventListener("input", render);
