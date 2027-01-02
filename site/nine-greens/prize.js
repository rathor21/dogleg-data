// The prize under a result: what the round won, or the one thing the player is closest to. No page access.
import { ballArt } from "./folds.js";
import { medalArt, medals, nextPrize, wonBy } from "./medals.js";
import { TINTS, nextTint, openTints, stats } from "./record.js";

const SHOWN = 4; // pictures in the row of what was won

const headOf = (won, colors) => { const n = won.length + colors.length; return colors.length && won.length ? `${n} new prizes!` : colors.length ? "New ball color!" : n > 1 ? `${n} new medals!` : "New medal!"; };

/** `state` is what medals() takes, and `was` the same before the round, or null while nobody knows. `next` is false where only a win shows. Gives { html, news, count }: the row, "" when there is nothing to show, the short word for what was won, and how many. */
export function prizeOf({ state, was, next = true }) {
  const look = (s) => ({ all: medals(s), sums: stats(s.list, s.today, s.before) }), has = look(state), had = was ? look(was) : has;
  const won = wonBy(had.all, has.all), open = openTints(had.sums), colors = openTints(has.sums).filter((t) => !open.includes(t));
  const prizes = [...won.map((m) => [medalArt(m.id, { earned: true }), m.name]), ...colors.map((t) => [ballArt(t, true), `${t.name} ball`])], n = prizes.length;
  if (n) {
    const head = headOf(won, colors);
    const html = `<h2>${head}</h2><ul class="won">${prizes.slice(0, SHOWN).map(([art, name]) => `<li>${art}<b>${name}</b></li>`).join("")}</ul><a class="see" href="#yours" data-feature="won-prize" data-room="${won.length ? "medal-panel" : "tints"}">${n > SHOWN ? "See them all" : won.length ? "See your medals" : "Pick your color"}</a>`;
    return { html, news: head, count: n };
  }
  const goal = next && nextPrize({ medals: has.all, streak: has.sums.streak, tint: nextTint(has.sums) });
  if (!goal) return { html: "", news: "" };
  const { kind, id, name, line, have, need } = goal;
  const html = `<a class="goal" href="#yours" data-feature="next-prize" data-room="${kind === "color" ? "tints" : "medal-panel"}">${kind === "color" ? ballArt(TINTS.find((t) => t.key === id), true) : medalArt(id, { earned: false })}<span><small>Next prize</small><b>${name}</b><span>${line}</span>` +
    `${need > 1 ? `<span class="bar"><span style="width:${Math.round(100 * have / need)}%"></span></span><span class="sr-only">${have} of ${need}</span>` : ""}</span></a>`;
  return { html, news: "" };
}
