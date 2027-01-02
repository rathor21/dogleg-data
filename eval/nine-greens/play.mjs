#!/usr/bin/env node
// Plays Nine Greens in a browser and compares each putt, each card and each level with a card of its own.
//
//   node eval/nine-greens/play.mjs [--root <checkout>] [--view 2d|3d] [--only <words in a name, comma apart>] [--shots <folder>]
//
// The clock, the browser's memory and the score service are all stand-ins, so a run sends nothing anywhere. About three minutes. Exit 1 on any fault.
import { mkdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { flag, kept, memoryOf, model, noon, openBrowser, player, roundOf, sleep } from "./page.mjs";

const root = resolve(flag("root", new URL("../..", import.meta.url).pathname)), view = flag("view"), only = flag("only"), shots = flag("shots");
if (shots) mkdirSync(shots, { recursive: true });
const m = await model(root), { G, cups } = m, site = await openBrowser(root);
const step = (day, n) => G.dayName(G.dayNumber(day) + n), CHANGE = m.RULES[1].from, OLD = "20261230", NOW = step(CHANGE, 9); // NOW is a plain weekday well after the change
const q = (query = "") => (view ? `${query}${query ? "&" : "?"}view=${view}${view === "3d" ? `&fps=1&q=${flag("q", "1")}` : ""}` : query); // --q holds 3D however slow this machine draws it
const visitors = [], visitor = site.visitor;
site.visitor = async (...a) => { const v = await visitor(...a); visitors.push(v); return v; };
const cases = [];
const add = (name, run) => cases.push({ name, run });
/** A look at what must hold, with words for the report. */
const checks = () => { const faults = []; const is = (ok, what) => { if (!ok) faults.push(what); return ok; }; return Object.assign(is, { faults }); };
const shot = async (v, name) => { if (shots) await v.page.screenshot({ path: join(shots, `${name}.png`) }); };

// ---------------------------------------------------------------- full rounds

const wild = (k) => (k % 3 === 1 ? { turn: k % 2 ? 0.05 : -0.05, pace: 1.12 } : k % 3 === 2 ? { pace: 0.8 } : {}); // some good putts, some bad
for (const [name, size, more, how] of [
  ["a round by touch on a phone", "phone", {}, {}], ["a round by mouse at a desk", "desktop", {}, {}], ["a round by keyboard at a desk", "desktop", { still: true }, { keys: true }],
  ["a round by touch, held sideways", "landscape", { still: true }, {}], ["a round by touch on a tablet", "tablet", { still: true }, {}],
]) add(name, async (is) => {
  const v = await site.visitor({ size, day: NOW, kept: memoryOf(), ...more });
  await v.open(q());
  const me = await player(m, v, { day: NOW });
  await me.finish((at) => ({ ...how, ...(how.keys ? {} : at.strokes ? {} : wild(at.card.length)) }));
  await me.result();
  is.faults.push(...me.faults, ...v.errors);
  is(me.total() < 27, `${me.total()} putts by a player who reads the green: ${me.card.join("")}`);
  is(/^New course in \d.* Updates daily$/.test(await v.text("#daily")), "no word of when the next course comes after a round that counts");
  await shot(v, `result-${size}${how.keys ? "-keys" : ""}`);
  is.note = `${me.total()} putts, ${me.card.join("")}, ${await v.words("#level")}`;
  await v.close();
});
add("The Major by touch", async (is) => {
  const v = await site.visitor({ day: NOW, still: true, kept: memoryOf({ list: [{ d: NOW, m: "regular", s: [2, 2, 2, 2, 2, 2, 2, 2, 2], h: 20 }] }) });
  await v.open(q("?m=major"));
  const me = await player(m, v, { day: NOW, mode: "major" });
  await me.finish((at) => (at.strokes ? {} : wild(at.card.length)));
  await me.result();
  is.faults.push(...me.faults, ...v.errors);
  is.note = `${me.total()} putts`;
  await v.close();
});
add("the famous putt by touch", async (is) => {
  const v = await site.visitor({ day: NOW, kept: memoryOf() });
  await v.open(q("?m=famous"));
  const me = await player(m, v, { day: NOW, mode: "famous" });
  await me.finish((at) => (at.strokes ? {} : { pace: 1.3 }));
  await me.result();
  is.faults.push(...me.faults, ...v.errors);
  await v.close();
});
add("Practice counts for nothing", async (is) => {
  const v = await site.visitor({ day: NOW, still: true, kept: memoryOf({ practiced: false }) });
  await v.open(q("?m=practice"));
  const me = await player(m, v, { day: NOW, mode: "practice" });
  for (let k = 0; k < 3; k++) {
    is(/Pull until the red dot reads/.test(await v.text("#say")), `lesson ${k + 1} does not coach: "${await v.text("#say")}"`);
    const { down } = await me.putt({ check: false });
    is(down, `the putt that goes in missed on lesson ${k + 1}`);
    if (k < 2) await me.onward(true);
  }
  const mem = await v.kept();
  is(mem.list.length === 0 && !Object.keys(mem.rounds).length, "Practice is in the record");
  is.faults.push(...me.faults, ...v.errors);
  await v.close();
});

const COUNT = { 2: /\b(2|two)[ -](feet|foot|ft)\b/i, 3: /\b(3|three)[ -](feet|foot|ft)\b/i };
for (const [name, day, query, feet, mode] of [["3 feet under the easier rules", NOW, "", 3, "regular"], ["3 feet on a famous putt", NOW, "?m=famous", 3, "famous"], ["2 feet on a day before them", OLD, `?d=${OLD}`, 2, "regular"], ["none in The Major", NOW, "?m=major", 0, "major"]]) add(`a gimme is ${name}`, async (is) => {
  for (const [side, from, to] of feet ? [["inside", feet - 0.35, feet - 0.02], ["outside", feet + 0.02, feet + 0.35]] : [["1 foot away", 0.6, 1.4]]) {
    const v = await site.visitor({ day: NOW, still: true, kept: memoryOf(mode === "major" ? { list: [{ d: NOW, m: "regular", s: [2, 2, 2, 2, 2, 2, 2, 2, 2], h: 20 }] } : {}) });
    await v.open(q(query));
    if (await v.text("#tale-go")) await v.press("#tale-go");
    const me = await player(m, v, { day, mode }), pull = me.leaves(from, to, (await v.where()).h);
    if (!is(pull, `no pull stops ${side}`)) continue;
    const { down } = await me.putt({ exact: pull.px }), given = side === "inside";
    is(down === given, `a ball ${pull.feet.toFixed(2)} ft away: my own card is wrong`);
    await v.until(["rest", "aim"]);
    const got = mode === "famous" ? (await v.page.$eval("#next", (el) => !el.hidden)) : (await me.round()).holes.length === 1, said = await v.text("#say");
    is(got === given, `a ball ${pull.feet.toFixed(2)} ft away is ${got ? "given" : "not given"}`);
    if (given) is(COUNT[feet].test(said) && !COUNT[5 - feet].test(said), `after a gimme: "${said}"`);
    is.faults.push(...me.faults, ...v.errors);
    await v.close();
  }
});

add("How it works gives today's gimme", async (is) => {
  const feet = m.RULES.at(-1).gimmeFt.regular, page = readFileSync(join(root, "site/nine-greens/how/index.html"), "utf8");
  for (const words of [/A gimme is [^.]*\./, /until the ball is in or within [^,]*,/]) {
    const said = page.match(words)?.[0] ?? "";
    is(COUNT[feet].test(said) && !COUNT[5 - feet].test(said), `it says "${said}", and the rules say ${feet} feet`);
  }
});

const { behindBall, onGround } = await import(pathToFileURL(join(root, "site/nine-greens/camera.js")).href);
for (const [day, feet] of [[OLD, 2], [NOW, 3]]) add(`the dashed ring stands ${feet} feet from the cup under row ${feet - 1}`, async (is) => {
  const v = await site.visitor({ day: NOW, still: true, kept: memoryOf({ grid: false }) });
  await v.open(q(day === OLD ? `?d=${OLD}` : ""));
  if (view === "3d") await sleep(8000);
  const { h, ball, cup } = (await m.deal(day, "regular")).holes[0], { w, h: tall } = await v.where(), cam = behindBall(h, ball, cup, w, tall);
  /** The share of a circle round the cup that is drawn white. A dashed one is about half white. */
  const white = async (r) => {
    const spots = Array.from({ length: 160 }, (_, k) => onGround(cam, cup[0] + r * G.FT * Math.cos(k * Math.PI / 80), cup[1] + r * G.FT * Math.sin(k * Math.PI / 80))).filter((p) => p && p[0] > 3 && p[0] < w - 3 && p[1] > 3 && p[1] < tall - 3);
    const shot = await v.page.screenshot({ encoding: "base64", clip: { x: (await v.where()).x, y: (await v.where()).y, width: w, height: tall } });
    return v.page.evaluate(async (src, at, wide) => {
      const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${src}`)).blob()), c = new OffscreenCanvas(img.width, img.height).getContext("2d"), k = img.width / wide;
      c.drawImage(img, 0, 0);
      return at.filter(([x, y]) => { const { data } = c.getImageData(Math.round(x * k) - 2, Math.round(y * k) - 2, 5, 5); let least = 0; for (let i = 0; i < data.length; i += 4) least = Math.max(least, Math.min(data[i], data[i + 1], data[i + 2])); return least > 205; }).length / at.length;
    }, shot, spots.map((p) => [p[0], p[1]]), w);
  };
  const [mine, other] = [await white(feet), await white(5 - feet)];
  is(mine > 0.35 && other < 0.2, `${Math.round(100 * mine)}% of the circle at ${feet} ft is white, and ${Math.round(100 * other)}% of the one at ${5 - feet} ft`);
  is.note = `${Math.round(100 * mine)}% and ${Math.round(100 * other)}%`;
  is.faults.push(...v.errors);
  await v.close();
});

// ---------------------------------------------------------------- a putt that is interrupted

add("the tutorial: offered to a new player, coaches after a miss, and is offered no more", async (is) => {
  const v = await site.visitor({ day: NOW, still: true, kept: memoryOf({ practiced: false }) });
  await v.open(q());
  await v.press("#learn"); // one tap, on the first putt
  await v.until(["aim"]);
  is(/^Putt 1/.test(await v.text("#sign")) && await v.page.$eval('#modes [data-mode="practice"]', (b) => b.getAttribute("aria-pressed")) === "true", `the button opens "${await v.text("#sign")}"`);
  const lesson = await v.text("#say");
  await v.pull([[0, 4]]);
  is(/farther/.test(await v.text("#say")), `a tap on the green says "${await v.text("#say")}"`);
  await sleep(2700);
  is(await v.text("#say") === lesson, `after a tap the lesson does not come back: "${await v.text("#say")}"`);
  const me = await player(m, v, { day: NOW, mode: "practice" }), { down } = await me.putt({ check: false, pace: 0.4 });
  is(!down, "the putt was meant to miss");
  await me.onward(down);
  is(/Pull until the red dot reads/.test(await v.text("#say")), `no coaching after a miss: "${await v.text("#say")}"`);
  const long = await me.putt({ check: false, turn: 0.35, pace: 1.6 }), { h, cup } = (await m.deal(NOW, "practice")).holes[0];
  if (!long.down) {
    await me.onward(false);
    const { aim_in: aim } = G.countRead(h, me.ball, cup, me.rules), said = await v.text("#say");
    const slide = /Slide (left|right) to aim (left|right), at the pink ring/.exec(said) ?? [], turned = slide[1] && m.pullAim({ right: slide[1] === "left" ? 60 : -60, back: 100, height: 260, L: 4, rules: me.rules }).a; // `right` is how far the thumb went left
    is(!aim || (slide[2] === (aim > 0 ? "left" : "right") && (turned > 0) === (aim > 0)), `a putt that needs ${aim} in of aim is coached with "${said}"`);
  }
  while (!me.over()) { const { down: fell } = await me.putt({ check: false }); if (!me.over()) await me.onward(fell); }
  await v.press("#next");
  await v.until(["aim"]);
  is(/^Hole 1/.test(await v.text("#sign")) && !(await v.text("#status")) && !/Tutorial/.test(await v.text("#modes")), `after it: "${await v.text("#sign")}", "${await v.text("#status")}", "${await v.text("#modes")}"`);
  await v.press("#gear");
  await v.press("#try-practice"); // and it stays in the settings for whoever wants it again
  await v.until(["aim"]);
  is(/^Putt 1/.test(await v.text("#sign")), "the tutorial in the settings does not open");
  is.faults.push(...me.faults, ...v.errors);
  await v.close();
});
add("after a round: each game with no score yet", async (is) => {
  const nine = { d: NOW, m: "regular", s: [2, 2, 2, 2, 2, 2, 2, 2, 2], h: 20 }, famous = { d: NOW, m: "famous", s: [2], h: null };
  const rounds = { [`${NOW}:regular`]: roundOf("222222222", { rules: 2 }), [`${NOW}:famous`]: roundOf("2", { rules: 2 }) };
  for (const [query, list, want] of [["", [nine], "famous,major,sudden"], ["", [nine, famous], "major,sudden"], ["?m=famous", [famous], "regular,sudden"], ["?m=famous", [nine, famous], "major,sudden"]]) {
    const v = await site.visitor({ day: NOW, still: true, kept: memoryOf({ list, rounds: Object.fromEntries(list.map((e) => [`${NOW}:${e.m}`, rounds[`${NOW}:${e.m}`]])) }) });
    await v.open(q(query));
    const got = await v.page.evaluate(() => { const top = (e) => e.getBoundingClientRect().top, [share, again] = ["share", "again"].map((id) => document.getElementById(id)), links = [...document.querySelectorAll("#onward a")]; return { modes: links.map((a) => a.dataset.mode).join(), inOrder: links.every((a) => top(share) < top(a) && top(a) < top(document.getElementById("more")) && document.getElementById("more").contains(again)), line: document.querySelector("#onward .pips").textContent }; });
    await v.page.focus("#onward a");
    await v.page.evaluate(() => dispatchEvent(new StorageEvent("storage", { key: null }))); // as when the player comes back to the tab
    is(await v.page.evaluate(() => document.activeElement.matches("#onward a")), "the buttons are made again under the keyboard");
    is(got.line.startsWith(`${list.length} of 3 played today.`), `the line over the games says "${got.line}" after ${list.length}`);
    const card = await v.page.evaluate(() => { const top = (s) => document.querySelector(s).getBoundingClientRect().top; return { text: document.querySelector("#tomorrow").textContent, inOrder: top("#onward") < top("#tomorrow h2") && top("#tomorrow h2") < top("#more") }; });
    is((query ? /^Next up: \w/ : /^See you at \w/).test(card.text) && /Opens at midnight$/.test(card.text) && card.inOrder, `the card for tomorrow: ${JSON.stringify(card)}`);
    is(got.modes === want && got.inOrder, `"${query}" after ${list.map((e) => e.m)}: ${JSON.stringify(got)}, not ${want}`);
    const first = want.split(",")[0];
    await v.press(`#onward [data-mode="${first}"]`);
    await v.until(["aim"]);
    is(await v.page.$eval(`#modes [data-mode="${first}"]`, (b) => b.getAttribute("aria-pressed")) === "true", `the button did not open ${first}`);
    is.faults.push(...v.errors);
    await v.close();
  }
  const v = await site.visitor({ day: NOW, still: true, kept: memoryOf({ list: [nine], rounds: { [`${NOW}:regular`]: rounds[`${NOW}:regular`] } }) });
  await v.open(q(`?r=222222222&d=${step(NOW, -1)}`));
  is((await v.text("#onward")).match(/Famous putt|The Major|Today's nine/g)?.join() === "Famous putt,The Major", `another day's result offers "${await v.text("#onward")}"`);
  await v.close();
  const w = await site.visitor({ day: NOW, still: true, kept: memoryOf({ practiced: false, list: [famous], rounds: { [`${NOW}:famous`]: rounds[`${NOW}:famous`] } }) });
  await w.open(q());
  is(/Sudden/.test(await w.text("#modes")) && await w.page.$eval("#learn", (a) => a.checkVisibility()), `their row of games has "${await w.text("#modes")}", and no way to the tutorial`);
  is.faults.push(...w.errors);
  await w.close();
});
add("the row of games says how each stands, and a full day offers an older nine", async (is) => {
  const entry = { regular: { d: NOW, m: "regular", s: [2, 2, 2, 2, 2, 2, 2, 2, 2], h: 20 }, famous: { d: NOW, m: "famous", s: [1], h: null }, major: { d: NOW, m: "major", s: [3, 2, 2, 2, 2, 2, 2, 2, 2], h: 20 } };
  const kept = (...modes) => memoryOf({ list: modes.map((mode) => entry[mode]), rounds: Object.fromEntries(modes.map((mode) => [`${NOW}:${mode}`, roundOf(entry[mode].s.join(""), { rules: 2 })])) });
  const row = (v) => v.page.$$eval("#modes button:not([hidden])", (all) => all.map((b) => `${b.dataset.state} ${b.querySelector("span").textContent}`).join(", "));
  for (const [modes, want] of [[[], "on Playing, play Play, locked Locked, play Play, play Play"], [["regular"], "done 18 putts, play Play, play Play, play Play, play Play"], [["regular", "famous", "major"], "done 18 putts, done 1 putt, done 19 putts, play Play, play Play"]]) {
    const v = await site.visitor({ day: NOW, still: true, kept: kept(...modes) });
    await v.open(q());
    is(await row(v) === want, `after ${modes.join() || "nothing"}: "${await row(v)}", not "${want}"`);
    if (modes.length === 3) {
      is(/All 3 played: 38 putts/.test(await v.text("#onward")), `a full day says "${await v.text("#onward")}"`);
      const past = await v.page.$$eval("#onward a", (all) => all.map((a) => a.getAttribute("href")).join());
      is(past === `?d=${step(NOW, -1)},?m=sudden`, `a full day offers "${past}"`);
      await v.press("#more > summary");
      is(await v.page.$eval("#other-day", (e) => e.getClientRects().length) === 0, "the older nine is offered twice");
    }
    is.faults.push(...v.errors);
    await v.close();
  }
  const v = await site.visitor({ day: NOW, still: true, kept: memoryOf() });
  await v.open(q());
  const me = await player(m, v, { day: NOW });
  while (me.card.length < 1) { const { down } = await me.putt(); await me.onward(down); }
  await v.press('#modes [data-mode="famous"]');
  await v.until(["aim"]);
  is(await row(v) === "play Hole 2, on Playing, locked Locked, play Play, play Play", `a nine left on hole 2 says "${await row(v)}"`);
  is.faults.push(...me.faults, ...v.errors);
  await v.close();
});
add("the ghost thumb: for a new player only, and gone at the first touch", async (is) => {
  const shows = (v) => v.page.evaluate(async () => { // a loop has a gap, so look for a while
    const end = performance.now() + 4500, thumb = document.getElementById("thumb");
    while (performance.now() < end) { if (!thumb.hidden && Number(thumb.style.opacity) > 0.5) return true; await new Promise((done) => setTimeout(done, 50)); }
    return false;
  });
  for (const [name, more, want] of [["a new player", { kept: memoryOf({ practiced: false }) }, true], ["one who has putted", { kept: memoryOf() }, false], ["one who asks for less motion", { kept: memoryOf({ practiced: false }), still: true }, false]]) {
    const v = await site.visitor({ day: NOW, ...more });
    await v.open(q());
    is(await shows(v) === want, `${name} ${want ? "never sees" : "sees"} the thumb`);
    is(await v.text("#so-far") === "0", "the demo counted as a putt");
    if (want) {
      const held = await v.page.evaluate(() => { const view = document.getElementById("view"); view.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, isPrimary: true, pointerId: 1 })); return new Promise((done) => setTimeout(() => done(document.getElementById("thumb").hidden), 200)); }).catch((e) => e.message);
      is(held === true, `it stays under a real thumb: ${held}`);
    }
    is.faults.push(...v.errors.filter((e) => !/setPointerCapture/.test(e))); // a made-up pointer cannot be captured
    await v.close();
  }
});
add("the result arrives in beats, moves nothing, ends at a tap and does not play again", async (is) => {
  const begin = { rounds: { [`${NOW}:regular`]: roundOf("21222122", { rules: m.rulesFor(NOW).key }) } };
  for (const [name, more, skip] of [["left alone", {}, false], ["tapped", {}, true], ["less motion", { still: true }, false]]) {
    const v = await site.visitor({ day: NOW, kept: memoryOf(begin), ...more }), me = await player(m, v, { day: NOW, holes: [2, 1, 2, 2, 2, 1, 2, 2] });
    await v.open(q());
    while (!me.over()) { const { down } = await me.putt(); if (down) await v.page.waitForSelector("#next:not([hidden])", { timeout: 30000 }); else await me.onward(false); }
    await sleep(800);
    await v.page.evaluate(() => { const beats = (window.__beats = []), from = performance.now(); document.getElementById("next").addEventListener("click", () => { const look = () => { beats.push({ at: performance.now() - from, on: document.getElementById("result").matches(".is-revealing"), at_: ["share", "level", "onward", "prize", "more"].map((id) => document.getElementById(id).offsetTop).join() }); requestAnimationFrame(look); }; look(); }); });
    await v.press("#next");
    await v.until(["over"]);
    if (skip) { await sleep(400); await v.page.evaluate(() => document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))); }
    await sleep(skip ? 200 : 3400);
    const beats = (await v.page.evaluate(() => window.__beats)).filter((b) => b.at_ !== "0,0,0,0,0"), on = beats.filter((b) => b.on), long = on.length ? on.at(-1).at - on[0].at : 0;
    is(more.still ? !on.length : skip ? on.length && long < 1500 : long > 1500 && long < 3000, `${name}: it ran ${Math.round(long)} ms`);
    is(!beats.at(-1).on, `${name}: it is still on`);
    is(new Set(beats.map((b) => b.at_)).size === 1, `${name}: the parts moved: ${[...new Set(beats.map((b) => b.at_))].join(" then ")}`);
    await me.result();
    await v.open(q());
    is(!(await v.page.$("#result.is-revealing")), `${name}: a reload plays it again`);
    is.faults.push(...me.faults, ...v.errors);
    await v.close();
  }
});
add("a replay from the button in the More fold", async (is) => {
  const v = await site.visitor({ day: NOW, still: true, kept: memoryOf({ list: [{ d: NOW, m: "regular", s: [2, 2, 2, 2, 2, 2, 2, 2, 2], h: 20 }], rounds: { [`${NOW}:regular`]: roundOf("222222222", { rules: 2 }) } }) });
  await v.open(q());
  await v.press("#more > summary");
  is(await v.page.waitForSelector("#stops svg", { visible: true, timeout: 3000 }).then(() => true, () => false), "the picture of the putts is not drawn when the fold opens");
  await v.press("#again");
  await v.until(["aim"]);
  is(/Replay/.test(await v.text("#status")), `the replay says "${await v.text("#status")}"`);
  is.faults.push(...v.errors);
  await v.close();
});
add("the start line hint is spent once, and the switches show on and off", async (is) => {
  const v = await site.visitor({ day: NOW, still: true, kept: memoryOf() });
  await v.open(q());
  const label = () => v.page.$eval("#line", (b) => b.getAttribute("aria-label"));
  is(await v.text("#line") === "Hint" && /^Hint: .*one a round/i.test(await label()), `it says "${await v.text("#line")}", "${await label()}"`);
  await v.press("#line");
  const said = await v.text("#say");
  is(/pink line/.test(said) && /Used/.test(await v.text("#line")) && /used/.test(await label()) && await v.page.$eval("#line", (b) => b.getAttribute("aria-disabled")) === "true", `once used it says "${await v.text("#line")}", "${said}"`);
  await v.press("#gear");
  for (const id of ["colors", "grid"]) {
    const knob = () => v.page.$eval(`#${id} .switch`, (e) => getComputedStyle(e, "::before").left), before = await knob();
    await v.press(`#${id}`);
    is(await knob() !== before, `the switch of ${id} does not move`);
  }
  await v.press("#set-close");
  is(!(await v.text("#settings")) && await v.phase() === "aim", "Done does not go back to the putt");
  await v.open(q());
  is((await v.kept()).colors === false && (await v.kept()).grid === false && /Used/.test(await v.text("#line")), "a reload forgets the settings or gives the hint back");
  is.faults.push(...v.errors);
  await v.close();
});
add("reload in mid-roll keeps the putt", async (is) => {
  const v = await site.visitor({ day: NOW, kept: memoryOf({ rounds: { [`${NOW}:regular`]: roundOf("212", { rules: m.rulesFor(NOW).key }) } }) });
  await v.open(q());
  const me = await player(m, v, { day: NOW, holes: [2, 1, 2] });
  const { down } = await me.putt({ turn: 0.09, pace: 0.6 });
  is(!down, "the putt was meant to miss");
  is(await v.phase() === "roll", `the ball is not rolling, the page is at "${await v.phase()}"`);
  await v.open(q());
  is(await v.text("#so-far") === String(me.total()), `after the reload the sign says ${await v.text("#so-far")}, I count ${me.total()}`);
  const next = await me.putt();
  await me.onward(next.down);
  is.faults.push(...me.faults, ...v.errors);
  await v.close();
});
add("the page gives no end of a putt away while the last ball rolls", async (is) => {
  const v = await site.visitor({ day: NOW, kept: memoryOf({ rounds: { [`${NOW}:regular`]: roundOf("22222222", { rules: m.rulesFor(NOW).key }) } }) });
  await v.open(q());
  const me = await player(m, v, { day: NOW, holes: [2, 2, 2, 2, 2, 2, 2, 2] });
  let seen = 0;
  for (let n = 0; n < 9; n++) {
    const { down } = await me.putt();
    await sleep(300);
    const row = await v.text("#modes");
    if (await v.phase() === "roll") {
      seen++;
      is(/Playing/.test(row) && /Locked/.test(row) && await v.text("#so-far") === String(16 + n), `with the ball on its way the page says "${row}", ${await v.text("#so-far")} putts`);
    }
    if (down) break;
    await me.onward(down);
  }
  is(seen > 0, "no ball was seen on its way");
  await v.until(["rest"]);
  await sleep(300);
  is(/\d+ putts/.test(await v.text("#modes")) && !/Locked/.test(await v.text("#modes")), `with the ball in, the row says "${await v.text("#modes")}"`);
  is.faults.push(...me.faults, ...v.errors);
  await v.close();
});
add("reload on the last putt still ends the round, once", async (is) => {
  const v = await site.visitor({ day: NOW, kept: memoryOf({ rounds: { [`${NOW}:regular`]: roundOf("22222222", { rules: m.rulesFor(NOW).key }) } }) });
  await v.open(q());
  const me = await player(m, v, { day: NOW, holes: [2, 2, 2, 2, 2, 2, 2, 2] });
  for (let n = 0; n < 9 && !me.over(); n++) { await me.putt(); await v.open(q()); }
  is(await v.phase() === "over", "the round did not end");
  await me.result();
  is((await v.kept()).list.length === 1, "the round is in the record more than once, or not at all");
  is.faults.push(...me.faults, ...v.errors);
  await v.close();
});
for (const size of ["phone", "desktop"]) add(`a pull can be called off, ${size}`, async (is) => {
  const v = await site.visitor({ size, day: NOW, still: true, kept: memoryOf() });
  await v.open(q());
  const me = await player(m, v, { day: NOW }), before = JSON.stringify(await v.kept()), told = async (how) => {
    const said = `${await v.text("#say")} ${await v.text("#call")}`;
    is(!/pull back a little farther/i.test(said), `${how} reads "Pull back a little farther"`);
    is(/cancel|no putt|called off/i.test(said), `${how} says "${said}", not that nothing was hit`);
    is(await v.phase() === "aim" && await v.text("#so-far") === "0" && JSON.stringify(await v.kept()) === before, `${how} counted something`);
  };
  await v.pull([[12, 90], [1, 1]]);
  await sleep(80);
  await told("a pull brought back to its start");
  await v.pull([[0, 100]], { held: async () => { await v.page.keyboard.press("Escape"); await sleep(50); } });
  await sleep(80);
  await told("Escape in mid-pull");
  await v.pull([[0, 6]]);
  is(/farther/i.test(await v.text("#say")), "a pull that is too small no longer says so");
  const { down } = await me.putt();
  await me.onward(down);
  is.faults.push(...me.faults, ...v.errors);
  await v.close();
});
add("turning the phone keeps the round and the aim true", async (is) => {
  const v = await site.visitor({ day: NOW, kept: memoryOf({ rounds: { [`${NOW}:regular`]: roundOf("212", { rules: m.rulesFor(NOW).key }) } }) });
  await v.open(q());
  const me = await player(m, v, { day: NOW, holes: [2, 1, 2] }), turn = (wide) => v.page.setViewport({ width: wide ? 844 : 390, height: wide ? 390 : 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await turn(true);
  await sleep(300);
  const a = await me.putt({ pace: 0.7 });
  await turn(false); // in mid-roll
  await me.onward(a.down);
  await sleep(200);
  /** The 3D canvas has the shape of the view, or the green is stretched. */
  const shape = async (when) => {
    const [land, page] = await v.page.evaluate(() => [...document.querySelectorAll("#play > canvas")].map((c) => (c.id === "view" ? c.clientWidth / c.clientHeight : c.width / c.height)).sort((a, b) => a - b));
    is(page === undefined || Math.abs(land / page - 1) < 0.02, `${when}, the 3D green is stretched by ${Math.round(100 * (page / land - 1))}%`);
  };
  await turn(true); // and back, over the second putt, while the camera may still be on its way
  await sleep(200);
  await shape("turned just after a miss");
  await turn(false);
  await sleep(200);
  await shape("turned back");
  const b = await me.putt();
  await turn(true);
  await me.onward(b.down);
  await sleep(200);
  is.faults.push(...me.faults, ...v.errors);
  await v.close();
});
add("turning the phone at any moment leaves the picture whole", async (is) => {
  const v = await site.visitor({ day: NOW, kept: memoryOf({ rounds: { [`${NOW}:regular`]: roundOf("2122212", { rules: m.rulesFor(NOW).key }) } }) });
  let wide = false;
  const turn = async (when, wait = 250) => {
    wide = !wide;
    await v.page.setViewport({ width: wide ? 844 : 390, height: wide ? 390 : 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await sleep(wait);
    const look = () => v.page.evaluate(() => { const w = document.getElementById("view"), l = document.querySelector("#play > canvas:not(#view)"); return { w: w.clientWidth, h: w.clientHeight, own: w.width / w.height, land: l && l.width / l.height }; });
    let got = await look();
    if (!got.w) return; // the green is not on screen
    // The page takes about 50 ms to catch up, and longer on a busy machine. What must not happen is a shape that stays wrong.
    for (let n = 0; n < 20 && [got.own, got.land].some((r) => r && Math.abs(r / (got.w / got.h) - 1) > 0.02); n++) { await sleep(50); got = await look(); }
    for (const [name, r] of [["2D layer", got.own], ["3D green", got.land]]) is(!r || Math.abs(r / (got.w / got.h) - 1) < 0.02, `${when}: the ${name} is ${r?.toFixed(2)} wide for its height, and the view ${(got.w / got.h).toFixed(2)}`);
    is.faults.push(...v.errors.splice(0).map((e) => `${when}: ${e}`));
  };
  await v.page.goto(`${v.base}/nine-greens/${q()}`, { waitUntil: "load" });
  await v.until(["aim"]);
  for (let n = 0; n < 6; n++) await turn(`${n * 250} ms after the page came up`); // as the 3D view loads and fades in
  await v.open(q());
  const me = await player(m, v, { day: NOW, holes: [2, 1, 2, 2, 2, 1, 2] });
  await turn("over a putt");
  let got = await me.putt({ turn: 0.06, pace: 0.7 });
  for (const n of [1, 2, 3]) await turn(`in mid-roll, ${n}`, 400);
  await v.until(["rest", "aim"]);
  await turn("as the ball has stopped", 60);
  await me.onward(got.down);
  for (const n of [1, 2, 3, 4]) await turn(`as the camera comes back, ${n}`, 120);
  await sleep(700);
  if (wide) await turn("upright again");
  if (await v.text("#mini")) { await v.press("#mini"); await turn("with the maps open"); await turn("and back"); await v.press("#back"); await sleep(200); }
  while (me.card.length < 8) { got = await me.putt(); for (let n = 0; n < 12 && await v.phase() === "roll"; n++) await turn(`as a putt drops, ${n}`, 150); await me.onward(got.down); }
  is(await v.text("#tale-go"), "no story before the famous putt");
  await turn("with the story up");
  await turn("and back, with the story up");
  while (!me.over()) { got = await me.putt(); await me.onward(got.down); }
  await turn("on the result");
  await turn("and back, on the result");
  await me.result();
  is.faults.push(...me.faults, ...v.errors);
  await v.close();
});
add("a hidden tab in mid-roll loses nothing", async (is) => {
  const v = await site.visitor({ day: NOW, kept: memoryOf() });
  await v.open(q());
  const me = await player(m, v, { day: NOW }), hide = (hidden) => v.page.evaluate((h) => {
    for (const [name, value] of [["hidden", h], ["visibilityState", h ? "hidden" : "visible"]]) Object.defineProperty(document, name, { configurable: true, get: () => value });
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
  }, hidden);
  const { down } = await me.putt({ pace: 0.75 });
  await hide(true);
  await sleep(1500);
  await hide(false);
  await me.onward(down);
  is(await v.text("#so-far") === String(me.total()), "the count moved");
  const next = await me.putt();
  await me.onward(next.down);
  is.faults.push(...me.faults, ...v.errors);
  await v.close();
});

// ---------------------------------------------------------------- the day the rules change

const eight = (key) => roundOf("21222122", key ? { rules: key } : {}), EIGHT = [2, 1, 2, 2, 2, 1, 2, 2];
/** A visitor on `today` who opens a round of `day` with eight holes down, plays the famous 9th under `rules` and reads the level. */
async function last(is, { today, day = today, round, rules, query = "", counts = true, service = null }) {
  const v = await site.visitor({ day: today, still: true, service, kept: memoryOf({ rounds: { [`${day}:regular`]: round } }) });
  await v.open(q(query));
  const me = await player(m, v, { day, rules, holes: EIGHT });
  const { down } = await me.putt({ turn: 0.03, pace: 0.9 });
  await me.onward(down);
  await me.finish();
  await me.result({ counts });
  is.faults.push(...me.faults, ...v.errors);
  return { v, me };
}
add("a round half played on the old page ends under the first rules", async (is) => {
  const { v } = await last(is, { today: CHANGE, round: eight(), rules: m.rulesFor(OLD) });
  await v.close();
});
add("a round finished on the old page keeps its level after the change", async (is) => {
  const digits = "222212222", s = [...digits].map(Number), { shift } = await m.deal(CHANGE, "regular"), old = G.level("regular", 17, Math.hypot(0.2, 0.4) / G.FT, shift, ...(G.rulesFor ? [m.rulesFor(CHANGE, 1)] : [])).number;
  const list = [{ d: CHANGE, m: "regular", s, h: old, sent: true }], v = await site.visitor({ day: CHANGE, still: true, kept: memoryOf({ list, rounds: { [`${CHANGE}:regular`]: roundOf(digits, { shot: { id: G.dayEntry(m.calendar, CHANGE).ninth, ft: 64 } }) } }) });
  await v.open(q());
  is(await v.phase() === "over", "the finished round does not open on its result");
  is(await v.words("#level") === G.tile(old), `the tile says ${await v.words("#level")}, and it was ${G.tile(old)}`);
  is((await v.page.$eval("#share", (el) => el.dataset.copy)).includes(`like ${G.golfer({ number: old })}`), "the share text has another level");
  is.faults.push(...v.errors);
  await v.close();
});
add("a round begun under the new rules ends under them", async (is) => {
  const { v } = await last(is, { today: CHANGE, round: eight(m.rulesFor(CHANGE).key), rules: m.rulesFor(CHANGE) });
  await v.close();
});
add("a new round on the day of the change is the easier one", async (is) => {
  const v = await site.visitor({ day: CHANGE, still: true, kept: memoryOf() });
  await v.open(q());
  const me = await player(m, v, { day: CHANGE });
  const { down } = await me.putt({ turn: 0.03, pace: 0.8 });
  await me.onward(down);
  is((await me.round()).rules === 2, `the round keeps rules ${(await me.round()).rules}, not 2`);
  is.faults.push(...me.faults, ...v.errors);
  await v.close();
});
add("a friend's link to the day before plays by that day's rules", async (is) => {
  const v = await site.visitor({ day: CHANGE, still: true, kept: memoryOf() }), day = step(CHANGE, -1);
  await v.open(q(`?d=${day}&c=121221241`));
  is(await v.text("#question") === "Beat 16 putts", `the friend's card is missing: "${await v.text("#question")}"`);
  const me = await player(m, v, { day });
  await me.finish();
  await me.result({ counts: false });
  is(/won|lost|square/i.test(await v.text("#duel-line")), "no word on who won");
  is.faults.push(...me.faults, ...v.errors);
  await v.close();
});
add("a friend's link to a day after the change", async (is) => {
  const day = step(CHANGE, 1), v = await site.visitor({ day: step(CHANGE, 2), still: true, kept: memoryOf() });
  await v.open(q(`?d=${day}&c=121221241`));
  const me = await player(m, v, { day });
  const { down } = await me.putt({ turn: 0.03 });
  await me.onward(down);
  is(await v.text("#question") === "Beat 16 putts", "the friend's card is missing");
  is.faults.push(...me.faults, ...v.errors);
  await v.close();
});
add("a round left open past midnight keeps its day and its rules", async (is) => {
  const before = step(CHANGE, -1), v = await site.visitor({ day: before, still: true, kept: memoryOf() });
  await v.setClock(noon(before, 23));
  await v.open(q());
  const me = await player(m, v, { day: before });
  let got = await me.putt({ pace: 0.8 });
  await me.onward(got.down);
  await v.setClock(noon(CHANGE, 1));
  await v.page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await sleep(300);
  got = await me.putt({ turn: 0.02 });
  await me.onward(got.down);
  await v.open(q()); // a new visit: today's nine, and a way back
  is(/yesterday/i.test(await v.text("#status")), `nothing points back to yesterday's round: "${await v.text("#status")}"`);
  await v.press("#status a");
  await v.page.waitForNavigation({ waitUntil: "load", timeout: 5000 }).catch(() => {});
  await v.until(["aim"]);
  got = await me.putt();
  await me.onward(got.down);
  is.faults.push(...me.faults, ...v.errors);
  await v.close();
});
add("old rounds in the record keep their level", async (is) => {
  const list = [{ d: OLD, m: "famous", s: [2], h: null }, { d: OLD, m: "regular", s: [2, 1, 2, 2, 2, 2, 2, 2, 2], h: 14 }];
  const v = await site.visitor({ day: NOW, still: true, kept: memoryOf({ list, rounds: { [`${NOW}:regular`]: eight(m.rulesFor(NOW).key) } }) });
  await v.open(q());
  const me = await player(m, v, { day: NOW, holes: EIGHT }), had = JSON.stringify((await v.kept()).list ?? list);
  await me.finish();
  await me.result();
  const now = (await v.kept()).list.filter((e) => e.d === OLD);
  is(JSON.stringify(now) === JSON.stringify(list) || JSON.stringify(now) === had, `the old rounds read ${JSON.stringify(now)}`);
  is(now.find((e) => e.m === "regular")?.h === 14, "an old level was worked out again");
  is.faults.push(...me.faults, ...v.errors);
  await v.close();
});
add("blocked storage: the game plays and forgets", async (is) => {
  const v = await site.visitor({ day: NOW, still: true, blocked: true });
  await v.open(q());
  const me = await player(m, v, { day: NOW });
  for (let n = 0; n < 3; n++) {
    const { down } = await me.putt({ check: false });
    if (await me.onward(down) === "aim") is(await v.text("#so-far") === String(me.total()), `the sign says ${await v.text("#so-far")}, I count ${me.total()}`);
  }
  is.faults.push(...me.faults, ...v.errors);
  await v.close();
});

/** Sixty rounds, most of them bad, so any score here is in the top quarter. */
const crowd = (holes) => (body) => ({ rounds: 60, totals: holes === 1 ? { 1: 5, 4: 55 } : { 30: 59, 31: 1 }, one_putts: Array(holes).fill(6), counted: true, yours: body.scores, history: [] });
const RANKS = { "#rank-line": /top|first 50/i, "#crowd": /./, "#rank-more": /./, "#ones": /of 100/ };
for (const mode of ["regular", "major", "famous"]) for (const [when, day, hidden] of [["the day the rules change shows no rank", CHANGE, true], ["the day after shows it again", step(CHANGE, 1), false]]) add(`${when}, ${mode}`, async (is) => {
  const done = mode === "major" ? { list: [{ d: day, m: "regular", s: [2, 2, 2, 2, 2, 2, 2, 2, 2], h: 20, sent: true }] } : {}, holes = mode === "famous" ? 1 : 9;
  const v = await site.visitor({ day, still: true, service: crowd(holes), kept: memoryOf({ ...done, rounds: mode === "famous" ? {} : { [`${day}:${mode}`]: eight(m.rulesFor(day).key) } }) });
  await v.open(q(mode === "regular" ? "" : `?m=${mode}`));
  const me = await player(m, v, { day, mode, holes: mode === "famous" ? [] : EIGHT });
  await me.finish();
  await sleep(600);
  await me.result();
  const look = async (where) => {
    const seen = [];
    await v.page.$eval("#more", (el) => { el.open = true; }); // the numbers of the day wait in the fold
    for (const [css, words] of Object.entries(RANKS)) if (words.test(await v.text(css))) seen.push(css);
    const share = await v.page.$eval("#share", (el) => el.dataset.copy);
    if (/Top \d+%/.test(share)) seen.push("the share text");
    if (hidden) is(!seen.length, `${where}: ranked by ${seen.join(", ")}`);
    else is(seen.includes("#rank-line") && seen.includes("the share text") && (mode === "famous" || seen.includes("#crowd")), `${where}: only ${seen.join(", ") || "nothing"} came back`);
    is(/doglegdata\.com\/nine-greens\/(beat\/(famous-)?\d+\/)?\?d=/.test(share), "the share text lost its link");
  };
  await look("the result");
  const rounds = v.sent.filter((s) => s.path === "/round" && s.body.mode === mode);
  is(rounds.length === 1, `${rounds.length} requests went out, not 1`);
  is(rounds[0] && Object.keys(rounds[0].body).sort().join() === "day,extra,mode,player,scores" && rounds[0].body.scores.join("") === me.card.join(""), `the round went out as ${JSON.stringify(rounds[0]?.body)}`);
  if (hidden) {
    await v.open(q(mode === "regular" ? "" : `?m=${mode}`));
    await sleep(500);
    await look("the card opened again");
    await v.setClock(noon(step(day, 1)));
    await v.open(q(`?d=${day}${mode === "regular" ? "" : `&m=${mode}`}`));
    await sleep(300);
    await look("the same card the day after");
  }
  is.faults.push(...me.faults, ...v.errors);
  await v.close();
});

// ---------------------------------------------------------------- the words and the switches

for (const size of ["phone", "desktop"]) add(`the aim reads in cups, or in inches, ${size}`, async (is) => {
  const v = await site.visitor({ size, day: NOW, still: true, kept: memoryOf({ rounds: { [`${NOW}:regular`]: roundOf("2", { rules: m.rulesFor(NOW).key }) } }) });
  await v.open(q());
  const me = await player(m, v, { day: NOW, holes: [2] });
  /** The tag while the thumb holds a line `turn` off the one that goes in, against the model's own words. */
  const tag = async (turn, unit) => {
    const want = me.want({ turn }), height = (await v.where()).h, px = me.travel(want, height), hit = m.pullAim({ right: -px[0], back: px[1], height, L: want.L, rules: me.rules });
    let said = "";
    await v.pull([px, [0, 1]], { there: async (at) => { if (at === px || at[1] === px[1]) said = await v.words("#tag b"); } }); // and back to the start, so nothing is hit
    const leftIn = Math.tan(hit.a) * want.L / G.IN, off = [0, 0.4, -0.4].map((d) => cups?.aimWords(leftIn + d, unit) ?? "(no cups.js)"); // a tag may hold its word a moment
    is(off.includes(said), `the line points ${leftIn.toFixed(1)} in left and the tag says "${said}", not "${off[0]}"`);
  };
  for (const turn of [-0.12, -0.03, 0, 0.03, 0.12]) await tag(turn, "cups");
  const lit = async () => { await v.press("#gear"); const on = await v.page.$$eval('.aim-unit [aria-pressed="true"]', (all) => all.map((b) => b.textContent).join()); await v.press("#set-close"); return on; };
  const pick = async (unit) => { await v.press("#gear"); await v.press(`#aim-${unit}`); await v.press("#set-close"); };
  is(await lit() === "Cups", `a player who never picked has "${await lit()}" lit`);
  await pick("cups"); // the tap that once turned the aim to inches
  is(await lit() === "Cups", "a tap on Cups does not give cups");
  await tag(0.05, "cups");
  await pick("inches");
  await tag(0.05, "inches");
  await v.open(q());
  is(await lit() === "Inches", "inches is forgotten after a reload");
  await tag(0.05, "inches");
  await pick("cups");
  await tag(0.05, "cups");
  is.faults.push(...me.faults, ...v.errors);
  await v.close();
});
/** What the line after a miss must say, from the model: which way and how hard, against the putt that goes in. */
const fixes = (off) => [off.pace && off.pace < 1 ? /harder/ : off.pace > 1 ? /softer/ : null, off.turn > 0 ? /to the right/ : off.turn < 0 ? /to the left/ : null].filter(Boolean);
for (const off of [{ turn: 0.3, pace: 1.3 }, { turn: -0.25, pace: 1.3 }, { turn: 0.2, pace: 0.5 }]) add(`after a miss the words fix the putt: ${JSON.stringify(off)}`, async (is) => {
  const v = await site.visitor({ size: "desktop", day: NOW, still: true, kept: memoryOf({ rounds: { [`${NOW}:regular`]: roundOf("2", { rules: m.rulesFor(NOW).key }) } }) });
  await v.open(q());
  const me = await player(m, v, { day: NOW, holes: [2] }), { down } = await me.putt(off);
  is(!down, "the putt was meant to miss");
  await v.until(["rest"]);
  const look = async (when) => {
    const said = await v.text("#say");
    is(fixes(off).every((w) => w.test(said)) && !(/harder/.test(said) && /softer/.test(said)) && !(/left/.test(said) && /right/.test(said)), `${when}: "${said}"`);
    is(/Last putt:/.test(said) && !/cup|Pace|Aim|\d in/.test(said.replace(/^.*? away\. /, "")), `${when}, in more than plain words: "${said}"`);
  };
  await look("after the miss");
  await me.onward(down);
  await look("over the next putt");
  await v.page.focus("#view");
  await v.page.keyboard.press("Enter");
  is(/center|inside|edge|cup/i.test(await v.words("#aim-said")), `a screen reader hears "${await v.words("#aim-said")}"`);
  await v.page.keyboard.press("Escape");
  is.faults.push(...me.faults, ...v.errors);
  await v.close();
});
add("after a miss the next putt comes in about a second, and a tap or a key brings it sooner", async (is) => {
  for (const [how, size, most] of [["by itself", "phone", 1500], ["a tap", "phone", 700], ["a key", "desktop", 700]]) {
    const v = await site.visitor({ size, day: NOW, kept: memoryOf({ rounds: { [`${NOW}:regular`]: roundOf("212", { rules: m.rulesFor(NOW).key }) } }) });
    await v.open(q());
    const me = await player(m, v, { day: NOW, holes: [2, 1, 2] });
    await v.page.evaluate(() => { const box = document.getElementById("play"); new MutationObserver(() => { window.__at ??= {}; window.__at[box.dataset.phase] = performance.now(); }).observe(box, { attributeFilter: ["data-phase"] }); });
    const { down } = await me.putt({ turn: 0.15, pace: 0.7 });
    is(!down, "the putt was meant to miss");
    await v.until(["rest"]);
    if (how !== "by itself") { await sleep(300); if (size === "phone") await v.press("#view"); else { await v.page.focus("#view"); await v.page.keyboard.press("Enter"); } }
    await v.until(["aim"]);
    const ms = await v.page.evaluate(() => window.__at.aim - window.__at.rest);
    is(ms < most, `${how}: ${Math.round(ms)} ms`);
    is(await v.text("#so-far") === String(me.total()), `${how}: the sign says ${await v.text("#so-far")}, I count ${me.total()}`);
    const next = await me.putt(); // the tap was no putt, and the next pull is one
    await me.onward(next.down);
    is.faults.push(...me.faults, ...v.errors);
    await v.close();
  }
});
add("the call over the green is true: runs, bombs and near misses", async (is) => {
  const v = await site.visitor({ day: NOW, still: true, kept: memoryOf() });
  await v.open(q());
  const me = await player(m, v, { day: NOW }), { closest } = await import(pathToFileURL(join(root, "site/nine-greens/rolling.js")).href), said = [];
  let run = 0;
  for (const off of [{}, {}, {}, {}, { turn: 0.02, pace: 1.1 }, { turn: 0.3, pace: 0.6 }, { pace: 0.3 }]) {
    const from = me.ball, { holes } = await m.deal(NOW, "regular"), { cup, ft } = holes[me.card.length], first = !me.strokes, { r, down } = await me.putt(off);
    await v.until(["rest"]);
    const call = await v.page.$eval("#call b", (e) => e.textContent), path = r.path.map((p) => [p[1], p[2]]), inches = closest(path, cup) / G.IN - 2.125, left = Math.hypot(r.end[0] - cup[0], r.end[1] - cup[1]) / G.FT;
    run = down && first && r.holed ? run + 1 : down ? 0 : run;
    if (down && first && r.holed) is(call === (ft >= 20 ? "Bomb!" : ["", "One putt!", "Two in a row", "Heating up"][run] ?? "On fire"), `one-putt ${run} in a row from ${ft} ft is called "${call}"`);
    else if (!r.holed) is(/Lipped|close/.test(call) === (inches <= 2 || left <= 1), `a ball ${inches.toFixed(1)} in from the edge that stops ${left.toFixed(1)} ft away is called "${call}"`);
    said.push(call);
    await me.onward(down);
    if (from) me.ball ??= null;
  }
  is.note = said.join(", ");
  is.faults.push(...me.faults, ...v.errors);
  await v.close();
});
add("the sound is offered once, after the first one-putt, and never again", async (is) => {
  const v = await site.visitor({ day: NOW, still: true, kept: memoryOf() }), asks = () => v.text("#sound-ask");
  await v.open(q());
  const me = await player(m, v, { day: NOW });
  is(!(await asks()), "it asks before a one-putt");
  let got = await me.putt();
  await me.onward(got.down);
  is(me.card[0] === 1, "no one-putt to look at");
  is(await asks() === "Sound on?", `after a one-putt it asks "${await asks()}"`);
  got = await me.putt();
  is(!(await asks()), "it stays under a putt");
  await me.onward(got.down);
  is(!(await asks()), "it asks twice");
  await v.open(q());
  got = await me.putt();
  await me.onward(got.down);
  is(!(await asks()), "it asks again after a reload");
  is.faults.push(...me.faults, ...v.errors);
  await v.close();
});
add("The Major's tag gives no numbers", async (is) => {
  const v = await site.visitor({ day: NOW, still: true, kept: memoryOf({ list: [{ d: NOW, m: "regular", s: [2, 2, 2, 2, 2, 2, 2, 2, 2], h: 20 }] }) });
  await v.open(q("?m=major"));
  let said = "", tools = "";
  await v.pull([[10, 90]], { held: async () => { said = await v.text("#tag"); tools = await v.text("#tools"); } });
  is(said === "" && tools === "", `it shows "${said}" and "${tools}"`);
  is.faults.push(...v.errors);
  await v.close();
});
const EAR = `(() => { window.__made = 0; window.__started = 0; for (const name of ["AudioContext", "webkitAudioContext"]) { const Real = window[name]; if (!Real) continue;
  window[name] = class extends Real { constructor(...a) { super(...a); window.__made++; } }; }
  for (const kind of [AudioScheduledSourceNode, AudioBufferSourceNode]) { const go = Object.getOwnPropertyDescriptor(kind.prototype, "start")?.value; if (go) kind.prototype.start = function (...a) { window.__started++; return go.apply(this, a); }; } })()`;
for (const size of ["phone", "desktop"]) add(`no sound before the tap, and the tap is remembered, ${size}`, async (is) => {
  const v = await site.visitor({ size, day: NOW, kept: memoryOf(), before: EAR }), heard = () => v.page.evaluate(() => [window.__made, window.__started]), files = [];
  v.page.on("request", (r) => { if (/\.(mp3|ogg|wav|m4a|aac|webm)/.test(r.url())) files.push(r.url()); });
  await v.open(q());
  const me = await player(m, v, { day: NOW });
  let got = await me.putt({ pace: 0.8 });
  await me.onward(got.down);
  is((await heard()).join() === "0,0", `with the sound off, ${(await heard()).join(" and ")} audio contexts and sounds`);
  if (is(await v.page.$("#sound"), "there is no #sound button")) {
    const state = () => v.page.$eval("#sound", (el) => `${el.getAttribute("aria-pressed")} ${el.getAttribute("aria-label") ?? ""} ${el.textContent}`.trim()), off = await state();
    await v.press("#sound");
    is(await state() !== off, "the button reads the same on and off");
    got = await me.putt();
    await me.onward(got.down);
    const [made, started] = await heard();
    is(made === 1 && started >= 1, `with the sound on, ${made} audio contexts and ${started} sounds`);
    await v.open(q());
    is(await state() !== off, "the sound is off again after a reload");
    is((await heard())[0] === 0, "audio is set up before the first touch of a visit");
    await v.press("#sound");
    is(await state() === off, "it does not switch off");
    const quiet = await heard();
    got = await me.putt();
    await me.onward(got.down);
    is((await heard())[1] === quiet[1], "a putt sounds with the sound off");
  }
  is(!files.length, `sounds were downloaded: ${files}`);
  is.faults.push(...me.faults, ...v.errors);
  await v.close();
});

const SIDE = /\b(left|right|straight|edge|inside|outside)\b|\baim (at|for|to)\b|[\d½] ?cups?\b/i;
add("no words over a putt give the aim away", async (is) => {
  const v = await site.visitor({ day: NOW, still: true, kept: memoryOf() });
  for (const [query, holes] of [["", 9], ["m=major&", 9], ["m=famous&", 1]]) for (let k = 0; k < holes; k++) {
    await v.open(q(`?${query}${k ? `r=${"2".repeat(k)}` : ""}`));
    const said = [];
    for (const css of ["#say", "#putt", "#settings", "#call", "#status", "#tale", "#tag"]) said.push((await v.text(css)).replace(/, 1 left/, ""));
    is(!SIDE.test(said.join(" ")), `${query}hole ${k + 1}: "${said.join(" ").match(SIDE)?.[0]}" in "${said.filter((w) => SIDE.test(w)).join(" ")}"`);
    is(said[5] || /ft ((Gentle|Medium|Steep|Severe)? ?[▲▼] \d+ in|Flat|Sidehill)/.test(said[1]), `hole ${k + 1} says ${said[1]}`); // a famous putt's story covers it
  }
  is.faults.push(...v.errors);
  await v.close();
});
for (const practiced of [true, false]) add(`12 controls at most on the first screen, and each a thumb's size${practiced ? "" : ", for a new player"}`, async (is) => {
  const most = [];
  for (const size of ["phone", "tablet", "desktop", "landscape"]) {
    const v = await site.visitor({ size, day: NOW, still: true, kept: memoryOf({ practiced }) });
    for (const query of ["", "?r=2", "?r=212222122", "?m=practice", "?m=famous", "?m=famous&r=2", "?m=major&r=2", "?m=major&r=222222222"]) {
      await v.open(q(query));
      const seen = await v.page.evaluate(() => [...document.querySelectorAll("input:not([type=hidden]),select,button,[role=slider],[role=tab]")].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => ({ r: e.getBoundingClientRect(), id: e.id || e.textContent.trim() })).filter(({ r }) => r.top < innerHeight && r.bottom > 0).map(({ r, id }) => ({ id, w: r.width, h: r.height })));
      is(seen.length <= 12, `${size} "${query}" has ${seen.length}: ${seen.map((s) => s.id).join(", ")}`);
      most.push(seen.length);
      if (v.touch) for (const s of seen) if (["sound", "gear", "line", "mini", "next"].includes(s.id)) is(s.h >= 44 && s.w >= 44, `${size} "${query}": ${s.id} is ${Math.round(s.w)} x ${Math.round(s.h)} px`);
    }
    is.faults.push(...v.errors);
    await v.close();
  }
  is.note = `${Math.max(...most)} at most`;
});

// ---------------------------------------------------------------- the finish (PR 3)

/** Notes each show from the moment the page starts, with how long it ran. */
const SHOWS = `(() => { window.__shows = []; addEventListener("pointerdown", () => { window.__thumb ??= { at: performance.now(), on: document.getElementById("game")?.dataset.show ?? "" }; }, true); let now = null; const look = () => { const s = document.getElementById("game")?.dataset.show ?? null; if (s !== now?.name) { if (now) now.ms = performance.now() - now.at; now = s ? { name: s, at: performance.now(), ms: null } : null; if (now) window.__shows.push(now); } requestAnimationFrame(look); }; requestAnimationFrame(look); })()`;
const shows = (v) => v.page.evaluate(() => window.__shows.map((s) => ({ ...s, ms: s.ms ?? performance.now() - s.at })));
const before = (...cards) => cards.map((s, i) => ({ d: step(NOW, i - cards.length), m: "regular", s: [...s].map(Number), h: 15 }));
for (const [name, want, { list = [], digits = "21222122", off = {}, more = {}, query = "" }] of [
  ["a one-putt on the famous 9th", 1, {}],
  ["two putts on the famous 9th", 0, { off: { pace: 0.6 }, list: before("111111111") }],
  ["a new best round", 1, { off: { pace: 0.6 }, list: before("222222222", "222222232") }],
  ["a round that ties the best", 0, { off: { pace: 0.6 }, digits: "22222222", list: before("222222222") }],
  ["a one-putt with less motion asked for", 0, { more: { still: true } }],
  ["a one-putt on another day's nine", 0, { query: `?d=${step(NOW, -1)}` }],
]) add(`fireworks: ${name}`, async (is) => {
  const day = query ? step(NOW, -1) : NOW, v = await site.visitor({ day: NOW, before: SHOWS, kept: memoryOf({ list, rounds: { [`${day}:regular`]: roundOf(digits, { rules: m.rulesFor(day).key }) } }), ...more });
  await v.open(q(query));
  const me = await player(m, v, { day, holes: [...digits].map(Number) });
  let first = await me.putt(off);
  if (off.pace && first.down && first.r.holed) is(false, "the putt was meant to miss");
  await me.onward(first.down); // the button works while the show runs
  await me.finish();
  await sleep(4500);
  const ran = (await shows(v)).filter((s) => s.name === "fireworks");
  is(want ? ran.length >= 1 : !ran.length, `${ran.length} shows, not ${want}`);
  is(ran.every((s) => s.ms < 4300), `they ran for ${ran.map((s) => Math.round(s.ms))} ms`);
  is(!(await v.page.$("#game[data-show]")), "a show is still on");
  is.faults.push(...me.faults, ...v.errors);
  await v.close();
});
add("no fireworks for a one-putt on holes 1 to 8", async (is) => {
  const v = await site.visitor({ day: NOW, before: SHOWS, kept: memoryOf() });
  await v.open(q());
  const me = await player(m, v, { day: NOW });
  for (let n = 0; n < 2; n++) { const { down } = await me.putt(); await me.onward(down); }
  is(me.card.includes(1), "no one-putt to look at");
  is(!(await shows(v)).some((s) => s.name === "fireworks"), "fireworks on an early hole");
  is.faults.push(...me.faults, ...v.errors);
  await v.close();
});
for (const [name, want, { query = "", more = {}, digits = "", list = [] }] of [
  ["the first hole of the day", 1, {}], ["less motion asked for", 0, { more: { still: true } }], ["hole 3", 0, { digits: "22" }], ["Practice", 0, { query: "?m=practice" }], ["another day's nine", 0, { query: `?d=${step(NOW, -1)}` }],
]) add(`opening, in 3D: ${name}`, async (is) => {
  if (view === "2d") return void (is.note = "3D only");
  const v = await site.visitor({ day: NOW, before: SHOWS, kept: memoryOf({ list, rounds: digits ? { [`${NOW}:regular`]: roundOf(digits, { rules: m.rulesFor(NOW).key }) } : {} }), ...more }), go = `${query}${query ? "&" : "?"}view=3d&fps=1`;
  await v.open(go);
  await v.page.waitForFunction(() => window.nineView?.view === "3d", { timeout: 45000 }).catch(() => is(false, "no 3D view"));
  await sleep(2500);
  const ran = (await shows(v)).filter((s) => s.name === "opening");
  is(ran.length === want, `${ran.length} openings, not ${want}`);
  is(ran.every((s) => s.ms < 1700), `it ran for ${ran.map((s) => Math.round(s.ms))} ms`);
  if (want) {
    await v.open(go);
    await v.page.waitForFunction(() => window.nineView?.view === "3d", { timeout: 45000 }).catch(() => {});
    await sleep(2000);
    is(!(await shows(v)).some((s) => s.name === "opening"), "it runs again on the same day");
  }
  is.faults.push(...v.errors);
  await v.close();
});
add("opening, in 3D: a pull that starts in the middle of it is a putt", async (is) => {
  if (view === "2d") return void (is.note = "3D only");
  const v = await site.visitor({ day: NOW, before: SHOWS, kept: memoryOf() }), me = await player(m, v, { day: NOW });
  me.want(); // worked out ahead, so the thumb is quick
  await v.open("?view=3d&fps=1", { wait: false });
  is(await v.page.waitForSelector('#game[data-show="opening"]', { timeout: 45000 }).catch(() => null), "no opening");
  const { down } = await me.putt(), thumb = await v.page.evaluate(() => window.__thumb), [ran] = (await shows(v)).filter((s) => s.name === "opening");
  is(thumb?.on === "opening", "my thumb came too late to test this");
  const after = ran ? ran.at + ran.ms - thumb.at : Infinity;
  is(after < 120, `it went on for ${Math.round(after)} ms under the thumb`); // left alone it takes over a second
  is.note = `ended ${Math.round(after)} ms after the touch`;
  await me.onward(down);
  is.faults.push(...me.faults, ...v.errors);
  await v.close();
});

// ---------------------------------------------------------------- the run

const mine = cases.filter((c) => !only || only.split(",").some((w) => c.name.includes(w.trim()))), queue = [...mine];
let bad = 0;
const started = Date.now();
await Promise.all([1, 2, 3, 4].map(async () => {
  for (let c; (c = queue.shift());) {
    const is = checks(), at = Date.now();
    await c.run(is).catch((e) => is.faults.push(`it stopped: ${e.message.split("\n")[0]}`));
    if (is.faults.length) bad++;
    console.log(`${is.faults.length ? "FAIL" : "pass"}  ${c.name}${is.note ? ` (${is.note})` : ""}, ${((Date.now() - at) / 1000).toFixed(0)} s${is.faults.slice(0, 6).map((f) => `\n        ${f}`).join("")}`);
  }
}));
await site.close();
if (view === "3d") {
  const [all, deep] = ["all", "deep"].map((k) => visitors.reduce((n, v) => n + v.putts[k], 0));
  console.log(`${deep} of ${all} putts were hit with the 3D view on screen`);
  for (const v of visitors) if (v.missed?.length) console.log(`not in 3D: ${v.missed.join("; ")}`);
  if (deep < 0.9 * all) { console.log("FAIL  too few of them to call this a 3D run"); bad++; }
}
console.log(`${mine.length} cases${view ? `, ${view} view` : ""}, ${bad} failed, ${Math.round((Date.now() - started) / 1000)} s. ${root}`);
process.exitCode = bad ? 1 : 0;
