// Runs the show: boot, the replay of the org's history, live runs, keys and camera.

import { createScene, SHAPE_CYCLE } from "./scene.js";
import { createHud, AGENTS } from "./hud.js";
import { createAudio } from "./audio.js";
import { startLive } from "./live.js";
import { CLAIM_LIFE_SECONDS } from "./ledger.js";

const DATA = /*DATA*/ null;
const LOOP_SECONDS = 1080; // the whole history plays in 18 minutes
const SURGE_SECONDS = 11;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const body = document.body;
const hud = createHud(DATA);
const audio = createAudio();
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
const plural = (n, one, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

// Everything that happened, in one line, oldest first.
const timeline = [
  ...DATA.runs.map(([at, , agent, kind, text]) => ({ at, agent, kind, text })),
  ...DATA.merges.map(([at, number, title]) => ({ at, agent: 1, kind: "shipped", number, text: title })),
]
  .filter((e) => e.at >= DATA.since)
  .sort((a, b) => a.at - b.at);

const totals = () => ({ runs: DATA.totals.runs, commits: DATA.totals.commits, merges: DATA.totals.merges, tools: DATA.totals.tools });

// The display does one of these at a time. Only `show` runs the replay and the autopilot.
let phase = "off"; // off | boot | show | surge | midnight
let scene;
let clock = 0;
let cursor = 0;
let surgeAt = 0;
let quietFeed = 0;
let autoAt = 0;
let autoStep = 0;
let isLinked = false;
let busyUntil = 0;
const rate = (timeline.at(-1).at - DATA.since) / LOOP_SECONDS;

// The show opens on the last two days, the busiest stretch, then loops from day one.
const rewind = () => {
  clock = Math.max(DATA.since, timeline.at(-1).at - 2 * 86400);
  cursor = timeline.findIndex((e) => e.at > clock);
  const past = timeline.slice(0, cursor);
  AGENTS.forEach((_, i) => hud.setDoing(i, past.findLast((e) => e.agent === i && e.kind !== "shipped" && e.text)?.text ?? ""));
  for (const e of past
    .filter((e) => e.kind !== "watch")
    .slice(-6))
    show(e, {});
};
const show = (e, { live, big = true }) =>
  hud.addFeed(
    e.kind === "shipped"
      ? { at: e.at, agent: 0, who: `Shipped change ${e.number}`, text: e.text, big: true, live }
      : { at: e.at, agent: e.agent, text: e.text, big, live },
  );

const play = (e, { live = false, soft = false } = {}) => {
  const pan = [-0.5, 0.1, 0.5][e.agent];
  if (e.kind === "shipped") {
    scene?.merge(e.text);
    audio.event(1, "merge", 0);
    if (!soft) {
      show(e, { live });
      if (performance.now() > busyUntil) hud.caption(`Shipped ${e.number}`, e.text);
    }
    return;
  }
  scene?.event(e.agent, e.kind, e.text);
  audio.event(e.agent, e.kind, pan);
  if (soft) return;
  hud.hit(e.agent, e.text);
  const isQuiet = e.kind === "watch" && !live;
  if (e.text && (!isQuiet || performance.now() - quietFeed > 2600)) {
    if (isQuiet) quietFeed = performance.now();
    show(e, { live, big: !isQuiet && e.kind !== "scout" });
  }
};

// Only the newest speech talks: a later one, or a surge, silences the one before.
let speech = 0;
const hush = () => {
  speech++;
  audio.hush();
  hud.hideCaption();
};
const speak = (kicker, text, hold = 900) =>
  new Promise((done) => {
    hush();
    const mine = speech;
    // show one sentence at a time, close to when it is spoken
    const parts = text.match(/[^.!?]+[.!?]+/g) ?? [text];
    const next = (i) => {
      if (mine !== speech) return done();
      if (i >= parts.length) {
        setTimeout(() => mine === speech && hud.hideCaption(), hold);
        busyUntil = performance.now() + hold;
        return done();
      }
      busyUntil = performance.now() + 20000;
      audio.say(parts[i].trim().replace(/\bAI\b/g, "A I"), { onStart: () => mine === speech && hud.caption(kicker, parts[i].trim(), 0), onEnd: () => next(i + 1) });
    };
    next(0);
  });

const dayPart = () => {
  const h = new Date().getHours();
  return h >= 4 && h < 12 ? "Good morning" : h >= 12 && h < 17 ? "Good afternoon" : "Good evening";
};
const briefing = () => {
  const t = DATA.totals;
  return `${Math.round(t.runs)} agent runs since ${new Date(DATA.since * 1000).toLocaleDateString("en-US", { month: "long", day: "numeric" })}. ${plural(t.merges, "change")} shipped in all. ${plural(t.tools, "tool")} live.`;
};
const INTROS = [
  "This is the Conductor. It wakes every hour, picks the next piece of work, and directs a crew of five: a researcher, a builder, a writer, an artist and a search specialist.",
  "This is the Evaluator. It decides what the agents ship. It tests their work, checks the live site, and can undo a mistake by itself.",
  "This is the Publisher. Three times a day it writes the posts, sends them, and reads what people say back.",
];
const GUESTS = "Welcome. I am Helios. Behind me, three AI agents run a real website, day and night. They plan the work, build it, test each other, and publish. The history you see is what they did.";

// ---------- autopilot: the camera and the core change on their own
// `cinema` beats clear the panels and leave only the scene.
const cinema = (on) => body.classList.toggle("cinema", on);
const AUTO = [
  () => (scene.setShot("wide"), scene.morph("sphere")),
  () => (cinema(true), scene.setShot("low")),
  () => chooseAgent(0, false),
  () => (scene.setShot("high"), scene.morph("galaxy", 3.4)),
  () => scene.setShot("near"),
  () => (scene.morph("sphere", 3.2), chooseAgent(1, false)),
  () => (cinema(true), scene.setShot("wide"), scene.morph("knot", 3.4)),
  () => scene.setShot("low"),
  () => (scene.morph("sphere", 3.2), chooseAgent(2, false)),
  () => (scene.setShot("hero"), scene.morph("tesseract", 3.4)),
  () => scene.setShot("high"),
  () => (cinema(true), scene.setShot("hero"), scene.morph("helix", 3.4)),
];
const manual = (seconds = 45) => {
  cinema(false);
  autoAt = performance.now() + seconds * 1000;
};

const chooseAgent = (i, aloud = true) => {
  hud.setFocus(i);
  if (i < 0) scene?.setShot("wide");
  else scene?.focus(i);
  audio.focus();
  if (aloud && i >= 0) speak(AGENTS[i].name, INTROS[i]);
};

// ---------- surge: the whole history in eleven seconds
const surge = async () => {
  if (phase !== "show" || isNearMidnight()) return;
  phase = "surge";
  manual(30);
  surgeAt = performance.now();
  cursor = 0;
  hud.setFocus(-1);
  hush();
  hud.caption("Surge", `Every run since ${hud.day(DATA.since)}, at once`, 0);
  busyUntil = performance.now() + (SURGE_SECONDS + 7) * 1000;
  body.classList.add("counting");
  scene?.setShot("high");
  scene?.morph("galaxy", 2.2);
  audio.surge(SURGE_SECONDS);
  await wait(SURGE_SECONDS);
  scene?.setShot("hero");
  scene?.blast(1);
  scene?.morph(`text:${DATA.totals.runs} RUNS`, 1.5);
  hud.flash();
  hud.hideCaption();
  hud.setTotals(totals());
  body.classList.remove("counting");
  await wait(5.5);
  rewind();
  scene?.morph("sphere", 3);
  scene?.setShot("wide");
  phase = "show";
};

// ---------- midnight on New Year's Eve
const openedIn = new Date().getFullYear();
const toNewYear = () => Math.ceil((new Date(openedIn + 1, 0, 1) - Date.now()) / 1000);
const isNearMidnight = () => toNewYear() > 0 && toNewYear() < 40;
let hasRung = false;
const midnight = async (year) => {
  if (phase !== "show" && phase !== "midnight") return;
  phase = "midnight";
  hud.setFocus(-1);
  hush();
  scene?.setShot("hero");
  audio.surge(0.2);
  scene?.morph(`text:${year}`, 1.2);
  for (const s of [1, 0.9, 0.9, 1]) {
    scene?.blast(s);
    hud.flash();
    await wait(1.3);
  }
  await speak("Happy New Year", `Happy New Year, everyone. Welcome to ${year}.`, 6000);
  await wait(8);
  scene?.morph("sphere", 3);
  scene?.setShot("wide");
  manual(20);
  hud.setTotals(totals());
  phase = "show";
};
const countDown = (left) => {
  if (left > 10) return performance.now() > busyUntil ? hud.caption("New Year", `${left} seconds`, 1500) : undefined;
  if (phase === "show") {
    phase = "midnight";
    hud.setFocus(-1);
    hush();
    cinema(false);
    scene?.setShot("hero");
  }
  scene?.morph(`text:${left}`, 0.55);
  scene?.spin(0.7);
  audio.event(0, "gate", 0);
};

// ---------- start
const goFull = () => document.documentElement.requestFullscreen?.().catch(() => {});
const boot = async () => {
  if (phase !== "off") return;
  phase = "boot";
  goFull();
  navigator.wakeLock?.request("screen").catch(() => {});
  audio.start();
  audio.boot();
  body.classList.replace("off", "booting");
  await ready;
  scene?.setPower(0.75);
  scene?.setShot("hero");
  scene?.morph("text:HELIOS", 3.1);
  scene?.spin(1);
  await wait(4.2);
  scene?.setPower(1);
  scene?.blast(0.9);
  hud.flash();
  await wait(1.1);
  body.classList.remove("booting");
  scene?.morph("sphere", 2.6);
  scene?.setShot("wide");
  rewind();
  countUp();
  manual(24);
  phase = "show";
  await wait(1.2);
  if (phase === "show") speak("HELIOS", `${dayPart()}, Sunny. Helios is online. ${briefing()}`);
};
const countUp = () => {
  const start = performance.now();
  const goal = totals();
  const step = () => {
    const k = Math.min(1, (performance.now() - start) / 2600);
    const e = 1 - Math.pow(1 - k, 4);
    hud.setTotals(Object.fromEntries(Object.entries(goal).map(([key, v]) => [key, v * e])));
    if (k < 1 && phase !== "surge") requestAnimationFrame(step);
  };
  step();
};

const transform = () => {
  const i = SHAPE_CYCLE.indexOf(scene?.shape ?? "sphere");
  scene?.morph(SHAPE_CYCLE[(i + 1) % SHAPE_CYCLE.length], 2.6);
  scene?.spin(0.6);
  audio.focus();
  manual();
};
const KEYS = {
  " ": surge,
  1: () => (manual(), chooseAgent(0)),
  2: () => (manual(), chooseAgent(1)),
  3: () => (manual(), chooseAgent(2)),
  0: () => (manual(), chooseAgent(-1)),
  t: transform,
  b: () => speak("Briefing", `${dayPart()}. ${briefing()}`),
  g: () => speak("HELIOS", GUESTS),
  m: () => {
    if (!audio.muted) hush();
    audio.setMuted(!audio.muted);
    hud.caption("Sound", audio.muted ? "Off" : "On", 1400);
  },
  h: () => body.classList.toggle("bare"),
  f: () => (document.fullscreenElement ? document.exitFullscreen() : goFull()),
  n: () => isNearMidnight() || midnight(new Date(Date.now() + 86400e3).getFullYear()), // a preview of the night's big moment
};
document.getElementById("start").addEventListener("click", boot);
addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  const key = e.key.toLowerCase();
  if (phase === "off") {
    if (key === " " || key === "enter") (e.preventDefault(), boot());
    return;
  }
  if (phase !== "show" || !KEYS[key]) return;
  e.preventDefault();
  KEYS[key]();
});
hud.onAgent((i) => {
  if (phase !== "show") return;
  manual();
  chooseAgent(i);
});
let idleTimer;
addEventListener("pointermove", () => {
  body.classList.remove("idle");
  if (phase === "show") body.classList.add("help");
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => (body.classList.add("idle"), body.classList.remove("help")), 3200);
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && phase !== "off") navigator.wakeLock?.request("screen").catch(() => {});
});

