// A friend's first putts, in the link they send: packed small, unpacked again and rolled on this page by the same rules. No page access.
// Six letters and digits a putt: how far the line is turned from the cup, then how far the dot is from the ball.
import { FT, dotSpeed, roll } from "./greens.js";
import { farthest } from "./pull.js";
import { away } from "./view.js";

const SIGNS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz", HALF = 3; // no marks: a chat app may drop one from the end of a link
const MANY = SIGNS.length ** HALF, TURN = 2 * Math.PI / MANY, MM = 0.001; // 0.3 mm to the side on a putt of 12 m, and up to 238 m
const NONE = "0".repeat(2 * HALF); // a dot 0 mm away: the page has no putt for that hole
const ONE = /^[0-9A-Za-z]{6}$/;

const write = (n) => Array.from({ length: HALF }, (_, i) => SIGNS[Math.floor(n / SIGNS.length ** (HALF - 1 - i)) % SIGNS.length]).join("");
const read = (s) => [...s].reduce((n, c) => n * SIGNS.length + SIGNS.indexOf(c), 0);
const lineOf = (ball, cup) => Math.atan2(cup[1] - ball[1], cup[0] - ball[0]);

/** An aim, { a: angle on the ground, m: meters to the dot }, as six signs. */
export function pack({ a, m }, ball, cup) {
  const turn = Math.round((a - lineOf(ball, cup)) / TURN) + MANY / 2;
  return write(((turn % MANY) + MANY) % MANY) + write(Math.min(MANY - 1, Math.max(1, Math.round(m / MM))));
}

/** The aim back, or null for no putt and for one that no hand can hit from here. play.js hits what this gives, so a link holds the very putt that was rolled. */
export function unpack(six, ball, cup) {
  if (!ONE.test(six ?? "") || six === NONE) return null;
  const m = read(six.slice(HALF)) * MM;
  if (!m || m > farthest(Math.hypot(cup[0] - ball[0], cup[1] - ball[1])) + MM) return null;
  return { a: lineOf(ball, cup) + (read(six.slice(0, HALF)) - MANY / 2) * TURN, m };
}

/** The end of a link for a finished round: `&p=` and the first putt of each hole, or "" when this browser kept none of them. */
export function pullsOf(holes) {
  const all = holes.map((h) => (ONE.test(h.p ?? "") ? h.p : NONE));
  return all.some((p) => p !== NONE) ? `&p=${all.join("")}` : "";
}

/** The putts in an address, for a card of `holes` holes: one string, or "" when they do not fit it. */
export function readPulls(search, holes) {
  const p = new URLSearchParams(search).get("p") ?? "";
  return holes && p.length === 2 * HALF * holes && /^[0-9A-Za-z]+$/.test(p) ? p : "";
}
export const pullAt = (pulls, k) => pulls.slice(2 * HALF * k, 2 * HALF * (k + 1));

/** Where a friend's putt ended: { at, holed, left }, or null. `holed` is what their card says. A putt that ends another way here is not theirs, and nothing shows. */
export function theirPutt(six, { hole, ball, cup, rules, holed }) {
  const aim = unpack(six, ball, cup);
  if (!aim) return null;
  const v = dotSpeed(aim.m / FT, rules.stimp), r = roll(hole, ball, [v * Math.cos(aim.a), v * Math.sin(aim.a)], cup, rules.stimp, rules.cup);
  return r.holed === holed ? { at: r.end, holed, left: Math.hypot(r.end[0] - cup[0], r.end[1] - cup[1]) } : null;
}

/** The line that takes the place of "A friend took 16 putts here" until the next putt. Never longer than that one, so nothing moves. */
export const theirLine = ({ holed, left }) => (holed ? "Your friend holed this one." : `Your friend left it ${away(left)} away.`);
