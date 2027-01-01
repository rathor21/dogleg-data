// The flat layer: panels, feed, clock and the history strip. It draws what it is told.

import { AGENT_COLORS } from "./scene.js";

export const AGENTS = [
  { name: "Conductor", role: "Plans and builds the tools", minutes: [5] },
  { name: "Evaluator", role: "Tests the work, decides what ships", minutes: [35] },
  { name: "Publisher", role: "Writes and posts", minutes: [20], hours: [9, 13, 18] },
];
const HUD_ZONE = "America/New_York";
const HUD_DAY = 86400;
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};
const pad2 = (n) => String(n).padStart(2, "0");
const commas = (n) => Math.round(n).toLocaleString("en-US");
const zoneHour = new Intl.DateTimeFormat("en-US", { timeZone: HUD_ZONE, hour: "numeric", hourCycle: "h23" });
const shortTime = (s) => new Date(s * 1000).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const shortDay = (s) => new Date(s * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric" });

// The next start on the agent's real schedule, in milliseconds.
export function nextRun(i, now) {
  const { minutes, hours } = AGENTS[i];
  const t = new Date(now);
  t.setSeconds(0, 0);
  for (let k = 0; k < 1500; k++) {
    t.setTime(t.getTime() + 60000);
    if (minutes.includes(t.getUTCMinutes()) && (!hours || hours.includes(+zoneHour.format(t)))) return t.getTime();
  }
  return now + 3600e3;
}

// The records speak in pull requests. Guests read "change".
const plainWords = (text) =>
  text
    .replace(/^Gate PASS/, "Approved")
    .replace(/^Gate FAIL(.*) held back/, "Sent back$1")
    .replace(/^Gate FAIL/, "Sent back")
    .replace(/Judge (?=\d of)/, "Scored ")
    .replace(/(^|[.] )PR(s?)\b/g, "$1Change$2")
    .replace(/\bPR(s?)\b/g, "change$1");

export function createHud(data) {
  const body = document.body;

  // ---------- agents, each with a 24-hour dial of its own runs
  const cards = AGENTS.map((a, i) => {
    const b = el("button", "agent");
    b.type = "button";
    b.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="track" cx="50" cy="50" r="47"/><circle class="spin" cx="50" cy="50" r="35"/><circle class="spin b" cx="50" cy="50" r="31"/><g class="ticks"></g><line class="hand" x1="50" y1="9" x2="50" y2="1"/><text class="count" x="50" y="53"></text><text class="unit" x="50" y="64"></text></svg><div><h3></h3><p class="role"></p><p class="doing"></p></div>`;
    b.querySelector("h3").textContent = a.name;
    b.querySelector(".role").textContent = a.role;
    $("agents").append(b);
    return { b, count: b.querySelector(".count"), unit: b.querySelector(".unit"), doing: b.querySelector(".doing"), hand: b.querySelector(".hand"), ticks: b.querySelector(".ticks"), next: 0, live: false };
  });
  const dayAngle = (ms) => {
    const d = new Date(ms);
    return ((d.getHours() * 60 + d.getMinutes()) / 1440) * 360;
  };
  const drawTicks = () => {
    const end = data.runs.at(-1)[0];
    cards.forEach((c, i) => {
      c.ticks.innerHTML = data.runs
        .filter((r) => r[2] === i && r[0] > end - HUD_DAY)
        .map((r) => {
          const big = r[3] !== "watch";
          return `<line class="tick${big ? " big" : ""}" x1="50" y1="${big ? 14 : 11}" x2="50" y2="5" transform="rotate(${dayAngle(r[0] * 1000).toFixed(1)} 50 50)"/>`;
        })
        .join("");
    });
  };
  drawTicks();

  // ---------- totals
  const totals = [
    ["runs", "agent runs"],
    ["commits", "code commits"],
    ["merges", "changes shipped"],
    ["tools", "tools live"],
  ].map(([key, label]) => {
    const d = el("div");
    const dd = el("dd");
    d.append(el("dt", "", label), dd);
    $("totals").append(d);
    return { key, dd };
  });
  const setTotals = (v) => totals.forEach((t) => (t.dd.textContent = commas(v[t.key])));

  // ---------- history strip: one bar for every run
  const canvas = $("history-bars");
  let layers = [];
  let span = [data.since, data.runs.at(-1)[0] + 3600];
  const xOf = (s) => (s - span[0]) / (span[1] - span[0]);
  const drawHistory = () => {
    span = [data.since, data.runs.at(-1)[0] + 3600];
    const ratio = Math.min(2, devicePixelRatio || 1);
    const w = (canvas.width = Math.round(canvas.clientWidth * ratio));
    const h = (canvas.height = Math.round(canvas.clientHeight * ratio));
    layers = [0.3, 1].map((alpha) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const g = c.getContext("2d");
      const mid = h * 0.56;
      for (const [s, secs, i, kind] of data.runs) {
        const size = Math.min(1, 0.16 + Math.log2(1 + secs / 60) / 6.5);
        g.globalAlpha = alpha * (kind === "watch" ? 0.6 : 1);
        g.fillStyle = AGENT_COLORS[i];
        const x = xOf(s) * w;
        const bar = Math.max(1.5, ratio * 1.6);
        if (i === 1) g.fillRect(x, mid + 2 * ratio, bar, size * (h - mid - 2 * ratio));
        else g.fillRect(x, mid - size * mid, bar * (i === 2 ? 1.6 : 1), size * mid);
      }
      g.globalAlpha = alpha;
      g.fillStyle = "#fff3da";
      for (const [s] of data.merges) g.fillRect(xOf(s) * w - ratio, mid - ratio, 2.5 * ratio, 2.5 * ratio);
      return c;
    });
    const days = $("history-days");
    days.textContent = "";
    const d = new Date(span[0] * 1000);
    d.setHours(24, 0, 0, 0);
    for (; d.getTime() / 1000 < span[1] - 30000; d.setDate(d.getDate() + 1)) {
      const t = el("span", "", shortDay(d.getTime() / 1000));
      t.style.left = `${(xOf(d.getTime() / 1000) * 100).toFixed(2)}%`;
      days.append(t);
    }
  };
  const setPlayhead = (s) => {
    const g = canvas.getContext("2d");
    const { width: w, height: h } = canvas;
    if (!layers.length || !w || !h) return;
    const x = Math.max(0, Math.min(1, xOf(s))) * w;
    g.clearRect(0, 0, w, h);
    g.drawImage(layers[0], 0, 0);
    if (x >= 1) g.drawImage(layers[1], 0, 0, x, h, 0, 0, x, h);
    const shine = g.createLinearGradient(x - w * 0.05, 0, x, 0);
    shine.addColorStop(0, "#ffb23e00");
    shine.addColorStop(1, "#ffb23e66");
    g.fillStyle = shine;
    g.fillRect(x - w * 0.05, 0, w * 0.05, h);
    g.fillStyle = "#fff3da";
    g.fillRect(x - 1, 0, Math.max(2, h * 0.03), h);
  };
  addEventListener("resize", drawHistory);
  drawHistory();

  // ---------- labels pinned to things in the scene
  const tagBox = $("tags");
  const whoTags = AGENTS.map((a, i) => {
    const d = el("div", "who", a.name);
    d.append(el("i"));
    d.style.color = AGENT_COLORS[i];
    tagBox.append(d);
    return d;
  });
  const toolTags = data.tools.map((t) => {
    const d = el("div", "tool", t.name);
    tagBox.append(d);
    return d;
  });
  const placeTags = (agentPoints, toolPoints, focus) => {
    const bare = body.classList.contains("bare") || body.classList.contains("cinema");
    const inside = (p, lo = 0.22, hi = 0.74) => p.visible && p.y > 0.13 && p.y < 0.74 && (bare || (p.x > lo && p.x < hi));
    const put = (d, p, opacity, dy) => {
      d.style.opacity = opacity.toFixed(2);
      if (opacity > 0.01) d.style.transform = `translate(${(p.x * innerWidth).toFixed(1)}px,${(p.y * innerHeight).toFixed(1)}px) translate(-50%,${dy})`;
    };
    agentPoints.forEach((p, i) => put(whoTags[i], p, inside(p) && focus < 0 ? 1 : 0, "-100%"));
    // tools speak up when lit, or when they pass close to the glass
    const taken = [];
    toolPoints
      .map((p, i) => ({ p, i, want: inside(p, 0.28, 0.68) ? Math.min(1, p.heat * 1.3 + Math.max(0, 1 - Math.abs(p.depth - 7) / 9) * 0.75) : 0 }))
      .sort((a, b) => b.want - a.want)
      .forEach(({ p, i, want }) => {
        const clash = taken.some((q) => Math.abs(q.x - p.x) < 0.09 && Math.abs(q.y - p.y) < 0.028);
        const show = want > 0.3 && !clash;
        if (show) taken.push(p);
        put(toolTags[i], p, show ? want : 0, "-100%");
        toolTags[i].style.color = p.heat > 0.25 ? (p.shipped ? "#ffdfa6" : "#c9f3ff") : "";
      });
  };

  // ---------- words
  let captionTimer;
  const caption = (kicker, text, ms = 5200) => {
    clearTimeout(captionTimer);
    $("caption-kicker").textContent = kicker;
    $("caption-text").textContent = text;
    $("caption").classList.add("on");
    if (ms) captionTimer = setTimeout(() => $("caption").classList.remove("on"), ms);
  };
  const feed = $("feed-list");
  const addFeed = ({ at, agent, who, text, big, live }) => {
    const li = el("li", `a${agent}${big ? " big" : ""}${live ? " live" : ""}`);
    const words = el("div");
    words.append(el("b", "", who ?? AGENTS[agent].name), el("span", "", plainWords(text)));
    li.append(el("time", "", shortTime(at)), words);
    feed.prepend(li);
    while (feed.children.length > 9) feed.lastChild.remove();
  };
  const hit = (i, text) => {
    const { b, doing } = cards[i];
    if (text) doing.textContent = plainWords(text);
    b.classList.remove("hit");
    void b.offsetWidth;
    b.classList.add("hit");
  };

  const tick = (now) => {
    const d = new Date(now);
    const [h12, half] = [d.getHours() % 12 || 12, d.getHours() < 12 ? "AM" : "PM"];
    const t = $("clock-time");
    t.textContent = `${h12}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
    t.append(el("small", "", half));
    $("clock-date").textContent = d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
    const eve = d.getMonth() === 11 && d.getDate() === 31;
    $("clock-year").hidden = !eve;
    if (eve) {
      const left = Math.ceil((new Date(d.getFullYear() + 1, 0, 1) - now) / 1000);
      $("clock-year").textContent = `${d.getFullYear() + 1} in ${Math.floor(left / 3600)}:${pad2(Math.floor(left / 60) % 60)}:${pad2(left % 60)}`;
    }
    cards.forEach((c, i) => {
      // hold at zero for two minutes: a run has started but has not reported yet
      if (now > c.next + 120e3) c.next = nextRun(i, now);
      const left = Math.round((c.next - now) / 1000);
      const due = left <= 0;
      c.b.classList.toggle("now", due || c.live);
      c.count.textContent = c.live ? "Live" : due ? "Now" : left >= 3600 ? `${Math.floor(left / 3600)}:${pad2(Math.floor(left / 60) % 60)}:${pad2(left % 60)}` : `${pad2(Math.floor(left / 60))}:${pad2(left % 60)}`;
      c.unit.textContent = c.live ? "working" : due ? "run due" : "next run";
      c.hand.setAttribute("transform", `rotate(${dayAngle(now).toFixed(1)} 50 50)`);
    });
  };

  return {
    tick,
    setTotals,
    setPlayhead,
    placeTags,
    caption,
    hideCaption: () => $("caption").classList.remove("on"),
    addFeed,
    hit,
    refresh: () => (drawTicks(), drawHistory()),
    setDoing: (i, text) => (cards[i].doing.textContent = plainWords(text)),
    isDue: (i) => cards[i].b.classList.contains("now"),
    setLive: (i, on) => (cards[i].live = on),
    onAgent: (fn) => cards.forEach((c, i) => c.b.addEventListener("click", () => fn(i))),
    setFocus(i) {
      $("agents").classList.toggle("focused", i >= 0);
      cards.forEach((c, k) => c.b.classList.toggle("chosen", k === i));
    },
    setMode(live, word, when) {
      $("mode").classList.toggle("live", live);
      $("mode-word").textContent = word;
      $("mode-when").textContent = when;
    },
    flash() {
      const f = $("flash");
      f.classList.remove("go");
      void f.offsetWidth;
      f.classList.add("go");
    },
    day: shortDay,
    time: shortTime,
  };
}
