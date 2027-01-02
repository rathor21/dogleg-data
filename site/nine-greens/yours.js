// The trophy room: the streak, the medals, the golfers, the collections and the stats, in a box over the game. And the way to delete it all.
import { tally } from "../assets/js/dd.js";
import { album, metIn } from "./album.js";
import { medals, nextPrize } from "./medals.js";
import { missLineOf, missPanel } from "./miss.js";
import { monthPanel, nextTint, recordPanel, stats } from "./record.js";
import { forgetScores, reachable } from "./service.js";
import { albumPanel, collectionPanel, medalCard, medalPanel, streakPanel } from "./shelf.js";

const $ = (id) => document.getElementById(id);

let now = null; // what the room shows

/** Keeps the room up to date. It is drawn while it is open. */
export function showYours(memory, { calendar, famous, today }) {
  now = { memory, calendar, famous, today };
  if (memory.met === null) memory.meet(...metIn(memory.list)); // a player from before the album
  if ($("yours").open) draw();
}

/** `at` is the id of the part to start at. */
export function openRoom(at = "") {
  if (!now || $("yours").open) return;
  draw();
  $("yours").showModal();
  countMiss();
  $("yours").querySelector(".room").scrollTop = 0;
  if (at) $(at).scrollIntoView({ block: "center" });
}

let counted = false;
/** A player who sees the line on their miss counts once a page load. Which line it is goes nowhere. */
function countMiss() {
  if (counted || !now || !$("yours").open || !$("stats-fold").open || now.memory.settings.leaveOut || !missLineOf(now.memory.list)) return;
  counted = true;
  tally("feature", "your-miss");
}

/** Each button for the room, the links to #yours, and the ways out. */
export function wireRoom() {
  const room = $("yours");
  $("stats-fold").addEventListener("toggle", countMiss);
  document.addEventListener("click", (e) => {
    const way = e.target.closest?.('[data-room], a[href="#yours"]');
    if (!way) return;
    e.preventDefault();
    openRoom(way.dataset.room);
  });
  $("room-close").addEventListener("click", () => room.close());
  let beside = false; // a drag that starts in the box and ends beside it is no tap beside it
  room.addEventListener("pointerdown", (e) => { beside = e.target === room; });
  room.addEventListener("click", (e) => { if ((beside && e.target === room) || e.target.closest('a[href="#privacy"]')) room.close(); });
  room.addEventListener("close", (e) => {
    if (e.target !== room) return; // the card of one medal
    if (location.hash === "#yours") history.replaceState(history.state, "", location.pathname + location.search); // a reload does not open it again
    if (document.activeElement === document.body) (["next", "answer"].map($).find((el) => el.checkVisibility()) ?? $("view")).focus({ preventScroll: true }); // the game went on, and the button that opened the box is gone
  });
}

/** Draws a panel when it has changed, so the same buttons keep the keyboard's place and a reader keeps the month and the list they opened. */
const shows = new Map();
function fill(id, html) {
  if (shows.get(id) === html) return;
  shows.set(id, html);
  $(id).innerHTML = html;
}

function draw() {
  const { memory, calendar, famous, today } = now, { list, before, met } = memory, { sudden } = memory.settings;
  const s = stats(list, today, before), all = medals({ list, before, calendar, famous, met, sudden, today });
  fill("streak-panel", streakPanel(s, today));
  fill("medal-panel", medalPanel(all, nextPrize({ medals: all, streak: s.streak, tint: nextTint(s) })));
  fill("album-panel", albumPanel(album(list, met), today));
  fill("collection-panel", collectionPanel(list, calendar, famous));
  fill("miss-panel", missPanel(list, today));
  fill("record-panel", recordPanel(list, today, undefined, before, { sudden }));
  $("medal-panel").onclick = (e) => {
    const id = e.target.closest("[data-medal]")?.dataset.medal;
    if (!id) return;
    $("medal-card").innerHTML = medalCard(all.find((m) => m.id === id));
    $("medal-box").showModal();
  };
  $("medal-box").onclick = (e) => { if (e.target === $("medal-box") || e.target.closest("button")) $("medal-box").close(); };
  $("record-panel").onclick = (e) => {
    const month = e.target.closest("[data-month]")?.dataset.month;
    if (!month) return;
    const by = month < $("record-panel").querySelector(".record-month").dataset.shows ? 0 : 1;
    $("record-panel").querySelector(".record-month").outerHTML = monthPanel(list, today, month);
    const buttons = [...$("record-panel").querySelectorAll("[data-month]")];
    (buttons[by].hidden ? buttons[1 - by] : buttons[by]).focus();
  };
}

const rounds = (n) => `${n} round${n === 1 ? "" : "s"}`;

let asking = null; // one call at a time: a second one would delete a round played since

/** Asks the service to delete this player's rounds. How many went, or null when it did not answer. */
export function forget(memory) {
  asking ??= forgetScores(memory.player()).then((gone) => {
    asking = null;
    if (gone !== null) memory.forgotten();
    return gone;
  });
  return asking;
}

/** "Delete my scores" asks once more, deletes, and says what it did. `changed` runs once this browser is clear. */
export function wireForget(memory, changed) {
  const ask = (open) => {
    $("forget-ask").hidden = !open;
    $("forget").hidden = open;
  };
  $("forget").addEventListener("click", () => {
    $("forget-said").textContent = "";
    ask(true);
    $("forget-no").focus();
  });
  $("forget-no").addEventListener("click", () => {
    ask(false);
    $("forget").focus();
  });
  $("forget-yes").addEventListener("click", async () => {
    const here = memory.list.length + (memory.before?.regular?.rounds ?? 0) + (memory.before?.major?.rounds ?? 0);
    ask(false);
    $("forget").focus();
    memory.clear(); // this browser first: it cannot fail
    if (!reachable()) memory.forgotten();
    changed();
    const cleared = here ? `Deleted ${rounds(here)} from this browser.` : "This browser holds no scores now.";
    if (!reachable()) return void ($("forget-said").textContent = cleared);
    $("forget-said").textContent = `${cleared} Asking our server.`;
    const gone = await forget(memory);
    $("forget-said").textContent = gone === null ? `${cleared} Our server did not answer, so the rounds there still stand. We ask again the next time you open this page, or you can press Delete my scores now.`
      : `${cleared} ${gone ? `Deleted ${rounds(gone)} from our database.` : "Our database held none."}`;
  });
}
