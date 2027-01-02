// A match on the page: the box that asks how many, the row with the score, the turns with one phone, and the board at the end.
// match.js has the rules and the words, play.js rolls the putts. Nothing here touches the day's card, and nothing is sent.
import { MOST_HERE, MOST_HOLES, PLAYERS, closeness, consolation, createMatch, dealMatch, endLine, holeCall, puttCall, rolled, shareText, toBeat, turnOf } from "./match.js";
import { TINTS } from "./record.js";
import { newSeed } from "./sudden.js";

const $ = (id) => document.getElementById(id);
const KEPT = "dd-nine-greens-match"; // in this tab, so a reload comes back to the same putt
const SHOWN = 7; // holes on the board at the end
const ball = (seat) => `<i class="seat" style="--ball:${PLAYERS[seat].ball};--on:${PLAYERS[seat].ink}" aria-hidden="true">${PLAYERS[seat].letter}</i>`;

/** `play()` opens the match that stands ready in this object. */
export function createMatchPage({ play }) {
  let up = null; // the seat at the ball, until the page brings up the next one
  let lit = null; // who won the hole that has just ended, lit in the row until the next one
  let match = null, seed = 0, day = "", strikes = []; // strikes: [seat, hole, six signs], all it takes to come back
  let spots = [], rules = null, settled = 0; // settled: holes whose winner the page has shown. The score on screen stops there

  const keep = () => { try { sessionStorage.setItem(KEPT, JSON.stringify({ n: match.seats.length, no: match.no, seed, day, strikes })); } catch { /* blocked */ } };
  function ready({ n, no = 0, seed: from = newSeed(), day: on, strikes: had = [] }) {
    match = createMatch({ seats: Array.from({ length: n }, (_, i) => i), no });
    [seed, day, strikes, settled] = [from, on, had, 0];
    keep();
  }
  const row = (h) => match.state().rows[h];

  const box = $("match-box");
  let today = "";
  box.addEventListener("click", (e) => {
    const n = Number(e.target.closest("[data-players]")?.dataset.players);
    if (e.target === box || e.target.id === "match-close") return box.close();
    if (!n) return;
    box.close();
    ready({ n, day: today });
    play();
  });
  $("match-again").addEventListener("click", () => {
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
      box.showModal();
    },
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
      for (const [seat, h, p] of strikes) match.take(seat, h, rolled(p, spots[h], rules));
      const { h, over, rows } = match.state();
      settled = rows.length;
      return over ? null : h;
    },
    /** Brings up the seat whose turn it is. Until then the ball on screen keeps its color. */
    next() { [up, lit] = [match.turn(), null]; },
    /** The colors of the ball and the flag. */
    tint: () => ({ ball: PLAYERS[up].ball, flag: PLAYERS[up].ball }),
    get begun() { return strikes.length > 0; },
    turnCall: () => ({ text: turnOf(up), sub: "", tier: 0 }),
    help: (h) => toBeat(match.seats.map((s) => match.at(s, h))),
    /** Books the strike of the seat at the ball. Gives true when that was the last of the hole. */
    strike(h, p, putt) {
      match.take(up, h, putt);
      strikes.push([up, h, p]);
      keep();
      return Boolean(row(h));
    },
    puttCall,
    holeCall: (h) => holeCall(row(h)),
    /** The balls of a hole that is over, for scene.js. */
    balls: (h) => [...row(h).putts].filter(([, putt]) => putt).map(([seat, { at, holed }]) => ({ at, holed, won: row(h).won.includes(seat), ...PLAYERS[seat] })),
    settle(h) {
      settled = h + 1;
      lit = row(h)?.won ?? [];
    },
    /** The color of whoever won the hole, for the flag and the burst. When nobody won it alone, `plain`. */
    cheer: (h) => (row(h).won.length === 1 ? PLAYERS[row(h).won[0]].ball : TINTS[0].flag),
    plain: TINTS[0].flag, // the game's own flag, and no player's with one phone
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
      $("match-line").textContent = endLine(state, seats);
      $("match-line").style.setProperty("--letters", endLine(state, seats).length);
      $("match-but").textContent = consolation(state, seats);
      $("match-but").hidden = !$("match-but").textContent;
      const tile = (s, r) => { const putt = r.putts.get(s), won = r.won.includes(s); return `<td class="${won ? "is-won" : ""}"><b>${r.playing.includes(s) ? closeness(putt) : ""}</b>${won ? '<span class="sr-only">, won</span>' : ""}</td>`; };
      $("match-holes").innerHTML = `<colgroup><col></colgroup><thead class="sr-only"><tr><td></td>${rows.map((_, i) => `<th scope="col">Hole ${from + i + 1}</th>`).join("")}<th scope="col">Won</th></tr></thead><tbody>${
        seats.map((s) => `<tr><th scope="row">${ball(s)}<span>${PLAYERS[s].name}</span></th>${rows.map((r) => tile(s, r)).join("")}<td class="sum"><b>${state.points.get(s)}</b></td></tr>`).join("")}</tbody>`;
      $("match-share").dataset.copy = shareText(state, seats);
    },
  };
}
