// Did a tool's export.py write the files we committed? check.mjs runs it in a copy, and this compares the text.
//
// The same export gives other last digits on another machine. Tool 015 calls math.erfc, which the C libraries of Linux
// and macOS round one unit apart, and its committed files came from both. Python 3.12 also changed how sum() rounds.
// The largest gap seen is 1.4e-14 of a value, so numbers match within TOLERANCE, the bar the parity tests use.
// Whole numbers, words and the sign of a zero match exactly: a page can print "-0".

export const TOLERANCE = 1e-9;

const NUMBER = /-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/gi;
const minusZero = (n) => Object.is(Number(n), -0);
const near = (a, b) => /[.e]/i.test(a + b) && minusZero(a) === minusZero(b) && Math.abs(a - b) <= TOLERANCE * Math.max(1, Math.abs(a), Math.abs(b));

/** null when both texts say the same thing, else one line on the first difference and the count of numbers that moved. */
export function drift(committed, written) {
  if (committed === written) return null;
  const old = [...committed.matchAll(NUMBER)], now = [...written.matchAll(NUMBER)];
  const words = (text) => text.split(NUMBER);
  const [a, b] = [words(committed), words(written)];
  const at = (i) => {
    const m = old[Math.min(i, old.length - 1)], end = m ? m.index : 0;
    return `line ${committed.slice(0, end).split("\n").length}, after "${committed.slice(Math.max(0, end - 40), end).replace(/\s+/g, " ").trim()}"`;
  };
  const word = a.findIndex((w, i) => w !== b[i]);
  if (word >= 0 || a.length !== b.length) {
    const i = word >= 0 ? word : a.length, show = (w) => JSON.stringify((w ?? "").slice(0, 60));
    return `the text differs at ${at(Math.max(0, i - 1))}: ${show(a[i])} is now ${show(b[i])}`;
  }
  const moved = old.flatMap((m, i) => (m[0] === now[i][0] || near(m[0], now[i][0]) ? [] : [i]));
  if (!moved.length) return null;
  const [i] = moved;
  return `${moved.length} of ${old.length} numbers differ, first at ${at(i)}: ${old[i][0]} is now ${now[i][0]}`;
}
