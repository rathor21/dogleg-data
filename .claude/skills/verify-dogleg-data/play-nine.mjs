#!/usr/bin/env node
/*
 * Plays the round of Nine Greens that is on screen, to its end, the way a visitor does: reads the words on the
 * page, pulls (or uses the arrow keys) and lets go, then presses the button. It counts its own strokes and
 * compares them with the card, the total and the level. Exit 1 on any difference.
 *   play-nine.mjs [--run <id>] [--with drag|keys] [--shots <prefix>] [--holes <n>]
 * --holes stops after that many, with the next putt up: 8 leaves the last one, the famous putt, for a test of your own.
 * It plays Today's nine, The Major, Practice or the famous putt, whichever is open.
 * Open /nine-greens/ with control.mjs first. It reads each putt roughly, so it takes about 18 to 27 putts.
 */
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const flag = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
const run = flag("run"), hands = flag("with", "drag"), shots = flag("shots"), most = Number(flag("holes", 9));
const CONTROL = fileURLToPath(new URL("./control.mjs", import.meta.url));
// Fewest and most putts for each name, from the table under "The levels" on the page. How close the misses stop and the famous 9th decide between two.
const LEVELS = { "The Cheat Code": [9, 12], "Tour Pro": [12, 15], "The Ringer": [15, 16], Scratch: [16, 16], "The Stick": [16, 17], "The Sandbagger": [16, 17],
  "The Weekend Warrior": [16, 17], "The Bogey Machine": [17, 18], "The Hack": [18, 19], "The Certified Hack": [19, 20], "The Lawn Mower": [20, 81] };
const faults = [];

