// Where a word can lie on the green without hiding what just happened. No page access.

const CLEAR = 12; // px between the word and a point it must leave in sight
const ROW = 6, SIDES = 4; // px from one row tried to the next, and places across
const EDGE = 6, GIVE = 1e3, HIDE = 1e6; // the least to the edge of the green, the price of a tile that can make room, and of a point or a name covered

/** Whether the word at x, y comes within `by` px of a box, given by its top left and its bottom right corner. */
const covers = (x, y, w, h, from, to, by) => x < to[0] + by && from[0] < x + w + by && y < to[1] + by && from[1] < y + h + by;
const over = (x, y, w, h, box, by) => x < box[2] + by && box[0] < x + w + by && y < box[3] + by && box[1] < y + h + by;

/**
 * The place for a word of `w` by `h` on a green of `W` by `H`, px from its top left corner: { x, y, gives }.
 * points: what must stay in sight, [x, y] each. names: boxes that must stay in sight, [left, top, right, bottom]. walls: boxes nothing may touch, worth a hundred of either. tiles: boxes that can make room, and `gives` is true
 * when the word lies on one. want: how far down its middle would like to be, of the height. With no clear place it takes the one that hides the fewest.
 */
export function roomFor({ W, H, w, h, points, names = [], walls = [], tiles = [], want = 0.74 }) {
  const most = Math.max(EDGE, W - w - EDGE), low = Math.max(EDGE, H - h - EDGE), mid = Math.max(EDGE, (W - w) / 2), goal = want * H - h / 2;
  const across = [mid, ...Array.from({ length: SIDES }, (_, i) => EDGE + (most - EDGE) * i / (SIDES - 1))];
  const best = { x: mid, y: EDGE, gives: false, cost: Infinity };
  for (let y = EDGE; y <= low; y += ROW) for (const x of across) { // hundreds of places, so nothing new is made for one
    let hidden = 0, gives = false;
    for (let i = 0; i < points.length; i++) if (covers(x, y, w, h, points[i], points[i], CLEAR)) hidden++;
    for (let i = 0; i < names.length; i++) if (over(x, y, w, h, names[i], 4)) hidden++;
    for (let i = 0; i < walls.length; i++) if (over(x, y, w, h, walls[i], 4)) hidden += 100;
    for (let i = 0; i < tiles.length; i++) gives ||= over(x, y, w, h, tiles[i], 4);
    const cost = HIDE * hidden + (gives ? GIVE : 0) + Math.abs(y - goal) + 1.5 * Math.abs(x - mid);
    if (cost < best.cost) [best.x, best.y, best.gives, best.cost] = [Math.round(x), Math.round(y), gives, cost];
  }
  return { x: best.x, y: best.y, gives: best.gives };
}
