// The prize under a result: what the round won, or the one thing the player is closest to.
import { medalArt, medals, nextPrize, wonBy } from "./medals.js";
import { TINTS, stats } from "./record.js";

const SHOWN = 3; // pictures in the row of what was won
const ball = (tint) => `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="25" fill="${tint.ball}" stroke="#fbfbf6" stroke-width="4"/></svg>`;
const ballName = (tint) => `${tint.name} ball`;

/** `now` is what the browser holds, `was` what it held before: { list, met, sudden }. `next` is false where only a win shows. "" when there is nothing to show. */
export function prizeHtml({ now, was, before, calendar, famous, today, next = true }) {
  const all = ({ list, met, sudden }) => medals({ list, before, calendar, famous, met, sudden, today }), days = ({ list }) => stats(list, today, before);
  const has = all(now), won = wonBy(all(was), has), { streak, longest } = days(now), had = days(was).longest;
  const colors = TINTS.filter((t) => t.days > had && t.days <= longest), prizes = [...won.map((m) => [medalArt(m.id, { earned: true }), m.name]), ...colors.map((t) => [ball(t), ballName(t)])];
  if (prizes.length) {
    const n = prizes.length, head = colors.length && won.length ? `${n} new prizes!` : colors.length ? "New ball color!" : n > 1 ? `${n} new medals!` : "New medal!";
    return `<h2>${head}</h2><ul class="won">${prizes.slice(0, SHOWN).map(([art, name]) => `<li>${art}<b>${name}</b></li>`).join("")}</ul><a class="see" href="#yours">${n > SHOWN ? "See them all" : "See your prizes"}</a>`;
  }
  const goal = next && nextPrize({ medals: has, streak, tint: TINTS.find((t) => t.days > longest) ?? null });
  if (!goal) return "";
  const { kind, id, name, line, have, need } = goal;
  return `<a class="goal" href="#yours">${kind === "color" ? ball(TINTS.find((t) => t.key === id)) : medalArt(id, { earned: false })}<span><small>Next prize</small><b>${name}</b><span>${line}</span>` +
    `${need > 1 ? `<span class="bar"><span style="width:${Math.round(100 * have / need)}%"></span></span><span class="sr-only">${have} of ${need}</span>` : ""}</span></a>`;
}
