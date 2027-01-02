// Friends' balls that roll beside the player's own in a live match, drawn on the 2D canvas for the camera of either view. Up to seven on every frame.
// A frame costs next to nothing new in memory, however many there are: everything counted for each ball is a whole number, since a browser makes a new
// object for each fraction until it has compiled the code, and a putt can be over by then. So a ball's way is turned into whole numbers ahead of time.
import { BALL, STEEPER, topOf } from "./camera.js";
import { height } from "./greens.js";

const MOST = 8; // balls at once
const ONE = 2048, FINE = 12; // parts of a meter, and bits of a direction
const PX = 8; // parts of a pixel
const SKIN = 128, ROOM = 1.7, ROOM_256 = Math.round(ROOM * 256); // px of a drawn ball with its shadow, and how many radii it reaches from its middle
const DARK = "#073a28";
// The size of a ball by its depth, as ballSize() in camera.js has it. The radius is in 16ths of a part of a meter.
const SMALL = Math.round(BALL * ONE * 16), GROWS = Math.round(1.3 * ONE), GROWN = Math.round(2.4 * ONE);

/** The way of a ball over the ground as x, y and the height as drawn at each step, in parts of a meter. It takes hundreds of steps, so it is worked out with the strike and not as the balls begin to roll. */
export function trackOf(path, ground) {
  const track = new Int32Array(3 * path.length);
  for (let i = 0; i < path.length; i++) {
    const p = path[i], n = 3 * i;
    track[n] = Math.round(p[0] * ONE);
    track[n + 1] = Math.round(p[1] * ONE);
    track[n + 2] = Math.round(height(ground, p[0], p[1]) * STEEPER * ONE);
  }
  return track;
}

// ---------------------------------------------------------------- behind a rise

const MM = 16, UP = Math.round(8 * 1000 * MM / (STEEPER * ONE)); // 16 parts to a millimeter of the survey, and 8 times how many of those a part of a meter as drawn is
const STEP = Math.round(0.4 * ONE), LIFT = Math.round(0.05 * ONE); // how often the line of sight is looked at, and how far over the ground a ball is in sight

/** Whether the ground hides a spot from the eye, all in parts of a meter. canSee() in camera.js asks the same in fractions. `away` is how far the eye is, `top` the highest ground. */
function hidden(ground, top, x, y, z, ex, ey, ez, away) {
  const { nx, ny, z_mm } = ground, bits = 31 - Math.clz32(ground.step * ONE), steps = Math.min(60, (away / STEP | 0) + 1);
  const dx = (ex - x) / steps | 0, dy = (ey - y) / steps | 0, dz = (ez - z - LIFT) / steps | 0, x0 = ground.x0 * ONE | 0, y0 = ground.y0 * ONE | 0;
  for (let n = 1; n < steps; n++) {
    const u = x + n * dx - x0, v = y + n * dy - y0, line = (z + LIFT + n * dz) * UP >> 3, i = u >> bits, j = v >> bits;
    if (line > top) return false;
    if (i < 0 || j < 0 || i > nx - 2 || j > ny - 2) continue;
    const a = (u >> bits - 8) & 255, b = (v >> bits - 8) & 255, k = j * nx + i, near = z_mm[k] * (256 - a) + z_mm[k + 1] * a >> 8, far = z_mm[k + nx] * (256 - a) + z_mm[k + nx + 1] * a >> 8;
    if (near * (256 - b) + far * b >> 4 > line) return true;
  }
  return false;
}
/** The same for a spot on the ground and an eye in meters. For the tests. */
export const hides = (ground, eye, x, y) => hidden(ground, Math.ceil(topOf(ground) / STEEPER * 1000 * MM), Math.round(x * ONE), Math.round(y * ONE), Math.round(height(ground, x, y) * STEEPER * ONE),
  ...eye.map((v) => Math.round(v * ONE)), Math.round(Math.hypot(eye[0] - x, eye[1] - y) * ONE));

// ---------------------------------------------------------------- the picture

