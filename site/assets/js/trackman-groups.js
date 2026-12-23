/*
 * The TrackMan group closest to a handicap. TrackMan prints driver averages for a few groups and nothing
 * between them, so each handicap from 0 to 30 reads the nearest one. Used by smash factor, swing speed and
 * tee height. The averages live in ../../smash-factor/smash.js.
 *
 *   closest(h, "men")  ->  { key, smash, club_speed_mph, ball_speed_mph, who, past }
 *      who: the group in words, for "the average for ...". past: true beyond the last group.
 */
import { RUNGS } from "../../smash-factor/smash.js";

// Each group with the lowest handicap that reads it, halfway to the group before.
const STARTS = {
  men: [["scratch", 0, "scratch golfers"], ["5", 3, "a 5 handicap"], ["10", 8, "a 10 handicap"], ["14.5", 13, "a 14.5 handicap"], ["bogey", 18, "bogey golfers"]],
  women: [["scratch", 0, "women at scratch"], ["5", 3, "women with a 5 handicap"], ["10", 8, "women with a 10 handicap"], ["15", 13, "women with a 15 handicap"]],
};
/** A bogey golfer plays to about a 20 handicap. TrackMan gives its group no number. */
export const HANDICAP_OF = { scratch: 0, 5: 5, 10: 10, "14.5": 15, 15: 15, bogey: 20 };

export function closest(h, group = "men") {
  const [key, , who] = STARTS[group].findLast(([, from]) => h >= from);
  const rung = RUNGS[group].find((r) => r.key === key);
  return { ...rung, who, past: h > (group === "women" ? 17 : 22) };
}
