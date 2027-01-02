// STUB, so the result screen has its golfer. The trophy room's agent writes the real one against the same signatures (SPEC_5.md).
import { PEOPLE, playedLike } from "./people.js";

export const golferFor = (number, day, mode, scores) => playedLike(number, `${day}${mode}${scores.join("")}`);
export const album = (list, met) => (met ?? []).map(({ id, d }) => ({ person: PEOPLE.find((p) => p.id === id), first: d })).filter((e) => e.person);
