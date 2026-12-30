// Nine Greens: the round. Holds what is being played, moves it from putt to putt and tells the other files what to show.
// view.js writes the words, scene.js draws the view, maps.js the maps, pull.js reads the player, memory.js remembers.
import { tally } from "../assets/js/dd.js";
import { DT, FT, GIMME_FT, LENGTHS, STIMP, breakIn, countRead, dayEntry, dayNumber, dotSpeed, grade, roll, solve, stateFromUrl } from "./greens.js";
import { drawStops, showRank, showResult } from "./after.js";
import { loadJson, loadNine } from "./course.js";
import { showTints } from "./folds.js";
import { drawMaps } from "./maps.js";
import { MOST, freshRound, openMemory, sendRound } from "./memory.js";
import { listen } from "./pull.js";
import { createScene } from "./scene.js";
import * as V from "./view.js";

const $ = (id) => document.getElementById(id);
const PRACTICE_FT = [8, 8, 12];
const CUT_M = 0.5; // the view cuts to the cup when the ball is this close
const PACE_ZOOM = 0.7;
const still = matchMedia("(prefers-reduced-motion: reduce)");

const memory = openMemory(), set = memory.settings;
const scene = createScene($("view"), $("tag"));
const localDay = (d = new Date()) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;

let calendar, launch, today, start; // the calendar, its first day, the reader's day, and what the address asked for
let day, entry;
let mode = "regular", nine = null, round = null, k = 0; // k is the hole on screen, 0 to 8
let hole = null, ball = null, cup = null, aim = null, peek = null, lesson = null, answer = null;
let phase = "load"; // load, aim, roll, rest, over
let run = 0; // goes up when a roll or a pause must not go on
let frame = 0, opened = null;
const examples = {}; // rounds opened with r=, by mode. Never saved, never sent.

const count = () => nine.holes.length;
const live = () => day === today && !examples[mode] && mode !== "practice";
const lengths = () => LENGTHS[mode] ?? PRACTICE_FT;
const stimp = () => STIMP[mode] ?? STIMP.regular;
const say = (text) => { $("say").innerHTML = V.keep(text); };
function enter(next) {
  phase = next;
  $("play").dataset.phase = next;
}

// ---------------------------------------------------------------- opening a nine

async function open(next, { notice = "", focus = false } = {}) {
  const turn = ++run;
  cancelAnimationFrame(frame);
  hands.drop();
  if (phase === "over") scrollTo(0, 0);
  enter("load");
  mode = next;
  keepAddress();
  const file = mode === "practice" ? "practice" : entry[mode];
  const slow = setTimeout(() => turn === run && say(V.LOADING), 200);
  let got;
  try {
    got = await loadNine(file);
  } catch {
    if (turn === run) failed();
    return;
  } finally {
    clearTimeout(slow);
  }
  if (turn !== run) return;
  $("app-error").hidden = true;
  $("app-loading").hidden = true;
  nine = got;
  round = mode === "practice" ? freshRound() : examples[mode] ?? memory.round(day, mode) ?? freshRound();
  opened = null;
  $("where").textContent = V.where({ mode, file, course: entry.course, day, today });
  $("example").hidden = !examples[mode];
  $("game").classList.toggle("is-major", mode === "major");
  for (const b of $("modes").children) b.setAttribute("aria-pressed", String(b.dataset.mode === mode));
  lockMajor();
  if (round.holes.length >= count()) return finish();
  k = round.holes.length;
  tee(notice);
  if (focus) $("view").focus({ preventScroll: true });
}

function failed() {
  $("app-error").hidden = false;
  $("app-loading").hidden = true;
  say("");
}

/** A reload comes back to the same mode. */
function keepAddress() {
  const url = new URL(location.href), q = url.searchParams;
  if (mode === "regular") q.delete("m");
  else q.set("m", mode);
  if (examples[mode]) q.set("r", start.r);
  else q.delete("r");
  history.replaceState(history.state, "", url);
}

