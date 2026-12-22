/*
 * Tool 022: every text the page prints from the model, with no DOM. app.js renders it; tests/parity.mjs checks it
 * against analysis/022-practice-shuffler/results/published.json, which export.py writes with page_view(), the same
 * logic in Python. Change one, change both. "(S18)" in a text becomes a source link in app.js.
 */

import {
  CLUB_LABEL, TARGET_LABEL, START_DIVISOR, defaultOrder, maxRun, nextShot, runs, scorecard, session,
} from "./shuffler.js";

const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** The shot list for a state. The page holds on to it between taps; it changes with the setup, never with a result. */
export const sessionOf = (st) => session(st.balls, st.clubs, st.targets, st.level, st.order, st.seed);

export function pageView(st, sess = sessionOf(st)) {
  const n = st.balls;
  const oneClub = st.clubs.length === 1;
  const oneShot = oneClub && st.targets === 1;
  const thing = oneClub ? "flag" : "club";
  const lv = `${st.level} handicap`;
  const cap = maxRun(st.level);
  const blocked = st.order === "blocked" || oneShot;
  const start = !blocked && st.order === "mixed" ? n / START_DIVISOR : 0;
  const played = st.results.length;
  const done = played === n;
  const head = nextShot(sess, st.results);
  const card = scorecard(sess, st.results);
  const clubsText = st.clubs.map((c) => CLUB_LABEL[c]).join(", ");

  // the longest run of balls in one group, for the blocked order's note
  let longest = 0;
  for (let i = 0, k = 0; i < n; i++) {
    const g = oneClub ? 1 : 0;
    k = i && sess[i][g] === sess[i - 1][g] ? k + 1 : 1;
    if (k > longest) longest = k;
  }

  const runCap = `the most in a row for a ${lv} (S18)`;
  let orderNote;
  if (oneShot) orderNote = "One club at one flag gives the same list in every order. Add a club or a target to shuffle.";
  else if (st.order === "blocked") {
    orderNote = `Each ${thing} in turn, all its balls together: the order the studies compare against. `
      + (longest > cap ? `Runs of up to ${longest} balls pass the S18 cap: ${cap} is ${runCap}.` : `Here no run passes ${cap} balls, ${runCap}.`);
  } else if (st.order === "mixed") {
    orderNote = `A blocked start of ${start} balls, then no ${thing} twice in a row${oneClub ? "" : " (S11)"}. No run passes ${cap} balls, ${runCap}.`;
  } else orderNote = `No ${thing} twice in a row${oneClub ? "" : " (S11)"}.`;
  if (oneClub && !oneShot && st.order !== "blocked") orderNote += " With one club, the flags rotate.";

  const ball = (i) => ({
    n: i + 1,
    flag: sess[i][1],
    state: i < played ? (st.results[i] === "h" ? "hit" : "miss") : i === played ? "next" : "",
  });
  const part = (title, note, from, to, isStart) => ({
    title,
    note,
    start: isStart,
    runs: runs(sess.slice(from, to)).map((r) => {
      const len = r.last - r.first + 1;
      let size = "";
      if (blocked && !oneClub) size = len > 1 ? `balls ${r.first} to ${r.last}` : `ball ${r.first}`;
      else if (len > 1) size = `${len} balls`;
      return { label: CLUB_LABEL[r.club], size, balls: Array.from({ length: len }, (_, k) => ball(from + r.first - 1 + k)) };
    }),
  });
  let parts;
  if (blocked) parts = [part(`Blocked, ${n} balls`, "", 0, n, false)];
  else if (start) {
    parts = [
      part(`Blocked start, ${start} balls`, "20% of the session: a design choice after S8", 0, start, true),
      part(`Shuffled, ${n - start} balls`, `No ${thing} twice in a row`, start, n, false),
    ];
  } else parts = [part(`Shuffled, ${n} balls`, "", 0, n, false)];

  const def = defaultOrder(st.level);
  return {
    headline: head,
    head_top: done ? "Done:" : `Ball ${played + 1} of ${n}:`,
    head_club: done ? `${card.hits} of ${n}` : `${CLUB_LABEL[sess[played][0]]},`,
    head_flag: done ? "hits" : TARGET_LABEL[sess[played][1]],
    done,
    tally_note: !played ? "" : blocked ? "A range score is no proof of learning (S4)." : "Expect a lower range score in shuffled order (S4).",
    tally: !played ? "Play the shot, then tap Hit or Miss."
      : done ? `${card.rows.map((r) => `${CLUB_LABEL[r.club]} ${r.hits} of ${r.attempts}`).join(", ")}`
        : `So far: ${card.hits} of ${played} hits`,
    summary: `${n} balls, ${count(st.clubs.length, "club")}, ${count(st.targets, "target")}, ${lv}, ${st.order} order`,
    clubs_text: clubsText,
    clubs_count: `${st.clubs.length} of 8`,
    strip_line: `${n} balls, ${lv}, ${st.order} order. ${clubsText}. ${cap1(count(st.targets, "target"))} per club.`,
    order_note: orderNote,
    default_note: `${cap1(def)} is the default for a ${lv}, a design choice on weak evidence (S15, S16, S17).`,
    seed_text: `Seed ${st.seed}`,
    parts,
    card: {
      rows: card.rows.map((r) => ({
        label: CLUB_LABEL[r.club], hits: String(r.hits), balls: String(r.attempts), pct: r.pct === null ? "" : `${r.pct}%`,
        empty: r.attempts ? "" : "no balls yet",
      })),
      total: { label: "Total", hits: String(card.hits), balls: String(card.attempts), pct: card.pct === null ? "" : `${card.pct}%`, empty: played ? "" : "no balls yet" },
    },
  };
}
