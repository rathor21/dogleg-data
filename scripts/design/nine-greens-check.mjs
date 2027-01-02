// Opens every game of Nine Greens on the first putt, in the middle of a round and on its result.
// Run it with: node scripts/design/nine-greens-check.mjs
// It fails if a first visit has no arrows on hole 1, if the row of games sits under the green or moves from one to another, or if the share button of a result
// starts below the first screen, or if the source line leaves the screen of a phone held sideways, or if the story of any famous putt moves the rows under it, or if the story of an old putt calls it today's,
// or if a name or a state runs past its button in the row of games, with our fonts or without them, or if that row starts below the first screen of a phone held sideways,
// or if the first heading of a phone leaves the screen when the web fonts do not load, or takes two rows when they do. On a phone it also opens the maps, goes back to the putt, and holes a putt to tap on to the next.
// It also fails if the sign cuts off the name of a course or shrinks it under 14 px, if the game in play is not the one marked in the row of games, or if the source line takes two rows on a laptop.
// After a nine, the words of the games on offer must fit their buttons.
// After that putt "Next hole" must sit on the green and on the screen, at every size.
// The words over the green change with the day, so it sets the browser's clock: the rows are measured on a Saturday and on a weekday, and the first putt on every course.

import { openSite, siteText } from "./page-check.mjs";

const SIZES = [[320, 640], [359, 641], [375, 553], [360, 640], [375, 667], [390, 664], [390, 844], [430, 932], [621, 900], [660, 900], [768, 1024], [820, 1180], [1024, 768], [1440, 900]];
const GAMES = ["", "?r=212", "?r=121121141", "?m=famous", "?m=famous&r=2", "?m=major&r=2", "?m=major&r=222222222", "?m=practice", "?m=sudden"];
const site = await openSite();
const { days } = JSON.parse(siteText("nine-greens/data/days.json"));
const COURSES = [...new Map(days.map((d) => [d.course ?? "Saturday mix", d.date]).reverse())].map(([course, date]) => ({ course, date }));
const DAYS = [COURSES.find((d) => d.course === "Saturday mix"), COURSES.find((d) => d.course !== "Saturday mix")];
const tops = new Map(DAYS.flatMap(({ course }) => SIZES.map(([width, height]) => [`${width} x ${height}, ${course}`, new Map()])));

/** Sets the clock of a page to noon on a day of the calendar. */
const onDay = (date) => (fresh) => fresh.evaluateOnNewDocument((d) => {
  const Real = Date, off = new Real(+d.slice(0, 4), d.slice(4, 6) - 1, +d.slice(6), 12) - Real.now();
  window.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [Real.now() + off])); } static now() { return Real.now() + off; } };
}, date);
/** Runs a job on each item, four at a time. */
const each = (items, job) => { const waiting = [...items]; return Promise.all([1, 2, 3, 4].map(async () => { while (waiting.length) await job(waiting.shift()); })); };

await each(DAYS.flatMap((day) => GAMES.map((query) => ({ ...day, query }))), async ({ course, date, query }) => {
  const page = await site.open(`nine-greens/${query}`, 1440, onDay(date));
  await page.waitForSelector(".game.is-over, #length:not(:empty)");
  for (const [width, height] of SIZES) {
    await page.setViewport({ width, height });
    const seen = await page.evaluate(() => {
      const top = (id) => Math.round(document.getElementById(id).getBoundingClientRect().top + scrollY);
      const over = document.getElementById("game").classList.contains("is-over");
      const wide = ["modes", "tools"].filter((id) => { const bar = document.getElementById(id); return bar.scrollWidth > bar.clientWidth; });
    if (document.documentElement.scrollWidth > innerWidth) wide.push("page");
    const on = [...document.querySelectorAll('#modes [aria-pressed="true"]')].filter((b) => b.getClientRects().length).length, credit = document.querySelector(".credit");
    const rows = !over && innerWidth > 860 ? Math.round(credit.offsetHeight / parseFloat(getComputedStyle(credit).lineHeight)) : 1;
    return { wide, on, rows, games: top("modes"), main: top(over ? "result" : "play"), share: over ? top("share") : 0, next: over ? 0 : Math.round(document.getElementById("act").getBoundingClientRect().bottom) };
    });
    const say = (what) => site.problems.push(`${width} x ${height}, ${course}, "${query}": ${what}`);
    if (seen.games > seen.main) say(`the row of games is under the ${seen.share ? "result" : "green"}, at ${seen.games} px`);
    if (seen.wide.length) say(`${seen.wide.join(", ")} wider than its box`);
    if (seen.on !== 1) say(`${seen.on} buttons in the row of games show as chosen`);
    if (seen.rows > 1) say(`the source line takes ${seen.rows} rows`);
    if (seen.share > height) say(`the share button starts at ${seen.share} px`);
    if (width < 861 && seen.next > height) say(`the row of help ends at ${seen.next} px`);
    tops.get(`${width} x ${height}, ${course}`).set(query, seen.games);
  }
  await page.browserContext().close();
});
for (const [at, seen] of tops) {
  if (new Set(seen.values()).size > 1) site.problems.push(`${at}: the row of games moves: ${[...seen].map(([q, y]) => `"${q}" ${y}`).join(", ")}`);
}