const majorOpen = () => Boolean(examples.major) || memory.done(day, "regular") !== null;
const majorWhy = () => `The Major opens when you finish ${day === today ? "today's" : "that day's"} regular nine.`;
const lockMajor = () => $("modes").querySelector('[data-mode="major"]').classList.toggle("is-locked", !majorOpen()); // it still answers a tap, to say why

// ---------------------------------------------------------------- one putt

/** Puts the view behind the ball at the first putt of hole k, or at the lie the round was left at. */
function tee(notice = "") {
  const h = nine.holes[k], putt = h.putts[mode === "major" ? "major" : "regular"];
  hole = h;
  cup = putt.hole;
  ball = round.ball ?? putt.ball;
  layout(false);
  address();
  const words = mode === "practice" ? V.coach({ k, ground: hole, ball, cup })
    : mode === "regular" && round.strokes ? V.fromHere({ ft: lineTo().L / FT })
    : V.tip({ mode, k, ft: lengths()[k], keys: matchMedia("(pointer: fine)").matches, practiced: set.practiced || set.average.regular.rounds > 0 });
  say(notice ? `${notice} ${words}` : words);
  drawHole();
}

function address() {
  aim = peek = lesson = answer = null;
  $("call").hidden = $("next").hidden = true;
  if (mode === "practice" && k === 2 && !round.strokes) {
    const read = countRead(hole, ball, cup);
    if (read.count) lesson = read;
  }
  const w = V.puttWords({ mode, ground: hole, ball, cup, ft: round.strokes ? null : lengths()[k], label: mode !== "practice" && !entry.course ? hole.course : "", number: mode === "practice" ? k + 1 : hole.number });
  $("hole-no").textContent = w.hole;
  $("length").textContent = w.length;
  $("rise").textContent = w.rise;
  $("speed").textContent = w.speed;
  enter("aim");
  look();
  drawMaps({ hole, ball, cup, tint: memory.tint() });
  tools();
  card();
  redraw();
}

function look(toward = null) {
  scene.show({ hole, ball, cup, major: mode === "major", plain: !set.colors, tint: memory.tint(), toward });
}

/** In play the arrows keep moving, so frames keep coming. Otherwise one frame for each change. */
function redraw() {
  cancelAnimationFrame(frame);
  const net = set.grid && mode !== "major", moving = net && !still.matches;
  let last = 0;
  const paint = (t) => {
    if (phase !== "aim") return;
    if (!moving || aim || t - last > 30) {
      last = t;
      scene.draw({ phase, at: ball, aim, peek, lesson, grid: net, beat: moving ? (t / 2000) % 1 : null });
    }
    if (moving) frame = requestAnimationFrame(paint);
  };
  if (moving) frame = requestAnimationFrame(paint);
  else paint(0);
}

/** The putt that goes in from here, worked out when it is first needed. */
function right() {
  if (answer) return answer.v ? answer : null;
  const v = solve(hole, ball, cup, stimp());
  answer = { v };
  if (!v) return null;
  answer.path = roll(hole, ball, v, cup, stimp()).path.map((p) => [p[1], p[2]]);
  answer.ft = (v[0] * v[0] + v[1] * v[1]) / dotSpeed(0, stimp()) ** 2 - 1;
  answer.deg = Math.atan2(v[1], v[0]) * 180 / Math.PI;
  return answer;
}

