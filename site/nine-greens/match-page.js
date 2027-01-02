// A match on the page: the box that asks how many, the row with the score, the turns with one phone, and the board at the end.
// match.js has the rules and the words, play.js rolls the putts. Nothing here touches the day's card, and nothing is sent.
import { MOST_HERE, MOST_HOLES, PLAYERS, closeness, consolation, createMatch, dealMatch, endLine, holeCall, liveLine, names, puttCall, rolled, shareText, toBeat, turnOf } from "./match.js";
import { createLive } from "./live.js";
import { TINTS } from "./record.js";
import { newSeed } from "./sudden.js";

const $ = (id) => document.getElementById(id);
const KEPT = "dd-nine-greens-match"; // in this tab, so a reload comes back to the same putt
const SHOWN = 7; // holes on the board at the end
const ball = (seat) => `<i class="seat" style="--ball:${PLAYERS[seat].ball};--on:${PLAYERS[seat].ink}" aria-hidden="true">${PLAYERS[seat].letter}</i>`;

/** `play()` opens the match that stands ready in this object. `arrived()` runs when a live match has news: a strike, a player gone, the line. */
export function createMatchPage({ play, arrived, moved, ended }) {
  let me = null, loaded = false, shown = new Set(); // me: the seat of this screen in a live match, null with one phone. shown: whose ball has rolled on this hole
  let up = null; // the seat at the ball, until the page brings up the next one
  let lit = null; // who won the hole that has just ended, lit in the row until the next one
  let taken = 0; // how many of the strikes the match has
  let match = null, seed = 0, day = "", strikes = []; // strikes: [seat, hole, six signs], all it takes to come back
  let spots = [], rules = null, settled = 0; // settled: holes whose winner the page has shown. The score on screen stops there

  const keep = () => { if (me !== null) return; try { sessionStorage.setItem(KEPT, JSON.stringify({ n: match.seats.length, no: match.no, seed, day, strikes })); } catch { /* blocked */ } };
  function ready({ n, seats = Array.from({ length: n }, (_, i) => i), no = 0, seed: from = newSeed(), day: on, strikes: had = [], me: seat = null }) {
    match = createMatch({ seats, no });
    [me, loaded] = [seat, false];
    [seed, day, strikes, settled] = [from, on, had, 0];
    keep();
  }
  const row = (h) => match.state().rows[h];
  /** A flag that says nobody: the game's own pink with one phone, and black in a live match, where Pink may play. */
  const plain = () => TINTS.find((t) => t.key === (me === null ? "white" : "black")).flag;
  /** A strike from the server. The same one may come twice. One that lands while the greens load waits for them. */
  function put(seat, h, p, news = true) {
    if (strikes.some(([s, at]) => s === seat && at === h)) return;
    strikes.push([seat, h, p]);
    if (loaded && news) arrived();
  }
  /** Rolls the strikes that have come in since the last time. Each is hundreds of steps to work out, so play.js calls this while nothing rolls. */
  function catchUp() {
    for (; taken < strikes.length; taken++) {
      const [seat, h, p] = strikes[taken];
      if (match.at(seat, h) === undefined) match.take(seat, h, p && rolled(p, spots[h], rules));
    }
  }
  const live = createLive({ begin(of) { ready(of); play(); }, put, changed() { if (loaded && me !== null) arrived(); }, moved, ended, alone: () => ask(), isOver: () => loaded && match.state().over });
  /** Who left has no putt on the holes still to come. */
  function fill() {
    for (let state = match.state(); !state.over; state = match.state()) {
      const left = state.missing.filter((s) => s !== me && live.left(s));
      if (!left.length) return;
      for (const s of left) match.take(s, state.h, null);
    }
  }

  const box = $("match-box");
  let today = "";
  function ask() {
    box.showModal();
    live.offer($("match-live"));
  }
  box.addEventListener("click", (e) => {
    const n = Number(e.target.closest("[data-players]")?.dataset.players);
    if (e.target === box || e.target.id === "match-close") return box.close();
    if (e.target.id === "match-live") {
      box.close();
      return live.join(today);
    }
    if (!n) return;
    box.close();
    live.leave();
    ready({ n, day: today });
    play();
  });
  $("match-again").addEventListener("click", () => {
    if (me !== null) return live.again();
    ready({ n: match.seats.length, no: match.no + 1, day });
    play();
  });
  // A phone opens its own list of apps. Elsewhere dd.js copies the words, as on every button with data-copy.
  $("match-share").addEventListener("click", (e) => {
    if (!navigator.share || !matchMedia("(pointer: coarse)").matches) return;
    e.stopPropagation();
    navigator.share({ text: e.currentTarget.dataset.copy }).catch(() => {}); // the player closed the list
  });

  return {
    get seed() { return seed; },
    get day() { return day; },
    /** Asks how many play, over whatever is on screen. */
    ask(on) {
      today = on;
      ask();
    },
    catchUp,
    get me() { return me; },
    /** The code of the live match on screen or in its box, for the address. */
    get code() { return live.code; },
    join(code, on) {
      today = on;
      live.join(on, code);
    },
    leave() { live.leave(); },
    /** Live: the others' putts on hole h that have not rolled on this screen yet. Asking counts as rolling them. */
    arriving(h) {
      const list = match.seats.filter((s) => s !== me && !shown.has(s) && match.at(s, h));
      for (const s of list) shown.add(s);
      return list.map((s) => ({ seat: s, ...match.at(s, h), ball: PLAYERS[s].ball }));
    },
    /** The balls of hole h that lie there now, for scene.js. */
    lying: (h) => match.seats.filter((s) => (s === me || shown.has(s)) && match.at(s, h)).map((s) => ({ ...PLAYERS[s], at: match.at(s, h).at, holed: match.at(s, h).holed })),
    /** True once nobody is still to putt on hole h. */
    closed(h) {
      fill();
      return live.closed(h);
    },
    /** The seats the player may go on without now, and the ms until there are some. */
    late: (h) => live.waits(h).filter((s) => live.patience(s) <= 0),
    lateIn: (h) => Math.max(0, Math.min(...live.waits(h).map(live.patience))),
    lateLine: (seats) => `Go on without ${names(seats.map((s) => PLAYERS[s].name))}`,
    /** Nobody waits for a seat that is gone and has no part in the hole. */
    skipIdle(h) { const { playing } = match.state(); for (const s of live.waits(h)) if (!playing.includes(s) && live.patience(s) <= 0) live.skip(h, s); },
    skip(h, seats) { for (const s of seats) live.skip(h, s); },
    /** This seat's own ball on hole h, or nothing. */
    own: (h) => match.at(me, h) ?? null,
    /** True when this seat putts on hole h and has not yet. */
    mine: (h) => { const s = match.state(); return s.h === h && !s.over && s.missing.includes(me); },
    /** A hole for the players in front, and this seat is not one of them. */
    pass(h) { if (match.at(me, h) === undefined && !match.state().over) { strikes.push([me, h, null]); match.take(me, h, null); live.pass(h); } },
    get now() { const s = match.state(); return s.over ? null : s.h; },
    show(seat) { up = seat; },
    stopLine: (seat, putt) => ({ ...puttCall(putt, null), text: `${PLAYERS[seat].name}: ${puttCall(putt, null).text.toLowerCase()}`, tier: 0 }),
    /** The match this tab was in before a reload. False without one. */
    resume(first, last) {
      let had;
      try { had = JSON.parse(sessionStorage.getItem(KEPT)); } catch { return false; }
      const whole = (v, low, high) => Number.isInteger(v) && v >= low && v <= high;
      if (!had || !whole(had.n, 2, MOST_HERE) || !whole(had.no, 0, 1e6) || !whole(had.seed, 1, 1e6) || !(had.day >= first && had.day <= last) || !Array.isArray(had.strikes) || !had.strikes.every((s) => Array.isArray(s) && whole(s[0], 0, had.n - 1) && whole(s[1], 0, MOST_HOLES - 1))) return false;
      ready(had);
      return true;
    },
    deal: (holes) => dealMatch(holes, seed),
    /** The greens are here: rolls the strikes that came back with a reload. Gives the hole to play, or null when the match is over. */
    begin(dealt, by) {
      [spots, rules] = [dealt, by];
      taken = 0;
      catchUp();
      loaded = true;
      if (me !== null) fill();
      const { h, over, rows } = match.state();
      settled = rows.length;
      return over ? null : h;
    },
    /** Brings up the seat whose turn it is. Until then the ball on screen keeps its color. */
    next() {
      catchUp();
      [up, lit] = [me ?? match.turn(), null];
      shown = new Set();
    },
    /** The colors of the ball and the flag. */
    tint: () => ({ ball: PLAYERS[up].ball, flag: PLAYERS[up].ball }),
    get begun() { return strikes.length > 0; },
    turnCall: () => ({ text: me === null ? turnOf(up) : `You are ${PLAYERS[me].name}`, sub: "", tier: 0 }),
    help: (h) => (me !== null ? (live.up ? liveLine({ struck: match.seats.filter((s) => s !== me && match.at(s, h)), waits: live.waits(h), mine: match.at(me, h) !== undefined }) : "No signal. Coming back.") : toBeat(match.seats.map((s) => match.at(s, h)))),
    /** Books the strike of the seat at the ball. Gives true when that was the last of the hole. */
    strike(h, p, putt) {
      match.take(up, h, putt);
      strikes.push([up, h, p]);
      keep();
      if (me !== null) live.strike(h, p);
      return Boolean(row(h));
    },
    puttCall,
    holeCall: (h) => holeCall(row(h), me),
    /** The balls of a hole that is over, for scene.js. */
    balls: (h) => [...row(h).putts].filter(([, putt]) => putt).sort(([a], [b]) => (a === up) - (b === up)).map(([seat, { at, holed }]) => ({ at, holed, won: row(h).won.includes(seat), ...PLAYERS[seat] })),
    settle(h) {
      settled = h + 1;
      lit = row(h)?.won ?? [];
    },
    /** The color of whoever won the hole, for the flag and the burst. When nobody won it alone, `plain`. */
    cheer: (h) => (row(h).won.length === 1 ? PLAYERS[row(h).won[0]].ball : plain()),
    get plain() { return plain(); },
    get over() { return match.state().over; },
    /** The slim row over the green, in place of the card: each player, their holes won, and whose turn it is. */
    row() {
      const { seats } = match, won = match.state().rows.slice(0, settled).flatMap((r) => r.won);
      $("card").hidden = false;
      $("card").style.setProperty("--n", seats.length);
      $("card").innerHTML = seats.map((s) => `<li class="${(lit ? lit.includes(s) : s === up) ? "is-now" : ""}">${ball(s)}<span>${PLAYERS[s].name}</span><b>${won.filter((w) => w === s).length}</b></li>`).join("");
    },
    /** The board at the end: who won, and each hole as a tile with how close. */
    board() {
      const state = match.state(), { seats } = match;
      up = state.top[0];
      const from = Math.max(0, state.rows.length - SHOWN), rows = state.rows.slice(from);
      $("match-line").textContent = endLine(state, seats, me);
      $("match-line").style.setProperty("--letters", $("match-line").textContent.length);
      $("match-but").textContent = consolation(state, seats, me);
      const again = me === null ? { words: "Rematch", waits: false } : live.rematch();
      $("match-again").textContent = again.words;
      $("match-again").disabled = again.waits;
      $("match-but").hidden = !$("match-but").textContent;
      const tile = (s, r) => { const putt = r.putts.get(s), won = r.won.includes(s); return `<td class="${won ? "is-won" : ""}"><b>${r.playing.includes(s) ? closeness(putt) : ""}</b>${won ? '<span class="sr-only">, won</span>' : ""}</td>`; };
      $("match-holes").innerHTML = `<colgroup><col></colgroup><thead class="sr-only"><tr><td></td>${rows.map((_, i) => `<th scope="col">Hole ${from + i + 1}</th>`).join("")}<th scope="col">Won</th></tr></thead><tbody>${
        seats.map((s) => `<tr><th scope="row">${ball(s)}<span>${PLAYERS[s].name}</span></th>${rows.map((r) => tile(s, r)).join("")}<td class="sum"><b>${state.points.get(s)}</b></td></tr>`).join("")}</tbody>`;
      $("match-share").dataset.copy = shareText(state, seats);
    },
  };
}