const PHONES = SIZES.filter(([width]) => width < 621).concat([[844, 390], [568, 320]]);
const page = await site.open("nine-greens/?m=practice", 390);
await page.waitForSelector("#length:not(:empty)");
for (const [width, height] of PHONES) {
  await page.setViewport({ width, height });
  const say = (what) => site.problems.push(`${width} x ${height}, maps: ${what}`);
  await page.click("#mini");
  await new Promise((done) => setTimeout(done, 100));
  const open = await page.evaluate(() => ["green-map", "side-map", "back"].filter((id) => {
    const r = document.getElementById(id).getBoundingClientRect();
    return !document.getElementById("map-box").open || r.height < 44 || r.top < 0 || r.bottom > innerHeight || r.right > innerWidth;
  }));
  if (open.length) say(`${open.join(", ")} not whole on the screen`);
  const from = await page.evaluate(() => scrollY);
  await page.click("#back");
  await new Promise((done) => setTimeout(done, 50));
  const back = await page.evaluate(() => ({ open: document.getElementById("map-box").open, y: scrollY, on: document.activeElement.id }));
  if (back.open || back.y !== from || back.on !== "view") say(`the button left ${JSON.stringify(back)}`);
}

// The first heading of a new player holds one row in our font. With the web fonts blocked it may wrap, and it stays on the screen.
const HEADINGS = { "with our fonts": false, "with the web fonts blocked": true }, HEADING_WIDTHS = [...Array.from({ length: 31 }, (_, i) => 320 + i * 10), 621, 768, 861, 1024, 1141, 1440]; // the last six have the tutorial on the row too
await Promise.all(Object.entries(HEADINGS).map(async ([fonts, blocked]) => {
  const fresh = await site.open("nine-greens/", 390, async (p) => {
    if (!blocked) return;
    await p.setRequestInterception(true);
    p.on("request", (r) => (/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(r.url()) ? r.abort() : r.continue()));
  });
  await fresh.waitForSelector("#length:not(:empty)");
  const loaded = await fresh.evaluate(() => [...document.fonts].some((f) => /League Gothic/.test(f.family) && f.status === "loaded"));
  if (loaded === blocked) return site.problems.push(`${fonts}: League Gothic ${loaded ? "loaded" : "did not load"}, so the heading was not checked`);
  for (const width of HEADING_WIDTHS) {
    await fresh.setViewport({ width, height: 844 });
    const { over, rows, past } = await fresh.evaluate(() => {
      const h1 = document.getElementById("question"), past = [];
      const all = [...document.getElementById("modes").children], now = all.map((b) => [b.dataset.state, b.querySelector("span").textContent]);
      const finished = [["done", "20 putts"], ["done", "3 putts"], ["done", "20 putts"], now[3], ["play", "Best: 28"], ["play", "Play"]];
      for (const states of [finished, now]) { // a finished day, then the page as it opened
        all.forEach((b, i) => { [b.dataset.state, b.querySelector("span").textContent] = states[i]; });
        const buttons = all.filter((b) => b.getClientRects().length);
        for (const b of buttons) for (const el of b.children) {
          const range = document.createRange(), edge = b.getBoundingClientRect();
          range.selectNodeContents(el);
          const r = range.getBoundingClientRect();
          if (r.left < edge.left || r.right > edge.right) past.push(el.textContent);
        }
      }
      return { over: Math.round(h1.getBoundingClientRect().left + h1.scrollWidth - innerWidth), rows: Math.round(h1.offsetHeight / parseFloat(getComputedStyle(h1).lineHeight)), past };
    });
    if (past.length) site.problems.push(`${width} wide, ${fonts}: ${past.map((t) => `"${t}"`).join(", ")} past the edge of a button in the row of games`);
    if (over > 0) site.problems.push(`${width} wide, ${fonts}: the heading ends ${over} px past the screen`);
    if (!blocked && width < 621 && rows !== 1) site.problems.push(`${width} wide, ${fonts}: the heading takes ${rows} rows`);
  }
}));