/** The putt counts at release, before the ball rolls: a reload or a mode change comes back to where it left the round. */
function book(r, path) {
  const { ux, uy, L } = lineTo(), strokes = round.strokes + 1;
  const lie = r.holed ? cup : r.lie, left = Math.hypot(lie[0] - cup[0], lie[1] - cup[1]);
  const gimme = !r.holed && mode !== "major" && left <= GIMME_FT * FT, picked = !r.holed && !gimme && strokes >= MOST;
  const y = r.holed ? 0 : (r.end[0] - ball[0]) * ux + (r.end[1] - ball[1]) * uy - L;
  const best = r.holed ? null : right(), side = best && V.missSide(path, ball, cup, breakIn(ball, cup, best.v));
  const stop = { holed: r.holed, x: (r.end[0] - cup[0]) * uy - (r.end[1] - cup[1]) * ux, y, side }, first = round.first ?? stop;
  const down = r.holed || gimme || picked;
  // tally() counts how far a round got, never the score.
  const kind = mode === "practice" ? mode : round.again ? "again" : day !== today ? "past" : mode, counts = !examples[mode] && !set.leaveOut;
  if (counts && strokes === 1 && !round.holes.length) tally("game", `${kind} start`);
  if (counts && down) tally("game", `${kind} ${round.holes.length + 1}`);
  if (down) {
    round.holes.push({ ...first, n: Math.min(MOST, strokes + (gimme ? 1 : 0)) });
    Object.assign(round, { strokes: 0, ball: null, first: null });
  } else Object.assign(round, { strokes, first, ball: lie });
  const last = down && round.holes.length === count();
  keep();
  if (last) complete();
  return { strokes, lie, left, gimme, picked, stop, side, down, last };
}

function hit({ a, m }) {
  const turn = ++run, v = dotSpeed(m / FT, stimp());
  const r = roll(hole, ball, [v * Math.cos(a), v * Math.sin(a)], cup, stimp());
  const path = r.path.map((p) => [p[1], p[2]]), n = path.length - 1, putt = { r, path, a, m, ...book(r, path) };
  cancelAnimationFrame(frame);
  enter("roll");
  aim = null;
  tools();
  say("");
  if (still.matches) return settle(putt);
  const at = (q) => {
    const j = Math.min(n - 1, Math.floor(q)), w = q - j;
    return [path[j][0] + (path[j + 1][0] - path[j][0]) * w, path[j][1] + (path[j + 1][1] - path[j][1]) * w];
  };
  let cut = Infinity;
  if (r.holed) for (cut = n; cut > 0 && Math.hypot(path[cut][0] - cup[0], path[cut][1] - cup[1]) < CUT_M;) cut--;
  let began = null;
  const step = (t) => {
    if (turn !== run) return;
    began ??= t;
    const q = Math.min(n, (t - began) / 1000 / DT); // real time: the ball is never sped up
    if (q >= cut) return drop(putt, at, cut, turn);
    const here = at(q), u = Math.min(1, q / n * 1.5); // the zoom ends well before the ball does
    scene.draw({ phase, at: here, trail: path, upTo: Math.floor(q) + 1, zoom: 1 + PACE_ZOOM * u * u * (3 - 2 * u), focus: here });
    if (q < n) frame = requestAnimationFrame(step);
    else setTimeout(() => turn === run && settle(putt), 450);
  };
  frame = requestAnimationFrame(step);
}

/** The last stretch from over the cup, at half speed, and the ball falling in. */
function drop(putt, at, cut, turn) {
  const n = putt.path.length - 1, from = at(cut), dx = cup[0] - from[0], dy = cup[1] - from[1], d = Math.hypot(dx, dy) || 1;
  look([dx / d, dy / d]);
  let began = null;
  const step = (t) => {
    if (turn !== run) return;
    began ??= t;
    const rolled = (t - began) / 1000 / DT / 2, fall = (rolled - (n - cut)) * 2 * DT * 1000 / 420;
    scene.draw({ phase: "cup", at: fall < 0 ? at(cut + rolled) : cup, drop: fall < 0 ? null : Math.min(1, fall) });
    if (fall < 1) frame = requestAnimationFrame(step);
    else setTimeout(() => turn === run && settle(putt), 250);
  };
  step(performance.now());
}

