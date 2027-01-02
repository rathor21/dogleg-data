// STUB, so the result screen has something to show. The trophy room's agent writes the real one against the same signatures (SPEC_5.md).
import { TINTS, badges } from "./record.js";

export const medals = ({ list, before, calendar }) => badges(list, { calendar, before });
export const medalArt = (id, { earned }) => `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M20 4h24l-8 22h-8z" fill="${earned ? "#c8141e" : "none"}" stroke="#f6b3c6" stroke-width="2"/><circle cx="32" cy="40" r="19" fill="${earned ? "#f6b3c6" : "none"}" stroke="#fbfbf6" stroke-width="3"/></svg>`;
export const wonBy = (before, after) => after.filter((m) => m.earned && !before.some((b) => b.id === m.id && b.earned));
export function nextPrize({ medals, streak, tint }) {
  const all = medals.filter((m) => !m.earned).map((m) => ({ kind: "medal", id: m.id, name: m.name, line: m.how.split(". ")[0].replace(/\.$/, "") + ".", have: m.have, need: m.need }));
  const next = TINTS.find((t) => t.key === (tint?.key ?? tint));
  if (next && streak) all.push({ kind: "color", id: next.key, name: `${next.name} ball`, line: `Play ${next.days - streak} more in a row.`, have: streak, need: next.days });
  return all.sort((a, b) => b.have / b.need - a.have / a.need)[0] ?? null;
}