// Held sideways, the source line sits beside the green, whole on the screen, in play after the first putt.
const SIDEWAYS = [[667, 375], [740, 360], [844, 390], [932, 430]], PLAY = ["?r=2", "?m=famous", "?m=major&r=2", "?m=practice", "?m=sudden"];
await each(DAYS.flatMap((day) => PLAY.map((query) => ({ ...day, query }))), async ({ course, date, query }) => {
  const page = await site.open(`nine-greens/${query}`, 844, onDay(date));
  await page.waitForSelector("#length:not(:empty)");
  for (const [width, height] of SIDEWAYS) {
    await page.setViewport({ width, height });
    const [line, help] = await page.evaluate(() => [".credit", "#say"].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; }));
    if (line.bottom > height || line.top < help.bottom) site.problems.push(`${width} x ${height}, ${course}, "${query}": the source line runs from ${Math.round(line.top)} to ${Math.round(line.bottom)} px, under help that ends at ${Math.round(help.bottom)}`);
  }
  await page.browserContext().close();
});

// The sign over the green shows every course name whole, and the longest numbers beside it, at every size. The course changes by the day.
const NAMES = [...new Set([...COURSES.map((d) => d.course), ...JSON.parse(siteText("nine-greens/data/famous.json")).putts.map((p) => p.course)])];
await each(Object.entries({ "?r=2": ["Hole", "9", "18", "putts"], "?m=sudden": ["Putt", "18", "17", "in a row"] }), async ([query, words]) => {
  const page = await site.open(`nine-greens/${query}`, 390);
  await page.waitForSelector("#length:not(:empty)");
  for (const [width, height] of [...SIZES, [861, 800], ...SIDEWAYS]) {
    await page.setViewport({ width, height });
    const cut = await page.evaluate((names, [word, hole, count, unit]) => {
      const put = { "sign-word": word, "sign-hole": hole, "so-far": count, "so-far-word": unit }, sign = document.getElementById("sign-course");
      for (const [id, text] of Object.entries(put)) document.getElementById(id).textContent = text;
      return names.filter((name) => {
        sign.textContent = name;
        sign.style.setProperty("--len", name.length); // as board.js does
        return parseFloat(getComputedStyle(sign).fontSize) < 14 || [...document.querySelectorAll(".tee p")].some((p) => p.scrollWidth > p.clientWidth) || document.documentElement.scrollWidth > innerWidth;
      });
    }, NAMES, words);
    if (cut.length) site.problems.push(`${width} x ${height}, "${query}": the sign cuts off or shrinks under 14 px ${cut.join(", ")}`);
  }
  await page.browserContext().close();
});

// Held sideways, the row of games stands beside the green or right under it, on the first putt as on every other.
const sideways = await site.open("nine-greens/", 844);
await sideways.waitForSelector("#length:not(:empty)");
for (const [width, height] of SIDEWAYS) {
  await sideways.setViewport({ width, height });
  const { row, green } = await sideways.evaluate(() => ({ row: document.getElementById("modes").getBoundingClientRect().top, green: document.getElementById("play").getBoundingClientRect().bottom }));
  if (row > height || row > green + 12) site.problems.push(`${width} x ${height}, the first putt: the row of games starts at ${Math.round(row)} px, and the green ends at ${Math.round(green)}`);
}