/** The ball has stopped: show what book() wrote down. */
function settle({ r, path, a, m, strokes, lie, left, gimme, picked, stop, side, down, last }) {
  const turn = run, { ux, uy, L } = lineTo(), ft = L / FT;
  const past = (p) => (p[0] - ball[0]) * ux + (p[1] - ball[1]) * uy - L;
  let said = "";
  const best = r.holed ? null : right(), helped = best && mode !== "major";
  if (helped) {
    const deg = a * 180 / Math.PI, turnTo = deg + ((best.deg - deg + 540) % 360 + 360) % 360 - 180;
    said = grade(ft, m / FT, deg, best.ft, turnTo, path.some((p) => past(p) >= 0)).text;
  }
  enter("rest");
  call(V.call({ holed: r.holed, gimme, first: strokes === 1, short: stop.y < 0, left, ft, side: helped && side }));
  scene.draw(r.holed && !still.matches ? undefined : { phase, at: r.end, trail: path, right: helped ? best.path : null, holed: r.holed, zoom: still.matches ? 1 : 1 + PACE_ZOOM, focus: r.end });
  if (down) {
    card();
    say(V.afterHole({ mode, putts: round.holes[k].n, gimme, picked, left, grade: said, last, side: helped && side }));
    $("next").textContent = !last ? (mode === "practice" ? "Next practice putt" : "Next hole") : mode === "practice" ? "Play today's nine" : "See my score";
    $("next").hidden = false;
    $("next").focus({ preventScroll: true });
    setTimeout(() => { if (turn === run) $("call").hidden = true; }, 1600);
    return;
  }
  card();
  const words = V.afterMiss({ left, offGreen: r.off_green, grade: said, side: helped && side });
  say(words);
  setTimeout(() => {
    if (turn !== run) return;
    ball = lie;
    address();
    if (mode !== "major") say(V.fromHere({ grade: said, ft: left / FT }));
  }, still.matches ? 1200 : 2100);
}

function lineTo() {
  const dx = cup[0] - ball[0], dy = cup[1] - ball[1], L = Math.hypot(dx, dy);
  return { ux: dx / L, uy: dy / L, L };
}

function keep() {
  if (!examples[mode] && mode !== "practice") memory.keepRound(day, mode, round);
}

// ---------------------------------------------------------------- the end of a round

/** The last putt is down: the round counts, or not, and goes to the score service once. */
async function complete() {
  if (mode === "practice") {
    set.practiced = true;
    return memory.save();
  }
  if (examples[mode]) return;
  const done = round, scores = done.holes.map((h) => h.n), isLive = live() && localDay() >= day, [d, m] = [day, mode];
  const putts = scores.reduce((a, b) => a + b, 0), { counted, opened: tint } = memory.finish(d, m, putts, V.rank(m, putts, V.missFeet(done.holes)), isLive);
  opened = tint;
  if (!counted) done.again ||= isLive;
  showTints(memory);
  lockMajor();
  if (!counted || set.leaveOut) return;
  done.rank = await sendRound(d, m, scores);
  if (!done.rank) return;
  memory.save();
  if (phase === "over" && round === done) ranks();
}

function finish() {
  enter("over");
  run++;
  cancelAnimationFrame(frame);
  k = -1;
  layout(true);
  score();
  ranks();
  const major = mode === "major";
  $("onward").textContent = major ? "Back to the regular nine" : "Play The Major";
  $("onward").dataset.mode = major ? "regular" : "major";
  $("onward").hidden = !major && !majorOpen();
  $("again").hidden = Boolean(examples[mode]);
  scrollTo(0, 0);
}

function score() {
  const example = Boolean(examples[mode]), first = memory.done(day, mode);
  let note = "";
  if (!example && day !== today) note = "Only today's nine counts, so this round does not.";
  else if (!example && round.again) note = `A replay does not count. Your round today: ${first} putts.`;
  const average = example ? "" : V.averageLine({ average: set.average[mode], streak: memory.streak(today) });
  showResult({ mode, day, course: entry.course, round, missFt: example ? null : V.missFeet(round.holes), tint: memory.tint(), note, average, opened });
}