// ---------- live runs join the show as they land
const claims = [];
startLive({
  lastRunStart: DATA.runs.at(-1)[0],
  lastMergeAt: DATA.merges.at(-1)[0],
  onStatus: ({ state }) => (isLinked = state === "live"),
  onClaim: ({ agentIndex }) => {
    hud.setLive(agentIndex, true);
    clearTimeout(claims[agentIndex]);
    // a run that crashed never reports, so its light goes out with its claim
    claims[agentIndex] = setTimeout(() => hud.setLive(agentIndex, false), CLAIM_LIFE_SECONDS * 1000);
    if (phase === "show") hud.hit(agentIndex, "Run in progress.");
  },
  onRun: (run) => {
    const [at, seconds, agent, kind, text] = run;
    DATA.runs.push(run);
    DATA.totals.runs++;
    DATA.totals.minutes += seconds / 60;
    timeline.push({ at, agent, kind, text });
    hud.setLive(agent, false);
    hud.refresh();
    if (phase !== "show") return;
    hud.setTotals(totals());
    play({ at, agent, kind, text }, { live: true });
    if (performance.now() > busyUntil) hud.caption(`${AGENTS[agent].name}, live`, text, 7000);
  },
  onMerge: ([at, number, title]) => {
    DATA.merges.push([at, number, title]);
    DATA.totals.merges++;
    timeline.push({ at, agent: 1, kind: "shipped", number, text: title });
    hud.refresh();
    if (phase !== "show") return;
    hud.setTotals(totals());
    play({ at, agent: 1, kind: "shipped", number, text: title }, { live: true });
  },
});