// After today's nine, with the others still to play: the words of each game offered stay clear of its arrow and its edge, and no button grows past three rows of words.
await each(DAYS, async ({ course, date }) => {
  const page = await site.open("nine-greens/", 390, async (fresh) => {
    await onDay(date)(fresh);
    await fresh.evaluateOnNewDocument((d) => localStorage.setItem("dd-nine-greens", JSON.stringify({ practiced: true, done: { [`${d}:regular`]: 18 }, list: [{ d, m: "regular", s: Array(9).fill(2), h: 18 }], rounds: { [`${d}:regular`]: { holes: Array(9).fill({ holed: false, x: 0.2, y: 0.4, n: 2 }), strokes: 0, ball: null, first: null, rules: 3 } } })), date);
  });
  await page.waitForSelector("#onward a");
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 330, 340, 350, 359, 360, 370, 380, 390, 430, 621, 820, 1024, 1440]) {
    await page.setViewport({ width, height: 844 });
    const { n, bad } = await page.evaluate(() => {
      const links = [...document.querySelectorAll("#onward a")], bad = [];
      for (const a of links) {
        const box = a.getBoundingClientRect(), css = getComputedStyle(a), right = box.right - parseFloat(css.paddingRight) + 1;
        for (const el of a.children) { const range = document.createRange(); range.selectNodeContents(el); if (range.getBoundingClientRect().right > right) bad.push(`"${el.textContent}" runs under its arrow`); }
        if (box.height > 130) bad.push(`"${a.textContent}" is ${Math.round(box.height)} px tall`);
      }
      return { n: links.length, bad };
    });
    if (n !== 3) bad.push(`${n} games on offer, not 3`);
    for (const what of bad) site.problems.push(`${width} wide, ${course}, after a nine: ${what}`);
  }
  await page.browserContext().close();
});

// A first visit has the arrows on hole 1: the green looks as it does to a player who has practiced, and not as it does with the grid off.
const VISITS = { first: null, practiced: { practiced: true }, gridOff: { practiced: true, grid: false } };
const greens = Object.fromEntries(await Promise.all(Object.entries(VISITS).map(async ([visit, kept]) => {
  const page = await site.open("nine-greens/", 1440); // on a phone the heading of a first visit stands in for the card, so its green has another size
  if (kept) {
    await page.evaluate((k) => localStorage.setItem("dd-nine-greens", JSON.stringify(k)), kept);
    await page.reload({ waitUntil: "networkidle0" });
  }
  await page.waitForSelector('#play[data-phase="aim"]');
  return [visit, await page.evaluate(() => document.getElementById("view").toDataURL())];
})));
if (greens.practiced === greens.gridOff) site.problems.push("hole 1: turning the grid off changes nothing on the green");
if (greens.first !== greens.practiced) site.problems.push("hole 1: a first visit does not show the arrows a later one does");

// A first visit offers the tutorial on the first screen, and the hint stands there on every other. Both hold at every size, on every course and on a Saturday.
const FIRSTS = COURSES.flatMap((day) => [{ ...day, kept: null, last: "practice" }, { ...day, kept: { practiced: true, aimUnit: "inches" }, last: "line" }]);
await each(FIRSTS, async ({ course, date, kept, last }) => {
  const page = await site.open("nine-greens/", 390, async (fresh) => {
    await onDay(date)(fresh);
    if (kept) await fresh.evaluateOnNewDocument((k) => localStorage.setItem("dd-nine-greens", JSON.stringify(k)), kept);
  });
  await page.waitForSelector("#length:not(:empty)");
  if (last === "line") await page.click("#line"); // "Used" in place of "Hint"
  for (const [width, height] of [...SIZES, ...SIDEWAYS]) {
    await page.setViewport({ width, height });
    const at = await page.evaluate((id) => { const r = (document.getElementById(id) ?? document.querySelector(`#modes [data-mode="${id}"]`)).getBoundingClientRect(), edge = document.getElementById("card").parentElement; return { right: r.right, bottom: r.bottom, edge: edge.getBoundingClientRect().right - parseFloat(getComputedStyle(edge).paddingRight), wide: document.documentElement.scrollWidth > innerWidth }; }, last);
    if (at.right > at.edge + 1 || at.bottom > height || at.wide) site.problems.push(`${width} x ${height}, ${course}: #${last} ends at ${Math.round(at.right)} of ${Math.round(at.edge)} px across and ${Math.round(at.bottom)} px down${at.wide ? ", and the page scrolls sideways" : ""}`);
  }
  await page.browserContext().close();
});

// The first practice putt: 8 feet, straight and uphill.
async function holeOut(on) {
  await on.setViewport({ width: 390, height: 844 });
  await new Promise((done) => setTimeout(done, 100)); // the green is drawn again at this size
  const green = await (await on.$("#view")).boundingBox(), x = green.x + green.width / 2, y = green.y + green.height / 2;
  await on.mouse.move(x, y);
  await on.mouse.down();
  await on.mouse.move(x, y + green.height * 0.32, { steps: 5 });
  await on.mouse.up();
  return { x, y };
}
const done = await site.open("nine-greens/?m=practice", 390);
await done.waitForSelector('#play[data-phase="aim"]:not([data-wait])');
await holeOut(done);
await done.waitForSelector("#next:not([hidden])", { timeout: 5000 });
for (const [width, height] of [...SIZES, ...SIDEWAYS]) {
  await done.setViewport({ width, height });
  const { top, bottom, green, hit } = await done.evaluate(() => {
    scrollTo(0, 0);
    const [r, g] = ["next", "play"].map((id) => document.getElementById(id).getBoundingClientRect());
    return { top: r.top, bottom: r.bottom, green: [g.top, g.bottom], hit: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.id };
  });
  if (top < green[0] || bottom > green[1] || bottom > height || hit !== "next") site.problems.push(`${width} x ${height}: "Next hole" runs from ${Math.round(top)} to ${Math.round(bottom)} px, on a green from ${green.map(Math.round).join(" to ")}, under ${hit}`);
}

