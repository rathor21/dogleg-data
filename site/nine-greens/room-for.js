// Where a word can lie on the green without hiding what just happened. No page access.

const CLEAR = 12; // px between the word and a point it must leave in sight
const ROW = 6, SIDES = 4; // px from one row tried to the next, and places across
const EDGE = 6, GIVE = 1e3, HIDE = 1e6; // the least to the edge of the green, the price of a tile that can make room, and of a point or a name covered

const over = (x, y, w, h, [l, t, r, b], by) => x < r + by && l < x + w + by && y < b + by && t < y + h + by;

/**
 * The place for a word of `w` by `h` on a green of `W` by `H`, px from its top left corner: { x, y, gives }.
 * points: what must stay in sight, [x, y] each. names: boxes that must stay in sight, [left, top, right, bottom]. walls: boxes nothing may touch, worth a hundred of either. tiles: boxes that can make room, and `gives` is true
 * when the word lies on one. want: how far down its middle would like to be, of the height. With no clear place it takes the one that hides the fewest.
 */
export function roomFor({ W, H, w, h, points, names = [], walls = [], tiles = [], want = 0.74 }) {
  const most = Math.max(EDGE, W - w - EDGE), low = Math.max(EDGE, H - h - EDGE), mid = Math.max(EDGE, (W - w) / 2), goal = want * H - h / 2;
  const across = [mid, ...Array.from({ length: SIDES }, (_, i) => EDGE + (most - EDGE) * i / (SIDES - 1))];
  let best = null;
  for (let y = EDGE; y <= low; y += ROW) for (const x of across) {
    const hidden = points.filter(([a, b]) => over(x, y, w, h, [a, b, a, b], CLEAR)).length + names.filter((box) => over(x, y, w, h, box, 4)).length + walls.filter((box) => over(x, y, w, h, box, 4)).length * 100;
    const gives = tiles.some((box) => over(x, y, w, h, box, 4)), cost = HIDE * hidden + (gives ? GIVE : 0) + Math.abs(y - goal) + 1.5 * Math.abs(x - mid);
    if (!best || cost < best.cost) best = { x: Math.round(x), y: Math.round(y), gives, cost };
  }
  return { x: best.x, y: best.y, gives: best.gives };
}
