/*
 * The same shot on a painted driving range: one canvas with the range art, the tracer and two number tiles.
 *
 * The art camera (data/camera.json, wide) projects yards to art pixels:
 *   row(x) = h + (r0 - h) / (1 + x/d0)^p          (x clamped to >= 0)
 *   s(x)   = (row(x) - h) / z_eff                 px per yard for z
 *   w(x)   = k * (r0 - row(x)) / x                px per yard for y, with k set so w = s at 150 yards.
 *            The art's own s(x) for y would bend a straight push back toward the target. This keeps
 *            every straight line on the grass straight.
 *   u      = u0 + (uh - u0) * t(x) + y * w(x),    t(x) = (r0 - row(x)) / (r0 - h)
 *   v      = row(x) - z * s(x)
 * The view is a rect in art pixels scaled to the canvas. It starts from the camera's rect for the club
 * and grows until every shot drawn fits. Past the art, the sky goes on up and the trees are mirrored.
 *
 *   createRange({ root, canvas, camera, onError })
 *   show({ shots, view })   shots: [{ shot, color, tiles: { peak, land } }], the first one flies.
 *                           color: "red", "blue" or "last". A tile is { value, label } or null.
 *                           view: the camera view for the club group. y is positive to the right.
 *   placed()                where the last drawing put its tiles, for scripts/design/lab-check.mjs.
 *   fly(speed)              flies the first shot. Does nothing under prefers-reduced-motion.
 */
import { fitTiles, tileLevel } from "../assets/js/pictures/flight.js";

