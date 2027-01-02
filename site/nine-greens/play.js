// Nine Greens: the round. Holds what is being played, moves it from putt to putt and tells the other files what to show.
// view.js writes the words, scene.js draws the view, rolling.js a putt on its way, maps.js the maps, board.js the sign and the card,
// after.js the result, theirs.js a friend's putts, friends.js the groups, yours.js the trophy room. pull.js reads the player, memory.js remembers and service.js talks to the score service.
import { tally } from "../assets/js/dd.js";
import { FT, IN, RH, breakIn, countRead, dayEntry, dayNumber, dotSpeed, gameRules, grade, height, roll, rulesFor, solve, stateFromUrl } from "./greens.js";
import { drawStops, revealResult, showField, showNext, showNote, showResult, tick } from "./after.js";
import { golferFor } from "./album.js";
import { showCard, showClimb, showGames, showSign, showTale } from "./board.js";
import { trackOf } from "./beside.js";
import { burst } from "./burst.js";
import { loadGame, loadJson, loadMatch, loadRun } from "./course.js";
import { START, demoAt } from "./demo.js";
import { createFinish } from "./finish.js";
import { showTints } from "./folds.js";
import { createFriends } from "./friends.js";
import { drawMaps } from "./maps.js";
import { createMatchPage } from "./match-page.js";
import { KEY, MOST, freshRound, goodCode, openMemory, rankOf } from "./memory.js";
import { showOlder } from "./older.js";
import { listen } from "./pull.js";
import { heatOf, hotTint } from "./heat.js";
import { roomFor } from "./room-for.js";
import { endReveal } from "./reveal.js";
import { firstPutts, lowSide } from "./miss.js";
import { HOLES, missFeet, newBest } from "./record.js";
import { PACE_ZOOM, closest, watch } from "./rolling.js";
import { revealRun, showRun, wireRun } from "./run.js";
import { createScene } from "./scene.js";
import { extraOf, sendRound } from "./service.js";
import { climb } from "./slopes.js";
import { createSound } from "./sound.js";
import { showDare, standingFlag } from "./standing.js";
import * as Sudden from "./sudden.js";
import { pack, pullAt, readPulls, theirLine, theirPutt, unpack } from "./theirs.js";
import { readCard } from "./versus.js";
import * as V from "./view.js";
import { WALK_FROM, createWalk } from "./walk.js";
import { forget, openRoom, showYours, wireForget, wireRoom } from "./yours.js";

const $ = (id) => document.getElementById(id);
const still = matchMedia("(prefers-reduced-motion: reduce)"), mouse = matchMedia("(pointer: fine)");

const memory = openMemory(), set = memory.settings;
const scene = createScene($("view"), $("tag")), sound = createSound({ on: set.sound });
const friends = createFriends({
  memory,
  changed() { // a status line moves the green, so it waits for the next hole once a putt is under way
    if (phase === "over") score();
    else if (phase === "aim" && !aim && opens()) showStatus();
  },
  joined() {
    for (const box of switches) box.checked = set.leaveOut;
    sendWaiting();
  },
});
const finale = createFinish({ scene, sound, quiet: () => phase === "aim" && !aim });
const walk = createWalk({ button: $("walk"), view: $("view"), still, length: () => lineTo().L, redraw, changed: (on) => say(on ? V.WALKING : help()) });
const duel = createMatchPage({ play: () => open("match", { focus: true }), arrived: () => arrived(), moved: () => keepAddress(), ended: () => playToday("regular") });
const dayOf = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
const localDay = () => dayOf(new Date());
/** The day whose run Sudden Death deals, by the clock of now. `day` may be an older nine's, and `today` is the day the page was opened. */
const runDay = () => (localDay() < launch ? launch : localDay());
const later = (day, n) => new Date(+day.slice(0, 4), day.slice(4, 6) - 1, +day.slice(6) + n);

let calendar, famous, rows, launch, today, start; // the calendar, the famous putts (as the file and by id), the first day, the reader's day, and what the address asked for
let day, entry, friend = null; // friend: the card in a friend's link and their first putts, { mode, card, pulls }
let foe = null; // who the round on screen is a match against, { card, name }: the friend in the link, or the leader of a group
let dare = null, seed = 0, longest = 0; // Sudden Death: the run in a friend's link, what dealt the run on screen, and the best before it
let dealt = "", daily = false; // the day whose greens that run is on, and whether it is the first one of that day, which everybody gets
let wish = null; // the game on screen while the friend's own is not open yet. The address keeps asking for theirs
let mode = "regular", nine = null, round = null, k = 0; // nine is what loadGame gave, k the hole on screen
const UNITS = ["cups", "inches"]; // of the aim. Each has its own button, so a tap picks what it says
let hole = null, ball = null, cup = null, aim = null, peek = null, lesson = null, answer = null;
let phase = "load"; // load, aim, roll, rest, over
let covered = ""; // the words that a pull back at its start covers up
let news = ""; // what a player who has just opened this game must hear first. It goes with the first hole
let help = () => ""; // the line of help over the putt on screen, in the unit of the moment
let calm = 0; // a tap on the green before this time is one too many
let onward = null; // while a ball lies still and the next putt is about to come by itself: brings it now
let paper = null; // takes the burst over the green away
let hooked = false; // the player has holed a one-putt since the page opened, the moment to offer the sound
let sloped = false, ruled = false; // a new player has been told what the arrows mean, and what a gimme is
let run = 0; // goes up when a roll or a pause must not go on
let frame = 0;
let heat = 0; // how hot the ball is from a run of one-putts. Set at the aim, so it never tells how the putt ends
let demoFrom = Infinity; // when the ghost thumb starts, in ms of performance.now()
const DEMO_WAIT_MS = 1600, DEMO_AGAIN_MS = 2600; // after the putt is up, and after a thumb that made no putt
let best = false; // the round on the result screen has fewer putts than any before it
const examples = {}; // rounds opened with r=, by mode. Never saved, never sent.
const replaying = { ...history.state?.replaying }; // the games whose replay is on screen: a reload comes back to it, a new visit to the round that counts
const asked = new Set(), waiting = new Set(); // rounds sent to the score service since the page opened, and those it has not answered

