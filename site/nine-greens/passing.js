// The ground of the 2D view while the player walks to the hole: a new picture for each frame.
// What a square looks like and which one lies behind which hold for the whole walk, so they are worked out once. A frame puts the corners
// on the screen and fills the pixels itself. The browser takes several times as long to fill the same squares one path at a time.
import { STEEPER } from "./camera.js";
import { height } from "./greens.js";
import { TREES, backdrop, colors, contours, edge, levelLines, packed, pieces } from "./terrain.js";

const WIDE_M = 3; // squares this near to the line are cut in quarters: the eye passes close over them
const TREE_FROM = 12; // meters from the eye, as in the still picture
const MOST = 12; // corners of a piece
const hex = (c) => packed([1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), 0);
const TRUNK = hex("#4c3b2a"), LEAVES = TREES.map(hex);

/** Fills shapes into a picture of W by H pixels, one number each. Later shapes lie over earlier ones. */
export function createFiller(W, H) {
  const pixels = new Uint32Array(W * H), xs = new Float64Array(MOST), ys = new Float64Array(MOST);
  return {
    pixels, xs, ys,
    /** The convex shape in the first `n` of xs and ys: every pixel whose middle is in it. */
    shape(n, color) {
      let top = Infinity, low = -Infinity;
      for (let p = 0; p < n; p++) {
        if (ys[p] < top) top = ys[p];
        if (ys[p] > low) low = ys[p];
      }
      const last = Math.min(H - 1, Math.ceil(low - 0.5) - 1);
      for (let y = Math.max(0, Math.ceil(top - 0.5)); y <= last; y++) {
        const at = y + 0.5;
        let left = Infinity, right = -Infinity;
        for (let p = 0, o = n - 1; p < n; o = p++) {
          const a = ys[o], b = ys[p];
          if (a <= at === b <= at) continue;
          const x = xs[o] + (xs[p] - xs[o]) * (at - a) / (b - a);
          if (x < left) left = x;
          if (x > right) right = x;
        }
        const from = Math.max(0, Math.ceil(left - 0.5)), to = Math.min(W, Math.ceil(right - 0.5));
        if (from < to) pixels.fill(color, y * W + from, y * W + to);
      }
    },
    oval(cx, cy, rx, ry, color) {
      for (let y = Math.max(0, Math.ceil(cy - ry - 0.5)); y < Math.min(H, cy + ry - 0.5); y++) {
        const t = (y + 0.5 - cy) / ry, half = rx * Math.sqrt(Math.max(0, 1 - t * t)), from = Math.max(0, Math.ceil(cx - half - 0.5)), to = Math.min(W, Math.ceil(cx + half - 0.5));
        if (from < to) pixels.fill(color, y * W + from, y * W + to);
      }
    },
  };
}

/**
 * The ground for a walk straight along the line of `cam`. Returns draw(c, cam), which paints the picture of paintGround() without the
 * mowing stripes, in squares that are larger near the player.
 */
export function passingGround(hole, cam, { plain, bare }) {
  const { ux, uy, eye: [x0, y0] } = cam, W = Math.round(cam.W), H = Math.round(cam.H), { step, nx, ny, cover: { on } } = hole;
  const color = colors(hole, plain, bare, packed), things = [];
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const x = hole.x0 + (i + 0.5) * step - x0, y = hole.y0 + (j + 0.5) * step - y0, away = x * ux + y * uy;
    if (away > 0.3) things.push({ i, j, away, off: Math.abs(x * uy - y * ux) });
  }
  for (const tree of hole.trees) things.push({ tree, away: (tree.x - x0) * ux + (tree.y - y0) * uy });
  things.sort((a, b) => b.away - a.away); // along the line this order never changes

  const corners = [], first = [0], fills = [], trees = []; // where each piece starts among the corners, its color, and its tree if it is one
  const add = (spots, fill, tree) => {
    for (const [x, y] of spots) corners.push(x, y, height(hole, x, y) * STEEPER);
    first.push(corners.length / 3);
    fills.push(fill);
    trees.push(tree);
  };
  for (const it of things) {
    if (it.tree) {
      add([[it.tree.x, it.tree.y]], 0, it.tree);
      continue;
    }
    const here = on[it.j * (nx - 1) + it.i], parts = it.off < WIDE_M ? 2 : 1;
    if (!here || here[0].length > 1) for (const [piece, fill] of pieces(hole, color, it, -1, undefined, parts)) add(piece, fill, null);
    for (const [id, part] of here ?? []) for (const [piece, fill] of pieces(hole, color, it, id, part, parts)) add(piece, fill, null);
  }
  const at = Float64Array.from(corners), colorOf = Uint32Array.from(fills), from = Uint32Array.from(first), many = fills.length, lines = bare ? [] : [...levelLines(hole)];
  const filler = createFiller(W, H), { pixels, xs, ys } = filler, sheet = Object.assign(document.createElement("canvas"), { width: W, height: H }), ink = sheet.getContext("2d");
  const picture = new ImageData(new Uint8ClampedArray(pixels.buffer), W, H);

  function plant({ tall, shade }, x, y, k) { // as tree() in terrain.js
    const w = k * tall * 0.36, top = y - k * tall * 0.5, half = k * 0.18, foot = k * tall * 0.3;
    [xs[0], xs[1], xs[2], xs[3], ys[0], ys[1], ys[2], ys[3]] = [x - half, x + half, x + half, x - half, y - foot, y - foot, y, y];
    filler.shape(4, TRUNK);
    filler.oval(x, top, w, k * tall * 0.42, LEAVES[shade]);
  }

  return (c, { eye: [ex, ey, ez], f: [fx, fy, fz], r: [rx, ry], u: [vx, vy, vz], k, ...rest }) => {
    const now = { eye: [ex, ey, ez], f: [fx, fy, fz], r: [rx, ry, 0], u: [vx, vy, vz], k, ...rest }, cx = W / 2, cy = H * 0.52;
    pixels.fill(0);
    for (let n = 0; n < many; n++) {
      const a = from[n], count = from[n + 1] - a;
      let left = Infinity, right = -Infinity, high = Infinity, q = 0, m = 0;
      for (; m < count && m < MOST; m++) {
        const p = 3 * (a + m), dx = at[p] - ex, dy = at[p + 1] - ey, dz = at[p + 2] - ez;
        q = dx * fx + dy * fy + dz * fz;
        if (q < 0.25) break;
        const x = xs[m] = cx + k * (dx * rx + dy * ry) / q, y = ys[m] = cy - k * (dx * vx + dy * vy + dz * vz) / q;
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < high) high = y;
      }
      if (q < 0.25) continue;
      if (trees[n]) {
        if (q > TREE_FROM && left > -60 && right < W + 60) plant(trees[n], left, high, k / q);
      } else if (right > 0 && left < W && high < H) filler.shape(m, colorOf[n]);
    }
    backdrop(c, hole, now);
    ink.putImageData(picture, 0, 0);
    c.drawImage(sheet, 0, 0, now.W, now.H);
    edge(c, now, hole.outline, "#8fd3a0", 3);
    for (const s of hole.cover.layers) if (s.kind === "bunker") edge(c, now, s.outline, "#c9b78a", 1.5);
    if (!bare) contours(c, hole, now, lines);
  };
}
