// GET /send: the comments waiting for a person, one tap each.
//
// X lets only a person answer somebody who has not engaged the account. The
// publisher writes those comments into the issue "Comments to send". This page
// reads that issue in the browser and gives each one a button that opens X with
// the text filled in. Sunny reads it and presses send.
//
// The page needs no token: what it shows is public on the issue, and it writes
// nothing but its own "done" marks, in the browser. Everything it reads is data
// from outside, so words go in through textContent, and a post id and a handle
// are checked before they go in a link.

const ISSUE = "https://github.com/rathor21/dogleg-data/issues/191";

// The part with no page in it. Kept as text, because the bundler that deploys
// the Worker may rename what it touches; the tests run this same text.
export const LOGIC = String.raw`
const FRESH_MS = 24 * 3600000;
const BUTTON = { comment: "Reply in X", answer: "Reply in X", quote: "Quote in X", repost: "Repost in X" };

// The list scripts/org/engage.mjs keeps in the last slate line of the issue, or null.
function readSlate(issue) {
  if (!issue || !issue.user || issue.user.login !== "rathor21") return null;
  const line = [...String(issue.body).matchAll(/<!-- slate (.*) -->/g)].at(-1);
  try {
    const items = JSON.parse(line[1]);
    return Array.isArray(items) ? items : null;
  } catch {
    return null;
  }
}

// What a person can still send, in the order of the list. \p{Cs} is half an emoji, which no link can hold.
function waiting(items, now) {
  return items.filter((item) => item && !item.sent && Object.hasOwn(BUTTON, item.kind)
    && /^\d{1,20}$/.test(item.target) && /^\w{1,15}$/.test(item.author)
    && now - Date.parse(item.posted_at) < FRESH_MS
    && (item.kind === "repost" || (typeof item.text === "string" && item.text && !/\p{Cs}/u.test(item.text))));
}

function postUrl(item) {
  return "https://x.com/" + item.author + "/status/" + item.target;
}

// Opens X on the right post with the words filled in. Only the person can send.
function openUrl(item) {
  if (item.kind === "repost") return "https://x.com/intent/retweet?tweet_id=" + item.target;
  const text = encodeURIComponent(item.text);
  if (item.kind === "quote") return "https://x.com/intent/post?text=" + text + "&url=" + encodeURIComponent(postUrl(item));
  return "https://x.com/intent/post?in_reply_to=" + item.target + "&text=" + text;
}

function timeLeft(item, now) {
  const minutes = Math.max(1, Math.floor((Date.parse(item.posted_at) + FRESH_MS - now) / 60000));
  const [count, unit] = minutes < 60 ? [minutes, "minute"] : [Math.floor(minutes / 60), "hour"];
  return count + " " + unit + (count === 1 ? "" : "s") + " left";
}
`;

const SCRIPT = String.raw`
const KEY = "dogleg-send-done";
const PROBLEM = {
  offline: "GitHub did not answer. Check your connection and try again.",
  limit: "GitHub has had too many requests from this network. Try again within the hour.",
  unreadable: "The list could not be read.",
};
const $ = (id) => document.getElementById(id);

let items = null; // the last list read, or null before the first one
let loadedAt = 0;
let done = {}; // post id -> true. Kept in memory too, for a browser that stores nothing
try { done = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(done)); } catch {}
}

function make(tag, props, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

// Changes what is done, then shows the list again and hands the keyboard the button that took this one's place.
function mark(item, isDone) {
  const place = [...$("list").children].findIndex((card) => card.dataset.target === item.target);
  if (isDone) done[item.target] = true;
  else delete done[item.target];
  save();
  show();
  const cards = $("list").children;
  const next = isDone ? cards[Math.min(Math.max(place, 0), cards.length - 1)] : [...cards].find((card) => card.dataset.target === item.target);
  (next ? next.querySelector(".open") : $("count")).focus({ preventScroll: true });
}

async function copy(item, button, words) {
  try {
    await navigator.clipboard.writeText(item.text);
    button.textContent = "Copied";
  } catch {
    getSelection().selectAllChildren(words);
  }
}

function card(item, now) {
  const head = make("p", { className: "who" },
    make("strong", { textContent: "@" + item.author }), make("span", { textContent: timeLeft(item, now) }));
  const open = make("a", { className: "open", href: openUrl(item), target: "_blank", rel: "noopener noreferrer", textContent: BUTTON[item.kind] });
  // Marked at once, moved a moment later, so the tap still has its link.
  open.addEventListener("click", () => { done[item.target] = true; save(); setTimeout(() => mark(item, true), 400); });
  const more = make("div", { className: "more" },
    make("a", { href: postUrl(item), target: "_blank", rel: "noopener noreferrer", textContent: "See the post" }));
  const parts = [head, make("p", { className: "why", textContent: String(item.why || "") })];
  if (item.kind !== "repost") {
    const words = make("blockquote", { textContent: item.text });
    const button = make("button", { type: "button", textContent: "Copy" });
    button.addEventListener("click", () => copy(item, button, words));
    parts.push(words);
    more.append(button);
  }
  const skip = make("button", { type: "button", textContent: "Skip" });
  skip.addEventListener("click", () => mark(item, true));
  more.append(skip);
  const node = make("li", { className: "card" }, ...parts, open, more);
  node.dataset.target = item.target;
  return node;
}

function doneRow(item) {
  const undo = make("button", { type: "button", textContent: "Undo" });
  undo.setAttribute("aria-label", "Undo, @" + item.author);
  undo.addEventListener("click", () => mark(item, false));
  return make("li", {}, make("p", {}, make("strong", { textContent: "@" + item.author }), " ", make("span", { textContent: item.text || "Repost" })), undo);
}

function show() {
  const now = Date.now();
  const all = waiting(items, now);
  const left = all.filter((item) => !done[item.target]);
  const past = all.filter((item) => done[item.target]);
  $("count").textContent = left.length + " to send";
  $("list").replaceChildren(...left.map((item) => card(item, now)));
  $("done-list").replaceChildren(...past.map(doneRow));
  $("done-count").textContent = "Done (" + past.length + ")";
  $("done").hidden = !past.length;
  $("remind").hidden = !left.length;
  tell(left.length ? "" : past.length ? "That is all of them." : "Nothing is waiting. New comments come in during the day.");
}

function tell(words) {
  $("note").hidden = !words;
  $("words").textContent = words;
}

async function load() {
  loadedAt = Date.now();
  let problem = "offline";
  try {
    // no-cache asks GitHub whether the list changed. An unchanged one costs nothing of its hourly limit.
    const response = await fetch("https://api.github.com/repos/rathor21/dogleg-data/issues/191", { cache: "no-cache" });
    problem = response.status === 403 || response.status === 429 ? "limit" : "unreadable";
    const read = response.ok ? readSlate(await response.json()) : null;
    if (read) {
      items = read;
      const targets = new Set(read.map((item) => item && item.target));
      for (const target of Object.keys(done)) if (!targets.has(target)) delete done[target];
      save();
      problem = null;
    }
  } catch {}
  if (items) return show(); // a list on the screen beats a message
  $("count").textContent = "No list yet";
  tell(PROBLEM[problem]);
}

$("again").addEventListener("click", load);
// Back from X, or a day later in the same tab.
document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - loadedAt > 60000) load(); });
load();
`;

