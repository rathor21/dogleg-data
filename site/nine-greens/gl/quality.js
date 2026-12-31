// How good the 3D view may look on this device, and when it must look plainer. A machine with no clock and no DOM: the view tells it
// how long frames took, and it answers with a level.
//
//   4  sharp        2 device pixels to a CSS pixel, blades, shadows
//   3  full         1.5, blades, shadows
//   2  plain grass  1.25, one layer of blades, shadows. The start for a device nobody has met
//   1  bare         1, no blades, no shadows but the ball's own
//   0  the 2D view
//
// Up only before the view is shown, one level at a time, when a frame leaves room to spare. Down between putts when frames were slow,
// and in the middle of a putt only when they are failing. A level that was too much is not tried again on this visit.
export const LEVELS = [
  { dpr: 0, blades: 0, shadows: 0 },
  { dpr: 1, blades: 0, shadows: 0 },
  { dpr: 1.25, blades: 1, shadows: 1 },
  { dpr: 1.5, blades: 2, shadows: 1 },
  { dpr: 2, blades: 2, shadows: 1 },
];
export const TOP = LEVELS.length - 1, START = 2;
export const TRIAL = 7; // frames timed at a level before the view is shown. The first two do not count
export const LIMITS = {
  roomMs: 7, // a frame that costs less than this may try the next level
  goodMs: 14, // a frame that costs more than this is too much for the level
  lastMs: 24, // and at level 1 it may cost this much before 3D is given up
  slowMs: 27, // the middle frame of a putt, from one to the next: slower than this and the next putt is plainer
  paceOf: 1.45, // or this many times the pace of the screen, for a phone that saves its battery at 30 frames a second
  mostMs: 42, // but never slower than this
  failMs: 70, // a frame this slow is failing
  failRun: 8, // this many in a row change the level in mid-roll
  gapMs: 1000, // a longer gap is a hidden tab and not a frame
  least: 12, // fewer frames than this say nothing about a putt
};

const middle = (v) => {
  const s = v.slice().sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

/**
 * `start` is the level that worked last time, or null. `pinned` holds a level whatever happens. `pace` is the usual time between two
 * frames of the screen in the 2D view. `asked` is a view someone asked for in the address: it gets to show, and its putts decide.
 */
export function createQuality({ start = null, pinned = null, pace = 1000 / 60, asked = false } = {}) {
  let level = pinned ?? Math.max(1, Math.min(TOP, start ?? START)), top = TOP, tried = false, failing = 0;
  const frames = [];
  const slow = () => Math.min(LIMITS.mostMs, Math.max(LIMITS.slowMs, pace * LIMITS.paceOf));
  const down = () => {
    frames.length = failing = 0;
    top = Math.max(0, level - 1);
    return (level = top);
  };
  return {
    get level() { return level; },
    get slow() { return slow(); },
    set pace(ms) { pace = ms; },
    /** The cost of frames at this level, timed before the view is shown. True when the answer is final and the level may be shown. */
    trial(costs) {
      if (pinned !== null) return true;
      const ms = middle(costs.slice(2));
      if (asked && level === 1) return true;
      if (ms > (level === 1 ? LIMITS.lastMs : LIMITS.goodMs)) {
        const settled = tried || level === 1;
        down();
        return settled;
      }
      if (ms > LIMITS.roomMs || level >= top) return true;
      tried = true;
      level++;
      return false;
    },
    /** One frame of a roll. The level it returns is lower when frames are failing. */
    frame(ms) {
      if (pinned !== null || ms > LIMITS.gapMs) {
        failing = 0;
        return level;
      }
      frames.push(ms);
      failing = ms > LIMITS.failMs ? failing + 1 : 0;
      return failing >= LIMITS.failRun ? down() : level;
    },
    /** The ball is down or has stopped: the frames of that putt are judged together. */
    rest() {
      const enough = pinned === null && frames.length >= LIMITS.least, late = enough && middle(frames) > slow();
      frames.length = failing = 0;
      return late ? down() : level;
    },
  };
}

// ---------------------------------------------------------------- what the browser remembers

export const KEY = "dd-nine-greens-view";
const FORGET_DAYS = 7; // then a device that fell back to 2D gets another try

/** The level from an earlier visit, or null. `today` is the number of days since 1970. */
export function readLevel(text, today) {
  try {
    const { level, day } = JSON.parse(text);
    if (!Number.isInteger(level) || level < 0 || level > TOP || !Number.isInteger(day) || day > today) return null;
    return level === 0 && today - day >= FORGET_DAYS ? null : level;
  } catch {
    return null;
  }
}
export const writeLevel = (level, today) => JSON.stringify({ level, day: today });