/** A ball in one color with its shadow, drawn once. Every frame after that is a copy of it. */
function skinOf(color) {
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d"), m = SKIN / 2, r = m / ROOM;
  canvas.width = canvas.height = SKIN;
  c.fillStyle = "rgba(3,40,30,.35)";
  c.beginPath();
  c.ellipse(m + r * 0.5, m + r * 0.8, r * 1.1, r * 0.5, 0, 0, 7);
  c.fill();
  c.beginPath();
  c.arc(m, m, r, 0, 7);
  c.fillStyle = color;
  c.fill();
  const shade = c.createRadialGradient(m - r * 0.35, m - r * 0.4, r * 0.2, m, m, r);
  shade.addColorStop(0, "rgba(255,255,255,0)");
  shade.addColorStop(1, "rgba(7,58,40,.42)");
  c.fillStyle = shade;
  c.fill();
  c.strokeStyle = DARK;
  c.lineWidth = r * 0.16;
  c.stroke();
  return canvas;
}

/** `c` is the canvas to draw on. place() first, then draw(). */
export function createBeside(c) {
  const spots = new Int32Array(4 * MOST), skin = new Array(MOST).fill(null), order = new Uint8Array(MOST), skins = new Map(); // spots: x, y and radius in parts of a pixel, and the depth
  const view = new Int32Array(12); // the camera: the eye, then the ways forward, right and up
  let many = 0;
  return {
    /**
     * Works out where the balls are at a step, farthest first, and gives how many there are. `others` is { balls: [{ track, holed, ball }], step }, and a ball that has dropped is gone.
     * `cam` is a camera with its ground and the size of the view. `least` is the smallest radius in px. `solid` leaves out the balls behind a rise in the ground.
     */
    place({ balls, step }, cam, least, solid) {
      const { eye, f, r, u, ground } = cam, k = Math.round(cam.k * PX), small = Math.round(least * PX), middle = Math.round(cam.W / 2 * PX), level = Math.round(cam.H * 0.52 * PX);
      for (let i = 0; i < 3; i++) {
        view[i] = eye[i] * ONE;
        view[3 + i] = f[i] * (1 << FINE);
        view[6 + i] = r[i] * (1 << FINE);
        view[9 + i] = u[i] * (1 << FINE);
      }
      const whole = Math.floor(step), part = Math.floor((step - whole) * 256), top = Math.ceil(topOf(ground) / STEEPER * 1000 * MM);
      many = 0;
      for (let i = 0; i < balls.length && many < MOST; i++) {
        const { track, holed, ball } = balls[i], last = track.length / 3 - 1;
        if (holed && whole >= last) continue;
        const a = 3 * Math.min(last, whole), b = 3 * Math.min(last, whole + 1);
        const x = track[a] + ((track[b] - track[a]) * part >> 8), y = track[a + 1] + ((track[b + 1] - track[a + 1]) * part >> 8), z = track[a + 2] + ((track[b + 2] - track[a + 2]) * part >> 8);
        const dx = x - view[0], dy = y - view[1], dz = z - view[2], q = dx * view[3] + dy * view[4] + dz * view[5] >> FINE;
        if (q < ONE >> 2 || (solid && hidden(ground, top, x, y, z, view[0], view[1], view[2], q))) continue;
        const grown = q < GROWS ? SMALL : q > GROWS + GROWN ? 2 * SMALL : SMALL + ((q - GROWS) * SMALL / GROWN | 0), size = Math.max(small, grown * k / (q << 4) | 0), n = 4 * many;
        spots[n] = middle + ((dx * view[6] + dy * view[7] >> FINE) * k / q | 0);
        spots[n + 1] = level - ((dx * view[9] + dy * view[10] + dz * view[11] >> FINE) * k / q | 0) - (size * view[11] >> FINE); // it lies on the ground, so its middle is over the spot
        spots[n + 2] = size;
        spots[n + 3] = q;
        if (!skins.has(ball)) skins.set(ball, skinOf(ball));
        skin[many] = skins.get(ball);
        let j = many++;
        for (; j > 0 && spots[4 * order[j - 1] + 3] < q; j--) order[j] = order[j - 1];
        order[j] = many - 1;
      }
      return many;
    },
    /** Draws the balls nearer than `from` and farther than `to`, both in meters, and gives how many that were. */
    draw(from = Infinity, to = 0) {
      const far = Math.min(from, 1000) * ONE | 0, near = to * ONE | 0;
      let drawn = 0;
      c.scale(1 / PX, 1 / PX);
      for (let j = 0; j < many; j++) {
        const n = 4 * order[j], q = spots[n + 3], reach = spots[n + 2] * ROOM_256 >> 8;
        if (q > far || q <= near) continue;
        c.drawImage(skin[order[j]], spots[n] - reach, spots[n + 1] - reach, 2 * reach, 2 * reach);
        drawn++;
      }
      c.scale(PX, PX);
      return drawn;
    },
  };
}
