// The balls of a match where they lie once everyone has putted, each with its name beside it. A ball that went in is a ring around the hole.
// scene.js calls it with its own camera. Names stay clear of each other and of the edges.
const DARK = "#073a28", HIGH = 24, GAP = 4, RING = 6; // the ring around a big call is 9 px wide, and room-for.js keeps 4 by itself

/** Where the names go: one box [x, y, w, h] for each of `spots` ({ x, y, r, wide }), beside its ball on the side with room, moved up or down off the boxes before it. */
export function labels(spots, W, H) {
  const placed = [], hold = (v, size, all) => Math.max(GAP, Math.min(all - size - GAP, v));
  for (const { x, y, r, wide } of spots) {
    const sides = x > W / 2 ? [x - r - 7 - wide, x + r + 7] : [x + r + 7, x - r - 7 - wide];
    let best = null;
    for (const [side, left] of sides.entries()) for (let n = 0; n < 2 * spots.length + 1; n++) {
      const step = Math.ceil(n / 2) * (n % 2 ? 1 : -1), box = [hold(left, wide, W), hold(y - HIGH / 2 + step * (HIGH + 2), HIGH, H), wide, HIGH];
      const hits = (b) => box[0] < b[0] + b[2] + 2 && b[0] < box[0] + box[2] + 2 && box[1] < b[1] + b[3] + 1 && b[1] < box[1] + box[3] + 1;
      const covers = spots.some((s) => hits([s.x - s.r, s.y - s.r, 2 * s.r, 2 * s.r])), cost = 1000 * placed.filter(hits).length + (covers ? 200 : 0) + 10 * Math.abs(step) + 5 * side;
      if (!best || cost < best.cost) best = { box, cost };
    }
    placed.push(best.box);
  }
  return placed;
}

/** `list` holds { at, holed, name, ball, ink, won }, and whoever won the hole gets a place for their name first. Gives what a word over the green must know: a box
 *  { at: [left, top, right, bottom], won } for each name and for the ball of each winner. `where` puts a point of the ground on the screen as [x, y, depth], or null. `size` gives a ball's radius at a depth, px. */
export function drawBalls(c, list, { where, size, cup, W, H }) {
  c.font = '600 15px "Libre Franklin", sans-serif';
  const spots = list.map((b) => {
    const s = where(b.holed ? cup : b.at);
    if (!s) return null;
    const r = b.holed ? 11 : Math.max(6, size(s[2])), words = b.holed ? `${b.name}: in` : b.name;
    return { ...b, x: s[0], y: s[1] - (b.holed ? 0 : r * 0.7), r, words, wide: c.measureText(words).width + 16 };
  }).filter(Boolean);
  const boxes = [], disc = (x, y, r, color) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  let ring = 0;
  for (const s of spots) {
    if (!s.holed) {
      disc(s.x, s.y, s.r + 1.5, DARK);
      disc(s.x, s.y, s.r, s.ball);
      continue;
    }
    s.r += 5 * ring++; // one ring around the next
    for (const [color, width] of [[DARK, 6], [s.ball, 3]]) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.arc(s.x, s.y, s.r, 0, 7);
      c.stroke();
    }
  }
  c.textBaseline = "middle";
  const order = [...spots].sort((a, b) => Boolean(b.won) - Boolean(a.won));
  labels(order, W, H).forEach(([x, y, w, h], i) => {
    const { won, ball, ink, words, x: bx, y: by, r } = order[i];
    boxes.push({ at: [x - RING, y - RING, x + w + RING, y + h + RING], won: Boolean(won) });
    if (won) boxes.push({ at: [bx - r - RING, by - r - RING, bx + r + RING, by + r + RING], won });
    c.fillStyle = DARK;
    c.fillRect(x - 1.5, y - 1.5, w + 3, h + 3);
    c.fillStyle = ball;
    c.fillRect(x, y, w, h);
    c.fillStyle = ink;
    c.fillText(words, x + 8, y + h / 2 + 1);
  });
  return boxes;
}
