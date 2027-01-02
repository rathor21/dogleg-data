/*
 * The opening of the home page: a ball rolls to the cup while the names on the board turn over, and one of them is up when it drops.
 * It runs once, for under five seconds, and never for a reader who asked for less motion. games.css has the putt.
 * A name is a golfer a player can be matched with, so each must be in nine-greens/people.js. scripts/design/home-game-check.mjs looks.
 */

export const NAMES = ["Josh Allen", "Paul Bissonnette", "Patrick Mahomes", "Caitlin Clark", "Rickie Fowler", "Travis Kelce", "Tiger Woods", "Tom Brady"];
const WAIT_MS = 500, ROLL_MS = 3990, TURNS = 11, BURST_MS = 1400;

/** The name that is up when the ball drops, another one each day. */
export const nameOf = (date) => NAMES[Math.floor((date - date.getTimezoneOffset() * 6e4) / 864e5) % NAMES.length];

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function open(marquee) {
  const board = marquee.querySelector(".marquee-name b"), last = NAMES.indexOf(nameOf(new Date()));
  await wait(WAIT_MS);
  marquee.classList.add("is-rolling");
  const turn = (k) => {
    board.textContent = `${NAMES[(last + k + NAMES.length * TURNS) % NAMES.length]}?`;
    board.classList.remove("is-flipped");
    void board.offsetWidth; // starts the turn over
    board.classList.add("is-flipped");
  };
  // The turns slow down with the ball.
  for (let k = 1, at = 0; k <= TURNS; k++) {
    const next = ROLL_MS * (k / TURNS) ** 1.5;
    await wait(next - at);
    at = next;
    turn(k - TURNS);
  }
  marquee.classList.replace("is-rolling", "is-holed");
  await wait(BURST_MS);
  marquee.classList.remove("is-holed");
}

const marquee = globalThis.document?.querySelector(".marquee[data-opening]");
if (marquee && !matchMedia("(prefers-reduced-motion: reduce)").matches) open(marquee);
