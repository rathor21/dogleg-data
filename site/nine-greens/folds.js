// The ball and flag colors in the trophy room: the open ones to pick from, the rest with the rounds they open at. play.js hears the taps.
import { TINTS, stats } from "./record.js";

const DIMPLES = [[17, 15], [25, 12], [13, 23], [22, 21], [30, 19], [18, 30], [27, 28]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.5"/>`).join("");
const flag = (color) => `<path d="M36 40V5" stroke="#141414" stroke-width="2.4" stroke-linecap="round"/><path d="M36 4l13 5-13 5z" fill="${color}" stroke="#141414" stroke-width="1.2" stroke-linejoin="round"/>`;
/** A ball in its color with its flag, or a shut one with a lock. */
export const ballArt = (t, open) => `<svg viewBox="0 0 52 44" aria-hidden="true">${open
  ? `${flag(t.flag)}<circle cx="21" cy="23" r="17" fill="${t.ball}" stroke="#073a28" stroke-width="2"/><g fill="${t.key === "black" ? "#fff" : "#000"}" opacity=".22">${DIMPLES}</g>`
  : `<circle cx="24" cy="23" r="17" fill="${t.ball}" opacity=".38"/><circle cx="24" cy="23" r="17" fill="none" stroke="#4c554f" stroke-width="2" stroke-dasharray="4 4"/><path d="M19.5 22v-4a4.5 4.5 0 0 1 9 0v4" fill="none" stroke="#2c352f" stroke-width="2.8"/><rect x="16.5" y="21.5" width="15" height="11" rx="2" fill="#2c352f"/>`}</svg>`;

export function showTints(memory) {
  const mine = memory.opened(), on = memory.tint(), { rounds } = stats(memory.list, "", memory.before);
  const html = TINTS.map((t) => {
    const open = mine.includes(t), name = t.name.split(" ")[0], left = t.rounds - rounds;
    return `<button type="button" data-feature="tint" data-tint="${t.key}" aria-pressed="${t === on}"${open ? "" : ` disabled aria-label="${name}, opens after ${left} more round${left === 1 ? "" : "s"}"`}>${ballArt(t, open)}<span>${open ? name : `${Math.min(rounds, t.rounds)}/${t.rounds}`}</span></button>`;
  }).join("");
  const box = document.getElementById("tints");
  document.getElementById("tints-more").hidden = mine.length === TINTS.length;
  if (box.dataset.shows !== html) box.innerHTML = box.dataset.shows = html; // the same buttons keep the keyboard's place
}