const { x, y } = await holeOut(page);
await page.waitForSelector("#next:not([hidden])", { timeout: 5000 }).catch(() => site.problems.push("the first practice putt never showed its Next button"));
await page.mouse.click(x, y);
if ((await page.$eval("#sign-hole", (el) => el.textContent)) !== "1") site.problems.push("a tap right after the putt went in skipped the words");
await new Promise((done) => setTimeout(done, 750));
await page.mouse.click(x, y, { count: 2, delay: 20 });
const hole = await page.$eval("#sign-hole", (el) => el.textContent);
if (hole !== "2") site.problems.push(`a tap on the green after a putt went in shows putt ${hole}, not 2`);
// The story over a famous putt changes by the day, so every one is opened on a day it is on, as its own game and as the 9th hole.
// It fits when the rows under it stay where they are once the player takes the putt, and none of its words are cut off.
const stories = [["famous", "?m=famous"], ["ninth", "?r=22222222"]].flatMap(([key, query]) => [...new Map(days.filter((d) => d[key]).reverse().map((d) => [d[key], d.date]))].map(([id, date]) => ({ id, date, query })));
const STORY_SIZES = SIZES.filter(([width]) => width < 621).concat(SIDEWAYS);
await each(stories, async (one) => {
  const page = await site.open(`nine-greens/${one.query}`, 390, onDay(one.date));
  await page.waitForSelector("#length:not(:empty)");
  const read = async () => {
    const at = [];
    for (const [width, height] of STORY_SIZES) {
      await page.setViewport({ width, height });
      at.push(await page.evaluate(() => {
        const tale = document.getElementById("tale"), end = (el) => Math.round(el.getBoundingClientRect().bottom + scrollY);
        return { open: !tale.hidden, cut: tale.scrollHeight - tale.clientHeight, go: end(document.getElementById("tale-go")), act: end(document.getElementById("act")), credit: end(document.querySelector(".credit")) };
      }));
    }
    return at;
  };
  const story = await read();
  await page.evaluate(() => document.getElementById("tale-go").click());
  const putt = await read();
  STORY_SIZES.forEach(([width, height], i) => {
    const say = (what) => site.problems.push(`${width} x ${height}, the story of ${one.id}, "${one.query}": ${what}`), a = story[i], b = putt[i];
    if (!a.open || b.open) return say("it did not open and close");
    if (a.cut > 0) say(`${a.cut} px of it are cut off`);
    if (a.go > height) say(`its button ends at ${a.go} px`);
    if (a.act > b.act + 2 || a.credit > b.credit + 2) say(`it pushes the rows down, from ${b.act} and ${b.credit} px to ${a.act} and ${a.credit}`);
  });
  await page.browserContext().close();
});
// A link to the putt of another day says so: only the putt of the day is called today's.
const clock = new Date(), dayText = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
const yesterday = dayText(new Date(clock.getFullYear(), clock.getMonth(), clock.getDate() - 1));
await Promise.all([["", true], [`&d=${yesterday}`, false]].map(async ([query, now]) => {
  const page = await site.open(`nine-greens/?m=famous${query}`, 390);
  await page.waitForSelector("#tale:not([hidden])");
  const when = await page.$eval("#tale-when", (el) => el.textContent);
  if (/today/i.test(when) !== now) site.problems.push(`"?m=famous${query}": the story starts "${when}"`);
}));
await site.close("nine-greens", 2 + stories.length * STORY_SIZES.length * 2 + DAYS.length * GAMES.length * SIZES.length + PHONES.length + DAYS.length * PLAY.length * SIDEWAYS.length + SIDEWAYS.length + FIRSTS.length * (SIZES.length + SIDEWAYS.length) + Object.keys(VISITS).length + Object.keys(HEADINGS).length * HEADING_WIDTHS.length + 1);
