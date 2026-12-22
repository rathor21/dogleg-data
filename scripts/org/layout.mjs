// A layout slip the judge kept failing tools on (rubric claim c8), measured instead of judged.
//
// A toggle (.seg) and a stepper (.step) on one row share a top edge and a height. Tool 018
// shipped them 8 px apart, tool 021 shipped 46 px beside 44 px, and each cost a follow-up PR.
//
// layoutSlips runs inside the page, so it uses nothing from this file's scope.
// data-layout-ok on an element, with the reason as its value, excuses it and what it holds.

export function layoutSlips() {
  const name = (el) => el.id || el.getAttribute("aria-label") || el.querySelector("[id]")?.id || el.className;
  const frames = [...document.querySelectorAll(".seg, .step")]
    .filter((el) => el.checkVisibility() && !el.closest("[data-layout-ok]") && !el.parentElement.closest(".seg, .step"))
    .map((el) => ({ el, r: el.getBoundingClientRect() }));
  const slips = [];
  frames.forEach((a, i) => frames.slice(i + 1).forEach((b) => {
    const tallest = Math.max(a.r.height, b.r.height);
    const overlap = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (overlap < Math.min(a.r.height, b.r.height) / 2) return;
    let row = a.el.parentElement;
    while (!row.contains(b.el)) row = row.parentElement;
    if (row.getBoundingClientRect().height > 2.5 * tallest) return; // two columns side by side, not one row
    const top = Math.abs(a.r.top - b.r.top);
    const height = Math.abs(a.r.height - b.r.height);
    if (Math.max(top, height) >= 2) slips.push(`${name(a.el)} and ${name(b.el)} share a row but differ by ${Math.round(top)} px in top edge and ${Math.round(height)} px in height`);
  }));
  return slips;
}