const count = () => nine.holes.length;
/** The tutorial, Sudden Death and a match: nothing counts for the day, nothing is kept hole by hole and nothing is sent. */
const free = (m = mode) => m === "practice" || m === "sudden" || m === "match";
const live = () => day === today && !examples[mode] && !free(); // a round counts for the day it began, wherever the clock goes meanwhile
/** The rules the round began with, or the day's before its first stroke: the row, and what it says for this game. */
const row = () => rulesFor(mode === "match" ? duel.day : day, round.rules);
/** The colors of the ball and the flag: the player's own, or those of whoever putts next in a match. */
const tint = () => (mode === "match" ? duel.tint() : hotTint(memory.tint(), heat));
const rules = () => (mode === "sudden" || mode === "match" ? { ...gameRules(row(), mode), gimmeFt: 0 } : gameRules(row(), mode));
const scoresOf = (r) => r.holes.map((h) => h.n);
const sameRound = (a, b) => JSON.stringify([scoresOf(a), a.strokes, a.ball]) === JSON.stringify([scoresOf(b), b.strokes, b.ball]);
const finished = (r, m = mode) => r?.holes.length === HOLES[m]; // never for practice
const keyOf = (d, m) => `${d}:${m}`;
/** The putts of the round that stands when the one on screen is another. */
const standing = () => (round.again ? memory.done(day, mode) : null);
/** Nobody has taught this player yet. One famous putt teaches too little to count, so today's nine still offers the tutorial after it. */
const newcomer = () => !set.practiced && !examples[mode] && !memory.before && !memory.list.some((e) => mode === "famous" || e.m !== "famous");
/** The first putt of a player's first round: one line of help and no buttons under it. */
const fresh = () => mode === "regular" && k === 0 && !round.strokes && !round.holes.length && newcomer();
/** The first putt of the day's nine, and the famous putt that ends it, in a round that can count. */
const scoring = () => mode === "regular" && live() && !round.again && !round.strokes;
const opens = () => scoring() && k === 0 && phase === "aim";
const ninth = () => scoring() && k === 8 && Boolean(hole.famous);
const say = (text) => { $("say").innerHTML = V.keep(text); };
/** A word on a pull that was no putt. The help over the putt comes back after it, also when the next pull has covered it by then. */
let remarked = 0;
function remark(text) {
  clearTimeout(remarked);
  say(text);
  const mine = $("say").innerHTML;
  remarked = setTimeout(() => {
    if (phase !== "aim") return;
    if (covered === mine) covered = V.keep(help());
    if ($("say").innerHTML === mine) say(help());
  }, 2500);
}
function enter(next) {
  phase = next;
  walk.drop();
  $("play").dataset.phase = next;
  if (next !== "aim") $("thumb").hidden = true;
  if (next !== "rest") quit();
  if (next !== "aim") $("sound-ask").hidden = true;
}
/** The ball lies still: `fn` runs in `ms`, or sooner at a tap. */
function soon(ms, fn, { skips = true } = {}) {
  const turn = run, go = () => {
    clearTimeout(timer);
    if (turn !== run || (skips && onward !== go)) return;
    onward = null;
    fn();
  }, timer = setTimeout(go, ms);
  onward = skips ? go : null;
  calm = performance.now() + 250;
}
/** What lay over the green goes: the call, the burst and the wait for the next putt. */
function quit() {
  onward = null;
  paper?.();
  paper = null;
  $("call").hidden = true;
}
/** A short knock where the phone has one. It goes with the sound. iPhones have none, so nothing depends on it. */
const buzz = (ms) => { if (set.sound && !still.matches) navigator.vibrate?.(ms); };

// ---------------------------------------------------------------- opening a game

function roundFor(next) {
  if (free(next)) return freshRound();
  if (examples[next]) return examples[next];
  const played = memory.done(day, next) !== null;
  if (replaying[next] && played) return memory.round(day, next, true) ?? freshRound(true);
  return memory.round(day, next) ?? memory.round(day, next, true) ?? freshRound(played);
}

/** Picks the run to play. One left in the middle goes on at the putt it was at: its holes say what the page needs of putts that went in. */
function takeRun(opening) {
  const now = runDay(), run = Sudden.nextRun({ dare, kept: set.daily, today: now });
  ({ d: dealt, seed, daily } = run);
  opening.rules = rulesFor(now).key;
  opening.holes = Array.from({ length: run.made }, () => ({ holed: true, n: 1 }));
  longest = run.made ? set.daily.before : set.sudden;
}

async function open(next, { notice = "", focus = false } = {}) {
  const turn = ++run;
  if (next !== "match") duel.leave();
  best = false;
  foe = null;
  cancelAnimationFrame(frame);
  hands.drop();
  sound.stop();
  finale.stop();
  endReveal();
  if (phase === "over") scrollTo(0, 0);
  enter("load");
  mode = next;
  keepAddress();
  const slow = setTimeout(() => turn === run && say(V.LOADING), 200), opening = roundFor(mode);
  if (mode === "sudden") takeRun(opening);
  let got;
  try {
    got = mode === "match" ? await loadMatch(dayEntry(calendar, duel.day), duel.deal) : mode === "sudden" ? await loadRun(dayEntry(calendar, dealt), seed) : await loadGame(mode, entry, rows, opening.shot, finished(opening));
  } catch {
    if (turn === run) failed();
    return;
  } finally {
    clearTimeout(slow);
  }
  if (turn !== run) return;
  $("app-error").hidden = $("app-loading").hidden = true;
  nine = got;
  round = opening;
  $("game").classList.toggle("is-major", mode === "major");
  $("game").classList.toggle("is-famous", mode === "famous");
  $("game").classList.toggle("is-duel", mode === "match");
  for (const b of $("modes").children) b.setAttribute("aria-pressed", String(b.dataset.mode === mode));
  games();
  const at = mode === "match" ? duel.begin(nine.spots, rules()) : round.holes.length; // null after a match that is over
  if (finished(round) || at === null) {
    finish();
    if (focus) $("answer").focus({ preventScroll: true });
    return;
  }
  k = at;
  tee(notice);
  if (focus) (shown("tale") ? $("tale-go") : $("view")).focus({ preventScroll: true });
}

const shown = (id) => !$(id).hidden;

function failed() {
  $("app-error").hidden = false;
  $("app-loading").hidden = true;
  say("");
}

/** A reload comes back to the same game. A friend's card stays with the game it was played in. */
function keepAddress() {
  if (friend?.mode === mode) wish = null; // it is open now
  const url = new URL(location.href), q = url.searchParams, waits = wish === mode, asks = waits ? start.m : mode;
  const put = (key, value) => (value ? q.set(key, value) : q.delete(key));
  put("match", duel.code);
  put("m", asks === "regular" || (asks === "match" && duel.code) ? "" : asks);
  put("r", examples[mode] ? start.r : "");
  put("c", waits ? start.c : friend?.mode === mode ? friend.card : "");
  const dared = mode === "sudden" && dare, ran = q.has("s");
  put("p", dared ? dare.pull : waits ? start.pulls : friend?.mode === mode ? friend.pulls : "");
  put("s", dared ? dare.seed : "");
  put("b", dared ? dare.made : "");
  if (dared) q.set("d", dare.d);
  else if (ran) q.delete("d"); // it was the day of a friend's run
  history.replaceState({ replaying }, "", url);
}

const majorOpen = () => Boolean(examples.major) || memory.done(day, "regular") !== null;
/** Each game's button says where that game stands today. A locked one still answers a tap, to say why. */
function games() {
  const state = (m) => {
    const under = free(m) || examples[m] ? null : memory.round(day, m);
    return V.gameState({ mode: m, on: m === mode, over: phase === "over", best: m === "sudden" ? set.sudden : 0, daily: m === "sudden" && set.daily?.d === runDay() ? set.daily : null, putts: free(m) || examples[m] ? null : memory.done(day, m), holes: under?.holes.length, strokes: under?.strokes, locked: m === "major" && !majorOpen(), example: Boolean(examples[m]) });
  };
  // The tutorial leaves the row once it has done its work, and a phone never has room for it: it stands under the green there. One famous putt teaches too little, as in newcomer().
  const taught = set.practiced || Boolean(memory.before) || memory.list.some((e) => e.m !== "famous");
  $("modes").querySelector('[data-mode="practice"]').hidden = taught && mode !== "practice";
  showGames(Object.fromEntries([...$("modes").children].map((b) => [b.dataset.mode, state(b.dataset.mode)])));
}

/** The row over the sign, and in a match the heading. `settled` is true when a putt has just ended: the row then keeps its height, so the green does not move. */
function showStatus(settled = false) {
  if (!foe || opens()) foe = friend?.mode === mode ? { card: friend.card } : mode === "regular" && live() && !round.again ? friends.rival() : null; // the leader at the first putt stays the one to beat
  const row = $("status"), flag = foe && standingFlag(foe, scoresOf(round), round.strokes, settled);
  const text = flag || mode === "match" ? "" : mode === "sudden" ? Sudden.status(dare) : V.status({ mode, day, today, standing: standing(), friend: !foe && scoring() ? friends.awaited() : "", example: Boolean(examples[mode]) });
  row.style.minHeight = settled && !row.hidden ? `${row.offsetHeight}px` : "";
  row.innerHTML = V.keep([news, text].filter(Boolean).join(" "));
  if (flag) row.append(flag);
  const bare = !news && !text && !flag;
  row.hidden = bare && !foe; // in a match it holds the place of the flag
  if (!settled) row.classList.toggle("is-over-ask", bare); // on a phone the first flag takes the place of the heading
  showDare(foe, k === 0);
  return flag?.textContent ?? "";
}

