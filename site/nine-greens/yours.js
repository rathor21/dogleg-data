// The trophy room: the badges, the record and the collections in a box over the game. And the way to delete it all.
import { badgePanel, badges, collectionPanel, monthPanel, recordPanel } from "./record.js";
import { forgetScores, reachable } from "./service.js";

const $ = (id) => document.getElementById(id);

let now = null, drawn = ""; // what the room would show, and what it was last drawn from

/** Keeps the room up to date. It is drawn while it is open, and only for a change, so a reader keeps the month and the list they opened. */
export function showYours(memory, { calendar, famous, today }) {
  now = { memory, calendar, famous, today };
  if ($("yours").open) draw();
}

export function openRoom() {
  if (!now || $("yours").open) return;
  draw();
  $("yours").showModal();
  $("yours").querySelector(".room").scrollTop = 0;
}

/** Each button for the room, the links to #yours, and the ways out. */
export function wireRoom() {
  const room = $("yours");
  document.addEventListener("click", (e) => {
    const way = e.target.closest?.('[data-room], a[href="#yours"]');
    if (!way) return;
    e.preventDefault();
    openRoom();
  });
  $("room-close").addEventListener("click", () => room.close());
  let beside = false; // a drag that starts in the box and ends beside it is no tap beside it
  room.addEventListener("pointerdown", (e) => { beside = e.target === room; });
  room.addEventListener("click", (e) => { if ((beside && e.target === room) || e.target.closest('a[href="#privacy"]')) room.close(); });
  room.addEventListener("close", () => { // a reload does not open it again
    if (location.hash === "#yours") history.replaceState(history.state, "", location.pathname + location.search);
    if (document.activeElement === document.body) (["next", "answer"].map($).find((el) => el.checkVisibility()) ?? $("view")).focus({ preventScroll: true }); // the game went on, and the button that opened the box is gone
  });
}

function draw() {
  const { memory, calendar, famous, today } = now, { list, before } = memory, { sudden } = memory.settings;
  const from = JSON.stringify([list.map(({ d, m, s, h }) => [d, m, s, h]), before, sudden, today]); // not `sent`: the score service's answer changes no number here
  if (from === drawn) return;
  drawn = from;
  $("record-panel").innerHTML = recordPanel(list, today, undefined, before, { sudden });
  $("badge-panel").innerHTML = badgePanel(badges(list, { calendar, before }));
  $("collection-panel").innerHTML = collectionPanel(list, calendar, famous);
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
