// Draws one frame of a ranking race on a canvas. Runs in the browser; render.mjs feeds it.
// plan(race) works out every frame once, so any frame can be drawn alone and in any order.

export const W = 1024, H = 1280, FPS = 30; // 4:5, inside X's 1280 x 1024 limit
const HEAD = 250, TOP = 284, PITCH = 84, BAR = 60, ROWS = 10, X0 = 352, RIGHT = 996;
const C = { green: "#0c5239", dark: "#073a28", tile: "#fbfbf6", ink: "#141414", red: "#c8141e", pink: "#f6b3c6", rough: "#dcefd2" };
const START = 0.7, END = 4.5; // seconds held on the first and last picture
const FLOOR = { wins: 4, majors: 3, weeks: 20, dollars: 1 }; // keeps an early lead of 1 from filling the width
const SEASON = 1.45; // seconds on each season
const GONE = ROWS + 0.6; // the row a bar leaves to, below the last one on screen

/** The race clock at a moment of the video. Seasons change all at once, so the order is always a real one. */
export function clock(race, s) {
  if (race.kind !== "season") return race.from + (race.to - race.from) * Math.min(1, Math.max(0, (s - START) / race.seconds));
  return Math.min(race.to, race.from + Math.floor(s / SEASON));
}
export const length = (race) => (race.kind === "season" ? (race.to - race.from) * SEASON : START + race.seconds) + END;

/** A bar's number at time t. Wins and seasons jump, weeks run. */
export function valueAt(bar, t, kind) {
  const s = bar.steps;
  if (kind === "season") return s.find(([x]) => x === t)?.[1] ?? 0;
  let i = s.length - 1;
  while (i >= 0 && s[i][0] > t) i--;
  if (i < 0) return 0;
  if (kind === "count" || i === s.length - 1 || s[i + 1][1] === s[i][1]) return s[i][1];
  return s[i][1] + ((s[i + 1][1] - s[i][1]) * (t - s[i][0])) / (s[i + 1][0] - s[i][0]);
}

/** When a bar got to the number it holds at time t. */
function reached(bar, t, kind) {
  if (kind !== "count") return bar.steps[0][0];
  let when = Infinity;
  for (const [x] of bar.steps) if (x <= t) when = x;
  return when;
}
// A race ends on New Year's Day or just before it, and its last picture still shows the old year.
export const year = (race, t) => Math.min(race.kind === "season" ? race.to : Math.ceil(race.to) - 1, Math.floor(t + 1e-6));

/** The order at time t. On a tie, whoever got there first stays ahead. */
export function order(race, t) {
  return race.bars
    .map((bar, i) => ({ i, v: valueAt(bar, t, race.kind), at: reached(bar, t, race.kind) }))
    .filter((b) => b.v > 0)
    .sort((a, b) => b.v - a.v || a.at - b.at || a.i - b.i);
}

export function plan(race) {
  const frames = Math.round(length(race) * FPS), out = [];
  let moving = new Map(), scale = 0, leader = null, since = -99;
  for (let f = 0; f < frames; f++) {
    const t = clock(race, f / FPS), now = order(race, t);
    const tied = now.length > 1 && now[0].v === now[1].v;
    if (now.length && !tied && now[0].i !== leader) {
      if (leader !== null) since = f;
      leader = now[0].i;
    }
    const top = Math.max(now[0]?.v ?? 1, FLOOR[race.unit]);
    scale = f ? scale + (top - scale) * 0.2 : top;
    const next = new Map();
    now.forEach(({ i, v }, rank) => {
      const b = moving.get(i) ?? { y: f ? GONE : rank, w: f && race.kind === "count" ? 0 : v, v, red: 0 };
      // Money counts up to the new season's number and stops on it exactly.
      const money = race.kind === "season" && Math.abs(v - b.v) > 40_000 ? b.v + (v - b.v) * 0.2 : v;
      next.set(i, {
        v: money,
        y: b.y + (Math.min(rank, GONE) - b.y) * 0.17,
        w: race.kind === "weeks" ? v : b.w + (v - b.w) * 0.2,
        red: b.red + ((i === leader ? 1 : 0) - b.red) * (f ? 0.18 : 1),
      });
    });
    for (const [i, b] of moving) if (!next.has(i) && b.y < ROWS + 0.5) next.set(i, { ...b, y: b.y + (GONE - b.y) * 0.17, w: b.w * 0.8 });
    moving = next;
    out.push({ t, scale, leader, tied, flash: f - since < 1.6 * FPS, bars: [...moving].filter(([, b]) => b.y < ROWS + 0.5).map(([i, b]) => ({ i, ...b })) });
  }
  for (const frame of out.slice(-Math.round((END - 1) * FPS))) Object.assign(frame, { note: cutOff(race), invite: true });
  return out;
}

/** The players tied with the last bar who did not fit. The video names them, so nobody is left out in silence. */
export function cutOff(race) {
  const now = order(race, race.to), edge = now[ROWS - 1]?.v, out = now.slice(ROWS).filter((b) => b.v === edge);
  if (!out.length || race.unit === "dollars") return null;
  return out.length <= 2 ? `Also on ${edge}: ${out.map((b) => race.bars[b.i].name).join(" and ")}` : `${out.length} more are tied on ${edge}`;
}

export const show = (v, unit) => (unit === "dollars" ? `$${(v / 1e6).toFixed(1)}M` : String(Math.floor(v + 1e-6)));
const mix = (a, b, p) => `rgb(${[1, 3, 5].map((k) => Math.round(parseInt(a.slice(k, k + 2), 16) * (1 - p) + parseInt(b.slice(k, k + 2), 16) * p)).join(",")})`;

