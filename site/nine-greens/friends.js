// Groups on the page: the boards on the result, the offer to start one, and the box that asks for a name. groups.js has the standings and the
// words, service.js the calls. Without an answer from the service the game is what it was.
import { MOST_GROUPS, MOST_MEMBERS, awaited, goodName, groupHtml, groupLink, inviteText, lastWeek, newCode, rival } from "./groups.js";
import { goodCode } from "./memory.js";
import { askGroups } from "./service.js";
import { openShare } from "./share.js";
import { forget } from "./yours.js";

const $ = (id) => document.getElementById(id);

/** `changed` runs when the boards did. `joined` runs once the player is in a group, whose board waits for today's round. */
export function createFriends({ memory, changed, joined }) {
  const set = memory.settings; // set.groups says which groups the player is in, in every tab. Only an answer about groups writes it
  let day = "", code = ""; // today, and the group in the address
  let boards = [], failed = false; // the last answer, and whether the last call got none
  let on = null; // what the result shows: { mine, course }, or null when no board belongs there
  let box = null; // what the box asks for: { code, kind }, where kind is start, join or name
  let last = Promise.resolve(), waiting = 0; // one call at a time, so the answers come in the order of the questions
  let drawn = "";

  const mine = () => set.groups ?? [];
  /** The boards to show, the one in the address first. A group left in another tab is gone from here too. */
  const known = () => boards.filter((g) => g.members.length && (!g.joined || mine().includes(g.code))).sort((a, b) => (b.code === code) - (a.code === code));
  const words = (of) => inviteText(of, { course: on.course, putts: on.mine.reduce((a, b) => a + b, 0) });

  /** The link stands alone on the last line of the words. */
  const invite = (text) => openShare({ text, link: text.split("\n").at(-1), invite: true });

  /** The page speaks of groups once the service has said that it keeps them. */
  function tell() {
    for (const el of document.querySelectorAll("[data-groups]")) el.hidden = (el.dataset.groups === "on") !== Boolean(set.groups);
  }
  /** Each answer settles the crowns too. One goes when its week is over or the player leaves the group. */
  function keep(joined) {
    const groups = joined.map((g) => g.code), crowns = Object.fromEntries(joined.map((g) => [g.code, lastWeek(g, day, set.crowns[g.code])]).filter(([, crown]) => crown));
    if (JSON.stringify([groups, crowns]) !== JSON.stringify([set.groups, set.crowns])) memory.set({ groups, crowns });
    tell();
  }

  /** "Delete my scores" goes first when the service still owes it, or it would take a new name with it. */
  async function call(path, body) {
    waiting++;
    const answer = last.then(async () => (set.forget && (await forget(memory)) === null ? null : askGroups(path, { day, ...body() })));
    last = answer;
    const got = await answer;
    waiting--;
    failed = !got;
    if (got) {
      boards = got;
      keep(got.filter((g) => g.joined));
    }
    return got;
  }

  /** `sure` asks even when this browser knows of no group. */
  async function refresh(sure = false) {
    if (!day || !(sure || code || mine().length)) return;
    await call("/groups", () => ({ ...(code && { code }), ...(set.player && (!set.leaveOut || mine().length) && { player: set.player }) }));
    changed();
  }

  // ---------------------------------------------------------------- the result

  const button = (kind, of, label, main) => `<button class="btn ${main ? "is-green" : "is-plain"}" type="button" data-feature="group-edit" data-${kind}="${of}">${label}</button>`;
  const inviteButton = (i) => `<button class="btn is-green" type="button" id="group-invite${i ? `-${i + 1}` : ""}" data-copy="">Invite friends</button>`;
  /** What a guest or a player alone has to do next stands outside the fold. */
  const buttons = (g, i) => (!g.joined ? { main: button("join", g.code, "Put my name on the board", true) } : g.members.length > 1 ? { buttons: inviteButton(i) + button("name", g.code, "Name or leave") } : { main: inviteButton(i), buttons: button("name", g.code, "Name or leave") });

  /** What stands where the boards go when there is none to show. */
  function instead() {
    if (waiting && (code || mine().length)) return "Getting the group's board.";
    if (failed && mine().length) return "Your group's board did not load. Your score still counts there. Open this page again to see it.";
    return failed && code ? "The group's board did not load. Open the link again to see it." : "";
  }

  function show(what) {
    on = what;
    const list = on ? known() : [], now = new Date();
    const html = list.map((g, i) => groupHtml(g, { today: day, mine: on.mine, now, kept: set.crowns[g.code], unseen: set.leaveOut && g.members.some((m) => m.you && !m.cards[day]), ...buttons(g, i) })).join("") || (on && instead() ? `<section class="group"><p>${instead()}</p></section>` : "");
    $("groups").hidden = !html;
    if (html !== drawn) draw(html);
    for (const [i, g] of list.entries()) if (g.joined) $("groups").children[i].querySelector("[data-copy]").dataset.copy = words(g.code);
    $("friends").hidden = !on || !set.groups || set.leaveOut || mine().length >= MOST_GROUPS || list.some((g) => !g.joined);
    $("friends").querySelector("h2").textContent = mine().length ? "Play another group" : "Play your friends";
  }

  /** New boards in place of the old ones. An open one stays open, and the keyboard keeps its place. */
  function draw(html) {
    const buttons = () => [...$("groups").querySelectorAll("button, summary")], at = buttons().indexOf(document.activeElement), open = [...$("groups").querySelectorAll("details[id][open]")].map((d) => d.id);
    $("groups").innerHTML = drawn = html;
    for (const id of open) if ($(id)) $(id).open = true;
    if (at >= 0) buttons()[at]?.focus({ preventScroll: true });
  }

  $("groups").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b?.dataset.join) return ask("join", b.dataset.join);
    if (b?.dataset.name) return ask("name", b.dataset.name);
    if (!b?.dataset.copy) return;
    e.stopPropagation(); // dd.js would copy the words
    invite(b.dataset.copy);
  });
  $("start-group").addEventListener("click", () => ask("start", newCode()));

  // ---------------------------------------------------------------- the box that asks for a name

  const TITLES = { start: "Play your friends", join: "Put your name on the board", name: "Your name in this group" }, GO = { start: "Make the link", join: "Join the group", name: "Save" };

  function ask(kind, of) {
    const named = boards.filter((g) => g.joined), { name = "" } = (named.find((g) => g.code === of) ?? named[0])?.members.find((m) => m.you) ?? {};
    box = { kind, code: of };
    $("group-title").textContent = TITLES[kind];
    $("group-go").textContent = GO[kind];
    $("group-name").value = name;
    $("group-who").textContent = `A first name or a nickname will do. Anyone with the link sees it, with your putts on today's nine each day.${set.leaveOut && kind !== "name" ? " You left your scores out before. Joining sends them again." : ""}`;
    fault("");
    $("group-leave").hidden = kind !== "name";
    $("group-form").hidden = false;
    $("group-send").hidden = true;
    $("group-box").showModal();
    $("group-name").focus();
  }

  function fault(words) {
    $("group-error").textContent = words;
    $("group-name").setAttribute("aria-invalid", String(Boolean(words)));
  }

  /** A press in the box. Gives the answer, or null. The player may close the box first: then the boards say what came of it. */
  async function press(path, more = {}) {
    const asked = box, buttons = [$("group-go"), $("group-leave")];
    for (const b of buttons) b.disabled = true;
    const got = await call(path, () => ({ player: memory.player(), code: asked.code, ...more }));
    for (const b of buttons) b.disabled = false;
    if (box !== asked) changed();
    else if (!got) fault("Our server did not answer. Try again in a minute.");
    return got;
  }

  $("group-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if ($("group-go").disabled) return;
    const asked = box, name = goodName($("group-name").value), { kind, code: of } = asked;
    if (!name) return fault("Use 1 to 16 letters or numbers.");
    fault("");
    const got = await press("/join", { name });
    if (!got) return;
    const group = got.find((g) => g.code === of);
    if (group.joined) {
      if (set.leaveOut && kind !== "name") memory.set({ leaveOut: false });
      joined();
    }
    if (box !== asked) return;
    if (!group.joined) return fault(group.members.length >= MOST_MEMBERS ? `This group is full. It holds ${MOST_MEMBERS} players.` : `You are in ${MOST_GROUPS} groups already. Leave one first.`);
    if (kind !== "start") return $("group-box").close();
    $("group-title").textContent = "Now send the link";
    $("group-address").textContent = groupLink(of).replace("https://", "");
    $("group-copy").dataset.copy = words(of);
    $("group-form").hidden = true;
    $("group-send").hidden = false;
    $("group-share").focus();
  });
  $("group-leave").addEventListener("click", async () => {
    const asked = box;
    if (!(await press("/leave"))) return;
    boards = boards.filter((g) => g.code !== asked.code); // the answer still has it, as a group to join
    if (asked.code === code) {
      code = "";
      const url = new URL(location.href);
      url.searchParams.delete("g");
      history.replaceState(history.state, "", url);
    }
    if (box === asked) $("group-box").close();
    else changed();
  });
  $("group-share").addEventListener("click", () => invite($("group-copy").dataset.copy));
  $("group-close").addEventListener("click", () => $("group-box").close());
  $("group-box").addEventListener("click", (e) => { if (e.target === $("group-box")) $("group-box").close(); });
  $("group-box").addEventListener("close", () => {
    box = null;
    changed();
    if (!document.activeElement || document.activeElement === document.body) ($("groups").querySelector("summary") ?? $("start-group")).focus({ preventScroll: true }); // the button that opened the box may be gone
  });

  return {
    /** Starts with the day and the address. The answer may come long after the first putt. */
    begin(today, query) {
      day = today;
      const asks = new URLSearchParams(query).get("g");
      code = goodCode(asks) ? asks : "";
      tell();
      refresh();
    },
    refresh, show,
    /** The service took a round and named the player's groups. A browser that knows other ones asks about them: this answer may be older than a join. */
    heard(codes) {
      if (!codes) return; // a service that keeps no groups yet
      if (!set.groups) keep([]);
      refresh(codes.join() !== mine().join());
    },
    /** Another tab wrote to the memory. */
    reread() {
      tell();
      if (boards.filter((g) => g.joined).map((g) => g.code).join() !== mine().join()) refresh();
    },
    rival: () => rival(known(), day, code),
    awaited: () => awaited(known(), day, code),
  };
}