const STYLE = `
* { box-sizing: border-box; margin: 0; }
[hidden] { display: none !important; }
html { -webkit-text-size-adjust: 100%; }
body { font: 17px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #141414; background: #dcefd2; overflow-wrap: anywhere; }
header { background: #0c5239; color: #fff; padding: 20px max(16px, env(safe-area-inset-left)) 18px; }
h1 { font-size: 34px; line-height: 1.1; font-weight: 800; }
h1:focus { outline: none; }
#remind { margin-top: 6px; }
main { max-width: 620px; margin: 0 auto; padding: 16px 12px 48px; }
ul { list-style: none; padding: 0; }
.card { background: #fff; border-radius: 14px; padding: 16px; margin-bottom: 16px; }
.who { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 12px; }
.who strong { font-size: 19px; }
.why { margin-top: 6px; }
blockquote { background: #fbfbf6; border: 1px solid #cfdcc8; border-radius: 10px; padding: 14px; margin-top: 12px; font-size: 19px; white-space: pre-wrap; }
a, button, summary { font: inherit; font-weight: 700; min-height: 48px; border-radius: 10px; cursor: pointer; touch-action: manipulation; }
a, button { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; padding: 8px 10px; white-space: nowrap; text-align: center; text-decoration: none; color: #0c5239; background: #fff; border: 2px solid #0c5239; }
.open { width: 100%; min-height: 60px; margin-top: 14px; font-size: 21px; color: #fff; background: #0c5239; }
.open:active { background: #073a28; }
.more { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
.more > * { flex: 1 0 auto; padding: 8px 6px; }
:focus-visible { outline: 3px solid #c8141e; outline-offset: 3px; }
#note { background: #fff; border-radius: 14px; padding: 16px; margin-bottom: 16px; }
#note div { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
summary { padding: 12px 0; }
#done li { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 0; border-top: 1px solid #a9c29f; }
#done p { min-width: 0; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
`;

const html = (nonce) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Comments to send</title>
<style nonce="${nonce}">${STYLE}</style>
</head>
<body>
<header>
<h1 id="count" aria-live="polite" tabindex="-1">Reading the list</h1>
<p id="remind" hidden>In X, be on @doglegdata before you send.</p>
</header>
<main>
<section id="note" hidden>
<p id="words"></p>
<div><button id="again" type="button">Look again</button><a href="${ISSUE}">Open the issue</a></div>
</section>
<ul id="list"></ul>
<details id="done" hidden><summary id="done-count"></summary><ul id="done-list"></ul></details>
<noscript><p>This page needs JavaScript. The comments are on <a href="${ISSUE}">the issue</a>.</p></noscript>
</main>
<script nonce="${nonce}">${LOGIC}${SCRIPT}</script>
</body>
</html>
`;

export function sendPage() {
  const nonce = crypto.randomUUID();
  return new Response(html(nonce), {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "content-security-policy":
        `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src https://api.github.com; ` +
        "base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      "referrer-policy": "no-referrer",
      "x-content-type-options": "nosniff",
      "x-robots-tag": "noindex",
    },
  });
}
