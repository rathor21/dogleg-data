// The opening of the day: the survey as lines, which rise to the shape of the green and turn into grass from the player's feet outward.
// The ground is drawn by a copy of its own program with these lines added, so on every other frame the ground costs what it did.
import { GROUND_F, GROUND_V } from "../gl/shaders.js";

export const OPENING_MS = 1050;
const AFTER = "vP = aP;", BEFORE = "o = vec4(finish(c, dist), 1.);"; // the places in the ground's shaders where ours go. tests/finish.test.mjs holds them there

// amb.w runs from 0 to 1. The ground starts as the level line from ball to cup, so both lie on it all the way. Far land stays as it is.
const RISE = `${AFTER}
  vec2 way = cup.xy - ball.xy, off = aP.xy - ball.xy; float along = clamp(dot(off, way) / dot(way, way), -1., 2.);
  vP.z = mix(mix(mix(ball.z - ball.w, cup.z, along), aP.z, ss(16., 34., length(off))), aP.z, ss(.04, .46, amb.w));`;
const LINES = `{
  float reach = exp2(mix(-.7, 7.8, max(0., amb.w - .3) / .7)), here = dist * (1. + patch_ * .5), bare = ss(reach * .72, reach, here);
  vec2 q = vP.xy * 2., fw = fwidth(q), gap = abs(fract(q + .5) - .5); // a line on each row of the survey, half a meter apart
  vec2 ln = vec2(ss(fw.x * (.6 * zen.w + .6), fw.x * .2 * zen.w, gap.x), ss(fw.y * (.6 * zen.w + .6), fw.y * .2 * zen.w, gap.y)) * vec2(ss(.55, .12, fw.x), ss(.55, .12, fw.y));
  vec3 chart = sq(vec3(.045, .30, .21)) + l * .05;
  chart = mix(chart, sq(vec3(.80, .95, .84)), max(ln.x, ln.y) * .8) + vec3(.55, .75, .45) * ss(.5, 0., abs(bare - .12)) * bare * .5;
  c = mix(c, chart, bare);
  }
  `;

/** The two shaders of the ground with the lines in them. */
export const linedGround = () => [GROUND_V.replace("gl_Position = place(aP)", "gl_Position = place(vP)").replace(AFTER, RISE), GROUND_F.replace(BEFORE, LINES + BEFORE)];

/** Builds the program on a 3D view, a step at a time. A device that cannot build it has no opening, and keeps its 3D view. */
export function* buildOpening(deep) {
  const ground = deep.kit.program(linedGround());
  while (!ground.ready()) yield "wait";
  try { ground.finish(); } catch { return; }
  /** `done()` runs when the last line is grass. */
  deep.opening = (done) => {
    let began = null;
    return {
      ground,
      step(now) {
        began ??= now;
        deep.slot.amb[3] = Math.min(1, (now - began) / OPENING_MS);
        if (now - began < OPENING_MS) return true;
        done();
        return false;
      },
    };
  };
}