// ---------------------------------------------------------------- one putt

/** Puts the view behind the ball at the first putt of hole k, or at the lie the round was left at. */
function tee(notice = "") {
  resting = false;
  if (mode === "match") duel.next();
  const spot = nine.spots?.[k], putts = nine.holes[k].putts, putt = spot ?? putts[mode === "major" ? "major" : "regular"];
  hole = nine.holes[k];
  cup = spot ? spot.cup : putt.hole;
  ball = round.ball ?? putt.ball;
  news = notice;
  layout(false);
  showStatus();
  showSign({ mode, k, hole });
  address();
  const first = newcomer() && !round.strokes && (mode === "famous" || k === 0), of = { ft: lineTo().L / FT, riseIn: (height(hole, ...cup) - height(hole, ...ball)) / IN };
  help = mode === "practice" ? coach : mode === "match" ? () => (newcomer() && !duel.begun ? "Pull back. Let go. Closest wins." : duel.help(k)) : () => V.tip({ mode, k, ...of, keys: mouse.matches, fresh: first, famous: hole.famous, daily, forBest: mode === "sudden" && longest > 0 && k === longest });
  say(help());
  showTale(hole.famous && !round.strokes && !round.again ? V.tale(hole.famous, { mode, now: day === today }) : null);
  if (mode === "match" && duel.me !== null && !duel.mine(k)) sitOut();
  else if (mode === "match") callTurn();
  offerSound();
  finale.tee();
  if (k === count() - 1 && live() && !round.again) finale.near(() => phase === "aim" && ninth());
}

const coach = () => V.coach({ k, ground: hole, ball, cup, rules: row() });

function address() {
  aim = peek = lesson = answer = null;
  heat = round.strokes ? 0 : heatOf(streak(), mode);
  sound.hush();
  $("next").hidden = true;
  if (mode === "practice") {
    const read = countRead(hole, ball, cup, row());
    if (read.count) lesson = read;
  }
  const w = V.puttWords({ ground: hole, ball, cup, ft: round.strokes ? null : nine.lengths[k] });
  $("length").textContent = w.length;
  $("rise").textContent = w.rise;
  $("rise-said").textContent = w.said;
  const rise = climb(hole, ball, cup);
  showClimb(rise);
  $("side-words").innerHTML = V.keep(V.sideWords(rise.up));
  $("game").classList.toggle("is-fresh", fresh());
  enter("aim");
  look();
  maps();
  tools();
  card();
  demoFrom = performance.now() + DEMO_WAIT_MS;
  redraw();
}

const maps = (now) => drawMaps({ hole, ball, cup, tint: tint(), bare: mode === "major" }, now); // The Major has no arrows on its first screen

/** A player who has never putted sees the pull done once before they try it. */
const teaches = () => newcomer() && mode !== "major" && !round.strokes && !round.holes.length && !(mode === "match" && duel.begun) && !shown("tale") && !scene.waits;

/** The ghost thumb at this moment. Gives the line that goes with it, or null. */
function demo(now) {
  if (scene.waits) demoFrom = now + DEMO_WAIT_MS; // the 3D green is on its way, and the thumb starts once it shows
  const on = !aim && !walk.on && now > demoFrom && teaches(), thumb = $("thumb");
  if (!on) {
    thumb.hidden = true;
    return null;
  }
  const { ux, uy, L } = lineTo(), { down, show, aim: ghost } = demoAt(now - demoFrom, { height: scene.height, L, rules: row() });
  thumb.hidden = false;
  thumb.style.opacity = show;
  thumb.style.transform = `translate(${Math.round(START[0] * $("view").clientWidth)}px, ${(START[1] * scene.height + down).toFixed(1)}px)`;
  return ghost && { a: Math.atan2(uy, ux) + ghost.a, m: ghost.m };
}

function look(toward = null) {
  scene.show({ hole, ball, cup, major: mode === "major", plain: !set.colors, tint: tint(), heat, unit: set.aimUnit, rules: rules(), night: mode === "regular" && Boolean(hole.famous), toward });
}

/** In play the arrows keep moving, and so does a player on a walk, so frames keep coming. Otherwise one frame for each change. `now` draws the first one at once. */
function redraw(now = false) {
  cancelAnimationFrame(frame);
  const net = set.grid && mode !== "major", moving = net && !still.matches;
  let last = 0;
  const paint = (t) => {
    if (phase !== "aim") return;
    const ghost = moving ? demo(performance.now()) : null;
    if (!moving || aim || ghost || walk.moving || t - last > 30) {
      last = t;
      const stand = walk.on ? scene.stand(walk.step(performance.now()), walk.moving) : null;
      scene.draw({ phase, at: ball, aim: aim ?? ghost, peek, lesson, grid: net, beat: moving ? (t / 2000) % 1 : null, walk: stand });
    }
    if (moving || walk.moving) frame = requestAnimationFrame(paint);
  };
  if (moving && !now) frame = requestAnimationFrame(paint);
  else paint(0);
}

/** The putt that goes in from here, worked out when it is first needed. */
function right() {
  if (answer) return answer.v ? answer : null;
  const { stimp, cup: wide } = rules(), v = solve(hole, ball, cup, stimp, wide);
  answer = { v };
  if (!v) return null;
  answer.path = roll(hole, ball, v, cup, stimp, wide).path.map((p) => [p[1], p[2]]);
  answer.ft = (v[0] * v[0] + v[1] * v[1]) / dotSpeed(0, stimp) ** 2 - 1;
  answer.deg = Math.atan2(v[1], v[0]) * 180 / Math.PI;
  return answer;
}

/** The putt counts at release, before the ball rolls: a reload or a mode change comes back to where it left the round. */
function book(r, path, { a, m }, p) {
  round.rules ??= row().key;
  const { ux, uy, L } = lineTo(), strokes = round.strokes + 1;
  if (strokes === 1 && !round.holes.length) round.began = Date.now();
  const lie = r.holed ? cup : r.lie, left = Math.hypot(lie[0] - cup[0], lie[1] - cup[1]);
  const { gimmeFt } = rules(), gimme = !r.holed && left <= gimmeFt * FT ? gimmeFt : 0, picked = !r.holed && !gimme && strokes >= MOST;
  const close = r.holed ? null : V.closeCall(closest(path, cup), left);
  const past = (p) => (p[0] - ball[0]) * ux + (p[1] - ball[1]) * uy - L, y = r.holed ? 0 : past(r.end);
  const best = r.holed ? null : right(), side = best && V.missSide(path, ball, cup, breakIn(ball, cup, best.v));
  let marks = null;
  if (best) {
    const deg = a * 180 / Math.PI, turnTo = deg + ((best.deg - deg + 540) % 360 + 360) % 360 - 180;
    marks = grade(L / FT, m / FT, deg, best.ft, turnTo, path.some((p) => past(p) >= 0));
  }
  const stop = { holed: r.holed, x: (r.end[0] - cup[0]) * uy - (r.end[1] - cup[1]) * ux, y, side, low: lowSide(ball, cup, best?.v), ft: nine.lengths[k], pace: best ? m / FT - best.ft : null, aim: marks?.offIn ?? null, p };
  const first = round.first ?? stop;
  if (mode === "sudden" && daily) daily = memory.puttDaily(dealt, round.holes.length, r.holed); // refused, it goes on as a run like any other
  const out = mode === "sudden" && !r.holed, down = r.holed || gimme || picked || out;
  if (hole.famous || (mode === "regular" && k === 8)) round.shot = { id: hole.famous?.id ?? null, ft: nine.lengths[k] };
  // tally() counts how far a round got, never the score.
  const kind = free() || mode === "famous" ? mode : round.again ? "again" : day !== today ? "past" : mode, counts = !examples[mode] && !set.leaveOut;
  if (counts && strokes === 1 && !round.holes.length) tally("game", `${kind} start`);
  if (counts && kind === "sudden" && daily && !round.holes.length) tally("feature", "todays-run"); // the start above counts any run
  if (counts && down && !out && round.holes.length < 9) tally("game", `${kind} ${round.holes.length + 1}`);
  if (down) {
    round.holes.push({ ...first, n: Math.min(MOST, strokes + (gimme ? 1 : 0)) });
    Object.assign(round, { strokes: 0, ball: null, first: null });
  } else Object.assign(round, { strokes, first, ball: lie });
  const last = out || (down && round.holes.length === count());
  if (last && round.began !== null) round.secs = Math.round((Date.now() - round.began) / 1000);
  if (last) complete();
  else keep();
  return { strokes, lie, left, gimme, picked, stop, close, side, marks, times: best && m / FT / best.ft, down, last };
}