/** The rank beside the result, and how many one-putted each hole on the card. */
function ranks() {
  card(showRank(round, set.leaveOut && !examples[mode]));
}

// ---------------------------------------------------------------- what is on the page

function layout(over) {
  $("game").classList.toggle("is-over", over);
  $("result").hidden = !over;
  for (const id of ["play", "putt", "maps", "say", "act"]) $(id).hidden = over;
}

function card(ones = null) {
  const total = V.soFar(round.holes.map((h) => h.n).concat(round.strokes));
  $("so-far").hidden = mode === "practice" || k < 0;
  $("so-far").innerHTML = `<b>${total.putts}</b>${total.word}`;
  $("card").style.setProperty("--n", count());
  $("card").innerHTML = nine.holes.map((h, i) => {
    const n = round.holes[i]?.n, now = i === k, name = mode === "practice" ? `Putt ${i + 1}` : `Hole ${h.number}`;
    const words = `${name}, ${lengths()[i]} ft${n ? `, ${n} ${n === 1 ? "putt" : "putts"}` : ""}${ones ? `, ${ones[i]} of 100 one-putted it` : ""}`;
    return `<li class="${now ? "is-now" : ""}${n === 1 ? " is-one" : ""}"><span class="sr-only">${words}</span><b aria-hidden="true">${n ?? (now ? "·".repeat(round.strokes) : "")}</b><span aria-hidden="true">${lengths()[i]}′</span>${ones ? `<i aria-hidden="true">${ones[i]}</i>` : ""}</li>`;
  }).join("");
}

function call(text) {
  $("call").textContent = text;
  $("call").hidden = false;
}

function tools() {
  $("tools").hidden = mode === "major" || phase !== "aim";
  $("colors").setAttribute("aria-pressed", String(set.colors));
  $("grid").setAttribute("aria-pressed", String(set.grid));
  $("line").hidden = mode === "practice";
  $("line").setAttribute("aria-disabled", String(round.lineUsed));
  $("line").textContent = round.lineUsed ? "Line used" : "Show the line";
}

function drawHole() {
  $("hole-cap").innerHTML = V.keep(`Hole ${hole.number}, par ${hole.par}, about ${Math.round(hole.yards / 5) * 5} yards. The red ring marks the green.`);
}

// ---------------------------------------------------------------- the controls

const hands = listen($("view"), {
  view: () => (phase === "aim" ? { cam: scene.cam, height: scene.height } : null),
  onAim(next, byKey) {
    aim = next;
    if (!set.grid || mode === "major" || still.matches) redraw();
    if (byKey) $("aim-said").textContent = keySaid(next);
  },
  onPutt: hit,
  onShort: () => say("Pull back a little farther, then let go."),
});

/** For a reader who cannot see the line. */
function keySaid({ a, m }) {
  const { ux, uy } = lineTo(), way = [Math.cos(a), Math.sin(a)], off = Math.round(breakIn(ball, cup, way)), ahead = way[0] * ux + way[1] * uy > 0.5;
  return `${(m / FT).toFixed(1)} ft, ${!ahead ? "well away from the cup" : off ? `${Math.abs(off)} in ${off > 0 ? "left" : "right"} of the cup` : "at the cup"}`;
}

