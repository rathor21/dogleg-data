// The 3D view: the green as a surface, one pass a frame, seen from where the player aims and then from behind the ball.
// front.js loads it and decides when it shows. scene.js draws the arrows, the aim line and the numbers over it.
import { DT, FT, RH, slope } from "../greens.js";
import { STEEPER, behindBall, clamp, smooth } from "../camera.js";
import { aimAt, copyCam, follow, freshCam, glide, planGlide, planRoll, poleGap } from "./camera.js";
import { createKit, openContext } from "./context.js";
import { FLOATS, MASK, farMask, landMesh, levelsOf, nearMask, surfaceOf, surveyMesh } from "./ground.js";
import { FLOATS as LINE_FLOATS, circle, createRibbon } from "./lines.js";
import { LEVELS } from "./quality.js";
import * as S from "./shaders.js";

const BALL = 0.0213, LEAST_BALL = 4, LEAST_CUP = 3, POLE_M = 2.1, CLOTH_M = 0.55; // meters and pixels, as the 2D view has them
const MOST_TREES = 700, BLADES = 11000, GRASS = 512, SKIN = 128;
const BLUR = 1.15; // radians in a frame: the skin of the ball is a blur from here on
const DEEP = 0.112, LANDS = 0.55; // meters to the bed of the cup, and when in the fall the ball gets there

const rgb = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2);
const unit = (v) => v.map((x) => x / Math.hypot(...v));

// The two looks of one shader. Light and sky are squared colors. `haze` ends in how thick the air is.
const SUN = unit([0.75, -0.66, 0.92]); // from the southeast, as in the 2D picture
const DAY = { night: 0, key: [0.80, 0.765, 0.655], amb: [0.235, 0.275, 0.30], haze: [0.62, 0.80, 0.90, 5e-6], zen: [0.10, 0.36, 0.70], edges: 0.14, slope: 0.66 };
const NIGHT = { night: 1, key: [0.98, 0.93, 0.76], amb: [0.035, 0.085, 0.075], haze: [0.012, 0.036, 0.034, 9e-5], zen: [0.002, 0.009, 0.014], edges: 0.45, slope: 0.6 };
const WHITE = [1, 1, 1, 0.95], PINK = [...[0xf6, 0xb3, 0xc6].map((v) => v / 255), 0.95], RING = [1, 1, 1, 0.85];