const ISO = { USA: "US", RSA: "ZA", AUS: "AU", JER: "JE", FRA: "FR", ARG: "AR", NZL: "NZ", ESP: "ES", ZIM: "ZW", GER: "DE", FIJ: "FJ", CAN: "CA", IRL: "IE", KOR: "KR", ITA: "IT", JPN: "JP", SWE: "SE", NOR: "NO", MEX: "MX", THA: "TH", COL: "CO", CHI: "CL", AUT: "AT", BEL: "BE", DEN: "DK", CHN: "CN", IND: "IN", PHI: "PH", FIN: "FI", PAR: "PY", PUR: "PR", VEN: "VE", TTO: "TT", SVK: "SK", BRA: "BR", PER: "PE", URU: "UY", DOM: "DO", POL: "PL", SUI: "CH" };
const HOME = { ENG: "gbeng", SCO: "gbsct", WAL: "gbwls" };
/** An emoji flag. Northern Ireland has none and golf lists Taiwan as TPE, so those two get their letters. */
export function flagOf(code) {
  if (HOME[code]) return `\u{1F3F4}${[...HOME[code]].map((c) => String.fromCodePoint(0xe0000 + c.charCodeAt(0))).join("")}\u{E007F}`;
  return ISO[code] ? [...ISO[code]].map((c) => String.fromCodePoint(0x1f1a5 + c.charCodeAt(0))).join("") : null;
}

export function draw(ctx, race, frame) {
  const gothic = (s) => `400 ${s}px "League Gothic"`, text = (w) => (s) => `${w} ${s}px "Libre Franklin"`;
  const fit = (words, font, size, most) => {
    ctx.font = font(size);
    while (ctx.measureText(words).width > most && size > 20) ctx.font = font((size -= 1));
    return size;
  };
  const put = (words, x, y, color, align = "left") => { ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(words, x, y); };
  const box = (x, y, w, h, color, r = 0) => { ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };
  ctx.textBaseline = "alphabetic";
  ctx.globalAlpha = 1;
  box(0, 0, W, H, "#ffffff");

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, TOP - 20, W, PITCH * ROWS + 16);
  ctx.clip();
  for (const b of [...frame.bars].sort((a, c) => c.y - a.y)) {
    const bar = race.bars[b.i], y = TOP + b.y * PITCH, mid = y + BAR / 2;
    ctx.globalAlpha = Math.min(1, Math.max(0, ROWS - b.y));
    box(0, y - 8, W, PITCH, "#ffffff"); // a bar on its way up covers the one it passes, name and all
    const flag = flagOf(bar.flag);
    if (flag) {
      ctx.font = '46px "Noto Color Emoji"';
      put(flag, 26, mid + 17, C.ink);
    } else {
      box(28, mid - 18, 52, 36, C.dark, 4);
      ctx.font = text(800)(20);
      put(bar.flag, 54, mid + 7, "#fff", "center");
    }
    fit(bar.name, text(800), 31, X0 - 108);
    put(bar.name, 94, mid + 11, C.ink);
    const most = RIGHT - X0 - (race.unit === "dollars" ? 132 : 92);
    const w = Math.max(6, (Math.min(b.w, frame.scale) / frame.scale) * most);
    box(X0, y, w, BAR, mix(C.green, C.red, b.red), [0, 5, 5, 0]);
    ctx.font = gothic(58);
    put(show(b.v, race.unit), X0 + w + 12, mid + 21, C.ink);
  }
  ctx.restore();

  box(0, 0, W, HEAD, C.green);
  const size = fit(race.title, gothic, 124, 700);
  put(race.title, 36, 88 + size * 0.42, "#fff");
  fit(race.since, text(600), 35, 700);
  put(race.since, 38, 204, C.pink);
  box(764, 42, 224, 166, C.dark, 10);
  box(772, 50, 208, 150, C.tile, 6);
  ctx.font = gothic(136);
  put(String(year(race, frame.t)), 876, 175, C.ink, "center");

  const who = frame.leader === null ? null : race.bars[frame.leader].name;
  box(0, 1140, W, 70, frame.flash ? C.pink : C.rough);
  ctx.font = text(800)(34);
  if (frame.note) put(frame.note, W / 2, 1188, C.dark, "center");
  else if (frame.tied) put("Tied at the top", W / 2, 1188, C.dark, "center");
  else if (who) put(frame.flash ? `New leader: ${who}` : `Leader: ${who}`, W / 2, 1188, C.dark, "center");
  if (frame.invite) { // the last seconds send people to the game
    box(0, 1210, W, 70, C.red);
    ctx.font = gothic(42);
    put("Now putt nine real greens, free", 36, 1259, "#fff");
    ctx.font = text(800)(26);
    put("doglegdata.com/nine-greens", 988, 1254, "#fff", "right");
    return;
  }
  box(0, 1210, W, 70, C.dark);
  ctx.font = text(600)(23);
  put(race.source, 36, 1253, "#fff");
  ctx.save(); // the mark from scripts/design/brand.mjs
  ctx.translate(790, 1223);
  ctx.scale(1.25, 1.25);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 5.5;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.stroke(new Path2D("M8 28V14Q8 8 14 8H21"));
  ctx.fillStyle = C.pink;
  ctx.beginPath();
  ctx.arc(27, 8, 3.8, 0, 7);
  ctx.fill();
  ctx.restore();
  ctx.font = gothic(42);
  put("Dogleg Data", 840, 1258, "#fff");
}
