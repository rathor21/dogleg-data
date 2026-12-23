/*
 * A scorecard on the scoreboard frame: a dot for each shot, as golfers mark them on paper.
 * ES module, no dependencies, no page access. It returns HTML, so prerender.mjs can write it.
 *
 *   scorecardHtml(data)
 *
 *   data = {
 *     parts: [{                      one block for each nine
 *       caption: "Holes 1 to 9",     read out by a screen reader
 *       rows: [
 *         { name: "Hole", head: true, cells: [1, 2, ...] },    white digits on green
 *         { name: "Par", cells: [4, 5, ...] },                 plain tiles
 *         { name: "Shots", shots: true, cells: [2, 1, 0] },    a digit over its dots. Zero goes dark, two or more
 *       ],                                                     go pink, and a number under zero is a shot given back.
 *     }],
 *   }
 *
 * The look is in the page's own CSS, under .scorecard. It sits in a .board from dd.css.
 */

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function shotCell(k) {
  const n = Math.abs(k);
  const look = k < 0 ? "is-back" : n > 1 ? "is-more" : n ? "is-one" : "is-none";
  return `<td class="shot ${look}">${n}${n ? `<span class="dots" aria-hidden="true">${"<i></i>".repeat(n)}</span>` : ""}</td>`;
}

export function scorecardHtml({ parts }) {
  const row = (r) => `<tr${r.head ? ' class="is-head"' : ""}><th scope="row">${esc(r.name)}</th>` +
    `${r.cells.map((c) => (r.shots ? shotCell(c) : `<td>${esc(c)}</td>`)).join("")}</tr>`;
  return parts.map((p) => `<table><caption class="sr-only">${esc(p.caption)}</caption><colgroup><col class="names">${"<col>".repeat(p.rows[0].cells.length)}</colgroup><tbody>${p.rows.map(row).join("\n")}</tbody></table>`).join("\n");
}