$("modes").addEventListener("click", (e) => {
  const next = e.target.closest("button")?.dataset.mode;
  if (!next || !calendar || (next === mode && phase !== "load")) return;
  if (next === "major" && !majorOpen()) {
    if (phase !== "over") return say(majorWhy());
    $("counted").textContent = majorWhy();
    $("counted").hidden = false;
    return;
  }
  open(next);
});
$("next").addEventListener("click", () => {
  if (phase !== "rest") return;
  run++;
  if (round.holes.length < count()) {
    k = round.holes.length;
    tee();
    $("view").focus({ preventScroll: true });
  } else if (mode === "practice") open("regular", { focus: true });
  else {
    finish();
    $("answer").focus({ preventScroll: true });
  }
});
for (const key of ["colors", "grid"]) $(key).addEventListener("click", () => {
  if (phase !== "aim") return;
  set[key] = !set[key];
  memory.save();
  tools();
  if (key === "colors") look();
  redraw();
});
$("line").addEventListener("click", () => {
  if (round.lineUsed || phase !== "aim") return;
  const best = right();
  if (!best) return say("No line from here goes in. Get it close.");
  round.lineUsed = true;
  keep();
  peek = best.path.slice(0, Math.ceil(best.path.length / 2));
  say("The pink line is the first half of a putt that goes in. You get one a round.");
  tools();
  redraw();
});
$("onward").addEventListener("click", () => open($("onward").dataset.mode, { focus: true }));
$("again").addEventListener("click", () => {
  round = { ...freshRound(), again: true };
  keep();
  open(mode, { focus: true });
});
const scrollMode = () => ({ behavior: still.matches ? "auto" : "smooth", block: "start" });
$("mini").addEventListener("click", () => $("maps").scrollIntoView(scrollMode()));
$("back").addEventListener("click", () => {
  $("game").scrollIntoView(scrollMode());
  $("view").focus({ preventScroll: true });
});
$("tints").addEventListener("click", (e) => {
  const key = e.target.closest("button")?.dataset.tint;
  if (!key) return;
  set.tint = key;
  memory.save();
  showTints(memory);
  $("tints").querySelector(`[data-tint="${key}"]`).focus();
  if (phase === "over") drawStops(round, memory.tint());
  else if (phase === "aim") { look(); drawMaps({ hole, ball, cup, tint: memory.tint() }); redraw(); }
});
const switches = document.querySelectorAll("[data-leave-out]");
for (const box of switches) box.addEventListener("change", () => {
  set.leaveOut = box.checked;
  for (const other of switches) other.checked = box.checked;
  memory.save();
  if (phase === "over") ranks();
});

function resized() {
  if (phase === "load" || !round) return;
  if (phase === "over") return drawStops(round, memory.tint());
  if (scene.resize()) drawMaps({ hole, ball, cup, tint: memory.tint() });
}
new ResizeObserver(resized).observe($("play"));
new ResizeObserver(resized).observe($("stops"));
document.fonts?.ready.then(() => { if (phase === "aim") redraw(); });
// A tab left open overnight shows the new day, unless a round is under way.
document.addEventListener("visibilitychange", () => {
  const idle = phase === "over" || (phase === "aim" && !round.holes.length && !round.strokes);
  if (!document.hidden && calendar && idle && localDay() > today && !new URLSearchParams(location.search).has("d")) location.reload();
});

// ---------------------------------------------------------------- start

/** A finished or part-played example round from the digits in r=. */
function exampleRound(digits) {
  const scores = [...digits].map(Number), stops = V.exampleStops(scores);
  return { ...freshRound(), holes: scores.map((n, i) => ({ ...stops[i], n })) };
}

async function begin() {
  try {
    calendar = await loadJson("days");
  } catch {
    return failed();
  }
  launch = calendar.days[0].date;
  today = localDay();
  start = stateFromUrl(location.search, launch, today < launch ? launch : today); // before the first day, show the first day
  day = start.d;
  entry = dayEntry(calendar, day);
  if (start.r) examples[start.m] = exampleRound(start.r);
  for (const box of switches) box.checked = set.leaveOut;
  showTints(memory);
  const before = dayNumber(day) - 1, other = day !== today || start.r !== "";
  const yesterday = new Date(before * 864e5).toISOString().slice(0, 10).replaceAll("-", "");
  $("other-day").href = other ? "./" : `?d=${yesterday}`;
  $("other-day").textContent = other ? (today < launch ? "Play the first nine" : "Play today's nine") : "Play yesterday's nine";
  $("other-day").hidden = !other && yesterday < launch;
  const locked = start.m === "major" && !majorOpen();
  open(locked ? "regular" : start.m, { notice: locked ? majorWhy() : "" });
}
begin();
