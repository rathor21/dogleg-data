// The rules of a live match's room: who sits where, which hole is open, which
// strike stands. No Cloudflare in here. The caller brings the clock and the dice.
// It passes putts on and never works out who won.
//
// A seat's key is the only thing that ties it to a browser. The browser makes it
// for this match, and it goes to nobody else.

export const SEATS = 8;
export const LAST_HOLE = 30;
export const COUNTDOWN_MS = 3000;
// The page counts 20 s and its frame may arrive faster than ours did.
export const SILENT_MS = 19_500;
export const EMPTY_MS = 60_000; // with nobody here for this long, the next to arrive gets a new room
export const MOST_SEED = 999_999; // as in site/nine-greens/sudden.js
const MAX_FRAME = 512;
const DAY_MS = 24 * 60 * 60 * 1000;

const KEY = /^[a-z0-9]{16}$/;
const PUTT = /^(?!0{6})[0-9A-Za-z]{6}$/; // theirs.js writes six zeros for "no putt"

const isCount = (n) => Number.isSafeInteger(n) && n >= 0;
const isHole = (h) => isCount(h) && h <= LAST_HOLE;
const isSeat = (s) => isCount(s) && s < SEATS;

const SHAPES = {
  hi: (f) => typeof f.key === "string" && KEY.test(f.key) && typeof f.day === "string",
  start: () => true,
  strike: (f) => isCount(f.m) && isHole(f.h) && typeof f.p === "string" && PUTT.test(f.p),
  skip: (f) => isCount(f.m) && isHole(f.h) && isSeat(f.seat),
  again: (f) => isCount(f.m),
  bye: () => true,
};

/** The frame in a message, or null when it is none of ours. */
export function readFrame(text) {
  if (typeof text !== "string" || text.length > MAX_FRAME) return null;
  let frame;
  try {
    frame = JSON.parse(text);
  } catch {
    return null;
  }
  if (frame === null || typeof frame !== "object" || !Object.hasOwn(SHAPES, frame.t)) return null;
  // Another version may shape its frames another way, so its hi passes as it is.
  if (frame.t === "hi" && isCount(frame.v) && frame.v !== 1) return frame;
  return SHAPES[frame.t](frame) && (frame.t !== "hi" || frame.v === 1) ? frame : null;
}

/** Whether a YYYYMMDD is a real date, at most two from the clock's. Time zones need one, a slow clock the other. */
function isNear(day, now) {
  if (!/^\d{8}$/.test(day)) return false;
  const iso = `${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6)}`, at = Date.parse(iso);
  return !Number.isNaN(at) && new Date(at).toISOString().startsWith(iso) && Math.abs(at / DAY_MS - Math.floor(now / DAY_MS)) <= 2;
}

/** A room nobody has entered. Plain data, so it goes through JSON and back. */
const blank = (m) => ({
  rev: 0, // goes up with each change: after a sleep the newest copy wins
  day: "",
  m,
  seed: null,
  state: "wait",
  hole: 0, // the open hole: each player in the match strikes it or is skipped
  openAt: 0,
  emptyAt: 0,
  players: [], // { seat, key, here, in, again, goneAt }, by seat
  strikes: [], // [seat, hole, signs or null]
});

/**
 * What a frame leads to. `seat` is set when the sender has just sat down, `no`
 * when the sender must go, `left` when they chose to. `all` and `me` are frames to
 * send, and "room" stands for the whole state as each of them sees it.
 */
const SAME = { all: [], me: [] };
const tell = (...all) => ({ all, me: [] });
const answer = (...me) => ({ all: [], me });
const refuse = (why) => ({ ...SAME, no: why });

export class Room {
  constructor(state = blank(0), random = Math.random) {
    this.s = state;
    this.random = random;
  }

  /** One message from the socket in `seat`, or from one that has no seat yet (null). */
  receive(seat, text, now) {
    const frame = readFrame(text);
    if (!frame) return refuse("bad");
    if (frame.t === "hi") return this.#hi(seat, frame, now);
    const player = this.#at(seat);
    if (!player) return refuse("bad");
    const result = this.#act(player, frame, now);
    if (result !== SAME) this.s.rev++;
    return result;
  }

