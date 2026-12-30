// The player's own band under the game: the record, the badges, the collections, and the way to delete it all.
import { badgePanel, badges, collectionPanel, monthPanel, recordPanel } from "./record.js";
import { forgetScores, reachable } from "./service.js";

const $ = (id) => document.getElementById(id);

export function showYours(memory, { calendar, famous, today }) {
  const { list, before } = memory;
  $("yours").hidden = !list.length && !before;
  if ($("yours").hidden) return;
  $("record-panel").innerHTML = recordPanel(list, today, undefined, before);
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
