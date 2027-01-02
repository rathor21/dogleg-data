/*
 * The opening of the home page: a ball rolls to the cup and drops. It runs once, for under five seconds, and never for a reader who asked
 * for less motion. games.css has the putt.
 */

const WAIT_MS = 500, ROLL_MS = 3990, BURST_MS = 1400;
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function open(marquee) {
  await wait(WAIT_MS);
  marquee.classList.add("is-rolling");
  await wait(ROLL_MS);
  marquee.classList.replace("is-rolling", "is-holed");
  await wait(BURST_MS);
  marquee.classList.remove("is-holed");
}

const marquee = document.querySelector(".marquee[data-opening]");
if (marquee && !matchMedia("(prefers-reduced-motion: reduce)").matches) open(marquee);
