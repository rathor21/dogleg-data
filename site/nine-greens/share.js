// The box every share button of the game opens: an Instagram or Facebook story, Messenger, Messages, the phone's own list of apps, or a copy.
// card.js draws the pictures. What each app takes from a web page, as of January 2027:
//   Messages and Messenger open with the link filled in.
//   Instagram and Facebook give no web page a way to open a story, so the phone's share sheet hands them the picture. No app can put a link
//   on a story for the player either: the box copies the link and says how to add it with the app's Link sticker.
import { copy } from "../assets/js/dd.js";
import { drawCard } from "./card.js";

const $ = (id) => document.getElementById(id);
const touch = matchMedia("(pointer: coarse)");
const WAYS = ["share-instagram", "share-facebook", "share-messenger", "share-messages", "share-text"];
let score = null; // the offer for the result on screen
let lead = null; // what the big button does: an offer to open the box with, or a function
let offer = null; // what the box shares: { text, link, card } and, for a group, invite: true
let front = null; // { said, blob } of the first screen of the box, for the way back from the steps of a story
let file = null, shown = "", opening = false, asked = 0;

/** What "Share my score" shares from now on: { card, text, link }. With `answer`, for the friend who sent the link, the big button is that
 *  instead: another offer, or a function that runs on the tap. The score then has a quiet button under it, and the clip moves down beside that one. */
export function setShare(next, answer = null) {
  score = next;
  lead = answer ?? next;
  const clip = $("clip"), quiet = $("quiet-row");
  quiet.hidden = !answer;
  if (answer && clip.parentElement !== quiet) quiet.append(clip); // moved in the page and not by CSS, so the keyboard goes in the order of the screen
  else if (!answer && clip.parentElement === quiet) $("share").after(clip);
  $("share-plain").dataset.copy = next.text;
  if (lead.text) $("share").dataset.copy = lead.text;
  else delete $("share").dataset.copy; // it sends nothing, so it is no share
}

async function draw(card, story = false) {
  const canvas = await drawCard(card, story);
  return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("no picture"))), "image/png"));
}

/** Safari takes the picture as a promise, and only while the tap is being handled, so nothing may be awaited before this. */
async function copyPicture(blob) {
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    return true;
  } catch { return false; } // an older browser, or one inside another app
}

function showPicture(blob, [width, height] = []) {
  URL.revokeObjectURL(shown);
  shown = blob ? URL.createObjectURL(blob) : "";
  file = blob && new File([blob], "nine-greens.png", { type: "image/png" });
  const image = $("share-picture");
  image.hidden = !blob;
  if (blob) Object.assign(image, { width, height, src: shown });
}
const canSend = () => touch.matches && Boolean(file && navigator.canShare?.({ files: [file] }));

// ---------------------------------------------------------------- the first screen of the box

function showWays() {
  asked++; // a story still being drawn has nobody waiting for it
  showPicture(front.blob, [1080, 1350]);
  $("share-said").textContent = front.said;
  const body = encodeURIComponent(offer.text), link = encodeURIComponent(offer.link);
  $("share-messages").href = `sms:?&body=${body}`; // Apple reads what follows the &, Android what follows the ?
  $("share-messenger").href = touch.matches ? `fb-messenger://share/?link=${link}` : "https://www.facebook.com/messages/"; // a computer has no Messenger to open
  $("share-messenger").target = touch.matches ? "" : "_blank";
  $("share-send").hidden = !touch.matches || !navigator.share;
  $("share-ways").hidden = $("share-close").hidden = false;
  $("share-steps").hidden = true;
}

/** Opens the box. Call it while the tap is being handled. */
export async function openShare(next) {
  if (opening || $("share-box").open) return;
  opening = true;
  offer = next;
  for (const id of WAYS) $(id).dataset.copy = offer.text; // tally.js counts a share by it
  let blob = null, copied = false;
  if (!offer.invite) {
    const drawing = draw(offer.card);
    copied = await copyPicture(drawing);
    blob = await drawing.catch(() => null);
  }
  front = { blob, said: offer.invite ? "Invite your friends" : copied ? "Picture copied. Paste it in a message."
    : blob ? `${touch.matches ? "Press and hold" : "Right-click"} the picture to copy it.` : "The picture did not draw. The words still copy." };
  showWays();
  $("share-box").showModal();
  opening = false;
}