  #act(player, frame, now) {
    switch (frame.t) {
      case "start": return this.#start(now);
      case "strike": return this.#strike(player, frame, now);
      case "skip": return this.#skip(player, frame, now);
      case "again": return this.#again(player, frame, now);
      case "bye": return this.#bye(player, now);
    }
  }

  /** The socket in `seat` is gone. The seat waits for its key. */
  drop(seat, now) {
    const player = this.#at(seat);
    if (!player?.here) return SAME;
    player.here = false;
    player.goneAt = now;
    this.#noteEmpty(now);
    this.s.rev++;
    return tell("room");
  }

  /** The whole state for the one in `seat`. No key is in it. */
  view(seat) {
    const { day, m, seed, state, players, strikes } = this.s;
    return {
      t: "room", v: 1, seat, day, m, seed, state,
      players: players.map((p) => ({ seat: p.seat, here: p.here, in: p.in, again: p.again })),
      strikes,
    };
  }

  #at(seat) {
    return this.s.players.find((p) => p.seat === seat);
  }

  #struck(seat, hole = this.s.hole) {
    return this.s.strikes.some(([s, h]) => s === seat && h === hole);
  }

  #noteEmpty(now) {
    if (!this.s.players.some((p) => p.here)) this.s.emptyAt = now;
  }

  #hi(seat, { v, day, key }, now) {
    if (v !== 1) return refuse("old");
    if (seat !== null) return this.#at(seat)?.key === key ? answer("room") : refuse("bad");
    if (!isNear(day, now)) return refuse("day");

    if (!this.s.players.some((p) => p.here) && now - this.s.emptyAt > EMPTY_MS) {
      this.s = { ...blank(this.s.m), rev: this.s.rev };
    }
    let player = this.s.players.find((p) => p.key === key);
    if (!player) {
      const free = this.#freeSeat();
      if (free === null) return refuse("full");
      player = { seat: free, key, here: true, in: false, again: false, goneAt: 0 };
      this.s.players.push(player);
      this.s.players.sort((a, b) => a.seat - b.seat);
    }
    player.here = true;
    // Somebody who can only watch this match wants the next one.
    if (this.s.state === "play" && !player.in) player.again = true;
    this.s.day ||= day;
    this.s.rev++;
    return { ...tell("room"), seat: player.seat };
  }

  /** The lowest seat nobody has. In a full room, the one left longest by somebody with no part in this match. */
  #freeSeat() {
    for (let seat = 0; seat < SEATS; seat++) if (!this.#at(seat)) return seat;
    const [left] = this.s.players
      .filter((p) => !p.here && !p.in && !this.s.strikes.some(([s]) => s === p.seat))
      .sort((a, b) => a.goneAt - b.goneAt);
    if (!left) return null;
    this.s.players.splice(this.s.players.indexOf(left), 1);
    return left.seat;
  }

  #start(now) {
    if (this.s.state === "play") return SAME; // the other of two at once
    if (this.s.players.filter((p) => p.here).length < 2) return answer("room");
    return this.#go(now);
  }

  #go(now) {
    const s = this.s;
    // The clock keeps m going up after a restart has lost the room, so a frame from
    // a lost match never fits a new one.
    s.m = Math.max(s.m + 1, Math.floor(now / 1000));
    s.seed = 1 + Math.floor(this.random() * MOST_SEED);
    s.state = "play";
    s.hole = 0;
    s.openAt = now + COUNTDOWN_MS;
    s.strikes = [];
    s.players = s.players.filter((p) => p.key !== null);
    for (const p of s.players) Object.assign(p, { in: p.here, again: false });
    return tell({ t: "go", m: s.m, seed: s.seed, in: COUNTDOWN_MS }, "room");
  }

  #strike(player, { m, h, p }, now) {
    const s = this.s;
    if (m !== s.m || !player.in || h !== s.hole || this.#struck(player.seat)) return answer("room");
    s.strikes.push([player.seat, h, p]);
    this.#openNext(now);
    return tell({ t: "strike", m, h, seat: player.seat, p });
  }

  #skip(player, { m, h, seat }, now) {
    const s = this.s, other = this.#at(seat);
    const fits = m === s.m && h === s.hole && player.in && other?.in && other !== player && !this.#struck(seat);
    if (!fits || now - this.#silentSince(other) < SILENT_MS) return answer("room");
    s.strikes.push([seat, h, null]);
    this.#openNext(now);
    return tell("room");
  }

  /** Coming back does not start the wait again, or a phone that drops and returns could hold up a hole for good. */
  #silentSince(p) {
    return p.here ? this.s.openAt : Math.min(this.s.openAt, p.goneAt);
  }

  #openNext(now) {
    const playing = this.s.players.filter((p) => p.in);
    if (!playing.length || !playing.every((p) => this.#struck(p.seat))) return;
    this.s.hole++;
    this.s.openAt = now;
  }

  #again(player, { m }, now) {
    const s = this.s;
    if (s.state !== "play" || m !== s.m) return answer("room");
    player.again = true;
    // Two who came late cannot cut short a match that others are in.
    const mayCall = player.in || !s.players.some((p) => p.in && p.here);
    if (mayCall && s.players.filter((p) => p.here && p.again).length >= 2) return this.#go(now);
    return tell("room");
  }

  #bye(player, now) {
    const s = this.s;
    // A seat with putts in this match stays taken, so its color keeps its owner.
    if (s.strikes.some(([seat]) => seat === player.seat)) {
      Object.assign(player, { key: null, here: false, in: false, again: false, goneAt: now });
    } else {
      s.players.splice(s.players.indexOf(player), 1);
    }
    if (s.state === "play") this.#openNext(now);
    this.#noteEmpty(now);
    return { ...tell("room"), left: true };
  }
}