// ---------- the frame
let last = performance.now();
let second = 0;
const advance = (dt) => {
  if (phase === "show") {
    clock += dt * rate;
    while (cursor < timeline.length && timeline[cursor].at <= clock) play(timeline[cursor++]);
    if (cursor >= timeline.length) {
      cursor = 0;
      clock = DATA.since;
    }
    hud.setPlayhead(clock);
    if (scene && performance.now() > autoAt && performance.now() > busyUntil) {
      hud.setFocus(-1);
      manual(17);
      AUTO[autoStep++ % AUTO.length]();
    }
  } else if (phase === "surge") {
    const k = Math.min(1, (performance.now() - surgeAt) / (SURGE_SECONDS * 1000));
    const at = DATA.since + (timeline.at(-1).at - DATA.since) * (k * k * 0.5 + k * 0.5);
    let shown = 0;
    while (cursor < timeline.length && timeline[cursor].at <= at) if (shown++ < 2) play(timeline[cursor++], { soft: true });
    else cursor++;
    const share = cursor / timeline.length;
    const goal = totals();
    hud.setTotals({ runs: goal.runs * share, commits: goal.commits * share, merges: goal.merges * share, tools: goal.tools * share });
    hud.setPlayhead(k >= 1 ? timeline.at(-1).at : at);
    clock = at;
    if (k < 1) scene?.spin(k);
  }
};
const frame = (now) => {
  requestAnimationFrame(frame); // first, so one bad frame cannot end the show
  const ms = now - last;
  last = now;
  const dt = Math.min(0.05, ms / 1000);
  advance(dt);
  const wall = Math.floor(Date.now() / 1000);
  if (wall !== second) {
    second = wall;
    hud.tick(Date.now());
    // The count runs to zero, then the year turns once. A surge holds it back, never cancels it.
    const left = toNewYear();
    if (phase === "show" || phase === "midnight") {
      if (left > 0 && left < 60) countDown(left);
      else if (left <= 0 && !hasRung) {
        hasRung = true;
        midnight(openedIn + 1);
      }
    }
    const day = `${hud.day(clock)}, ${hud.time(clock)}`;
    hud.setMode(false, "Replay", `${day}, ${Math.round(rate).toLocaleString("en-US")}x speed${isLinked ? ", live link" : ""}${audio.muted ? ", sound off" : ""}`);
  }
  if (scene) {
    body.classList.toggle("title", scene.isText && phase !== "boot");
    scene.setLevel(audio.level());
    AGENTS.forEach((_, i) => scene.setLive(i, hud.isDue(i)));
    scene.update(dt);
    scene.render(dt);
    hud.placeTags(scene.agentPoints(), scene.toolPoints(), scene.focused);
    if (!document.hidden) scene.tune(ms);
  }
};

hud.setTotals(totals());
const ready = Promise.race([
  Promise.all([document.fonts?.load("40px Michroma", "HELIOS").catch(() => {}), createScene(document.getElementById("stage"), { tools: DATA.tools, calm })]).then(([, s]) => {
    scene = s;
    scene.setPower(0.8);
  }),
  wait(12),
]).catch((e) => console.error("The 3D stage did not start. The panels still run.", e));
requestAnimationFrame(frame);
window.HELIOS = { get scene() { return scene; }, get phase() { return phase; }, surge, chooseAgent, midnight, hud, audio, advance };
