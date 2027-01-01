// "Share my score" puts a picture of the round on the clipboard, ready to paste into a message, and opens a box that shows it.
// The words with the friend's link have a button of their own there. card.js draws the picture.
import { drawCard } from "./card.js";

const $ = (id) => document.getElementById(id);
const touch = matchMedia("(pointer: coarse)");
let offer = null; // { card, link }, for the result on screen
let file = null, shown = "";

/** What the button shares from now on. `text` goes out where a picture cannot. */
export function setShare({ card, text, link }) {
  offer = { card, link };
  $("share").dataset.copy = $("share-text").dataset.copy = text;
}

async function draw(card) {
  const canvas = await drawCard(card);
  return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("no picture"))), "image/png"));
}

/** Safari takes the picture as a promise, and only while the tap is being handled, so nothing may be awaited before this. */
async function copyPicture(blob) {
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    return true;
  } catch { return false; } // an older browser, or one inside another app
}

function show(blob, copied) {
  URL.revokeObjectURL(shown);
  shown = blob ? URL.createObjectURL(blob) : "";
  file = blob && new File([blob], "nine-greens.png", { type: "image/png" });
  $("share-picture").hidden = !blob;
  if (blob) $("share-picture").src = shown;
  $("share-said").textContent = copied ? "Picture copied. Paste it in a message."
    : blob ? `${touch.matches ? "Press and hold" : "Right-click"} the picture to copy it.` : "The picture did not draw. The words still copy.";
  $("share-send").hidden = !file || !touch.matches || !navigator.canShare?.({ files: [file] });
  $("share-box").showModal();
}

// The button keeps its data-copy, since tally.js counts the share by it. The click stops here, or dd.js would copy the words at the same time.
$("share").addEventListener("click", async (e) => {
  e.stopPropagation();
  if ($("share-box").open) return;
  const blob = draw(offer.card), copied = await copyPicture(blob);
  show(await blob.catch(() => null), copied);
});
$("share-send").addEventListener("click", () => {
  navigator.share({ files: [file], text: offer.link }).catch(() => {}); // the player closed the sheet
});
$("share-close").addEventListener("click", () => $("share-box").close());
$("share-box").addEventListener("click", (e) => { if (e.target === $("share-box")) $("share-box").close(); });