function c(...args) {
  try { return execFileSync(process.execPath, [CONTROL, ...args, ...(run ? ["--run", run] : [])], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim(); }
  catch (e) { return { failed: (e.stdout + e.stderr).trim() }; }
}
const need = (out) => { if (out.failed !== undefined) { console.error(out.failed); process.exit(1); } return out; };
const read = (css) => need(c("read", "--css", css));
const look = (css) => { const out = c("read", "--css", css); return out.failed === undefined ? out : null; };
const total = (text) => (text.match(/, (\d) putts?$/gm) ?? []).reduce((a, w) => a + Number(w.match(/\d/)[0]), 0);

/** Putts on the holes that are down. One famous putt has no card, so there it is the count on the sign, once the hole is over. */
const onCard = () => { const card = look("#card"); return card !== null ? total(card) : look("#next") ? Number(read("#so-far")) : 0; };

/** Pull for the length, a foot more for each inch up and a foot less for each inch down. Aim where the help says when it gives feet, else on the high side by half an inch a foot. */
function putt() {
  const words = read("#answer"), ft = Number(words.match(/([\d.]+) ft/)[1]);
  const rise = Number(words.match(/(?:Uphill|Downhill) (\d+)/)?.[1] ?? 0) * (/Downhill/.test(words) ? -1 : 1);
  const told = read("#say").match(/Start it about ([\d.]+) (feet|foot|inches|inch) (left|right)/);
  const dot = Math.max(ft * 0.45, ft + rise), left = told ? Number(told[1]) * (told[2].startsWith("f") ? 12 : 1) * (told[3] === "left" ? 1 : -1) : /breaks right/.test(words) ? ft / 2 : /breaks left/.test(words) ? -ft / 2 : 0;
  if (hands === "keys") {
    // From the cup's own distance, 0.08 m a press up or down and 0.006 radians a press left or right.
    const ups = Math.round((dot - ft) * 0.3048 / 0.08), turns = Math.round(Math.atan2(left, ft * 12) / 0.006);
    need(c("press", "--key", "Enter"));
    if (ups) need(c("press", "--key", ups > 0 ? "ArrowUp" : "ArrowDown", "--times", String(Math.abs(ups))));
    if (turns) need(c("press", "--key", turns > 0 ? "ArrowLeft" : "ArrowRight", "--times", String(Math.abs(turns))));
    need(c("press", "--key", "Enter"));
  } else {
    // 22% of the view reaches the cup's distance, and the line turns at 0.6 of the thumb's angle.
    const long = 22 * dot / ft, turn = Math.atan2(left, ft * 12) / 0.6;
    need(c("drag", "--css", "#view", "--by", `${(long * Math.sin(turn)).toFixed(2)},${(long * Math.cos(turn)).toFixed(2)}%`));
  }
  return `${ft} ft`;
}

/** True once the hole is over, false once the next putt is up. */
function settled() {
  for (const end = Date.now() + 30000; Date.now() < end;) {
    if (look("#next")) return true;
    if (puttUp()) return false;
  }
  console.error("FAIL the ball never settled");
  process.exit(1);
}

/** The green may have no words on it, as on a new player's first hole. Then a hit reads as "" and a miss as null. */
const puttUp = () => look('#play[data-phase="aim"]') !== null;

/** A famous putt tells its story first. */
function hear() {
  if (!look("#tale-go")) return;
  need(hands === "keys" ? c("press", "--key", "Enter") : c("click", "--css", "#tale-go"));
}

hear();
if (!puttUp()) { console.error("FAIL no putt is up. Open /nine-greens/ or press Next hole first"); process.exit(1); }
let strokes = (look("#card")?.match(/·/g) ?? []).length, sum = onCard(), last = "";
// The view is a canvas with no text, so a hit reads as "" and a miss as null.
const onView = () => look("#view:focus") !== null;
if (hands === "keys") {
  for (let i = 0; i < 40 && !onView(); i++) need(c("press", "--key", "Tab"));
  if (!onView()) { console.error("FAIL Tab never reached the green"); process.exit(1); }
}
for (let played = 0; played < most && !/^See /.test(last); played++) {
  hear();
  const hole = `${read("#sign-word")} ${read("#sign-hole")}, ${read("#sign-course")}`, from = [];
  let down = false;
  while (!down) {
    const before = read("#so-far, #card");
    from.push(putt());
    strokes++;
    down = settled();
    if (!down && read("#so-far, #card") === before) { console.error(`FAIL ${hole}: that putt was not counted`); process.exit(1); }
  }
  const said = read("#say"), mine = strokes + (/Gimme:/.test(said) ? 1 : 0), card = onCard() - sum;
  if (shots) need(c("shot", "--name", `${shots}-${hole.replace(/\W+/g, "-").toLowerCase()}`, "--now"));
  if (card !== mine) faults.push(`${hole}: I took ${mine}, the card says ${card}`);
  console.log(`${hole}: ${from.join(", ")}. ${said}`);
  sum += card; strokes = 0; last = read("#next");
  need(hands === "keys" ? c("press", "--key", "Enter") : c("click", "--css", "#next"));
  if (/Play today/.test(last)) { console.log("practice is over"); break; }
}
if (last === "See my score") {
  const major = /Major/.test(read('#modes [aria-pressed="true"]')), facts = read("#facts").replace(/\s+/g, " "), putts = sum - (major ? 2 : 0);
  const shown = `${read("#level")} ${read("#unit")} ${look("#nickname") ?? ""}`.replace(/\s+/g, " ");
  const name = Object.keys(LEVELS).find((n) => shown.toLowerCase().includes(n.toLowerCase())), [least, top] = LEVELS[name] ?? [];
  if (!facts.startsWith(`${sum} putts`)) faults.push(`I counted ${sum}, the result says ${facts}`);
  if (!name || (putts < least && name !== "The Cheat Code") || putts > top) faults.push(`${sum} putts cannot be ${shown}`);
  if (!/^(You putted like|Closest on our list:) \S/.test(look("#like-name") ?? "")) faults.push(`no golfer is named: ${look("#like-name")}`);
  console.log(`${major ? "The Major" : "Today's nine"}: ${sum} putts. ${shown}. ${look("#like-name")} ${facts}`);
}
console.log(faults.length ? `FAIL\n${faults.join("\n")}` : "PASS the page counted what I counted");
process.exitCode = faults.length ? 1 : 0;