/** Either app may be missing, and a page cannot tell, so the words are on the clipboard too. */
async function toChat(e, said) {
  e.stopPropagation(); // dd.js would write "Copied" on the button
  if (await copy(offer.text)) $("share-said").textContent = said;
}

// ---------------------------------------------------------------- a story

const START = {
  send: (app) => `Tap the button below. Pick ${app} in the list, then Story.`,
  hold: (app) => `Press and hold the picture to save it. Start a story in ${app} with it.`,
  save: (app) => `Save the picture and send it to your phone with the link. Start a story in ${app} with it.`,
};
const LINK = {
  Instagram: ["Tap the sticker button, then Link.", "Paste your link and put it under the address. Anyone who taps it can play."],
  Facebook: ["Tap the sticker button, then Link, and paste your link.", "No Link sticker on your account? The picture shows the address."],
};

/** A story is public. A group's link shows its names and lets anyone in, so the story of an invitation is the player's own round. */
async function toStory(e, app) {
  e.stopPropagation();
  const { card, link } = offer.invite ? score : offer, ask = ++asked, copying = copy(link);
  $("share-ways").hidden = $("share-close").hidden = true;
  $("share-steps").hidden = false;
  $("share-link").dataset.copy = link;
  $("share-pick").textContent = `Pick ${app}`;
  $("share-pick").disabled = true;
  $("share-note").hidden = !offer.invite;
  const copied = await copying;
  if (ask !== asked) return;
  $("share-said").textContent = copied ? "Your link is copied" : "Copy this link first";
  $("share-address").textContent = link;
  $("share-address").hidden = copied;
  $("share-said").focus();
  const blob = await draw(card, true).catch(() => null);
  if (ask !== asked) return;
  showPicture(blob, [1080, 1920]);
  const way = canSend() ? "send" : touch.matches ? "hold" : "save";
  $("share-list").innerHTML = [START[way](app), ...LINK[app]].map((step) => `<li>${step}</li>`).join("");
  $("share-pick").hidden = way !== "send";
  $("share-pick").disabled = false;
  $("share-save").hidden = way !== "save" || !blob;
  $("share-save").href = shown;
}

// ---------------------------------------------------------------- the buttons

// The button keeps its data-copy, since tally.js counts the share by it. The click stops here, or dd.js would copy the words at the same time.
$("share").addEventListener("click", (e) => {
  e.stopPropagation();
  if (typeof lead === "function") lead();
  else openShare(lead);
});
$("share-plain").addEventListener("click", (e) => {
  e.stopPropagation();
  openShare(score);
});
$("share-instagram").addEventListener("click", (e) => toStory(e, "Instagram"));
$("share-facebook").addEventListener("click", (e) => toStory(e, "Facebook"));
$("share-messenger").addEventListener("click", (e) => toChat(e, "Words copied. Paste them in the chat."));
$("share-messages").addEventListener("click", (e) => toChat(e, "Words copied. Paste them if nothing opened."));
$("share-send").addEventListener("click", () => {
  navigator.share(canSend() ? { files: [file], text: offer.link } : { text: offer.text }).catch(() => {}); // the player closed the sheet
});
// The picture goes alone, with an empty title: with any words or a link beside it Instagram offers a reel and no story.
$("share-pick").addEventListener("click", () => navigator.share({ files: [file], title: "" }).catch(() => {}));
$("share-back").addEventListener("click", () => {
  showWays();
  $("share-instagram").focus();
});
$("share-close").addEventListener("click", () => $("share-box").close());
$("share-box").addEventListener("click", (e) => { if (e.target === $("share-box")) $("share-box").close(); });
$("share-box").addEventListener("close", () => { asked++; });