/** `canvas` has never been drawn on. `anyKind` takes a software renderer. Throws without 3D. `warm()` gives the work before the first picture in slices. */
export function createDeep({ canvas, anyKind, level: first }) {
  const gl = openContext(canvas, anyKind);
  if (!gl) throw new Error("no WebGL2");
  const kit = createKit(gl), { spent } = kit;
  let level = first, W = 0, H = 0, ratio = 1;
  let ready = false, look = null, home = null, dirty = true; // what is on screen, and the camera of the aiming view
  let surface = null; // the height of the ground of this hole, as drawn
  let plan = null, planned = null, back = null, began = 0; // the camera of the putt under way, and of the way back
  const cam = freshCam(), was = new Float64Array(3), rot = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  let frame = null, stood = null, wave = 0, spin = 0, act = null; // act: a finish/ show
  const numbers = new Float32Array(S.FRAME.length * 4), slot = Object.fromEntries(S.FRAME.map((name, i) => [name, numbers.subarray(i * 4, i * 4 + 4)]));
  const programs = {}, shapes = {}, buffers = {}, textures = {}, ribbons = { trail: createRibbon(), right: createRibbon(), ring: createRibbon() }, laid = { trail: null, right: null, ring: null };
  const ground = { hole: null, box: { near: null, far: null }, reach: {}, counts: { survey: 0, land: 0 }, trees: 0, planted: false, low: 0, rise: 1, line: null };

  const flag = { tall: POLE_M, wide: CLOTH_M }, spot = { z: 0, gx: 0, gy: 0, slope: 0 }, tint = { ball: null, flag: null };

  // ---------------------------------------------------------------- the work before the first picture

  /** Each step fits between two frames. */
  function* warm() {
    const list = { ground: [S.GROUND_V, S.GROUND_F], sky: [S.SKY_V, S.SKY_F], tree: [S.TREE_V, S.TREE_F], cup: [S.CUP_V, S.CUP_F], ball: [S.BALL_V, S.BALL_F], flag: [S.FLAG_V, S.FLAG_F], line: [S.LINE_V, S.LINE_F], patch: S.PATCH, blade: S.BLADE, skin: S.SKIN, trees: S.TREES };
    for (const [name, text] of Object.entries(list)) {
      programs[name] = kit.program(text);
      yield;
    }
    for (const p of Object.values(programs)) {
      while (!p.ready()) yield "wait";
      p.finish();
      yield;
    }
    makeShapes();
    yield;
    textures.grass = kit.texture(GRASS, GRASS, { repeat: true, crisp: 4 });
    kit.bake(textures.grass, bakeGrass);
    yield;
    textures.skin = kit.texture(SKIN, SKIN);
    kit.bake(textures.skin, () => fill(programs.skin));
    yield;
    textures.trees = kit.texture(768, 256);
    kit.bake(textures.trees, () => fill(programs.trees));
    textures.near = kit.texture(MASK, MASK);
    textures.far = kit.texture(MASK, MASK);
    yield;
    yield* survey(look.hole);
    ready = true;
    show(look);
  }

  function fill({ p }) {
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(p);
    gl.bindVertexArray(shapes.none);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function bakeGrass() {
    fill(programs.patch);
    const { p, at } = programs.blade;
    gl.useProgram(p);
    gl.colorMask(true, true, true, false); // the soft patches stay in the last color
    gl.uniform1f(at.uCount, BLADES);
    for (const x of [0, -1]) for (const y of [0, -1]) {
      gl.uniform2f(at.uShift, x, y);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 8, BLADES);
    }
  }

  function makeShapes() {
    const { ARRAY_BUFFER: A, ELEMENT_ARRAY_BUFFER: E, FLOAT, SHORT, UNIFORM_BUFFER } = gl, size = FLOATS * 4;
    buffers.frame = kit.buffer(UNIFORM_BUFFER, numbers.byteLength);
    gl.bindBufferBase(UNIFORM_BUFFER, 0, buffers.frame.b);
    for (const name of ["survey", "land"]) {
      buffers[name] = kit.buffer(A);
      buffers[`${name}Index`] = kit.buffer(E);
      shapes[name] = kit.shape(buffers[name], size, [[0, 3, FLOAT, false, 0], [1, 2, SHORT, true, 12]], buffers[`${name}Index`]);
    }
    buffers.trees = kit.buffer(A, MOST_TREES * 20);
    shapes.trees = kit.shape(buffers.trees, 20, [[0, 4, FLOAT, false, 0], [1, 1, FLOAT, false, 16]], null, 1);
    for (const name of Object.keys(ribbons)) {
      buffers[name] = kit.buffer(A, ribbons[name].data.byteLength);
      shapes[name] = kit.shape(buffers[name], LINE_FLOATS * 4, [[0, 4, FLOAT, false, 0], [1, 3, FLOAT, false, 16]]);
    }
    const cloth = [];
    const quad = (x0, x1, y0, y1, k) => cloth.push(x0, y0, k, x1, y0, k, x0, y1, k, x1, y0, k, x1, y1, k, x0, y1, k);
    quad(-1, 1, 0, 1, 0);
    for (let i = 0; i < 12; i++) quad(i / 12, (i + 1) / 12, 0, 1, 1);
    buffers.flag = kit.buffer(A);
    buffers.flag.fill(new Float32Array(cloth));
    shapes.flag = kit.shape(buffers.flag, 12, [[0, 3, FLOAT, false, 0]]);
    shapes.flagCount = cloth.length / 3;
    shapes.none = gl.createVertexArray();
  }

  /** The ground of a hole, on the GPU. Every hole uses the same buffers, so a round adds nothing to the memory. */
  function* survey(hole) {
    if (ground.hole === hole.z_mm) return;
    const near = surveyMesh(hole), land = landMesh(hole);
    for (const [name, mesh] of [["survey", near], ["land", land]]) {
      gl.bindVertexArray(null);
      buffers[name].fill(mesh.points);
      buffers[`${name}Index`].fill(mesh.index);
      ground.counts[name] = mesh.index.length;
    }
    yield;
    for (const [name, mask] of [["near", nearMask], ["far", farMask]]) {
      const { box, reach, data } = mask(hole);
      textures[name].fill(data);
      ground.box[name] = [box[0], box[1], 1 / (box[2] - box[0]), 1 / (box[3] - box[1])];
      ground.reach[name] = reach;
      yield;
    }
    Object.assign(ground, levelsOf(hole), { hole: hole.z_mm, line: null });
    surface = surfaceOf(hole);
  }

  /** Far to near, so each tree covers the ones behind it. */
  function plantTrees({ hole }, eye) {
    const data = new Float32Array(MOST_TREES * 5);
    const away = (t) => Math.hypot(t.x - eye[0], t.y - eye[1]), all = [...hole.trees].sort((a, b) => away(a) - away(b)).slice(0, MOST_TREES).reverse();
    all.forEach((t, k) => data.set([t.x, t.y, surface(t.x, t.y), t.tall, t.shade + (Math.abs(t.x * 7.3 + t.y * 3.1) % 1) * 0.99], k * 5));
    ground.trees = all.length;
    ground.planted = true;
    buffers.trees.patch(data, all.length * 5);
  }

  // ---------------------------------------------------------------- what is on screen

  /** The size on the page, in CSS pixels. True when it changed. */
  function size(w, h) {
    const r = Math.min(LEVELS[level].dpr, globalThis.devicePixelRatio || 1);
    if (w === W && h === H && r === ratio && canvas.width > 1) return false;
    [W, H, ratio] = [w, h, r];
    canvas.width = Math.round(w * r);
    canvas.height = Math.round(h * r);
    dirty = true;
    return true;
  }

  function show(next) {
    const is = (a, b) => a[0] === b[0] && a[1] === b[1], same = look?.hole.z_mm === next.hole.z_mm && ground.hole === next.hole.z_mm, rolled = same && planned && frame.phase === "rest" && is(next.cup, look.cup); // a putt is over
    look = next;
    act = null;
    if (!ready) return;
    if (!same) for (const _ of survey(next.hole));
    home = behindBall(next.hole, next.ball, next.cup, W, H);
    sizeFlag();
    ground.line ??= [...next.ball, home.ux, home.uy]; // the mowing keeps its lines for the whole hole
    if (!same || !ground.planted) plantTrees(next, home.eye);
    if (!same) laid.trail = laid.right = laid.ring = null;
    layRing();
    plan = null;
    back = rolled ? planGlide({ ground: surface, ball: next.ball, from: cam, to: home }) : null;
    began = null;
    setMood();
    if (!back) snapHome();
    spin = 0;
    dirty = true;
  }

  /** The flag has the size on screen that the 2D view gives it from the aiming spot, and keeps it on the way. */
  function sizeFlag() {
    const { eye, f, u, k } = home, foot = [look.cup[0] - eye[0], look.cup[1] - eye[1], surface(...look.cup) - eye[2]], along = (v) => v[0] * foot[0] + v[1] * foot[1] + v[2] * foot[2];
    const q = along(f), tall = Math.max(30, POLE_M * k / q) / k, wide = Math.max(16, CLOTH_M * k / q) / k; // of the picture, at one meter
    flag.tall = tall * q / (u[2] - (tall + along(u) / q) * f[2]);
    flag.wide = wide * (q + flag.tall * f[2]);
  }

  /** The view has a new size. A putt under way goes on from where it is. */
  function refit() {
    if (!home) return;
    home = behindBall(look.hole, look.ball, look.cup, W, H);
    sizeFlag();
    const path = plan && planned;
    if (path && frame) {
      startRoll(path, frame.falls);
      follow(plan, frame.step ?? path.length - 1, frame.drop ?? 0, cam);
    } else snapHome();
    dirty = true;
  }
  function snapHome() {
    back = null;
    wave = 0;
    dirty = true;
    copyCam(cam, home);
  }
  function startRoll(path, falls) {
    plan = planRoll({ ground: surface, cup: look.cup, path, holed: falls, from: home });
    planned = path;
    back = null;
    lay("trail", path);
  }

  function layRing() {
    const r = look.rules.gimmeFt * FT, key = `${look.cup},${r}`;
    if (laid.ring === key || !r) return;
    lay("ring", circle(look.cup, r), key);
  }
  function lay(name, points, key = points) {
    if (laid[name] === key || points.length < 2) return;
    laid[name] = key;
    ribbons[name].lay(surface, points);
    buffers[name].patch(ribbons[name].data, ribbons[name].count * LINE_FLOATS);
  }

  const settled = () => !back && !act;
  function snap() {
    play(null);
    if (back) snapHome();
  }
  /** Gives a show the frames, or takes them back with the light as it was. */
  function play(next) {
    if (act === next) return;
    act = next;
    dirty = true;
    setMood();
  }

  /** Moves the camera to what is happening. Draws when the picture has changed. `now` is the time of the frame, ms. */
  function draw(f, now) {
    const rolls = f.phase === "roll" || f.phase === "cup";
    if (rolls && planned !== f.trail) startRoll(f.trail, f.falls);
    if (f.phase !== frame?.phase || rolls || f.at !== frame.at) dirty = true;
    frame = f;
    if (rolls && plan) {
      follow(plan, f.step, f.phase === "cup" ? f.drop ?? 0 : 0, cam);
      wave = f.step * DT * 6;
    } else if (f.walk) {
      back = null;
      dirty ||= f.walk !== stood;
      copyCam(cam, stood = f.walk);
    } else if (f.phase === "rest") {
      if (f.trail) lay("trail", f.trail);
      if (f.right) lay("right", f.right);
      if (!plan && !back) copyCam(cam, home); // a still view stays where it is
    }
    if (back) {
      began ??= now;
      const t = clamp((now - began) / back.ms);
      glide(back, t, cam);
      wave += (Math.ceil(wave / (2 * Math.PI)) * 2 * Math.PI - wave) * t;
      if (t >= 1) snap();
      dirty = true;
    }
    if (act && !act.step(now, cam)) play(null);
    if (dirty || act) render();
  }

  // ---------------------------------------------------------------- one frame

  const depth = (x, y, z) => Math.max(0.05, (x - cam.eye[0]) * cam.f[0] + (y - cam.eye[1]) * cam.f[1] + (z - cam.eye[2]) * cam.f[2]);
  const four = (name, a, b, c, d) => {
    const s = slot[name];
    s[0] = a; s[1] = b; s[2] = c; s[3] = d;
  };
  /** What holds for the whole putt. */
  function setMood() {
    const { cup, ball, major, plain, night } = look, mood = night ? NIGHT : DAY, [gx, gy] = slope(look.hole, ...cup);
    spot.z = surface(...cup);
    spot.gx = gx * STEEPER;
    spot.gy = gy * STEEPER;
    spot.slope = plain || major ? 0 : mood.slope;
    four("sun", ...SUN, mood.night);
    four("line", ...ground.line);
    four("rel", major ? 7 : 4.5, ground.low * STEEPER, 1 / (ground.rise * STEEPER), mood.edges);
    four("key", ...mood.key, 0);
    four("amb", ...mood.amb, 0);
    four("haze", ...mood.haze);
    four("zen", ...mood.zen, ratio);
    four("pool", (ball[0] + cup[0]) / 2, (ball[1] + cup[1]) / 2, 9 + home.L * 0.5, 0);
    [tint.ball, tint.flag] = [rgb(look.tint.ball), rgb(look.tint.flag)];
  }

  /** Where the ball is and how big: its real size up close, twice that from the aiming view, as in 2D. */
  function placeBall(cz) {
    const { cup } = look, [x, y] = frame.at, z = surface(x, y), fall = frame.phase === "cup" ? frame.drop ?? 0 : 0;
    if (frame.holed) return false;
    if (frame.phase === "cup") {
      const from = planned[planned.length - 2], wx = cup[0] - from[0], wy = cup[1] - from[1];
      const on = clamp(fall / 0.4), off = clamp((fall - 0.4) / 0.6), m = Math.hypot(wx, wy) || 1, over = (RH - BALL) * 0.8;
      const s = (m + over) * on - over * 0.7 * smooth(off), t = fall / LANDS, b = clamp((fall - LANDS) / (1 - LANDS)); // to the far wall, and back
      const down = t < 1 ? DEEP * t * t : DEEP - 0.016 * 4 * b * (1 - b);
      four("ball", from[0] + wx / m * s, from[1] + wy / m * s, cz + BALL - down, BALL);
    } else {
      const q = depth(x, y, z), r = Math.max(BALL * clamp(1 + (q - 1.3) / 2.4, 1, 2), LEAST_BALL * q / cam.k);
      four("ball", x, y, z + r, r);
    }
    return true;
  }

  /** Turns the ball by as much as it has rolled. */
  function rollBall() {
    const { ball } = slot, dx = ball[0] - was[0], dy = ball[1] - was[1], way = Math.hypot(dx, dy), a = way / BALL;
    was[0] = ball[0];
    was[1] = ball[1];
    if (way > 1 || way < 1e-6) return (spin = way > 1 ? 0 : spin * 0.8);
    if (a > BLUR) return (spin = a);
    const x = -dy / way, y = dx / way, c = Math.cos(a), s = Math.sin(a), t = 1 - c; // around the level line across its way
    for (let k = 0; k < 9; k += 3) {
      const p = rot[k], q = rot[k + 1], r = rot[k + 2];
      rot[k] = p * (t * x * x + c) + q * t * x * y + r * s * y;
      rot[k + 1] = p * t * x * y + q * (t * y * y + c) - r * s * x;
      rot[k + 2] = -p * s * y + q * s * x + r * c;
    }
    return (spin = a);
  }

  function render() {
    if (!ready || gl.isContextLost()) return;
    dirty = false;
    const { cup, major } = look, { blades, shadows } = LEVELS[level], q = depth(cup[0], cup[1], spot.z), hasBall = placeBall(spot.z), falls = frame.phase === "cup";
    if (!hasBall) four("ball", 0, 0, -99, 0.01);
    else rollBall();
    const gap = poleGap(cam, cup), shown = smooth((gap - 0.65) / 0.7);
    four("eye", cam.eye[0], cam.eye[1], cam.eye[2], cam.k);
    four("fwd", cam.f[0], cam.f[1], cam.f[2], W);
    four("rgt", cam.r[0], cam.r[1], cam.r[2], H);
    four("upw", cam.u[0], cam.u[1], cam.u[2], 0);
    four("cup", cup[0], cup[1], spot.z, Math.max(RH, LEAST_CUP * q / cam.k));
    four("opt", blades, shadows, spot.slope, major ? 0 : 1);
    four("wind", home.r[0], home.r[1], 0, shown);
    slot.zen[3] = ratio;
    slot.pool[3] = wave;

    spent.draws = spent.triangles = 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.bindBuffer(gl.UNIFORM_BUFFER, buffers.frame.b);
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, numbers);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    use("ground", act?.ground);
    bind(1, textures.grass);
    piece("survey", "near", 0);
    piece("land", "far", 1);
    gl.depthMask(false);
    use("sky");
    bind(0, textures.grass);
    paint(shapes.none, gl.TRIANGLES, 3);
    gl.enable(gl.BLEND);
    if (ground.trees) {
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      use("tree");
      bind(0, textures.trees);
      paint(shapes.trees, gl.TRIANGLE_STRIP, 4, ground.trees);
    }
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    if (frame.phase !== "aim" && frame.phase !== "rest" && !major && ribbons.ring.count) ink("ring", RING, 0.006, 0.8, 0.17);
    if (frame.right) ink("right", PINK, 0.008, 2, 0.12);
    if (frame.trail) ink("trail", WHITE, 0.009, 2, 0, frame.phase === "rest" ? Infinity : trailed());
    const at = use("cup");
    gl.uniform2f(at.uTilt, spot.gx, spot.gy);
    gl.uniform1f(at.uIn, falls ? 1 : 0);
    paint(shapes.none, gl.TRIANGLE_STRIP, 4);
    if (falls) gl.disable(gl.DEPTH_TEST); // the ground has no hole in it: the patch only looks like one
    const { ball } = slot, behind = hasBall && !falls && depth(ball[0], ball[1], ball[2]) > q;
    if (behind) drawBall(0);
    if (shown > 0.01) drawFlag(q);
    if (hasBall && !behind) drawBall(falls ? 1 : 0);
    if (frame.others?.length) drawOthers();
    act?.paint?.(paint, shapes.none);
    gl.bindVertexArray(null);
  }

  let along = 0;
  /** Meters of the trail that show: up to the ball. */
  function trailed() {
    const { trail, step } = frame, n = trail.length - 1, i = Math.min(n - 1, Math.floor(step));
    if (trail !== trailed.of || i < trailed.at) [trailed.of, trailed.at, along] = [trail, 0, 0];
    for (; trailed.at < i; trailed.at++) along += Math.hypot(trail[trailed.at + 1][0] - trail[trailed.at][0], trail[trailed.at + 1][1] - trail[trailed.at][1]);
    return along;
  }

  function drawFlag(q) {
    const at = use("flag"), c = tint.flag;
    gl.uniform3f(at.uSize, flag.tall, flag.wide, Math.max(0.0095, q / cam.k));
    gl.uniform3f(at.uTint, c[0], c[1], c[2]);
    paint(shapes.flag, gl.TRIANGLES, shapes.flagCount);
  }
  /** The other balls of a match: the one shape again, with its place in the block of numbers written over. None throws a shadow. */
  function drawOthers() {
    gl.enable(gl.DEPTH_TEST);
    for (const { at: [x, y], ball } of frame.others) {
      const z = surface(x, y), away = depth(x, y, z), r = Math.max(BALL * clamp(1 + (away - 1.3) / 2.4, 1, 2), LEAST_BALL * away / cam.k);
      four("ball", x, y, z + r, r);
      gl.bufferSubData(gl.UNIFORM_BUFFER, 0, numbers);
      drawBall(0, rgb(ball));
    }
  }
  function drawBall(inside, c = tint.ball) {
    const at = use("ball"), deep = inside ? clamp((spot.z - slot.ball[2]) / 0.1) : 0;
    bind(0, textures.skin);
    gl.uniformMatrix3fv(at.uRot, false, rot);
    gl.uniform3f(at.uTint, c[0] * 0.96, c[1] * 0.96, c[2] * 0.95);
    gl.uniform3f(at.uIn, clamp((BLUR - spin) / 0.75), inside, 1 - deep * 0.3);
    paint(shapes.none, gl.TRIANGLE_STRIP, 4);
  }

  let on = null;
  function use(name, other) {
    on = other ?? programs[name];
    gl.useProgram(on.p);
    return on.at;
  }
  function bind(unit_, { t }) {
    gl.activeTexture(gl.TEXTURE0 + unit_);
    gl.bindTexture(gl.TEXTURE_2D, t);
  }
  function piece(name, mask, far) {
    const { at } = on, box = ground.box[mask];
    bind(0, textures[mask]);
    gl.uniform1i(at.uMask, 0);
    gl.uniform1i(at.uGrass, 1);
    gl.uniform4f(at.uBox, box[0], box[1], box[2], box[3]);
    gl.uniform2f(at.uReach, ground.reach[mask], far);
    gl.bindVertexArray(shapes[name]);
    gl.drawElements(gl.TRIANGLES, ground.counts[name], gl.UNSIGNED_SHORT, 0);
    spent.draws++;
    spent.triangles += ground.counts[name] / 3;
  }
  function paint(shape, kind, count, times = 1) {
    gl.bindVertexArray(shape);
    if (times > 1) gl.drawArraysInstanced(kind, 0, count, times);
    else gl.drawArrays(kind, 0, count);
    spent.draws++;
    spent.triangles += (kind === gl.TRIANGLES ? count / 3 : count - 2) * times;
  }
  function ink(name, color, half, least, dash, end = Infinity) {
    const at = use("line");
    gl.uniform4f(at.uInk, color[0], color[1], color[2], color[3]);
    gl.uniform4f(at.uWide, half, least, dash, Math.min(end, 1e6));
    paint(shapes[name], gl.TRIANGLE_STRIP, ribbons[name].count);
  }

  /** The dearest frame there is, low over the grass with every part in it, timed to its end. */
  function trial() {
    const keep = frame, still = copyCam(freshCam(), cam), { ball, cup } = look, dx = home.ux, dy = home.uy, z = surface(...ball), one = new Uint8Array(4), t = performance.now();
    const eye = [ball[0] - dx * 1.05, ball[1] - dy * 1.05];
    aimAt(cam, eye[0], eye[1], Math.max(z, surface(...eye)) + 0.46, ball[0] + dx, ball[1] + dy, z, home.k);
    lay("trail", [ball, cup]);
    lay("right", [ball, cup]);
    frame = { phase: "roll", at: ball, trail: [ball, cup], right: [ball, cup], step: 0.5 };
    render();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);
    const ms = performance.now() - t;
    frame = keep;
    copyCam(cam, still);
    dirty = true;
    return ms;
  }

  return {
    warm, trial, size, refit, show, draw, settled, snap, play, kit, slot,
    get level() { return level; },
    set level(n) {
      if (n === level) return;
      level = n;
      size(W, H);
      dirty = true;
    },
    get counts() { return spent; },
    get cam() { return cam; },
    /** The next draw() paints, whether or not anything moved. */
    stale() { dirty = true; },
    end() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}
