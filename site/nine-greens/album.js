// The album: every famous golfer a player has putted like. No page access.
// The browser keeps the ids it has met, so a change to people.js takes nobody away.
import { PEOPLE, playedLike } from "./people.js";
import { readList } from "./record.js";

/** The golfer for a level on a day. The scores are in the seed, so the same round names the same golfer. `number` is null past 30. */
export const golferFor = (number, day, mode, scores) => playedLike(number, `${day}${mode}${scores.join("")}`);

/** The golfers a list of rounds gives, as memory.js keeps them. A round whose level is not known gives none. */
export const metIn = (list) => readList(list).filter((e) => e.h !== null).map((e) => ({ id: golferFor(e.h > 30 ? null : e.h, e.d, e.m, e.s).id, d: e.d }));

/** Someone people.js no longer has keeps the name their id spells. */
const personOf = (id) => PEOPLE.find((p) => p.id === id) ?? { id, name: id.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ") };

/** Everyone met, [{ person, first }], the newest first. `first` is the day. Rounds of a day that `met` does not name are read off the list. */
export function album(list, met) {
  const kept = met ?? [], days = new Set(kept.map((g) => g.d)), first = new Map();
  for (const { id, d } of [...kept, ...metIn(list).filter((g) => !days.has(g.d))]) if (!(first.get(id) <= d)) first.set(id, d);
  return [...first].map(([id, d]) => ({ person: personOf(id), first: d })).sort((a, b) => (a.first < b.first ? 1 : a.first > b.first ? -1 : 0));
}