/** The putt is rolled as the link to a friend would give it back, a fraction of a pixel from where the thumb let go. */
function hit(hand) {
  const p = pack(hand, ball, cup), { a, m } = unpack(p, ball, cup) ?? hand;
  const turn = ++run, { stimp, cup: wide } = rules(), v = dotSpeed(m / FT, stimp);
  const r = roll(hole, ball, [v * Math.cos(a), v * Math.sin(a)], cup, stimp, wide);
  const beside = mode === "match" && duel.me !== null ? duel.arriving(k) : [];
  const path = r.path.map((p) => [p[1], p[2]]), putt = { r, path, ...(mode === "match" ? strike(r, path, p) : book(r, path, { a, m }, p)) };
  cancelAnimationFrame(frame);
  enter("roll");
  aim = null;
  $("game").classList.remove("is-fresh"); // the headline goes
  tools();
  say("");
  sound.tap(v);
  buzz(10);
  if (still.matches) {
    if (r.holed) sound.drop(0.3);
    return settle(putt);
  }
  watch({ scene, path, holed: r.holed, cup, look, heard: { roll: sound.roll, drop() { sound.drop(); buzz(25); } }, alive: () => turn === run, next: (fn) => { frame = requestAnimationFrame(fn); }, over: () => settle(putt), others: beside });
}

const MISS_MS = 1000, TAP_MS = 500; // from a miss to the next putt, and from a putt that is in to the first tap on the green that goes on
/** One-putts in a row up to the hole just played. */
const streak = () => round.holes.length - 1 - round.holes.findLastIndex((h) => h.n !== 1);

/** How to fix the putt just hit, or "" for one that went in, in The Major, and where nothing goes in. A new player's first ball down the slope gets what the arrows mean. */
function fixOf({ marks, times, side }) {
  if (!marks || mode === "major") return "";
  const slope = side === "low" && !sloped && mode === "regular" && newcomer();
  sloped ||= slope;
  return V.fix(marks, times, slope);
}

/** The ball has stopped: show what book() wrote down. */
function settle(putt) {
  if (mode === "match") {
    enter("rest");
    return settleMatch(putt);
  }
  const { r, path, strokes, lie, left, gimme, picked, stop, close, down, last } = putt, best = r.holed ? null : right(), fixed = fixOf(putt);
  enter("rest");
  if (last) yours(); // not at release, though the round counts from there: the row of games would tell how the putt ends
  if (mode === "sudden") return settleRun(putt, fixed);
  const putts = down ? round.holes[k].n : strokes, run = down && putts === 1 ? streak() : 0, matched = run ? hole.famous : null, ends = matched && ninth();
  const called = V.call({ holed: r.holed, down, putts, ft: nine.lengths[k], run, short: stop.y < 0, left: r.holed ? Math.hypot(ball[0] - cup[0], ball[1] - cup[1]) : left, close, gimme, picked, famous: matched, day, k });
  const rest = showEnd(putt, best && mode !== "major" ? best.path : null);
  if (run) sound.onePutt(still.matches ? 0.8 : 0, run);
  sound.clap(called.tier, still.matches ? 0.5 : 0);
  $("next").hidden = !down; // the call makes room for it
  call(called);
  hooked ||= run > 0;
  if (ends) finale.fireworks({ box: $("play"), flag: memory.tint().flag, hole });
  else celebrate(called.tier);
  const { ms: more, line } = strokes === 1 ? showTheirs(rest, { wait: called.tier > 2 ? 2200 : THEIRS_MS, draws: !ends, inRow: !down }) : NO_BALL; // the fireworks keep the view
  if (foe && (down || !line)) $("aim-said").textContent = [line, showStatus(true)].filter(Boolean).join(" ");
  card();
  if (down) {
    say(V.afterHole({ mode, called, putts, gimme, fixed, last, explain: newcomer() && !ruled, theirs: line }));
    ruled ||= gimme > 0;
    $("next").textContent = !last ? (mode === "practice" ? "Next lesson" : "Next hole") : mode === "practice" ? "Play today's nine" : mode === "famous" ? "See how you did" : "See my score";
    calm = performance.now() + TAP_MS;
    $("next").focus({ preventScroll: true });
    $("next").scrollIntoView({ block: "nearest" });
    return;
  }
  say(V.afterMiss({ called, left, offGreen: r.off_green, fixed }));
  soon(MISS_MS + more, () => {
    ball = lie;
    address();
    if (foe && k === count() - 1) showStatus(true); // one putt on, another one may win it
    if (mode === "major") return say(help());
    if (mode === "practice") help = coach;
    say(help());
    if (fixed && mode !== "practice") remark(V.lastPutt(fixed)); // for a moment, so it is never taken for advice on the putt to come
  });
}

/** The picture of a putt that is over, and what it shows. One that dropped keeps the view into the cup. */
/** Balls that lie still, for scene.js, which draws them as it draws balls on their way. */
const atRest = (balls) => (balls.length ? { balls: balls.map(({ at, ball }) => ({ path: [at], track: trackOf([at], hole), holed: false, ball })), step: 0 } : undefined);
function showEnd({ r, path }, good, others) {
  const rest = { phase, at: r.end, trail: path, right: good, holed: r.holed, others };
  sight = inSight({ r, path });
  scene.draw(r.holed && !still.matches ? undefined : { ...rest, zoom: still.matches ? 1 : 1 + PACE_ZOOM, focus: r.end });
  return rest;
}
function celebrate(tier, flag = tint().flag) {
  if (tier && !still.matches) paper = burst($("play"), flag, Math.min(4, tier));
}

const NO_BALL = { ms: 0, line: "" }, THEIRS_MS = 900, THEIRS_MORE_MS = 1500; // after the ball stops, and how much longer the picture then stays
/** The friend's putt from this spot, once the player's own is over: before that it would give the read away. Null without one. */
function theirs() {
  const at = { hole, ball, cup, rules: mode === "sudden" ? rules() : gameRules(rulesFor(day), mode) }; // the day's, whatever this round began with
  if (mode === "sudden") return dare && round.holes.length === dare.made + 1 ? theirPutt(dare.pull, { ...at, holed: false }) : null;
  const k = round.holes.length - (round.strokes ? 0 : 1);
  if (friend?.mode !== mode || (mode === "regular" && k === 8 && !hole.famous && entry.ninth)) return null; // the famous 9th did not load here
  return theirPutt(pullAt(friend.pulls, k), { ...at, holed: friend.card[k] === "1" });
}

/** Says where the friend's ball ended, then steps back to where both putted from and shows the two. Gives the ms that takes and the line, which
 *  stays out of the row over the sign when who is up goes there. */
