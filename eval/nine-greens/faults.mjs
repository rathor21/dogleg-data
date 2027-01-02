#!/usr/bin/env node
// Shows that the checks can fail: puts one fault at a time into a copy of the site and runs the case that should catch it.
//
//   node eval/nine-greens/faults.mjs [--root <checkout>] [--only <words in a fault>] [--deep | --finish]
//
// Exit 1 when a fault goes by unseen, or when the line it changes is no longer in the code.
import { execFile } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { stamp } from "../../scripts/seo/game-files.mjs";

const flag = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
const root = resolve(flag("root", fileURLToPath(new URL("../..", import.meta.url)))), PLAY = fileURLToPath(new URL("play.mjs", import.meta.url));

// [the fault, the case that must see it, the file, what to change, into what]
const FAULTS = [
  ["the putt is kept when the ball stops, not at release", "reload in mid-roll", "play.js", /\n {2}else keep\(\);\n/, "\n  else setTimeout(keep, 60000);\n"],
  ["the page adds a putt", "held sideways", "play.js", /strokes = round\.strokes \+ 1;/, "strokes = round.strokes + 1 + (k === 4 ? 1 : 0);"],
  ["the line turns more than the pull says", "round by touch on a tablet", "play.js", /function hit\(hand\) \{/, "function hit(hand) {\n  hand = { ...hand, a: hand.a + 0.02 };"],
  ["a gimme from 4 feet", "held sideways", "play.js", /left <= (GIMME_FT|gimmeFt) \* FT/, "left <= 4 * FT"],
  ["a gimme in The Major", "none in The Major", "play.js", /left <= gimmeFt \* FT \? gimmeFt : 0/, "left <= 2 * FT ? 2 : 0"],
  ["the help names a side", "no words over a putt", "view.js", /return caddie\(ft, riseIn\);/, 'return "It breaks to the left.";'],
  ["the putt reads its side", "no words over a putt", "view.js", /"Sidehill" : "Flat"/, '"Breaks right" : "Flat"'],
  ["an old level is worked out again", "old rounds in the record", "memory.js", /\.\.\.kept, rounds, done,/, "before: kept.before, list: kept.list.map((e) => (e.h === null ? e : { ...e, h: rankOf(e.m, sum(e.s) + 1, null) })), rounds, done,"],
  ["a past day's round counts", "link to the day before", "play.js", /const live = \(\) => day === today && /, "const live = () => "],
  ["storage is trusted to work", "blocked storage", "memory.js", /try \{ text = localStorage\.getItem\(KEY\); \} catch \{ return undefined; \}/, "text = localStorage.getItem(KEY);"],
  ["midnight throws the open round away", "past midnight", "play.js", /if \(idle && localDay\(\) > today/, "if (localDay() > today"],
  ["a friend's card is dropped", "link to the day before", "play.js", /if \(start\.c && !astray\) friend/, "if (false) friend"],
  ["Practice is kept", "Practice counts", "play.js", /if \(mode === "practice"\) return memory\.set/, 'if (mode === "practice") memory.finish({ d: day, m: "regular", s: [2, 2, 2, 2, 2, 2, 2, 2, 2], h: 1 }, true);\n  if (mode === "practice") return memory.set'],
  ["the rank never comes back", "the day after shows it again, regular", "after.js", /const ENOUGH = 50;/, "const ENOUGH = 5000;"],
  ["the round goes out twice", "the day after shows it again, regular", "play.js", /asked\.add\(key\);/, "sendRound(mine, memory.player());\n  asked.add(key);"],
  ["the fix points the wrong way", "after a miss the words fix", "view.js", /`to the \$\{aim\}`/, '`to the ${aim === "left" ? "right" : "left"}`'],
  ["every miss is a near one", "the call over the green is true", "view.js", /off <= RH \+ NEAR_IN \* IN \|\|/, "off >= 0 ||"],
  ["the sound is offered on each hole", "the sound is offered once", "play.js", /localStorage\.setItem\(ASKED, "1"\);/, ""],
  ["a tap does not bring the next putt", "after a miss the next putt", "play.js", /if \(onward\) onward\(\);\n  else /, "if (!onward) "],
  ["the row of games tells how the last putt ends", "gives no end of a putt away", "play.js", /if \(phase === "roll"\) return; \/\/ settle/, "// settle"],
  ["the reveal plays on a reload", "the result arrives in beats", "play.js", /if \(!fresh\) return;/, ""],
  ["a tap does not end the reveal", "the result arrives in beats", "reveal.js", /const SKIP = \[[^\]]*\];/, "const SKIP = [];"],
  ["the result counts a putt too few", "held sideways", "after.js", /<b>\$\{putts\}<\/b><span>putts/, "<b>${putts - 1}</b><span>putts"],
  ["the result shows another level", "held sideways", "after.js", /textContent = r\.tile;/, 'textContent = r.tile === "9" ? "8" : "9";'],
  ["five more buttons", "12 controls", "index.html", /<button type="button" id="line"/, `${'<button type="button">More</button>'.repeat(5)}<button type="button" id="line"`],
  ["a hidden tab ends the putt", "hidden tab", "play.js", /if \(document\.hidden \|\| !calendar\) return;/, "if (document.hidden && calendar) { run++; return; }"],
  ["turning the phone starts the hole again", "turning the phone", "play.js", /if \(!scene\.resize\(\)\) return;/, "if (!scene.resize()) return;\n  if (phase === 'aim') { round.strokes = 0; round.ball = null; return tee(); }"],
];
// Faults for code that came with the easier rules.
const NEW = [
  ["an old round takes the new rules", "half played on the old page", "memory.js", /strokes\) \? 1 : null/, "strokes) ? 2 : null"],
  ["a round finished on the old page is scored again", "finished on the old page", "memory.js", /strokes\) \? 1 : null/, "strokes) ? 2 : null"],
  ["a round takes the rules of the day it is on screen", "past midnight", "play.js", /rulesFor\((mode === "match" \? duel\.day : day), round\.rules\)/, "rulesFor(localDay())"],
  ["the ring keeps its old size", "ring stands 3 feet", "scene.js", /look\.rules\.gimmeFt \* FT, ring/, "2 * FT, ring"],
  ["the day of the change ranks players", "no rank, regular", "after.js", /RULES\.some\(\(r\) => r\.key > 1 && r\.key === r\.plays && r\.from === day\)/, "false"],
  ["the words keep 2 feet", "gives today's gimme", "how/index.html", /A gimme is 3 feet/, "A gimme is 2 feet"],
];

