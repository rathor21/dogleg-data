// The moving view: the net with its arrows, the reader's line, the ball, the cup and the flag, over the still picture
// of the ground. play.js says what to show with show(), then calls draw() for each frame.
// This file is the 2D view. gl/front.js puts the 3D green behind it where the device can keep up, and then only the lines, the arrows
// and the numbers are drawn here. They stay as sharp as they were, whatever the 3D view leaves out to stay quick.
import { drawBalls } from "./balls.js";
import { createBeside } from "./beside.js";
import { FT, IN, RH, SQUARE, arrows, breakIn, height, squareSlope } from "./greens.js";
import { BALL, STEEPER, ballSize, behindBall, canSee, onGround, onTheWay, overCup, project } from "./camera.js";
import { inside } from "./course.js";
import { TRAILS, drawFlame, flameOf } from "./heat.js";
import { withDepth } from "./gl/front.js";
import { passingGround } from "./passing.js";
import { ARROW, ARROW_EDGE } from "./slopes.js";
import { paintGround } from "./terrain.js";
import { steadyAim } from "./cups.js";
import { tagText } from "./view.js";

const FLAG_M = 2.1; // 7 feet
const POLE_FADES = 1.35; // meters from the eye to the pole, from where the 3D view lets it go
const RED = "#c8141e", PINK = "#f6b3c6", DARK = "#073a28", TILE = "#fbfbf6";
const MOST_DPR = 2; // more pixels than this cost frames on a phone and show no more
const SIDE = 3; // columns of the net on each side of the line
const FADE = [1, 0.62, 0.38, 0.24]; // the column between ball and cup is the one to count, so it is the brightest

const GAP = 0.17, SIZE = 0.115, SLIDE = 0.14; // meters: from one arrow to the next, half an arrow's length, and how far it slides
const CLEAR = 0.34; // from the middle of the cup to the row of arrows beside it

/** The point `along` meters toward the cup and `right` meters off the line. */
const onLine = (ball, cam, along, right) => [ball[0] + cam.ux * along + cam.uy * right, ball[1] + cam.uy * along - cam.ux * right];

/** How far along the line each row of squares sits, from the one past the cup to the one at the ball. The cup's row is exactly `L`: adding a square and taking it off again is not. */
export function netRows(L) {
  const rows = [];
  for (let k = -1; L - k * SQUARE + SQUARE / 2 > -0.4; k++) rows.push(L - k * SQUARE);
  return rows;
}

/** The arrows of one square, or null on ground too flat for one. The cup's own go beside it, in front or to the right, so the hole stays in sight. */
export function squareArrows(hole, ball, cam, a, r) {
  const [gx, gy] = squareSlope(hole, ball, cam.ux, cam.uy, a, r), m = Math.hypot(gx, gy), n = arrows(100 * m);
  if (!n) return null;
  const down = [-gx / m, -gy / m], mid = onLine(ball, cam, a, r);
  if (a === cam.L && !r) {
    const side = [-down[1], down[0]], front = -(side[0] * cam.ux + side[1] * cam.uy), right = side[0] * cam.uy - side[1] * cam.ux;
    const way = front + 0.4 * right < 0 ? -CLEAR : CLEAR;
    const room = SQUARE / 2 - ((n - 1) * GAP + SLIDE) / 2 - SIZE / 2; // downhill, as far as the square goes: the ring to aim at is on the high side
    mid[0] += side[0] * way + down[0] * room;
    mid[1] += side[1] * way + down[1] * room;
  }
  return { mid, down, n };
}

/** Each arrow of a square as three points on the ground: a wing, the tip, the other wing. `p` is the place in the slide, 0 to 1. */
export const arrowShapes = ({ mid, down: [dx, dy], n }, p) => Array.from({ length: n }, (_, j) => {
  const s = (j - (n - 1) / 2) * GAP + (p - 0.5) * SLIDE + SIZE / 2, x = mid[0] + dx * s, y = mid[1] + dy * s;
  return [[-dx - dy * 1.3, -dy + dx * 1.3], [0, 0], [-dx + dy * 1.3, -dy - dx * 1.3]].map((q) => [x + q[0] * SIZE, y + q[1] * SIZE]);
});

/** The view play.js draws with, in 2D or in 3D. It never needs to ask which. */
export function createScene(canvas, tag) {
  const flat = createFlat(canvas, tag);
  return Object.assign(withDepth(canvas, flat), { stand: flat.stand });
}

