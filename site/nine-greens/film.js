// The clip of one putt: the game's own view of it, frame by frame on a clock of its own, over a panel with the words. The phone draws and
// encodes it, and nothing leaves the phone. clip.js picks the putt and loads this file when a player asks for the clip.
import { DT } from "./greens.js";
import { mp4 } from "./mp4.js";
import { PACE_ZOOM, watch } from "./rolling.js";
import { createFlat } from "./scene.js";

const VIEW = 1010, EDGE = 56, DPR = 2; // VIEW is the height of the green, in a picture as large as the one of the score
const LEAD_MS = 700, CUP_MS = 400, END_MS = 1900; // before the ball goes, the cup once it has dropped, and the line it took
const AHEAD = 8; // frames the encoder may have waiting
const SHEETS = AHEAD + 2; // canvases that take turns: those frames, the one before them and the one being drawn
const DARK = "#073a28", TILE = "#fbfbf6", PINK = "#f6b3c6";
const GOTHIC = (px) => `400 ${px}px "League Gothic"`, SANS = (px) => `800 ${px}px "Libre Franklin"`;

/** Writes one line, made smaller when it is wider than the panel. */
function write(c, text, y, font, size, color) {
  const most = c.canvas.width - 2 * EDGE;
  c.font = font(size);
  c.font = font(Math.min(size, Math.floor(size * most / c.measureText(text).width)));
  c.fillStyle = color;
  c.fillText(text, EDGE, y);
}

/**
 * Draws the frames one by one, and stops after each so the encoder sets the pace. Gives { canvas, far, same }: the picture, how far along it is, 0 to 1, and whether nothing changed since the last one.
 * A frame that waits for the encoder keeps its picture, and to draw on that canvas again the browser first copies all of it. So the `sheets`, canvases of the size of the video, take turns.
 * putt: what highlight() gave. words: what clipWords() gave. tint: the ball and the flag.
 */
export function* frames(sheets, { putt, words, tint }, { width: W, height: H, framerate: fps }) {
  const on = sheets.map((canvas) => ({ canvas, c: canvas.getContext("2d", { alpha: false }), says: null })), { hole, ball, cup, path, holed, end } = putt;
  const scene = createFlat(sheets[0], document.createElement("i"), () => [W / DPR, VIEW / DPR, DPR, H]);
  let sheet = on[0], turn = 0, text = "";
  /** The words, under the green. A view that zooms in paints over them, so the green is held to its own part of the picture. */
  const title = () => {
    const { c } = sheet;
    sheet.says = text;
    c.restore();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.textAlign = "left";
    c.fillStyle = DARK;
    c.fillRect(0, VIEW, W, H - VIEW);
    write(c, text, 1136, GOTHIC, 132, TILE);
    write(c, words.where, 1220, GOTHIC, 76, PINK);
    write(c, "doglegdata.com/nine-greens", H - EDGE, SANS, 60, TILE);
    c.save();
    c.beginPath();
    c.rect(0, 0, W, VIEW);
    c.clip();
  };
  /** The next sheet, with the words of now on it. */
  const next = () => {
    sheet = on[turn++ % on.length];
    scene.onto(sheet.canvas);
    if (sheet.says !== text) title();
  };
  const look = (toward = null) => scene.show({ hole, ball, cup, major: putt.major, night: false, plain: false, tint, unit: "cups", rules: putt.rules, toward });
  const rolls = path.length * DT * 1000, whole = LEAD_MS + rolls + CUP_MS + END_MS; // a guess: the last half meter plays at half speed
  let done = 0;
  const far = () => Math.min(1, done++ * 1000 / fps / whole);
  const hold = function* (ms) { for (let k = 0; k < Math.round(ms * fps / 1000); k++) yield { canvas: sheet.canvas, far: far(), same: k > 0 }; };

  look(); // it sizes the first sheet, which also empties it
  text = words.before;
  next();
  scene.draw({ phase: "aim", at: ball, grid: false, beat: null });
  yield* hold(LEAD_MS);

  let now = 0, step = null, over = false;
  watch({
    scene, path, holed, cup, look, alive: () => true, next: (fn) => { step = fn; },
    over: () => { over = true; },
    clock: { wait: (fn) => fn() },
  });
  while (step && !over) {
    const draw = step;
    step = null;
    next();
    draw(now);
    yield { canvas: sheet.canvas, far: far(), same: false };
    now += 1000 / fps;
  }
  text = words.after;
  if (holed) {
    title(); // the picture of the ball in the cup stays
    yield* hold(CUP_MS);
    look(); // back behind the ball, for the line it took
  }
  next();
  if (holed) scene.draw({ phase: "rest", at: end, trail: path, holed });
  else scene.draw({ phase: "rest", at: end, trail: path, zoom: 1 + PACE_ZOOM, focus: end });
  yield* hold(END_MS);
}

/** The clip as a file, in the format `video`, a VideoEncoderConfig. `heard(part)` gets 0 to 1 on the way, and `alive()` is false once nobody waits for it. Null then. */
export async function film(what, { video, heard = () => {}, alive = () => true }) {
  const { width, height, framerate: fps } = video;
  await Promise.allSettled([GOTHIC(96), SANS(60)].map((font) => document.fonts.load(font))); // a canvas does not wait for a font
  const sheets = Array.from({ length: SHEETS }, () => Object.assign(document.createElement("canvas"), { width, height })), out = [];
  let last = null, avcC = null, colorSpace = null, broke = null, wake = null;
  const encoder = new VideoEncoder({
    output(chunk, info) {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      out.push({ data, key: chunk.type === "key" });
      if (info?.decoderConfig?.description) ({ description: avcC, colorSpace } = info.decoderConfig);
      wake?.();
    },
    error(e) {
      broke = e;
      wake?.();
    },
  });
  try {
    encoder.configure(video);
    let k = 0;
    for (const { canvas, far, same } of frames(sheets, what, video)) {
      heard(far);
      const picture = new VideoFrame(same ? last : canvas, { // the same picture is not copied again
        timestamp: Math.round(k * 1e6 / fps), duration: Math.round(1e6 / fps) });
      encoder.encode(picture, { keyFrame: k % (2 * fps) === 0 });
      last?.close();
      last = picture;
      k++;
      while (!broke && encoder.encodeQueueSize > AHEAD) await new Promise((done) => { wake = done; });
      if (broke) throw broke;
      if (!alive()) return null;
    }
    await encoder.flush();
    if (broke) throw broke;
    return new File([mp4({ frames: out, avcC, width, height, fps, colorSpace })], "nine-greens-putt.mp4", { type: "video/mp4" });
  } finally {
    last?.close();
    for (const canvas of sheets) canvas.width = 0; // a phone has little room for pictures, and a page gives it back late
    if (encoder.state !== "closed") encoder.close();
  }
}
