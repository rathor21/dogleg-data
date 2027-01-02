// "Share the putt": a few seconds of video of the best putt of a round. The browser makes the file, so nothing is uploaded, and the button
// only shows where the browser can make one that message apps take. highlight.js picks the putt. film.js draws and encodes it, and loads on the tap.
import { tally } from "../assets/js/dd.js";
import { clipWords, highlight } from "./highlight.js";

const $ = (id) => document.getElementById(id);
const touch = matchMedia("(pointer: coarse)"), still = matchMedia("(prefers-reduced-motion: reduce)");

// Baseline keeps the frames in the order they are shown. Level 4.0 is the least that holds this size at 30 a second.
export const VIDEO = { codec: "avc1.42E028", width: 1080, height: 1350, bitrate: 6e6, framerate: 30, avc: { format: "avc" } };
const able = (async () => (await VideoEncoder.isConfigSupported(VIDEO)).supported)().catch(() => false);

let offer = null; // { putt, words, tint, link }, for the result on screen
let file = null, shown = "", turn = 0; // turn goes up when the film in the making is no longer wanted

function drop() {
  turn++;
  file = null;
  $("clip-video").removeAttribute("src");
  $("clip-video").load();
  URL.revokeObjectURL(shown);
  shown = "";
}

/** The round the button is for from now on. `holes` are the ones this browser kept of the round that counts, or none. */
export async function setClip({ mode, nine, holes, rules, day, tint, link }) {
  const putt = holes.length ? highlight({ mode, nine, holes, rules }) : null, same = putt && offer?.link === link && offer.tint === tint && file;
  if (!same) drop();
  offer = putt && { putt, tint, link, words: clipWords(putt, { mode, day }) };
  const mine = offer;
  const can = Boolean(mine) && (await able);
  if (mine === offer) $("clip").hidden = !can;
}

function say(text, { making = false } = {}) {
  $("clip-said").textContent = text;
  $("clip-bar").hidden = !making;
  const sends = Boolean(file) && touch.matches && Boolean(navigator.canShare?.({ files: [file] }));
  $("clip-video").hidden = !file;
  $("clip-send").hidden = !sends;
  $("clip-save").hidden = !file || sends;
  $("clip-tells").hidden = !file;
}

async function make() {
  const mine = ++turn, what = offer;
  $("clip-bar").value = 0;
  say("Making your clip", { making: true });
  let got = null;
  try {
    const { film } = await import("./film.js");
    got = await film(what, { video: VIDEO, alive: () => mine === turn, heard: (part) => { $("clip-bar").value = part; } });
  } catch { /* said below */ }
  if (mine !== turn) return;
  if (!got) return say("The clip did not work here. Your score still shares as a picture.");
  file = got;
  shown = URL.createObjectURL(file);
  const video = $("clip-video");
  video.src = $("clip-save").href = shown;
  video.setAttribute("aria-label", `${what.words.before}. ${what.words.after}. ${what.words.where}.`);
  say(what.words.after);
  if (!still.matches) video.play().catch(() => {}); // a phone that saves power waits for a tap
}

$("clip").addEventListener("click", () => {
  $("clip-box").showModal();
  if (file) say(offer.words.after);
  else make();
});
$("clip-send").addEventListener("click", () => {
  navigator.share({ files: [file], text: offer.link }).then(() => tally("share", "clip"), () => {}); // the player closed the sheet
});
$("clip-save").addEventListener("click", () => tally("share", "clip"));
$("clip-close").addEventListener("click", () => $("clip-box").close());
$("clip-box").addEventListener("click", (e) => { if (e.target === $("clip-box")) $("clip-box").close(); });
$("clip-box").addEventListener("close", () => {
  $("clip-video").pause();
  if (!file) turn++; // nobody waits for it
  $("clip").focus({ preventScroll: true });
});
