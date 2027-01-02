// The clip of one putt: the game's own view of it, frame by frame on a clock of its own, over a panel with the words. The phone draws and
// encodes it, and nothing leaves the phone. clip.js picks the putt and loads this file when a player asks for the clip.
import { DT } from "./greens.js";
import { mp4 } from "./mp4.js";
import { PACE_ZOOM, watch } from "./rolling.js";
import { createFlat } from "./scene.js";

const VIEW = 1010, EDGE = 56, DPR = 2; // VIEW is the height of the green, in a picture as large as the one of the score
const LEAD_MS = 700, CUP_MS = 400, END_MS = 1900; // before the ball goes, the cup once it has dropped, and the line it took
const AHEAD = 8; // frames the encoder may have waiting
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
 * Draws the pictures one by one, and stops after each so the encoder sets the pace. Gives { times, of }: how many frames in a row show this picture, and about how many the clip has.
 * putt: what highlight() gave. words: what clipWords() gave. tint: the ball and the flag.
 */
export function* frames(canvas, { putt, words, tint }, { width: W, height: H, framerate: fps }) {
  const c = canvas.getContext("2d", { alpha: false }), { hole, ball, cup, path, holed, end } = putt;
  Object.assign(canvas, { width: W, height: H });
  const view = () => createFlat({ getContext: () => c }, document.createElement("i"), () => [W / DPR, VIEW / DPR, DPR, H]);
  const back = view(), close = view(); // behind the ball, where the clip also ends, and over the cup. Each paints its ground once. Neither sizes the canvas, which would empty it
  let scene = back;
  /** The words, under the green. A view that zooms in paints over them, so the green is held to its own part of the picture. */
  const title = (text) => {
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
  const show = (view, toward) => view.show({ hole, ball, cup, major: putt.major, night: false, plain: false, tint, unit: "cups", rules: putt.rules, toward });
  const look = (toward = null) => {
    scene = toward ? close : back;
    if (toward) show(close, toward);
  };
  const rolls = path.length * DT * 1000, count = (ms) => Math.round(ms * fps / 1000), of = count(LEAD_MS + rolls + CUP_MS + END_MS); // a guess: the last half meter plays at half speed

  show(back, null);
  title(words.before);
  scene.draw({ phase: "aim", at: ball, grid: false, beat: null });
  yield { times: count(LEAD_MS), of };

  let now = 0, step = null, over = false;
  watch({
    scene: { draw: (f) => scene.draw(f) }, path, holed, cup, look, alive: () => true, next: (fn) => { step = fn; },
    over: () => { over = true; },
    clock: { wait: (fn) => fn() },
  });
  while (step && !over) {
    const draw = step;
    step = null;
    draw(now);
    yield { times: 1, of };
    now += 1000 / fps;
  }
  title(words.after);
  if (holed) {
    yield { times: count(CUP_MS), of };
    look(); // back behind the ball, for the line it took
    scene.draw({ phase: "rest", at: end, trail: path, holed });
  } else scene.draw({ phase: "rest", at: end, trail: path, zoom: 1 + PACE_ZOOM, focus: end });
  yield { times: count(END_MS), of };
}

/** Lets the browser do what waits for this script. A timer would do, but it waits 4 ms each time. */
function turn() {
  const { port1, port2 } = new MessageChannel();
  return new Promise((done) => {
    port1.onmessage = () => { port1.close(); done(); };
    port2.postMessage(null);
  });
}

/** The clip as a file, in the format `video`, a VideoEncoderConfig. `heard(part)` gets 0 to 1 on the way, and `alive()` is false once nobody waits for it. Null then. */
export async function film(what, { video, heard = () => {}, alive = () => true }) {
  const { width, height, framerate: fps } = video;
  await Promise.allSettled([GOTHIC(96), SANS(60)].map((font) => document.fonts.load(font))); // a canvas does not wait for a font
  const canvas = document.createElement("canvas"), out = [];
  let picture = null, avcC = null, colorSpace = null, broke = null, wake = null;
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
    for (const { times, of } of frames(canvas, what, video)) {
      for (const until = k + times; k < until; k++) {
        heard(Math.min(1, k / of));
        const next = new VideoFrame(picture ?? canvas, { timestamp: Math.round(k * 1e6 / fps), duration: Math.round(1e6 / fps) }); // the same picture is not copied again
        picture?.close();
        picture = next;
        encoder.encode(picture, { keyFrame: k % (2 * fps) === 0 });
        while (!broke && encoder.encodeQueueSize > AHEAD) await new Promise((done) => { wake = done; });
        if (broke) throw broke;
        if (!alive()) return null;
      }
      // A canvas that is drawn on while a frame still shows it copies itself whole first. So the frames go before the next picture: ours here, and
      // the encoder's as it hears that they are done, which it cannot while this script runs on.
      picture.close();
      picture = null;
      await turn();
    }
    await encoder.flush();
    if (broke) throw broke;
    return new File([mp4({ frames: out, avcC, width, height, fps, colorSpace })], "nine-greens-putt.mp4", { type: "video/mp4" });
  } finally {
    picture?.close();
    if (encoder.state !== "closed") encoder.close();
  }
}