function showTheirs(rest, { wait = THEIRS_MS, draws = true, inRow = true } = {}) {
  const got = theirs(), turn = run;
  if (!got) return NO_BALL;
  const line = theirLine(got), row = $("status");
  if (inRow) {
    row.style.minHeight = `${row.offsetHeight}px`; // a shorter line must not move the green
    row.innerHTML = `<b>${V.keep(line)}</b>`;
  }
  $("aim-said").textContent = line;
  if (!draws) return { ms: 0, line };
  setTimeout(() => {
    if (turn !== run || phase !== "rest") return;
    $("call").hidden = true;
    look(); // the camera goes back behind the spot
    scene.draw({ ...rest, theirs: got });
  }, still.matches ? 0 : wait);
  return { ms: THEIRS_MORE_MS, line };
}

const made = () => round.holes.filter((h) => h.holed).length;

/** The ball of a run has stopped. A holed one brings up the next putt by itself, a miss shows the line that goes in and then the board. */
function settleRun(putt, fixed) {
  const { r, left, stop, close, last } = putt, n = made(), pro = Math.ceil(Sudden.inARow("tour")), best = longest > 0 && n === longest + 1, big = r.holed && (n === pro || n % 5 === 0 || best);
  const rest = showEnd(putt, r.holed ? null : right()?.path ?? null);
  if (r.holed && n >= set.sudden) { // at once, so closing the page does not lose it. Level counts too: a setting changed in mid-roll has read today's putt already
    memory.set({ sudden: n });
    yours();
  }
  card();
  const { ms: more } = showTheirs(rest);
  if (r.holed) {
    const called = { text: Sudden.inRow(n), sub: best ? "Your best yet." : n === pro ? "Past a Tour pro." : "", tier: big ? 4 : Math.min(3, n) };
    call(called);
    say(V.forEars(`${called.text}. ${called.sub}`));
    sound.onePutt(still.matches ? 0.8 : 0, n);
    sound.clap(called.tier, still.matches ? 0.5 : 0);
    hooked = true;
    celebrate(big ? 4 : 1);
  } else {
    const called = V.call({ holed: false, down: false, short: stop.y < 0, left, close });
    call(called);
    say(V.afterMiss({ called, left, offGreen: r.off_green, fixed }));
  }
  soon((last ? 1700 : big ? 1500 : 900) + more, () => {
    if (last) {
      finish({ fresh: true });
      $("answer").focus({ preventScroll: true });
    } else {
      k = round.holes.length;
      tee();
    }
  }, { skips: !last }); // a tap never ends a run, since the second one would land on the board
}

// ---------------------------------------------------------------- a match. match.js has the rules, match-page.js the score and the board

/** Once the camera stands still behind the ball. */
function steady(fn) {
  const turn = run;
  requestAnimationFrame(function wait() {
    if (turn !== run) return;
    if (scene.settled()) fn();
    else requestAnimationFrame(wait);
  });
}

/** Says whose turn it is, for a moment and only until the next pull. The ball, the flag and the row over the green keep saying it. */
function callTurn() {
  const turn = run;
  steady(() => {
    if (phase !== "aim" || aim) return;
    sight = inSight({ r: { end: ball }, path: [] });
    call(duel.turnCall());
    $("game").classList.remove("makes-room"); // the length of the putt stays
    setTimeout(() => { if (turn === run && phase === "aim") $("call").hidden = true; }, 1500);
  });
  say(`${V.forEars(`${duel.turnCall().text}.`)}${help()}`);
}

/** A strike counts at release, as every putt does. */
function strike(r, path, p) {
  const left = Math.hypot(r.end[0] - cup[0], r.end[1] - cup[1]), putt = { holed: r.holed, at: r.end, left: r.holed ? 0 : left };
  if (!set.leaveOut && !duel.begun) tally("game", "match start");
  const last = duel.strike(k, p, putt);
  if (!set.leaveOut && last && k < 9) tally("game", `match ${k + 1}`);
  return { putt, last, close: r.holed ? null : V.closeCall(closest(path, cup), left) };
}

/** A ball of a match has stopped. The next player gets a clean green: where this one went would give the read away. After the last, all of them show. */
function settleMatch(hit) {
  const { putt, last, close } = hit, called = duel.puttCall(putt, close);
  showEnd(hit, null, duel.me === null ? undefined : atRest(duel.lying(k).filter((b) => !b.holed && b.at !== putt.at)));
  call(called);
  say(V.forEars(`${called.text}. ${called.sub}`));
  if (putt.holed) sound.onePutt(still.matches ? 0.8 : 0, 1);
  if (duel.me !== null) soon(900, others);
  else soon(last ? 1000 : 1200, last ? settleHole : tee);
}

// With each player on a phone of their own: a friend's ball rolls here once this player has putted, and until then only that it did is said.

let resting = false; // this player has putted, every ball here lies still, and somebody has not putted yet

/** What lies on the green now, in the player's own picture. */
function showLying() {
  const list = duel.lying(k), own = duel.own(k);
  look();
  scene.draw({ phase, at: own?.at ?? cup, holed: !own || own.holed, theirs: list, others: atRest(list.filter((b) => !b.holed && b.at !== own?.at)) });
}

/** After a ball has stopped: the next friend's, or the end of the hole, or the wait for who is still to putt. */
function others() {
  duel.catchUp();
  const list = duel.arriving(k);
  resting = false;
  $("match-skip").hidden = true;
  if (list.length) return rollTheirs(list);
  if (duel.closed(k)) return settleHole();
  quit();
  showLying();
  say(help());
  resting = true;
  offerSkip();
}

function rollTheirs(list) {
  const turn = ++run, [first, ...rest] = list, lain = duel.lying(k).filter((b) => !b.holed && !list.some((n) => n.at === b.at));
  const stopped = () => {
    enter("rest");
    const called = duel.stopLine(first.seat, first);
    showLying();
    sight = [cup, ...duel.lying(k).map((b) => b.at)];
    call(called);
    say(V.forEars(`${called.text}.`));
    soon(900, others);
  };
  quit();
  if (still.matches) return stopped();
  enter("roll");
  duel.show(first.seat);
  look();
  sound.tap(1.5);
  watch({ scene, path: first.path, holed: first.holed, cup, look, heard: { roll: sound.roll, drop: sound.drop }, alive: () => turn === run, next: (fn) => { frame = requestAnimationFrame(fn); },
    over() { duel.show(duel.me); stopped(); }, others: [...rest, ...(atRest(lain)?.balls ?? [])] });
}

/** Somebody has not putted for a long time: the others may go on. */
function offerSkip() {
  const turn = run, late = duel.late(k);
  duel.skipIdle(k);
  $("match-skip").hidden = !late.length;
  if (late.length) $("match-skip").textContent = duel.lateLine(late);
  else setTimeout(() => { if (turn === run && resting) offerSkip(); }, Math.min(60000, duel.lateIn(k)) + 100);
}
$("match-skip").addEventListener("click", () => {
  $("match-skip").hidden = true;
  duel.skip(k, duel.late(k));
});

/** This seat has putted here before a reload, or has no part in an extra hole. */
function sitOut() {
  run++;
  cancelAnimationFrame(frame);
  duel.pass(k);
  enter("rest");
  others();
}

/** News from the other phones. */
function arrived() {
  if (mode !== "match" || phase === "load" || phase === "roll") return; // others() asks once the balls lie still
  duel.catchUp();
  if (phase === "over") return duel.board();
  if (phase === "aim" && duel.now !== k) { // the others went on without this phone
    duel.settle((duel.now ?? k + 1) - 1);
    if (duel.now === null) return finish({ fresh: true });
    k = duel.now;
    return tee();
  }
  if (phase === "aim" && !aim) say(help());
  else if (phase === "rest" && resting) others();
}