const ART = new URL("../assets/img/004_range.jpg", import.meta.url).href;
const COLOR = { red: "#ff2a36", blue: "#2f8fe6", last: "#ffffff" };
const TILE = { red: "#c8141e", blue: "#1f6fb8" };

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function createRange({ root, canvas, camera, onError }) {
  const ctx = canvas.getContext("2d");
  const { params: P, width: AW, height: AH, views } = camera;
  const art = new Image();
  let ready = false;
  let asked = false;
  let data = { shots: [], view: "driver" };
  let shots = [];
  let aim = []; // the target line on the ground, in art pixels. The start line is on the map.
  let placed = null;
  let W = 0, H = 0, view = null, frame = 0;
  let flight = null; // { began, speed } while the ball is in the air

  art.onload = () => { ready = true; draw(); };
  art.onerror = () => onError();

  const rowAt = (x) => P.h + (P.r0 - P.h) / Math.pow(1 + Math.max(0, x) / P.d0, P.p);
  const K = (((rowAt(150) - P.h) / P.z_eff) * 150) / (P.r0 - rowAt(150));
  function project(x, y, z) {
    const row = rowAt(x);
    const s = (row - P.h) / P.z_eff;
    return [P.u0 + (P.uh - P.u0) * ((P.r0 - row) / (P.r0 - P.h)) + (x > 0 ? (y * K * (P.r0 - row)) / x : 0), row - z * s];
  }

  /** The club's camera rect, grown to hold every shot with room for its tiles, then to the canvas shape. */
  function fit() {
    let [l, t, r, b] = views[data.view].rect;
    for (const s of shots) for (const [u, v] of s.air) { l = Math.min(l, u - 240); r = Math.max(r, u + 240); t = Math.min(t, v - 160); }
    const grow = Math.max(1, (W / H) / ((r - l) / (b - t)));
    const w = (r - l) * grow, h = Math.max(b - t, w / (W / H));
    let left = (l + r) / 2 - w / 2;
    if (w <= AW) left = clamp(left, 0, AW - w);
    return { l: left, t: b - h, k: W / w };
  }
  const at = ([u, v]) => [(u - view.l) * view.k, (v - view.t) * view.k];

  function drawArt() {
    const { l, t, k } = view;
    ctx.fillStyle = "#26351f";
    ctx.fillRect(0, 0, W, H);
    if (!ready) return;
    const y = -t * k, w = AW * k, h = AH * k;
    for (let i = Math.floor(l / AW); i * AW < l + W / k; i++) {
      const x = (i * AW - l) * k;
      ctx.save();
      ctx.translate(i % 2 ? x + w : x, 0);
      if (i % 2) ctx.scale(-1, 1);
      if (y > 0) ctx.drawImage(art, 0, 0, AW, 2, -0.5, 0, w + 1, y + 1);
      ctx.drawImage(art, -0.5, y, w + 1, h);
      ctx.restore();
    }
    ctx.fillStyle = "rgba(5, 25, 18, .28)"; // so the tracer is the brightest thing in the picture
    ctx.fillRect(0, 0, W, H);
  }

  function line(points, until = points.length - 1) {
    ctx.beginPath();
    for (let i = 0; i <= until; i++) ctx[i ? "lineTo" : "moveTo"](...at(points[i]));
  }
  function stroke(color, width, dash = []) {
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.setLineDash(dash);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  function dot([x, y], r, fill) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    stroke("#fff", 3);
  }

  /** A pin on the target line, as far out as the ball lands. Null when a ball flies in front of it. */
  function pinAt() {
    if (!aim.length) return null;
    const [x, y] = at(aim[aim.length - 1]);
    const h = 26 + (tileLevel(W, H) - 1) * 9;
    const hidden = shots.some((s) => s.air.some((p) => { const [u, v] = at(p); return u > x - 10 && u < x + h * 0.5 + 10 && v > y - h - 10 && v < y + 6; }));
    return hidden ? null : { x, y, h };
  }
  function drawPin({ x, y, h }) {
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.lineTo(x + h * 0.5, y - h * 0.8); ctx.lineTo(x, y - h * 0.6);
    ctx.fillStyle = "#f6b3c6";
    stroke("#073a28", 5);
    ctx.fill();
    stroke("#fff", 2.5);
  }

  function drawShot({ air, ground, color }, until, big) {
    const lw = 6 + 2 * big;
    line(ground, until);
    stroke("rgba(0, 0, 0, .35)", lw * 0.8);
    line(air, until);
    if (color === "last") return stroke(COLOR.last, 3, [8, 8]);
    stroke("#fff", lw + 5);
    stroke(COLOR[color], lw);
  }

  const short = (label) => label.split(",")[0]; // "Finishes, 145 yd carry" on a one-line tile

  /** The tiles for the shots on screen, each with its place. */
  function placeTiles(list) {
    const itemsAt = ({ digits, words, flat, pad }) => list.map(({ tile, point, sides, s }) => {
      ctx.font = `400 ${digits}px "League Gothic", Impact, sans-serif`;
      const num = ctx.measureText(tile.value).width;
      ctx.font = `600 ${words}px "Libre Franklin", Arial, sans-serif`;
      const name = ctx.measureText(flat ? short(tile.label) : tile.label).width;
      const [x, y] = at(point);
      return { w: flat ? num + name + 30 : Math.max(num, name) + 22, h: flat ? digits + 9 : digits + words + pad, pin: { x, y, sides }, shot: shots.indexOf(s) };
    });
    const pin = pinAt();
    const flag = pin ? [[pin.x, pin.y - pin.h], [pin.x + pin.h * 0.5, pin.y - pin.h * 0.8]] : [];
    const room = { W, H, paths: shots.map((s) => s.air.map(at)), lines: [[...aim.map(at), ...flag]], quiet: shots.flatMap((s, i) => (s.color === "last" ? i : [])) };
    const got = list.length ? fitTiles(tileLevel(W, H), itemsAt, room) : { boxes: [] };
    placed = { ...room, boxes: got.boxes };
    return got;
  }

  function drawTile({ tile, point, color }, b, { digits, words, flat }) {
    const [px, py] = at(point);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(clamp(px, b.x + 8, b.x + b.w - 8), clamp(py, b.y + 6, b.y + b.h - 6));
    stroke("#fff", 2.5);
    const box = (y, fill) => { ctx.beginPath(); ctx.roundRect(b.x, y, b.w, b.h, 4); ctx.fillStyle = fill; ctx.fill(); };
    box(b.y + 4, "#073a28");
    box(b.y, color ? TILE[color] : "#fbfbf6");
    ctx.fillStyle = color ? "#fff" : "#141414";
    const put = (font, text, align, x, y) => { ctx.font = font; ctx.textAlign = align; ctx.fillText(text, x, y); };
    const [name, num] = [`600 ${words}px "Libre Franklin", Arial, sans-serif`, `400 ${digits}px "League Gothic", Impact, sans-serif`];
    if (flat) {
      put(name, short(tile.label), "left", b.x + 9, b.y + b.h - 12);
      put(num, tile.value, "right", b.x + b.w - 9, b.y + b.h - 8);
    } else {
      put(name, tile.label, "center", b.x + b.w / 2, b.y + b.h - 9);
      put(num, tile.value, "center", b.x + b.w / 2, b.y + digits * 0.98);
    }
  }

  function draw(now = performance.now()) {
    cancelAnimationFrame(frame);
    if (!W || !root.clientWidth) return;
    const dpr = Math.min(3, (window.devicePixelRatio || 1) * (canvas.currentCSSZoom || 1));
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    view = fit();
    const big = tileLevel(W, H) - 1;
    drawArt();
    line(aim);
    stroke("#fff", 2.5 + big * 0.5, [2, 7]);
    const [first, ...rest] = shots;
    for (const s of rest) drawShot(s, undefined, big);
    if (!first) return;
    const n = first.air.length;
    let i = n - 1;
    if (flight) {
      const t = ((now - flight.began) / 1000) * 1.6 * flight.speed;
      i = first.shot.t.findIndex((v) => v > t);
      if (i < 0) { i = n - 1; flight = null; }
    }
    drawShot(first, i, big);
    dot(at(first.air[i]), 7 + big, TILE[first.color]);
    const pin = pinAt();
    if (pin) drawPin(pin);
    const two = rest.some((s) => s.color !== "last");
    const list = [];
    for (const s of shots) {
      const landed = s.air[s.air.length - 1];
      const way = s.shot.y[s.shot.y.length - 1] < 0 ? -1 : 1;
      if (s.color !== "last" && s !== first) dot(at(landed), 7 + big, TILE[s.color]);
      if (s.tiles?.land) list.push({ s, tile: s.tiles.land, point: landed, sides: [way, -way], color: two ? s.color : null });
      if (s.tiles?.peak) list.push({ s, tile: s.tiles.peak, point: s.air[s.top], sides: [-way, way] });
    }
    const { boxes, type } = placeTiles(list);
    list.forEach((t, k) => { if (!(flight && t.s === first)) drawTile(t, boxes[k], type); });
    if (flight) frame = requestAnimationFrame(draw);
  }

  function resize() {
    W = root.clientWidth;
    H = root.clientHeight;
    if (!W) return;
    if (!asked) { asked = true; art.src = ART; } // the art loads the first time the range is on screen
    draw();
  }
  new ResizeObserver(resize).observe(root);
  document.fonts?.ready.then(() => draw());

  function show(next) {
    data = next;
    flight = null;
    shots = next.shots.map((s) => {
      const { x, y, z } = s.shot;
      const air = Array.from(x, (v, i) => project(v, y[i], z[i]));
      return { ...s, air, ground: Array.from(x, (v, i) => project(v, y[i], 0)), top: air.reduce((m, p, i) => (p[1] < air[m][1] ? i : m), 0) }; // the highest point on screen
    });
    const [first] = shots;
    aim = [];
    if (first) {
      const far = Math.max(...shots.map((s) => s.shot.x[s.shot.x.length - 1]));
      aim = Array.from({ length: 60 }, (_, i) => project((far * i) / 59, 0, 0));
    }
    draw();
  }
  function fly(speed = 1) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    flight = { began: performance.now(), speed };
    draw();
  }
  return { show, fly, placed: () => placed };
}
