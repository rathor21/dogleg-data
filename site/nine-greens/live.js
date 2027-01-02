// A live match: friends on phones of their own, on the same green at once. This file has the box where they meet, what the server has said and
// what it still has to hear. live-service.js is the line, match.js the rules, match-page.js the score and play.js the putts.
import { newCode } from "./groups.js";
import { connect, liveUp } from "./live-service.js";
import { PLAYERS, names } from "./match.js";
import { goodCode } from "./memory.js";

const $ = (id) => document.getElementById(id);
const LINK = "https://doglegdata.com/nine-greens/?match=";
/** What a seat sends on a hole it does not play: the server waits for everybody, and no hand can hit this one. */
const NO_PUTT = "zzzzzz";
const SKIP_MS = 20000; // of silence before the others may go on
const WAIT_MS = 5000, OFF = "Live matches are off right now."; // how long a player waits for a first word from the server, and what they read then
const COUNT_MS = 3000; // from a new match to its first hole, as the server counts
const OVER = { full: "This match is full.", old: "Reload the page to play.", day: "Check the date on your phone.", moved: "This match is open in another tab.", bad: "The match has ended." };

/** Whether the server has a strike, or a skip, of `seat` on hole h. */
function struck(strikes, seat, h) {
  for (let i = 0; i < strikes.length; i++) if (strikes[i][0] === seat && strikes[i][1] === h) return true;
  return false;
}
/** The hole that is open, as the server counts: the first one somebody in the match has no strike on. Asked for each strike of a friend, and those come while a ball rolls. */
export function openHole({ players, strikes }) {
  let least = Infinity;
  for (const p of players) if (p.in) {
    let h = 0;
    while (struck(strikes, p.seat, h)) h++;
    least = Math.min(least, h);
  }
  return least === Infinity ? 0 : least;
}

/**
 * What the server has not heard of ours, after a line that dropped, as frames to send again: the strike for the hole it waits on, and the wish for a
 * rematch. `sent` is our last strike { m, h, p } or null, `asked` whether the player wants another match. A strike for any other hole would only be refused.
 */
export function owed({ m, strikes, players }, seat, { sent, asked }) {
  const me = players.find((p) => p.seat === seat), frames = [];
  const waited = sent?.m === m && me?.in && !struck(strikes, seat, sent.h) && openHole({ players, strikes }) === sent.h;
  if (waited) frames.push({ t: "strike", ...sent });
  if (asked && me && !me.again) frames.push({ t: "again", m });
  return frames;
}

/** Everybody with a part in the match: who was there at its start, and who has left since but has putts in it. */
export const seatsOf = ({ players, strikes }) => [...new Set([...players.filter((p) => p.in).map((p) => p.seat), ...strikes.map(([seat]) => seat)])].sort((a, b) => a - b);

/**
 * `begin({ seats, me, seed, day, strikes })` opens a match, `put(seat, h, p)` takes a strike from elsewhere with p null for a skipped one, and `changed()`
 * runs when something else did. `moved()` runs when the address should name another match, or none.
 * `isOver()` says whether the match on screen has a winner, and `ended()` runs when the player closes the box of a match that broke off.
 * `alone()` opens the match with one phone, for a player who finds the server off. Until join() nothing loads and nothing is asked.
 */
