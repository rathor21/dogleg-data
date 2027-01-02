// The ball and flag colors a streak has opened, in the fold under the game.
import { TINTS } from "./record.js";

export function showTints(memory) {
  const mine = memory.opened(), on = memory.tint();
  document.getElementById("tints").innerHTML = TINTS.map((t) => `<button type="button" data-feature="tint" data-tint="${t.key}" aria-pressed="${t === on}"${mine.includes(t) ? "" : " disabled"}>` +
    `<i style="background:${t.ball}"></i>${mine.includes(t) ? t.name : `${t.name}, after a streak of ${t.days} days`}</button>`).join("");
}