/** Every ball of the hole where it lies, then whose hole it is, then the next one. */
function settleHole() {
  const turn = run, balls = duel.balls(k), { at, holed } = balls.at(-1) ?? { at: cup, holed: true }; // none when everybody was skipped
  const picture = { phase, at, holed, theirs: balls, others: atRest(balls.slice(0, -1).filter((b) => !b.holed)) };
  quit();
  look();
  scene.draw({ ...picture, flag: duel.plain });
  steady(() => setTimeout(() => {
    if (turn !== run) return;
    const called = duel.holeCall(k);
    duel.settle(k);
    sight = [cup, ...balls.map((b) => b.at)];
    scene.draw({ ...picture, flag: duel.cheer(k) });
    call(called);
    card();
    say(V.forEars(`${called.text}. ${called.sub}`));
    if (called.tier) sound.onePutt(still.matches ? 0.8 : 0, called.tier);
    celebrate(called.tier, duel.cheer(k));
    soon(2000, () => {
      if (duel.over) {
        finish({ fresh: true });
        return $("answer").focus({ preventScroll: true });
      }
      k++;
      tee();
    }, { skips: !duel.over });
  }, still.matches ? 0 : 500));
}

/** The board of the run that has ended. */
function board() {
  const n = made(), { list, before, met } = memory, best = Math.max(n, set.sudden);
  showRun({ made: n, best, isBest: n > longest, dare, daily, waits: Sudden.waits(set.daily, runDay()), seed, day: dealt, open: memory.done(today, "regular") === null,
    pull: round.holes[n]?.p ?? "", green: nine.spots[Math.min(n, count() - 1)].hole,
    before: longest, state: { list, before, calendar, famous, met, sudden: best, today } });
}

function lineTo() {
  const dx = cup[0] - ball[0], dy = cup[1] - ball[1], L = Math.hypot(dx, dy);
  return { ux: dx / L, uy: dy / L, L };
}

function keep() {
  if (!examples[mode] && !free()) memory.keepRound(day, mode, round);
}

// ---------------------------------------------------------------- the end of a round

/** The last putt is down: the round counts, or not, and goes to the score service. A replay is only kept. */
function complete() {
  if (mode === "practice") return memory.set({ practiced: true });
  if (mode === "sudden") return;
  if (examples[mode]) return;
  let counted = false;
  if (!round.again) {
    const s = scoresOf(round), h = mode === "famous" ? null : rankOf(mode, s.reduce((a, b) => a + b, 0), missFeet(round.holes, row()), nine.shift, row());
    counted = memory.finish({ d: day, m: mode, s, h, f: firstPutts(round.holes) }, live());
    if (counted && h !== null) memory.meet({ id: golferFor(h > 30 ? null : h, day, mode, s).id, d: day });
    best = counted && newBest(memory.list, { d: day, m: mode, s }, row().plays, (e) => rulesFor(e.d, memory.round(e.d, e.m)?.rules).plays, memory.before);
    round.again = live() && !counted; // another tab finished first
  }
  keep();
  if (counted) send(day, mode);
}

/**
 * Sends the round that counts for a day. A round sent before is safe to send again: the service keeps the first, and the answer brings
 * the day's totals up to date. The service's own rounds come first, so a score from another browser stands over this one.
 * Without an answer the round may go again: with the signal back, the next time the page shows, and until the next day is over.
 */
async function send(d, m) {
  const key = keyOf(d, m), mine = memory.standing(d, m);
  if (set.leaveOut || asked.has(key) || !mine) return;
  asked.add(key);
  waiting.add(key);
  const got = set.forget && (await forget(memory)) === null ? null : await sendRound(mine, memory.player(), extraOf(mine, memory.round(d, m)));
  waiting.delete(key);
  if (got) memory.merge(got, mine);
  else asked.delete(key);
  catchUp();
  if (got) friends.heard(got.groups);
}

/** Rounds the service has no word of. It takes a round until the day after. */
function sendWaiting() {
  const now = localDay();
  for (const e of memory.unsent([dayOf(later(now, -1)), now])) send(e.d, e.m);
}

/** The memory changed under the page: another tab, the score service or "Delete my scores". The round on screen follows it. */
function catchUp() {
  if (!calendar) return;
  for (const m of Object.keys(replaying)) if (memory.done(day, m) === null) delete replaying[m];
  for (const box of switches) box.checked = set.leaveOut;
  yours();
  if (mode === "sudden" && daily && phase === "aim" && !memory.atDaily(dealt, round.holes.length)) return void open(mode); // a second tab has putted in today's run, or it was deleted
  if (phase === "load" || !round || free() || examples[mode]) return;
  const now = roundFor(mode), same = sameRound(now, round);
  if (same) round = now;
  if (phase === "over") return score();
  if (!same) return void open(mode);
  if (!round.strokes && phase === "aim") showStatus(); // in the middle of a hole the row stays as it is, so the green does too. A putt on its way is booked already, and the row would tell how it ends
  tools();
}

/** What hangs on the list of rounds: the trophy room, the colors, the older nines and The Major. */
function yours() {
  showYours(memory, { calendar, famous, today });
  showTints(memory);
  if (phase === "roll") return; // settle() calls again
  $("older").hidden = $("to-older").hidden = !showOlder($("older-list"), { calendar, today, puttsOn: (d) => memory.done(d, "regular"), base: "./" });
  games();
}

/** As good as a scratch golfer, or a run past a Tour pro. */
function good() {
  if (mode === "match") return true;
  if (mode === "sudden") return made() >= Sudden.inARow("tour");
  const s = scoresOf(round), level = mode === "famous" ? null : rankOf(mode, s.reduce((a, b) => a + b, 0), missFeet(round.holes, row()), nine.shift, row());
  return mode === "famous" ? s[0] === 1 : level !== null && level <= 0;
}

/** `fresh` is true when the last putt has just dropped. A round opened again shows its result as it stood. */
function finish({ fresh = false } = {}) {
  finale.stop();
  enter("over");
  run++;
  cancelAnimationFrame(frame);
  k = -1;
  layout(true);
  if (!round.again && live()) send(day, mode);
  score();
  scrollTo(0, 0);
  if (!fresh) return;
  const landed = () => { if (best || good()) finale.fireworks({ box: (mode === "match" ? $("match-line") : $("level")).closest(".verdict"), flag: tint().flag }); };
  if (mode === "sudden") {
    yours(); // a run can win a medal
    revealRun(made(), landed);
  }
  else if (mode === "match") landed();
  else revealResult(round, landed);
}

function score() {
  if (mode === "match") return duel.board();
  if (mode === "sudden") return board();
  const example = Boolean(examples[mode]), theirs = example || !round.again ? null : memory.standing(day, mode), first = theirs && memory.round(day, mode);
  const same = first && scoresOf(first).join("") === theirs.s.join(""), standingRules = rulesFor(day, same ? first.rules : null);
  // The card in the player's own link is no friend's. One famous putt is too short to tell.
  const card = friend?.mode === mode && (mode === "famous" || friend.card !== (memory.standing(day, mode)?.s ?? []).join("")) ? friend.card : "";
  showResult({
    mode, day, course: entry.course, nine, round, example, friend: card, tint: memory.tint(), rules: row(), best,
    standing: theirs && { ...theirs, missFt: same ? missFeet(first.holes, standingRules) : null, rules: standingRules, holes: same ? first.holes : null },
    note: example ? V.EXAMPLE : V.notCounted({ mode, day, today, standing: theirs && memory.done(day, mode), kept: Boolean(first) }),
  });
  const counts = mode === "regular" && live() && memory.standing(day, mode); // null after "Delete my scores", with the round still on screen
  friends.show(counts ? { mine: counts.s, course: entry.course } : null);
  const busy = waiting.has(keyOf(day, mode));
  showField(round, { day, lengths: nine.lengths, leaveOut: set.leaveOut && !example, sent: Boolean(set.player), named: Boolean(set.groups?.length) });
  showNext({ memory, calendar, famous, rows, mode, day, today, example, news: !example && !busy, round });
}


// ---------------------------------------------------------------- what is on the page

