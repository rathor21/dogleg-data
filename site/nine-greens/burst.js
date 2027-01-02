// The burst over the green when a putt drops: squares of paper on one canvas, bigger for a better putt. It plays over the words and takes no taps.
export const BURST_MS = [0, 800, 1200, 1500, 1800]; // by tier, 1 for a short one-putt to 4 for a bomb
const MANY = [0, 22, 44, 70, 110], FAST = [0, 0.75, 0.95, 1.1, 1.25]; // pieces, and how hard they fly
const CUP = [0.5, 0.57], FALL = 1.5; // where the cup is on the view as a ball drops, and the pull down, in views a second a second
const PAPER = ["#fbfbf6", "#f6b3c6", "#c8141e", "#f3e7cd"]; // tile, azalea, red and sand, after the player's own flag
const SIDES = [[0.02, -1.15], [0.98, -1.99]]; // a bomb also goes off from both corners of the foot: where, and which way in radians

/** Plays over `box`. Returns what takes it away. No new objects while it runs. */
export function burst(box, flag, tier) {
  const canvas = document.createElement("canvas"), W = box.clientWidth, H = box.clientHeight, dpr = Math.min(2, devicePixelRatio || 1), c = canvas.getContext("2d"), n = MANY[tier], last = BURST_MS[tier] / 1000;
  const inks = [flag, flag, ...PAPER], side = Math.min(W, H);
  const bits = Array.from({ length: n }, (_, i) => {
    const corner = tier > 3 && i % 3 ? SIDES[i % 2] : null, way = corner ? corner[1] + (Math.random() - 0.5) * 0.5 : -Math.PI / 2 + (Math.random() - 0.5) * 2.7, v = side * FAST[tier] * (0.45 + 0.75 * Math.random());
    return { x: (corner?.[0] ?? CUP[0]) * W, y: (corner ? 0.96 : CUP[1]) * H, vx: Math.cos(way) * v, vy: Math.sin(way) * v * 1.25, size: 5 + Math.random() * (4 + tier), turn: Math.random() * 6, spin: (Math.random() - 0.5) * 14, ink: inks[i % inks.length] };
  });
  canvas.className = "burst";
  canvas.ariaHidden = "true";
  [canvas.width, canvas.height] = [W * dpr, H * dpr];
  box.append(canvas);
  let frame = 0, began = null;
  const clear = () => { cancelAnimationFrame(frame); canvas.remove(); };
  frame = requestAnimationFrame(function draw(now) {
    began ??= now;
    const t = (now - began) / 1000, slow = (1 - Math.exp(-1.6 * t)) / 1.6; // the air holds paper back
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    if (t >= last) return clear();
    c.globalAlpha = Math.min(1, (last - t) / (last * 0.35));
    for (let i = 0; i < n; i++) {
      const b = bits[i], a = b.turn + b.spin * t, wide = b.size * (0.35 + 0.65 * Math.abs(Math.cos(a * 1.3)));
      c.setTransform(dpr * Math.cos(a), dpr * Math.sin(a), -dpr * Math.sin(a), dpr * Math.cos(a), dpr * (b.x + b.vx * slow), dpr * (b.y + b.vy * slow + FALL * side * t * t / 2));
      c.fillStyle = b.ink;
      c.fillRect(-b.size / 2, -wide / 2, b.size, wide);
    }
    frame = requestAnimationFrame(draw);
  });
  return clear;
}