export function createLive({ begin, put, changed, moved, isOver, ended, alone }) {
  let code = "", wire = null, room = null, playing = 0, up = false; // playing: the match on screen, by the server's m
  let sent = null, quietFrom = 0, asked = false; // our last strike { m, h, p }, when the open hole opened, and whether we asked for a rematch
  let waiting = 0; // the timer of a first word from the server. It runs out into off()
  const away = new Map(); // seat -> since when its phone is gone
  const box = $("live-box"), others = () => room?.players.filter((p) => p.here && p.seat !== room.seat) ?? [];

  /** A match that nobody in it is here for any more. Those who came late may start the next one. */
  const dead = () => room?.state === "play" && !room.players.some((p) => p.in && p.here);

  /** The box where friends meet. It closes by itself when the match starts. */
  function lobby(words = "") {
    $("live-alone").hidden = words !== OFF;
    const ready = others().length > 0, busy = room?.state === "play" && !dead();
    $("live-who").innerHTML = (room?.players ?? []).filter((p) => p.here).map(({ seat }) => `<li><i class="seat" style="--ball:${PLAYERS[seat].ball};--on:${PLAYERS[seat].ink}" aria-hidden="true">${PLAYERS[seat].letter}</i>${seat === room.seat ? `You are ${PLAYERS[seat].name}` : PLAYERS[seat].name}</li>`).join("");
    $("live-said").textContent = words || (!room ? "Opening the match." : busy ? "They are playing. You are in the next one." : ready ? "Everybody here?" : "Send the link. Your friend taps it.");
    $("live-go").hidden = Boolean(words) || !ready || busy;
    $("live-send").hidden = Boolean(words) || !room;
    $("live-send").className = `btn ${ready ? "is-plain" : "is-pink"}`;
    $("live-send").dataset.copy = `Putt against me, live. One putt each, closest wins.\n${LINK}${code}`;
    if (!box.open) box.showModal();
    const way = [$("live-go"), $("live-send"), $("live-alone")].find((b) => !b.hidden);
    if (way && document.activeElement === $("live-close")) way.focus(); // the keyboard starts on what to do next
  }

  function heard(frame) {
    if (frame.t === "room") return seen(frame);
    if (frame.t !== "strike" || !room || frame.m !== playing) return;
    room.strikes.push([frame.seat, frame.h, frame.p]);
    opened();
    if (frame.seat === room.seat) changed(); // the receipt of our own
    else put(frame.seat, frame.h, frame.p);
  }
  let was = -1;
  function opened() {
    const h = openHole(room);
    if (h === was) return;
    was = h;
    quietFrom = performance.now();
  }

  /** The whole state. It settles every doubt: what is on screen follows it, and what it lacks of ours goes out again. */
  function seen(next) {
    clearTimeout(waiting);
    room = next;
    for (const { seat, here } of room.players) if (here) away.delete(seat); else if (!away.has(seat)) away.set(seat, performance.now());
    const me = room.players.find((p) => p.seat === room.seat), others = room.players.filter((p) => p.in && p.seat !== room.seat);
    if (room.state !== "play") {
      if (playing && isOver()) return changed();
      if (playing) return end("The match was lost. Start another.");
      return lobby();
    }
    if (!me?.in) return lobby();
    if (room.m !== playing) {
      [playing, sent, asked, was] = [room.m, null, false, -1];
      opened();
      quietFrom += COUNT_MS;
      box.close();
      return begin({ seats: seatsOf(room), me: room.seat, seed: room.seed, day: room.day, strikes: room.strikes.map((s) => [...s]) });
    }
    opened();
    for (const frame of owed(room, room.seat, { sent, asked })) wire.send(frame);
    for (const [seat, h, p] of room.strikes) put(seat, h, p, false); // all of them, then one look at what is new
    const late = room.players.some((p) => p.here && !p.in);
    if (!others.length && !isOver() && late) return void wire.send({ t: "again", m: playing }); // whoever came late wants the next match already
    if (!others.length && !isOver()) return end("Everybody else has left.");
    changed(); // after the last hole the board stays, and its button says who is still here
  }

  function end(words) {
    const ours = wire;
    wire = null;
    code = "";
    ours?.leave();
    moved();
    lobby(words);
  }

  /** No word from the server. The address keeps the match, so a reload tries again. */
  function off() {
    const ours = wire;
    clearTimeout(waiting);
    [wire, waiting] = [null, 0];
    ours?.leave();
    lobby(OFF);
  }

  const live = {
    get on() { return Boolean(wire); },
    get code() { return code; },
    get up() { return up; },
    /** Shows the way into a live match while the server answers, and nothing otherwise. */
    async offer(button) {
      button.hidden = true;
      button.hidden = !(await liveUp());
    },
    async join(day, to = newCode()) {
      live.leave();
      if (!goodCode(to)) return;
      [code, room, playing, sent] = [to, null, 0, null];
      away.clear();
      moved();
      lobby();
      const mine = waiting = setTimeout(off, WAIT_MS), there = await liveUp();
      if (mine !== waiting) return; // closed, or given up on, meanwhile
      if (!there) return off();
      wire = connect({ code, day, heard, line(on) { up = on; changed(); }, over(why) { clearTimeout(waiting); wire = null; code = ""; moved(); lobby(OVER[why] ?? OVER.bad); } });
    },
    leave() {
      const ours = wire, had = code;
      clearTimeout(waiting);
      [wire, room, playing, code, waiting] = [null, null, 0, "", 0];
      ours?.leave();
      if (had) moved();
      if (box.open) box.close();
    },
    strike(h, p) {
      sent = { m: playing, h, p };
      wire?.send({ t: "strike", ...sent });
    },
    /** A hole this seat has no part in. */
    pass(h) { live.strike(h, NO_PUTT); },
    /** Who the server waits for on hole h, this seat left out. */
    waits: (h) => (room?.players ?? []).filter((p) => p.in && p.seat !== room.seat && !struck(room.strikes, p.seat, h)).map((p) => p.seat),
    /** True once the server has everybody's strike for hole h, this seat's too. */
    closed: (h) => !room || openHole(room) > h,
    left: (seat) => !room?.players.some((p) => p.seat === seat && p.in),
    /** Ms until the others may go on without a seat. 0 or less: now. */
    patience: (seat) => SKIP_MS - (performance.now() - Math.min(quietFrom, away.get(seat) ?? Infinity)),
    skip(h, seat) { wire?.send({ t: "skip", m: playing, h, seat }); },
    again() {
      asked = true;
      wire?.send({ t: "again", m: playing });
      changed();
    },
    /** What the button for a rematch says: ours to tap, theirs to answer, or a friend who waits for us. */
    rematch() {
      const want = room?.players.filter((p) => p.again && p.here && p.seat !== room.seat).map((p) => PLAYERS[p.seat].name) ?? [], here = others().map((p) => PLAYERS[p.seat].name);
      if (!here.length) return { words: "Nobody else is here", waits: true };
      return asked ? { words: `Waiting for ${here.length > 1 ? "the others" : here[0]}`, waits: true } : { words: want.length ? `${names(want)} wants a rematch` : "Rematch", waits: false };
    },
  };

  const close = () => {
    const broke = playing > 0;
    live.leave();
    if (broke) ended();
  };
  box.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
  $("live-close").addEventListener("click", close);
  $("live-alone").addEventListener("click", () => {
    live.leave();
    alone();
  });
  $("live-go").addEventListener("click", () => wire?.send(dead() ? { t: "again", m: room.m } : { t: "start" }));
  $("live-send").addEventListener("click", (e) => {
    if (!navigator.share || !matchMedia("(pointer: coarse)").matches) return; // dd.js copies the words
    e.stopPropagation();
    navigator.share({ text: e.currentTarget.dataset.copy }).catch(() => {}); // the player closed the list
  });
  return live;
}