/** What a canvas on the page measures, in CSS pixels, and how many of its own it gets for each. */
const onPage = (canvas) => [canvas.clientWidth, canvas.clientHeight, Math.min(MOST_DPR, devicePixelRatio || 1)];

/** The 2D view alone. film.js draws on a canvas that is not on the page, so it gives the `size` itself, and how `tall` the whole canvas is: its words go under the view. */
export function createFlat(canvas, tag, size = onPage) {
  const c = canvas.getContext("2d");
  let above = false, clean = false; // drawn over the 3D view, and nothing on the canvas
  let lens = { a: 1, d: 1, e: 0, f: 0 }; // how the last picture was zoomed
  let W = 0, H = 0, dpr = 1, look = null, cam = null, still = null, net = null, frame = null;
  let names = []; // the boxes of the names beside the balls of a match, in the last picture
  const aimed = steadyAim(), friends = createBeside(c), through = {}; // through: the camera of the 3D view with its ground, one object for every frame
  let tagSpot = null; // where the dot's numbers sit: left, right, under or over it
  let stood = 0, passing = null, plan = null; // how far along the line the eye is, 0 at the ball, the ground it moves over, and the net on it
  let flat = new WeakMap(); // a path on the ground to its points on screen, for this camera

  function rebuild() {
    const { hole, ball, cup, major, plain, toward } = look;
    cam = toward ? overCup(hole, cup, toward, W, H) : behindBall(hole, ball, cup, W, H);
    // On the page the cut to the cup has to fit in a frame or two, and grass that near has nothing fine in it. A film waits for each frame.
    const spare = toward ? (size === onPage ? 1 : dpr) : dpr > 1 ? 2.5 : 1.8; // more pixels for the view that zooms in
    still = above ? null : paintGround(hole, cam, { scale: spare, plain: plain || major, bare: major });
    plan = null;
    net = toward || major ? null : layNet();
    flat = new WeakMap();
    stood = 0;
    passing = null;
  }

  /** Moves the eye along the line to the cup, `s` from 0 to 1, and gives the camera there for the 3D view. `quick` is for a frame on the way: a still picture takes too long. */
  function stand(s, quick) {
    if (s === stood && (quick || above || still)) return cam;
    if (!s) {
      rebuild();
      return cam;
    }
    const { hole, ball, cup, major, plain } = look;
    if (!above && quick) passing ??= passingGround(hole, cam, { plain: plain || major, bare: major });
    cam = onTheWay(hole, ball, cup, s, W, H);
    stood = s;
    still = above || quick ? null : paintGround(hole, cam, { scale: dpr > 1 ? 2.5 : 1.8, plain: plain || major, bare: major });
    net = major ? null : layNet();
    flat = new WeakMap();
    return cam;
  }

  /** Reads the size of the canvas on the page. True when it changed. */
  function measure() {
    const [w, h, r, tall = h * r] = size(canvas);
    if (!w || !h || (w === W && h === H && r === dpr)) return false;
    [W, H, dpr] = [w, h, r];
    canvas.width = Math.round(w * r);
    canvas.height = Math.round(tall);
    return true;
  }

  // ---------------------------------------------------------------- the net

  const at = (along, right) => onLine(look.ball, cam, along, right);

  /** 3-foot squares with the cup in the middle of one, and an arrow for every 1% of slope in each. All of it lies still on the ground, so a walk plans it once. */
  function planNet() {
    const { hole, ball } = look, half = SQUARE / 2, lines = [], home = [], marks = [], rows = netRows(cam.L), spots = new Map();
    const spot = (x, y) => { // two sides meet in one spot
      const key = `${Math.round(x * 1000)},${Math.round(y * 1000)}`;
      if (!spots.has(key)) spots.set(key, inside(hole.outline, x, y) ? { at: [x, y], on: null } : null);
      return spots.get(key);
    };
    const side = (p, q, to) => {
      for (let k = 0; k < 3; k++) {
        const [u, v] = [k / 3, (k + 1) / 3].map((t) => spot(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t));
        if (u && v) to.push(u, v);
      }
    };
    for (const a of rows) for (let b = -SIDE; b <= SIDE; b++) {
      const r = b * SQUARE, [nl, nr, fr, fl] = [[a - half, r - half], [a - half, r + half], [a + half, r + half], [a + half, r - half]].map((p) => at(...p));
      side(fl, fr, lines);
      side(nl, fl, lines);
      if (b === SIDE) side(nr, fr, lines);
      if (a === rows[rows.length - 1]) side(nl, nr, lines);
      if (a === cam.L && !b) [[nl, nr], [nr, fr], [fr, fl], [fl, nl]].forEach((s) => side(...s, home));
      const mid = at(a, r);
      if (!inside(hole.outline, ...mid)) continue;
      if (a > cam.L && !b) continue; // behind the flagpole, and past the last square to count
      const mark = squareArrows(hole, ball, cam, a, r);
      if (mark) marks.push({ ...mark, strong: FADE[Math.abs(b)], center: mid });
    }
    return { lines, home, marks, spots: [...spots.values()].filter(Boolean) };
  }

  /** What of the net the eye sees from here. */
  function layNet() {
    plan ??= planNet();
    for (const s of plan.spots) {
      s.on = onGround(cam, ...s.at);
      if (s.on && (s.on[1] > H + 40 || !canSee(cam, ...s.at))) s.on = null;
    }
    const seen = (spots) => { const out = []; for (let k = 0; k < spots.length; k += 2) if (spots[k].on && spots[k + 1].on) out.push(spots[k].on, spots[k + 1].on); return out; };
    return { lines: seen(plan.lines), home: seen(plan.home), marks: plan.marks.filter((m) => canSee(cam, ...m.center)) };
  }

  const segments = (pairs) => {
    c.beginPath();
    for (let k = 0; k < pairs.length; k += 2) {
      c.moveTo(pairs[k][0], pairs[k][1]);
      c.lineTo(pairs[k + 1][0], pairs[k + 1][1]);
    }
    c.stroke();
  };

  /** Every arrow slides a hand's width downhill and back to its place, all on one beat. `beat` runs 0 to 1. */
  function drawNet(beat) {
    c.strokeStyle = "rgba(255,255,255,.28)";
    c.lineWidth = 1;
    segments(net.lines);
    c.strokeStyle = "rgba(255,255,255,.75)";
    c.lineWidth = 2;
    segments(net.home);
    const moving = beat !== null, p = moving ? beat : 0.5, glow = moving ? 0.35 + 0.65 * Math.sin(p * Math.PI) : 1;
    c.lineCap = c.lineJoin = "round";
    for (const mark of net.marks) {
      const shows = glow * mark.strong;
      let wide = 0;
      c.beginPath();
      for (const shape of arrowShapes(mark, p)) {
        const [l, tip, r] = shape.map((q) => onGround(cam, ...q));
        if (!l || !tip || !r) continue;
        wide = Math.max(1.6, Math.min(4.5, cam.k / tip[2] * 0.045));
        c.moveTo(l[0], l[1]);
        c.lineTo(tip[0], tip[1]);
        c.lineTo(r[0], r[1]);
      }
      for (const [color, more, alpha] of [[ARROW_EDGE, Math.min(2.4, wide * 0.8), shows * shows * shows], [ARROW[mark.n], 0, shows]]) { // the edge fades first, or it shows through and turns the color to mud
        c.globalAlpha = alpha;
        c.strokeStyle = color;
        c.lineWidth = wide + more;
        c.stroke();
      }
    }
    c.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- lines and marks on the ground

  function onScreen(points) {
    if (!flat.has(points)) flat.set(points, points.map((p) => onGround(cam, p[0], p[1])));
    return flat.get(points);
  }

  function line(points, color, width, zoom, dash = [], upTo = points.length) {
    const s = onScreen(points);
    let started = false;
    c.beginPath();
    for (let k = 0; k < upTo; k++) {
      if (!s[k]) continue;
      if (started) c.lineTo(s[k][0], s[k][1]);
      else c.moveTo(s[k][0], s[k][1]);
      started = true;
    }
    c.strokeStyle = color;
    c.lineWidth = width / zoom;
    c.setLineDash(dash.map((v) => v / zoom));
    c.lineCap = c.lineJoin = "round";
    c.stroke();
    c.setLineDash([]);
  }

  /** The way the ball came, in the color of its run. */
  function drawTrail(trail, zoom, upTo) {
    for (const { css, least } of TRAILS[look.heat ?? 0]) line(trail, css, 2 * least, zoom, [], upTo);
  }

  /** The flame behind a ball on fire, whose radius on screen is `r`. */
  function burn(f, r) {
    let left = flameOf(look.heat ?? 0, f);
    if (left < 0.05) return;
    const way = onScreen(f.trail), spots = [];
    for (let i = Math.min(f.trail.length - 1, Math.floor(f.step)); i > 0 && left > 0 && way[i]; i--) {
      spots.push(way[i]);
      left -= Math.hypot(f.trail[i][0] - f.trail[i - 1][0], f.trail[i][1] - f.trail[i - 1][1]);
    }
    drawFlame(c, spots, r);
  }

  function gimmeRing(zoom) {
    const r = look.rules.gimmeFt * FT, ring = Array.from({ length: 61 }, (_, k) => [look.cup[0] + r * Math.cos(k * Math.PI / 30), look.cup[1] + r * Math.sin(k * Math.PI / 30)]);
    line(ring, "rgba(255,255,255,.85)", 1.6, zoom, [5, 5]);
  }

  /** The tutorial: a ring where it says to aim. */
  function drawLesson({ aim_in }) {
    const s = onGround(cam, ...at(cam.L, -aim_in * IN));
    if (!s) return;
    for (const [color, width] of [[DARK, 6], [PINK, 3]]) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.arc(s[0], s[1], 11, 0, 7);
      c.stroke();
    }
  }

  function disc(x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  }

  /** The red line from the ball to the dot, with the dot's own numbers. */
  function drawAim({ a, m }, ball, cupAt) {
    const end = [ball[0] + Math.cos(a) * m, ball[1] + Math.sin(a) * m];
    line(Array.from({ length: 25 }, (_, k) => [ball[0] + (end[0] - ball[0]) * k / 24, ball[1] + (end[1] - ball[1]) * k / 24]), RED, 5, 1);
    const s = onGround(cam, ...end);
    if (!s) return;
    disc(s[0], s[1], 7, RED);
    c.strokeStyle = "#fff";
    c.lineWidth = 2;
    c.stroke();
    if (look.major) return;
    tag.hidden = false;
    const ahead = Math.cos(a) * cam.ux + Math.sin(a) * cam.uy > 0.5; // past 60 degrees the inches run off
    tagText(m / FT, aimed.words(ahead ? breakIn(ball, look.cup, [Math.cos(a), Math.sin(a)]) : null, look.unit)).forEach((text, k) => { tag.children[k].textContent = text; });
    placeTag(s, cupAt);
  }

  /** Beside the dot, clear of the dot and the cup, and off the flag where there is room. It keeps its side until that side is taken. */
  function placeTag([x, y], [cx, cy, depth]) {
    const w = tag.offsetWidth, h = tag.offsetHeight, tall = flagHeight(cam.k / depth), hold = (v, size, all) => Math.max(4, Math.min(all - size - 4, v));
    const spots = [[x - w - 16, y - h / 2], [x + 16, y - h / 2], [x - w / 2, y + 16], [x - w / 2, y - h - 16]].map(([l, t]) => [hold(l, w, W), hold(t, h, H)]);
    const over = ([l, t], [x0, y0, x1, y1]) => Math.max(0, Math.min(l + w, x1) - Math.max(l, x0)) * Math.max(0, Math.min(t + h, y1) - Math.max(t, y0));
    const cost = (at) => 100 * (over(at, [cx - 14, cy - 10, cx + 14, cy + 10]) + over(at, [x - 9, y - 9, x + 9, y + 9])) + over(at, [cx - 3, cy - tall, cx + flagWide(cam.k / depth) + 2, cy]);
    const costs = spots.map(cost), least = Math.min(...costs);
    tagSpot ??= x < cx ? 0 : 1;
    if (costs[tagSpot] > least) tagSpot = costs.indexOf(least);
    tag.style.transform = `translate(${spots[tagSpot].map(Math.round).join("px,")}px)`;
  }

  // The flag is as tall as a real one at every distance, since the eye judges a putt by it. The floors keep it in sight on a small view.
  const flagHeight = (scale) => Math.max(30, scale * FLAG_M);
  const flagWide = (scale) => Math.max(16, scale * 0.55);


  function drawFlag(x, y, scale, faint) {
    const tall = flagHeight(scale), wide = flagWide(scale), cup = Math.max(3, RH * scale), pole = Math.max(2, Math.min(4, scale * 0.035));
    c.fillStyle = "#06291d";
    c.beginPath();
    c.ellipse(x, y, cup, cup * 0.5, 0, 0, 7);
    c.fill();
    c.strokeStyle = "#fff";
    c.lineWidth = 1.3;
    c.stroke();
    c.globalAlpha = faint ? 0.25 : 1;
    for (const [color, width] of [[DARK, pole + 1.6], [TILE, pole]]) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x, y - tall);
      c.stroke();
    }
    c.fillStyle = frame.flag ?? look.tint.flag;
    c.strokeStyle = DARK;
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(x + 1, y - tall);
    c.lineTo(x + wide, y - tall + wide * 0.34);
    c.lineTo(x + 1, y - tall + wide * 0.68);
    c.closePath();
    c.fill();
    c.stroke();
    c.globalAlpha = 1;
  }

  /** Lets the ball and the flag of the 3D view show through the lines. */
  function cutOut([x, y], cup) {
    const s = onGround(cam, x, y), scale = cam.k / cup[2];
    c.globalCompositeOperation = "destination-out";
    if (s) { // on the walk to the hole the ball is behind the player
      const size = Math.max(4, BALL * cam.k / s[2] * 2), [bx, by] = onGround(cam, x, y, size * s[2] / cam.k, 0.1); // a ball just in front of the eye has its top behind it
      disc(bx, by, size + 1.5, "#000"); // and a hair more, so a white line does not run into a white ball
    }
    cutFlag(cup, scale);
    c.globalCompositeOperation = "source-over";
  }
  /** The shape of the pole and the flag, filled. */
  function cutFlag([x, y], scale) {
    const top = y - flagHeight(scale), wide = flagWide(scale), pole = Math.max(2, 0.019 * scale);
    c.fillRect(x - pole / 2, top, pole, y - top);
    c.beginPath();
    c.moveTo(x, top);
    c.lineTo(x + wide, top + wide * 0.34);
    c.lineTo(x, top + wide * 0.68);
    c.fill();
  }

  function wipe() {
    if (!clean) c.clearRect(0, 0, canvas.width, canvas.height);
    clean = tag.hidden = true;
    tagSpot = null;
    aimed.clear();
  }

  /**
   * Friends' balls over the 3D view: `eye` is its camera. The player's own ball, the pole and the flag are in the picture under this one, so they are
   * cut out of a ball behind them.
   */
  function beside(f, eye) {
    Object.assign(through, eye, { ground: look.hole, W, H });
    if (!friends.place(f.others, through, 4, true)) return;
    clean = false;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const [x, y] = look.cup, own = f.holed || f.phase === "cup" ? null : onGround(through, ...f.at), pole = Math.hypot(eye.eye[0] - x, eye.eye[1] - y) > POLE_FADES ? onGround(through, x, y) : null;
    let last = Infinity;
    if (pole && !(own && own[2] > pole[2])) last = uncover(pole, pole, last); // from the back to the front
    if (own) last = uncover(own, pole, last);
    if (pole && own && own[2] > pole[2]) last = uncover(pole, pole, last);
    friends.draw(last);
  }
  /** Draws the balls behind a `spot` and lets it show through them: the pole and the flag, or the player's own ball. */
  function uncover(spot, pole, last) {
    if (friends.draw(last, spot[2])) {
      c.globalCompositeOperation = "destination-out";
      if (spot === pole) cutFlag(spot, through.k / spot[2]);
      else {
        const size = through.k * ballSize(spot[2], through.k) / spot[2];
        disc(spot[0], spot[1] - size, size, "#000");
      }
      c.globalCompositeOperation = "source-over";
    }
    return spot[2];
  }
  /** The same in the 2D view, which has no ground to hide them. */
  function drawBeside(others, zoom) {
    if (friends.place(others, cam, 4 / Math.sqrt(zoom), false)) friends.draw();
  }

  function drawBall(f, zoom) {
    const s = onGround(cam, ...f.at);
    if (!s) return;
    const r = Math.max(4 / Math.sqrt(zoom), BALL * cam.k / s[2] * 2);
    burn(f, r);
    c.fillStyle = "rgba(3,40,30,.35)";
    c.beginPath();
    c.ellipse(s[0] + r * 0.5, s[1] + r * 0.1, r * 1.1, r * 0.5, 0, 0, 7);
    c.fill();
    disc(s[0], s[1] - r * 0.7, r, look.tint.ball);
    c.strokeStyle = DARK;
    c.lineWidth = 1.4 / zoom;
    c.stroke();
  }

  /** One friend's ball, or each ball of a match. */
  const drawOthers = ({ theirs, at: mine }) => (Array.isArray(theirs) ? void (names = drawBalls(c, theirs, { where: (p) => onGround(cam, ...p), size: (depth) => BALL * cam.k / depth * 2, cup: look.cup, W, H })) : drawTheirs(theirs, mine));

  /** The friend's ball with its name beside it, on the side away from the player's own. One that went in is a ring around the hole. */
  function drawTheirs({ at, holed }, mine) {
    const s = onGround(cam, ...(holed ? look.cup : at)), own = onGround(cam, ...mine);
    if (!s) return;
    const r = Math.max(5, BALL * cam.k / s[2] * 2), y = s[1] - (holed ? 0 : r * 0.7), words = holed ? "Friend: in" : "Friend", high = 24;
    if (holed) {
      for (const [color, width] of [[DARK, 6], [PINK, 3]]) {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        c.arc(s[0], y, 11, 0, 7);
        c.stroke();
      }
    } else {
      disc(s[0], y, r + 1.5, DARK);
      disc(s[0], y, r, PINK);
    }
    c.font = '600 15px "Libre Franklin", sans-serif';
    const wide = c.measureText(words).width + 16, gap = holed ? 18 : r + 7;
    let x = own && own[0] > s[0] ? s[0] - gap - wide : s[0] + gap;
    if (x < 4) x = s[0] + gap;
    if (x + wide > W - 4) x = s[0] - gap - wide;
    x = Math.max(4, Math.min(W - wide - 4, x));
    const top = Math.max(4, Math.min(H - high - 4, y - high / 2));
    c.fillStyle = DARK;
    c.fillRect(x, top, wide, high);
    c.fillStyle = PINK;
    c.textBaseline = "middle";
    c.fillText(words, x + 8, top + high / 2 + 1);
  }

  // ---------------------------------------------------------------- the cup, close up

  function shadedBall(x, y, r) {
    disc(x, y, r, look.tint.ball);
    const s = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.2, x, y, r);
    s.addColorStop(0, "rgba(255,255,255,0)");
    s.addColorStop(1, "rgba(7,58,40,.42)");
    c.fillStyle = s;
    c.fill();
  }

  /** `drop` is null while the ball rolls, then 0 to 1 as it falls below the rim. */
  function drawCup(f) {
    const { at: ball, drop } = f, [hx, hy] = look.cup, z = height(look.hole, hx, hy) * STEEPER, P = (x, y) => project(cam, hx + x, hy + y, z, 0.1);
    const middle = P(0, 0), scale = cam.k / middle[2], ring = new Path2D();
    for (let k = 0; k <= 40; k++) {
      const s = P(RH * Math.cos(k * Math.PI / 20), -RH * Math.sin(k * Math.PI / 20)); // clockwise on screen, as rect() below runs
      if (k) ring.lineTo(s[0], s[1]);
      else ring.moveTo(s[0], s[1]);
    }
    ring.closePath();
    const top = P(cam.ux * RH, cam.uy * RH)[1], foot = P(-cam.ux * RH, -cam.uy * RH)[1], deep = foot - top;
    const wall = c.createLinearGradient(0, top, 0, foot);
    for (const [t, color] of [[0, "#4a3a28"], [0.16, "#4a3a28"], [0.17, "#f4f4ec"], [0.62, "#c3c8be"], [1, "#26332c"]]) wall.addColorStop(t, color);
    c.fillStyle = wall;
    c.fill(ring);
    if (drop === null) {
      const s = onGround(cam, ...ball);
      if (s) {
        const r = BALL * cam.k / s[2];
        burn(f, r);
        c.fillStyle = "rgba(3,40,30,.35)";
        c.beginPath();
        c.ellipse(s[0] + r * 0.4, s[1], r * 1.1, r * 0.5, 0, 0, 7);
        c.fill();
        shadedBall(s[0], s[1] - r * 0.8, r);
      }
    } else {
      // Below the rim the front edge hides the ball: draw it inside the cup or above its middle.
      const r = BALL * scale, clip = new Path2D(ring);
      clip.rect(0, 0, W, (top + foot) / 2);
      c.save();
      c.clip(clip);
      shadedBall(middle[0], (top + foot) / 2 - r * 0.8 * (1 - drop) + deep * 0.95 * drop * drop, r * (1 - 0.12 * drop));
      if (drop > 0.35) {
        c.fillStyle = `rgba(20,30,25,${(drop - 0.35) * 0.55})`;
        c.fill(ring);
      }
      c.restore();
    }
    c.strokeStyle = "rgba(255,255,255,.9)";
    c.lineWidth = 2;
    c.stroke(ring);
  }

  // ---------------------------------------------------------------- one frame

  /**
   * f: { phase: "aim" | "roll" | "rest" | "cup", at, holed, aim, peek, lesson, grid, beat, walk, trail, upTo, right, zoom, focus, drop, theirs, others, flag }
   * `others` are friends' balls beside the player's own, { balls: [{ track, holed, ball }], step }: where each is at that step of its way.
   * `flag` is a color for the flag in place of the tint's. `walk` is the camera stand() gave, while the player walks to the hole. Points are meters on the ground. The camera zooms by `zoom` toward `focus` and never moves its eye.
   */
  function draw(f = frame) {
    if (!cam || !f) return;
    frame = f;
    names = [];
    const zoom = f.zoom ?? 1, cup = onGround(cam, ...look.cup, 0, 0.1);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    clean = false;
    if (f.phase !== "aim" || !f.aim || look.major) {
      [tag.hidden, tagSpot] = [true, null];
      aimed.clear();
    }
    if (zoom > 1) {
      const to = onGround(cam, ...(f.focus ?? look.cup)) ?? cup, pull = Math.min(1, (zoom - 1) / 0.6);
      const keep = (v, size, goal) => Math.max(size - (size - v) * zoom, Math.min(v * zoom, v + (goal - v) * pull));
      c.translate(keep(to[0], W, W / 2), keep(to[1], H, H * 0.52));
      c.scale(zoom, zoom);
      c.translate(-to[0], -to[1]);
    }
    lens = c.getTransform();
    if (above) c.clearRect(0, 0, W, H);
    else if (still) c.drawImage(still, 0, 0, W, H);
    else passing(c, cam);
    if (f.phase === "cup") {
      drawCup(f);
      if (f.others) drawBeside(f.others, 1);
      return;
    }
    if (above && f.theirs) return drawOthers(f); // the rest is in the 3D view
    if (!look.major && f.phase !== "rest") gimmeRing(zoom);
    if (f.phase === "aim" && f.grid && net) drawNet(f.beat);
    if (f.phase === "aim" && f.lesson) drawLesson(f.lesson);
    if (f.phase === "aim" && f.peek) line(f.peek, PINK, 5, zoom);
    if (f.right) line(f.right, PINK, 4, zoom, [3, 8]);
    if (f.trail) drawTrail(f.trail, zoom, f.upTo);
    if (f.phase === "aim" && f.aim) drawAim(f.aim, f.at, cup);
    if (above) return cutOut(f.at, cup);
    drawFlag(cup[0], cup[1], cam.k / cup[2], zoom > 1.25);
    if (f.others) drawBeside(f.others, zoom);
    if (!f.holed) drawBall(f, zoom);
    if (f.theirs) drawOthers(f);
  }

  return {
    wipe,
    /** On: the 3D view is behind this one from now. Off: this is the whole picture again. */
    over(on) {
      above = on;
      if (!on && look) rebuild();
    },
    beside,
    get cam() { return cam; },
    get height() { return H; },
    get names() { return names; },
    /** Where points of the ground are in the last picture, px from its top left corner. `through` is the camera of a 3D view. */
    where(points, through = null) {
      if (through) return points.map((p) => onGround({ ...through, ground: look.hole, W, H }, ...p, 0, 0.1).slice(0, 2));
      return points.map((p) => { const [x, y] = onGround(cam, ...p, 0, 0.1); return [(x * lens.a + lens.e) / dpr, (y * lens.d + lens.f) / dpr]; });
    },
    /** { hole, ball, cup, major, plain, tint, heat, unit, night, rules, toward }. `unit` is "cups" or "inches", `rules` the row of greens.js for this hole, `night` the look of the 3D view on the famous 9th. `toward` cuts to the cup, looking that way. `heat` is how hot the ball is, as heat.js has it, and may be left out. */
    show(next) {
      look = next;
      measure();
      rebuild();
    },
    /** True when the size changed. Then the picture is gone, and the caller draws. */
    resize() {
      if (!look || !measure()) return false;
      rebuild();
      return true;
    },
    stand,
    draw,
  };
}
