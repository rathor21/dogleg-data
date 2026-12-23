/*
 * The same shot on a painted driving range: one canvas with the range art, the tracer and two number tiles.
 *
 * The art camera (data/camera.json, wide) projects yards to art pixels:
 *   row(x) = h + (r0 - h) / (1 + x/d0)^p          (x clamped to >= 0)
 *   s(x)   = (row(x) - h) / z_eff                 px per yard for y and z
 *   u      = u0 + (uh - u0) * t(x) + y * s(x),    t(x) = (r0 - row(x)) / (r0 - h)
 *   v      = row(x) - z * s(x)
 * The view is a rect in art pixels scaled to the canvas. It starts from the camera's rect for the club
 * and grows until every shot drawn fits. Past the art, the sky goes on up and the trees are mirrored.
 *
 *   createRange({ root, canvas, camera, onError })
 *   show({ shots, view })   shots: [{ shot, color, tiles: { peak, land } }], the first one flies.
 *                           color: "red", "blue" or "last". A tile is { value, label } or null.
 *                           view: the camera view for the club group. y is positive to the right.
 *   fly(speed)              flies the first shot. Does nothing under prefers-reduced-motion.
 */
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
  let W = 0, H = 0, view = null, frame = 0;
  let flight = null; // { began, speed } while the ball is in the air

  art.onload = () => { ready = true; draw(); };
  art.onerror = () => onError();

  function project(x, y, z) {
    const row = P.h + (P.r0 - P.h) / Math.pow(1 + Math.max(0, x) / P.d0, P.p);
    const s = (row - P.h) / P.z_eff;
    return [P.u0 + (P.uh - P.u0) * ((P.r0 - row) / (P.r0 - P.h)) + y * s, row - z * s];
  }

  /** The club's camera rect, grown to hold every shot with room for its tiles, then to the canvas shape. */
  function fit() {
    let [l, t, r, b] = views[data.view].rect;
    for (const s of shots) for (const [u, v] of s.air) { l = Math.min(l, u - 90); r = Math.max(r, u + 90); t = Math.min(t, v - 160); }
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

  function drawShot({ air, ground, color }, until, big) {
    const lw = big ? 8 : 6;
    line(ground, until);
    stroke("rgba(0, 0, 0, .35)", lw * 0.8);
    line(air, until);
    if (color === "last") return stroke(COLOR.last, 3, [8, 8]);
    stroke("#fff", lw + 5);
    stroke(COLOR[color], lw);
  }

  /** A tile near its point: clear of the other tiles and of every tracer, and always inside the picture. */
  function drawTile(tile, point, sides, color, taken, big) {
    if (!tile) return;
    const digits = big ? 40 : 30, words = big ? 17 : 14;
    ctx.font = `400 ${digits}px "League Gothic", Impact, sans-serif`;
    let w = ctx.measureText(tile.value).width;
    ctx.font = `600 ${words}px "Libre Franklin", Arial, sans-serif`;
    w = Math.max(w, ctx.measureText(tile.label).width) + 22;
    const h = digits + words + 14;
    const [px, py] = at(point);
    const spots = [];
    for (const gap of [18, 40, 70, 110]) for (const [dx, dy] of sides) spots.push([px + (dx < 0 ? -gap - w : dx > 0 ? gap : -w / 2), py + (dy < 0 ? -gap - h : dy > 0 ? gap : -h / 2)]);
    const boxes = spots.map(([x, y]) => ({ x: clamp(x, 6, W - w - 6), y: clamp(y, 6, H - h - 10), w, h }));
    const free = (b) => taken.every((o) => b.x > o.x + o.w + 6 || b.x + w + 6 < o.x || b.y > o.y + o.h + 8 || b.y + h + 8 < o.y);
    const clear = (b) => shots.every((s) => s.air.every((p) => { const [x, y] = at(p); return x < b.x - 10 || x > b.x + w + 10 || y < b.y - 10 || y > b.y + h + 12; }));
    const b = boxes.find((o) => free(o) && clear(o)) ?? boxes.find(free) ?? boxes[0];
    taken.push(b);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(clamp(px, b.x + 8, b.x + w - 8), clamp(py, b.y + 6, b.y + h - 6));
    stroke("#fff", 2.5);
    const box = (y, fill) => { ctx.beginPath(); ctx.roundRect(b.x, y, w, h, 4); ctx.fillStyle = fill; ctx.fill(); };
    box(b.y + 4, "#073a28");
    box(b.y, color ? TILE[color] : "#fbfbf6");
    ctx.fillStyle = color ? "#fff" : "#141414";
    ctx.textAlign = "center";
    ctx.fillText(tile.label, b.x + w / 2, b.y + h - 9);
    ctx.font = `400 ${digits}px "League Gothic", Impact, sans-serif`;
    ctx.fillText(tile.value, b.x + w / 2, b.y + digits * 0.98);
  }

  function draw(now = performance.now()) {
    cancelAnimationFrame(frame);
    if (!W || !root.clientWidth) return;
    const dpr = Math.min(3, (window.devicePixelRatio || 1) * (canvas.currentCSSZoom || 1));
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    view = fit();
    const big = W >= 560;
    drawArt();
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
    dot(at(first.air[i]), big ? 8 : 6, TILE[first.color]);
    const taken = [];
    for (const s of shots) {
      const landed = s.air[s.air.length - 1];
      const way = s.shot.y[s.shot.y.length - 1] < 0 ? -1 : 1;
      if (s.color !== "last" && s !== first) dot(at(landed), big ? 8 : 6, TILE[s.color]);
      if (s === first && flight) continue;
      drawTile(s.tiles?.land, landed, [[way, 1], [way, 0], [-way, 1], [0, 1], [-way, 0]], s.color === "last" ? null : s.color, taken, big);
      if (s.tiles?.peak) drawTile(s.tiles.peak, s.air[s.top], [[0, -1], [-way, 0], [way, 0]], null, taken, big);
    }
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
      return { ...s, air, ground: Array.from(x, (v, i) => project(v, y[i], 0)), top: z.indexOf(Math.max(...z)) };
    });
    draw();
  }
  function fly(speed = 1) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    flight = { began: performance.now(), speed };
    draw();
  }
  return { show, fly };
}