function layout(over) {
  $("game").classList.toggle("is-over", over);
  $("result").hidden = !over || mode === "sudden" || mode === "match";
  $("match").hidden = !over || mode !== "match";
  $("run").hidden = !over || mode !== "sudden";
  for (const id of ["play", "putt", "maps", "say", "act", "status", "sign", "card"]) $(id).hidden = over;
  if (!over) return;
  showDare(null);
  for (const id of ["map-box", "settings"]) $(id).close(); // another tab may finish the round
  showTale(null);
  $("call").hidden = true;
}

const card = () => (mode === "match" ? duel.row() : showCard({ mode, nine, round, k }));

function call({ text, sub, tier }) {
  const [big, small] = $("call").children;
  [big.textContent, small.textContent] = [text, sub];
  $("call").dataset.tier = tier;
  $("call").hidden = false;
  placeCall();
}
let sight = []; // points of the ground that the call must leave in sight
/** Puts the call where it hides neither the ball, the hole nor the end of the putt. Run it once the picture of the putt is drawn. */
function placeCall() {
  const word = $("call"), stage = $("play").getBoundingClientRect();
  if (word.hidden || !stage.width) return;
  const there = (ids) => ids.map($).filter((el) => el.checkVisibility()).map((el) => { const b = el.getBoundingClientRect(); return [b.left - stage.left, b.top - stage.top, b.right - stage.left, b.bottom - stage.top]; });
  const names = (won) => scene.names.filter((n) => n.won === won).map((n) => n.at); // beside the balls of a match. The winner's name and ball come before all else
  const { x, y, gives } = roomFor({ W: stage.width, H: stage.height, w: word.offsetWidth, h: word.offsetHeight, points: scene.where(sight), names: names(false), walls: [...there(["next"]), ...names(true)], tiles: there(["putt", "mini", "sound", "trophies"]) });
  word.style.left = `${x}px`;
  word.style.top = `${y}px`;
  $("game").classList.toggle("makes-room", gives);
}
/** What just happened, on the ground: the rim of the hole, the end of the putt and its last foot. */
function inSight({ r, path }) {
  const rim = Array.from({ length: 8 }, (_, i) => [cup[0] + RH * Math.cos(i * Math.PI / 4), cup[1] + RH * Math.sin(i * Math.PI / 4)]), [x, y] = r.end;
  return [...rim, r.end, ...path.filter((p) => Math.hypot(p[0] - x, p[1] - y) < FT)];
}

function tools() {
  $("tools").hidden = fresh();
  $("walk").hidden = phase !== "aim" || fresh() || lineTo().L < WALK_FROM;
  $("colors").setAttribute("aria-pressed", String(set.colors));
  $("grid").setAttribute("aria-pressed", String(set.grid));
  for (const unit of UNITS) $(`aim-${unit}`).setAttribute("aria-pressed", String(set.aimUnit === unit));
  for (const b of document.querySelectorAll(".in-play")) b.hidden = mode === "major"; // it gives no such help
  $("line").hidden = free() || mode === "major";
  $("line").setAttribute("aria-disabled", String(round.lineUsed));
  $("line").setAttribute("aria-label", round.lineUsed ? "Hint used this round" : "Hint: show where a good putt starts. One a round.");
  $("line-left").textContent = round.lineUsed ? "Used" : "Hint";
}

// ---------------------------------------------------------------- the controls

const hands = listen($("view"), {
  view: () => (phase === "aim" && !walk.on && !scene.waits && !shown("tale") ? { cam: scene.cam, height: scene.height, rules: row() } : null),
  onAim(next, byKey) {
    aim = next;
    if (mode === "match") $("call").hidden = true;
    if (!set.grid || mode === "major" || still.matches) redraw();
    if (byKey) $("aim-said").textContent = V.aimSaid(next, ball, cup, set.aimUnit);
  },
  onPutt: hit,
  onShort: () => { if (performance.now() > calm) remark("Pull back a little farther, then let go."); },
  onBack(on) { // the thumb is back where it began: say what letting go does, then bring the words back
    if (on) covered = $("say").innerHTML;
    $("say").innerHTML = on ? "Let go here to cancel." : covered;
  },
  onCancel: () => remark("Canceled. No putt."),
});

$("modes").addEventListener("click", (e) => {
  const next = e.target.closest("button")?.dataset.mode;
  if (next === "match" && calendar) return duel.ask(day);
  if (!next || !calendar || (next === mode && phase !== "load")) return;
  if (next === "major" && !majorOpen()) {
    if (phase !== "over") return say(V.majorWhy(day === today));
    return mode === "sudden" ? showRunNote(V.majorWhy(day === today)) : showNote(V.majorWhy(day === today));
  }
  open(next);
});
/** A tap on the green goes on too, since the thumb is there. It waits until the words have been up a moment, and it never
 *  ends the round: a second tap would land on the result. */