// Faults for the finish. Run them with --finish.
const FINISH = [
  // The page guards these two twice, so the fault takes both guards out.
  ["fireworks for any one-putt", "no fireworks for a one-putt", "play.js", /matched = run \? hole\.famous : null;|const ninth = [^\n]*|if \(k === count\(\) - 1 && live\(\) && !round\.again\) /g, (m) => (/matched/.test(m) ? "matched = run ? { player: \"A B\" } : null;" : /ninth/.test(m) ? "const ninth = () => true;" : "")],
  ["fireworks on another day's nine", "a one-putt on another day", "play.js", /const live = \(\) => day === today && /, "const live = () => "],
  ["a tie counts as a best", "a round that ties the best", "record.js", /every\(\(e\) => n < putts\(e\)\)/, "every((e) => n <= putts(e))"],
  ["fireworks with less motion asked for", "a one-putt with less motion", "finish.js", /still\.matches/g, "false"],
  ["the opening runs on each visit", "the first hole of the day", "finish.js", /try \{ localStorage\.setItem\(KEY, day\); \} catch \{ return; \}/, ""],
  ["the opening with less motion asked for", "opening, in 3D: less motion", "finish.js", /still\.matches/g, "false"],
  ["a thumb does not end the opening", "a pull that starts in the middle", "finish.js", /const TOUCH = \[[^\]]*\];/, "const TOUCH = [];"],
  ["the show never ends", "fireworks: a one-putt on the famous 9th", "finish.js", /delete game\.dataset\.show;/, ""],
];
// Faults for the 3D view, seen by green3d.mjs. Run them with --deep.
const DEEP = [
  ["the first green is not covered while 3D loads", "first hole comes up", "gl/front.js", /cover\(true\);/, ""],
  ["late 3D comes in at once", "3D view comes late", "gl/front.js", /else due = look\.hole;/, "else enter();"],
  ["the eye sinks into the ground", "holes", "gl/camera.js", /eye\[2\] = ez;/, "eye[2] = ez - 1;", "--files famous-s"],
  ["a lost context is not noticed", "context is lost while the player aims", "gl/front.js", /land\.addEventListener\("webglcontextlost", lost\);/, ""],
  ["a shader that fails stops the page", "a shader that does not link", "gl/front.js", /leave\(e\.message, losses[^;]*;/, "throw e;"],
  ["slow frames change nothing", "steps down between putts", "gl/quality.js", /return late \? down\(\) : level;/, "return level;"],
  ["failing frames change nothing", "frames fail in mid-roll", "gl/quality.js", /return failing >= LIMITS\.failRun \? down\(\) : level;/, "return level;"],
  ["?view=2d is not heard", "the 2D view asked for", "gl/front.js", /off: view === "2d" \|\| level === 0/, "off: false"],
  ["the off switch does nothing", "off switch", "gl/front.js", /!GL_ON \|\| /, ""],
  ["it draws all the time", "only when something changes", "gl/view3d.js", /if \(dirty \|\| act\) render\(\);/, "render();"],
  ["the camera moves with less motion asked for", "reduced motion", "gl/view3d.js", /if \(!plan && !back\) copyCam\(cam, home\);/, "if (!plan && !back) { copyCam(cam, home); cam.eye[2] += Math.random(); }"],
];

const only = flag("only", ""), deep = process.argv.includes("--deep"), DEEP3D = fileURLToPath(new URL("green3d.mjs", import.meta.url));
const mine = process.argv.includes("--finish") ? FINISH.filter(([name]) => name.includes(only)) : deep ? DEEP.filter(([name]) => name.includes(only)) : [...FAULTS, ...(/rulesFor/.test(readFileSync(join(root, "site/nine-greens/greens.js"), "utf8")) ? NEW : [])].filter(([name]) => name.includes(only));
const queue = [...mine];
let bad = 0;
await Promise.all((deep ? [1] : [1, 2]).map(async () => {
  for (let fault; (fault = queue.shift());) {
    const [name, seenBy, file, from, to, more = ""] = fault, copy = mkdtempSync(join(tmpdir(), "nine-fault-"));
    cpSync(join(root, "site"), join(copy, "site"), { recursive: true, filter: (f) => !/\.(png|webp|jpg|mp4|pdf)$/.test(f) });
    const path = join(copy, "site/nine-greens", file), text = readFileSync(path, "utf8"), next = text.replace(from, typeof to === "function" ? to : () => to);
    if (next === text) { console.log(`GONE  ${name}: ${file} has no such line`); bad++; rmSync(copy, { recursive: true }); continue; }
    writeFileSync(path, next);
    if (/slot:files/.test(readFileSync(join(copy, "site/nine-greens/index.html"), "utf8"))) stamp(join(copy, "site")); // or the page refuses the changed script
    const out = await new Promise((done) => execFile(process.execPath, [deep ? DEEP3D : PLAY, "--root", copy, "--only", seenBy, ...more.split(" ").filter(Boolean)], { timeout: 240000 }, (e, stdout, stderr) => done(stdout + stderr)));
    const ran = /\d+ (cases, |failed)/.test(out), caught = /^FAIL/m.test(out), why = out.match(/^FAIL.*\n\s+(.*)/m)?.[1] ?? "";
    if (!caught) bad++;
    if (!ran) console.log(out.slice(-600));
    console.log(`${caught ? "seen" : "MISSED"}  ${name} | ${seenBy} | ${why.slice(0, 150)}`);
    rmSync(copy, { recursive: true, force: true });
  }
}));
console.log(`${mine.length} faults, ${bad} not seen`);
process.exitCode = bad ? 1 : 0;
