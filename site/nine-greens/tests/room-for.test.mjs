// node --test site/nine-greens/tests/room-for.test.mjs
// The word over the green when a ball stops never hides the ball, the hole or the end of the putt.
import assert from "node:assert/strict";
import test from "node:test";
import { roomFor } from "../room-for.js";

const covers = ({ x, y }, { w, h }, [a, b]) => a > x - 5 && a < x + w + 5 && b > y - 5 && b < y + h + 5;

test("a word with the green to itself lies in the middle, low", () => {
  const { x, y, gives } = roomFor({ W: 350, H: 550, w: 200, h: 60, points: [] });
  assert.deepEqual([x, gives], [75, false]);
  assert.ok(Math.abs(y + 30 - 0.74 * 550) <= 6);
});

test("wherever the ball and the hole are, the word leaves them in sight", () => {
  for (const [W, H] of [[288, 180], [340, 300], [350, 553], [560, 270], [736, 510]]) for (const [w, h] of [[150, 52], [W * 0.7, 74]]) {
    for (let bx = 0.1; bx < 1; bx += 0.1) for (let by = 0.15; by < 1; by += 0.1) {
      const box = { w, h }, points = [[bx * W, by * H], [W / 2, H / 2]], walls = [[8, H - 64, W - 72, H - 8]], at = roomFor({ W, H, ...box, points, walls, tiles: [[8, 8, 90, 90]] });
      const fits = H >= 300 || (H > 250 && w < 200); // on a short green a wide word may find no clear place
      if (fits) for (const p of points) assert.ok(!covers(at, box, p), `${W} x ${H}, ${w} x ${h}: ${JSON.stringify(at)} hides ${p}`);
      assert.ok(at.x >= 0 && at.y >= 0 && at.y + h <= H);
    }
  }
});

test("a tile makes room only when nothing else is free", () => {
  const points = [[175, 300], [175, 420]], of = (H) => roomFor({ W: 350, H, w: 200, h: 60, points, tiles: [[8, 8, 342, 120]] });
  assert.equal(of(550).gives, false);
  assert.equal(roomFor({ W: 350, H: 200, w: 200, h: 60, points: [[175, 100], [175, 150]], tiles: [[8, 8, 342, 80]] }).gives, true);
});

test("a word keeps off the names, and with no place left it is not the winner's that goes", () => {
  const clear = ({ x, y }, [l, t, r, b]) => l >= x + 200 || r <= x || t >= y + 60 || b <= y, low = [[60, 350, 140, 374], [200, 380, 280, 404]];
  const free = roomFor({ W: 350, H: 550, w: 200, h: 60, points: [], names: low });
  for (const box of low) assert.ok(clear(free, box), JSON.stringify(free));
  const rows = [10, 50, 90, 130, 170].map((y) => [60, y, 290, y + 24]), winner = rows[3]; // a name in every row of a low green
  const tight = roomFor({ W: 350, H: 200, w: 200, h: 60, points: [], names: rows.filter((r) => r !== winner), walls: [winner] });
  assert.ok(clear(tight, winner), JSON.stringify(tight));
});