let tapped = false;
for (const type of ["pointerdown", "pointerup", "pointercancel", "keydown"]) $("view").addEventListener(type, () => { demoFrom = type === "pointerdown" ? Infinity : performance.now() + DEMO_AGAIN_MS; });
$("view").addEventListener("pointerdown", () => { tapped = performance.now() > calm && (Boolean(onward) || (shown("next") && round.holes.length < count())); });
$("view").addEventListener("click", () => {
  if (!tapped) return;
  tapped = false;
  if (!onward && !shown("next")) return;
  calm = performance.now() + 400; // the second tap of a pair does nothing
  if (onward) onward();
  else $("next").click();
});
$("view").addEventListener("keydown", (e) => {
  if (!onward || !["Enter", " "].includes(e.key) || performance.now() < calm) return;
  e.preventDefault();
  calm = performance.now() + 400;
  onward();
});
$("next").addEventListener("click", () => {
  if (phase !== "rest") return;
  run++;
  if (round.holes.length < count()) {
    k = round.holes.length;
    tee();
    (shown("tale") ? $("tale-go") : $("view")).focus({ preventScroll: true });
  } else if (mode === "practice") playToday("regular");
  else {
    finish({ fresh: true });
    $("answer").focus({ preventScroll: true });
  }
});
$("tale-go").addEventListener("click", () => {
  showTale(null);
  demoFrom = performance.now() + DEMO_WAIT_MS / 2;
  $("view").focus({ preventScroll: true });
});
/** The settings lie in a sheet over the game. What they change shows at once behind it. */
const sheet = $("settings"), shows = () => { tools(); if (phase === "aim") { look(); redraw(); } };
$("gear").addEventListener("click", () => sheet.showModal());
$("set-close").addEventListener("click", () => sheet.close());
$("to-how").addEventListener("click", () => sheet.close());
sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); });
sheet.addEventListener("close", () => { if (phase !== "over") $("gear").focus({ preventScroll: true }); });
for (const key of ["colors", "grid"]) $(key).addEventListener("click", () => {
  memory.set({ [key]: !set[key] });
  shows();
});
for (const unit of UNITS) $(`aim-${unit}`).addEventListener("click", () => {
  memory.set({ aimUnit: unit });
  shows();
});
/** The button on the green and the one in the settings are one switch. */
const ears = [$("sound"), document.querySelector("[data-sound]")];
function showSound() {
  for (const b of ears) b.setAttribute("aria-pressed", String(set.sound));
  $("sound").title = `Turn the sound ${set.sound ? "off" : "on"}`;
}
function flipSound() {
  memory.set({ sound: !set.sound });
  sound.set(set.sound);
  showSound();
  $("sound-ask").hidden = true;
  sound.tap(2); // so the player hears that it is on
}
for (const b of ears) b.hidden = !sound.able;
for (const b of [...ears, $("sound-ask")]) b.addEventListener("click", flipSound);
const ASKED = "dd-nine-greens-sound"; // kept once the offer has been made
/** Offers the sound once, on the hole after a player's first one-putt. It goes with the next putt, or by itself, and never comes back. */
function offerSound() {
  try {
    if (!hooked || set.sound || !sound.able || localStorage.getItem(ASKED)) return;
    localStorage.setItem(ASKED, "1");
  } catch { return; } // a browser that cannot remember would ask each time
  $("sound-ask").hidden = false;
  setTimeout(() => { $("sound-ask").hidden = true; }, 7000);
}
showSound();
$("line").addEventListener("click", () => {
  if (round.lineUsed || phase !== "aim") return;
  const best = right();
  if (!best) return say("No line from here goes in. Get it close.");
  round.lineUsed = true;
  keep();
  peek = best.path.slice(0, Math.ceil(best.path.length / 2));
  say("Start it on the pink line. That was your one hint.");
  tools();
  redraw();
});
/** Today's game, and not the example round this page may have opened with. */
function playToday(next) {
  delete examples[next];
  open(next, { focus: true });
}
$("onward").addEventListener("click", (e) => {
  const next = e.target.closest("a")?.dataset.mode;
  if (!next || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  playToday(next);
});
wireRun({
  again(fresh) {
    if (fresh) dare = null;
    open("sudden", { focus: true });
  },
  today: () => playToday("regular"),
});
for (const a of document.querySelectorAll("[data-learn]")) a.addEventListener("click", (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  sheet.close();
  open("practice", { focus: true });
});
/** A replay left halfway goes on. A finished one starts over. */
$("again").addEventListener("click", () => {
  replaying[mode] = memory.done(day, mode) !== null; // null after "Delete my scores": the day is open again
  if (finished(memory.round(day, mode, true))) memory.keepRound(day, mode, freshRound(true));
  open(mode, { focus: true });
});
/** "See that round": the card that counts, in place of the replay. */
$("counted").addEventListener("click", (e) => {
  if (!e.target.closest("a") || day !== today) return;
  e.preventDefault();
  replaying[mode] = false;
  open(mode, { focus: true });
});
/** A phone has no room beside the green, so the maps move into a box over it and back. */
const mapBox = $("map-box");
$("mini").addEventListener("click", () => {
  mapBox.prepend($("maps"));
  mapBox.showModal();
});
$("back").addEventListener("click", () => mapBox.close());
mapBox.addEventListener("click", (e) => { if (e.target === mapBox) mapBox.close(); });
mapBox.addEventListener("close", () => {
  $("act").after($("maps"));
  if (phase === "aim") maps();
  $("view").focus({ preventScroll: true });
});
new ResizeObserver(() => { if (mapBox.open) maps(true); }).observe(mapBox);
$("tints").addEventListener("click", (e) => {
  const key = e.target.closest("button")?.dataset.tint;
  if (!key) return;
  memory.set({ tint: key });
  showTints(memory);
  $("tints").querySelector(`[data-tint="${key}"]`).focus();
  if (phase === "over") drawStops(round, memory.tint());
  else if (phase === "aim") { look(); maps(); redraw(); }
});
const switches = document.querySelectorAll("[data-leave-out]");
for (const box of switches) box.addEventListener("change", () => {
  memory.set({ leaveOut: box.checked });
  catchUp();
  sendWaiting();
});
wireRoom();
wireForget(memory, () => {
  asked.clear();
  catchUp();
  friends.refresh(); // the group in the address, once the deletion has its answer
});

function resized() {
  if (phase === "load" || !round) return;
  if (phase === "over") return drawStops(round, memory.tint());
  if (!scene.resize()) return;
  maps();
  placeCall();
  if (walk.on) redraw();
}
setInterval(() => { if (phase === "over" && shown("come-back")) tick({ calendar, rows, today, mode }); }, 20000);
new ResizeObserver(resized).observe($("play"));
new ResizeObserver(resized).observe($("stops"));
document.fonts?.ready.then(() => { if (phase === "aim") redraw(); });
/** Another tab wrote to the memory, or the back button brought this page back as it was. */
function reread() {
  const looks = () => JSON.stringify([set.colors, set.grid, set.tint, set.aimUnit]), before = looks();
  memory.refresh();
  catchUp();
  friends.reread();
  if (set.sound !== sound.on) sound.set(set.sound);
  showSound();
  if (phase === "aim" && looks() !== before) { tools(); look(); redraw(); }
}
addEventListener("storage", (e) => { if (e.key === KEY || e.key === null) reread(); });
addEventListener("pageshow", (e) => { if (e.persisted) reread(); });
addEventListener("online", sendWaiting);
// A tab left open overnight shows the new day, unless a round is under way.
document.addEventListener("visibilitychange", () => {
  if (document.hidden || !calendar) return;
  const idle = phase === "over" || (phase === "aim" && !round.holes.length && !round.strokes);
  if (idle && localDay() > today && (wish || !new URLSearchParams(location.search).has("d"))) return location.reload();
  reread();
  sendWaiting();
  friends.refresh();
});

// ---------------------------------------------------------------- start

async function begin() {
  const asks = new URLSearchParams(location.search);
  $("game").classList.toggle("is-fresh", newcomer() && !asks.has("m") && !asks.has("r") && !memory.round(asks.get("d") ?? localDay(), "regular")); // the heading of a first visit, before the greens are here to push it down
  if (!asks.has("r") && readCard(asks.get("c"))) showDare({ card: asks.get("c") }, true); // the heading a friend's link is for, from the first word
  try {
    [calendar, famous] = await Promise.all([loadJson("days"), loadJson("famous").catch(() => ({ putts: [] }))]);
  } catch {
    return failed();
  }
  rows = new Map(famous.putts.map((p) => [p.id, p]));
  launch = calendar.days[0].date;
  today = localDay();
  const now = today < launch ? launch : today, query = new URLSearchParams(location.search), sudden = query.get("m") === "sudden";
  dare = Sudden.readDare(location.search, launch, now);
  start = stateFromUrl(sudden ? "" : location.search, launch, now); // before the first day, show the first day. A run is dealt from any day's greens, and the other games stay on today's
  start.pulls = readPulls(location.search, start.c.length);
  day = start.d;
  entry = dayEntry(calendar, day);
  memory.openDay(day);
  if (day === today) finale.open(day, opens);
  if (start.r) examples[start.m] = { ...freshRound(), holes: V.exampleHoles(start.r) };
  const wanted = sudden ? null : query.get("d"), astray = start.c && wanted !== null && wanted !== day, ahead = astray && dayNumber(wanted) !== null && wanted > day;
  if (start.c && !astray) friend = { mode: start.m, card: start.c, pulls: start.pulls };
  for (const box of switches) box.checked = set.leaveOut;
  if (set.forget) forget(memory);
  friends.begin(today, location.search);
  yours();
  const yesterday = dayOf(later(day, -1));
  $("other-day").href = `?d=${yesterday}`;
  $("other-day").hidden = day !== today || start.r !== "" || yesterday < launch; // from there the next game is today's
  const absent = !rows.has(entry.famous);
  $("modes").querySelector('[data-mode="famous"]').hidden = absent;
  const locked = start.m === "major" && !majorOpen(), gone = start.m === "famous" && absent, first = locked || gone ? "regular" : start.m;
  if (ahead || (locked && friend)) wish = first;
  const left = wanted === null && !start.r && !memory.round(day, start.m) && memory.round(yesterday, start.m);
  const notice = ahead ? V.notOpen(start.m) : astray ? V.noSuchDay(start.m) : locked ? V.majorWhy(day === today) : sudden ? "" : gone ? "The famous putt did not load. Here is today's nine."
    : left && !finished(left, start.m) ? V.leftOver(start.m, yesterday) : "";
  const match = query.get("m") === "match", back = match && duel.resume(launch, now), code = goodCode(query.get("match")) ? query.get("match") : "";
  await open(back ? "match" : sudden ? "sudden" : first, { notice });
  if (code) duel.join(code, day);
  else if (match && !back) duel.ask(day);
  if (location.hash === "#yours") openRoom(); // the link from the home page
  sendWaiting();
}
begin();
