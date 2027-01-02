// Live matches for Nine Greens: friends on the same greens at once, each putt
// passed on to the others as it is struck.
//
//   GET /ok            -> { ok, v }, so the page offers live play only while this is up
//   GET /match/<code>  a WebSocket. The frames are in the README
//
// One object for each code. It keeps nothing on disk. The room is in memory and,
// for the times the object sleeps, in a copy on each open socket. When the last
// socket closes there is nothing left to read.
// The caller's address is the rate limiter's key and goes nowhere else. Never log a
// request, a frame or an error here.
import { DurableObject } from "cloudflare:workers";

import { Room } from "./room.mjs";

const ORIGINS = ["https://doglegdata.com", "https://www.doglegdata.com"];
const PATH = /^\/match\/([a-z0-9]{12})$/;
const NO = 4000; // the close code after a "no" frame

// A player sends a frame every few seconds. This many in ten is a program.
const MOST_FRAMES = 50;
const FRAMES_MS = 10_000;
const MOST_SOCKETS = 32; // for 8 seats, with the old sockets of those who have connected again

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const origin = request.headers.get("origin");
    // EXTRA_ORIGINS is for a local run and never in wrangler.jsonc.
    const known = ORIGINS.includes(origin) || (env.EXTRA_ORIGINS ?? "").split(",").filter(Boolean).includes(origin);

    if (pathname === "/ok") {
      if (request.method !== "GET") return say(405, { error: "use GET" }, { allow: "GET" });
      return say(200, { ok: true, v: 1 }, { vary: "Origin", ...(known && { "access-control-allow-origin": origin }) });
    }
    const code = PATH.exec(pathname)?.[1];
    if (!code) return say(404, { error: "not found" });
    if (!known) return say(403, { error: "not allowed" });
    if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") return say(426, { error: "use a WebSocket" });
    if (!(await underLimit(request, env.LIMITER))) return say(429, { error: "too many calls" });
    try {
      return await env.MATCHES.getByName(code).fetch(request);
    } catch {
      return say(503, { error: "try again later" }); // the free plan's day is used up, for one
    }
  },
};

function say(status, body, headers = {}) {
  return Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });
}

async function underLimit(request, limiter) {
  if (!limiter) return true;
  const { success } = await limiter.limit({ key: request.headers.get("cf-connecting-ip") ?? "" });
  return success;
}

/** The sockets of one match. What they say is up to the Room. */
export class Match extends DurableObject {
  #room = new Room();
  #seats = new Map(); // socket -> seat
  #counts = new WeakMap(); // socket -> frames lately. A socket that talks this much keeps the object awake

  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    for (const ws of ctx.getWebSockets()) this.#recall(ws);
  }

  fetch() {
    if (this.ctx.getWebSockets().length >= MOST_SOCKETS) return say(503, { error: "try again later" });
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws, text) {
    if (ws.readyState !== WebSocket.OPEN) return; // we have closed it
    const seat = this.#seats.get(ws) ?? null;
    if (this.#floods(ws)) {
      this.#dismiss(ws, "bad");
      if (seat !== null) this.#pass(this.#room.drop(seat, Date.now()));
      return;
    }
    const result = this.#room.receive(seat, text, Date.now());
    if (result.no) {
      this.#dismiss(ws, result.no);
      if (seat !== null) this.#pass(this.#room.drop(seat, Date.now()));
      return;
    }
    if (result.seat !== undefined) this.#sit(ws, result.seat);
    if (result.left) {
      this.#forget(ws);
      shut(ws, [1000]);
    }
    this.#pass(result, ws);
  }

  webSocketClose(ws, code) {
    this.#gone(ws);
    shut(ws, code === 1000 ? [1000] : []); // the browser waits for this answer before its own close event
  }

  webSocketError(ws) {
    this.#gone(ws);
  }

  #gone(ws) {
    // The close may be what woke the object, and then this socket can hold the only copy.
    if (!this.#seats.has(ws)) this.#recall(ws);
    const seat = this.#seats.get(ws);
    if (seat === undefined) return;
    this.#forget(ws);
    this.#pass(this.#room.drop(seat, Date.now()));
  }

  /** Takes a socket back after a sleep, and its copy of the room if it is the newest. */
  #recall(ws) {
    const kept = ws.deserializeAttachment();
    if (!kept) return;
    this.#seats.set(ws, kept.seat);
    const state = JSON.parse(kept.room);
    if (state.rev > this.#room.s.rev) this.#room = new Room(state);
  }

  /** One socket to a seat: an older one with the same key is the same browser's. */
  #sit(ws, seat) {
    for (const [other, its] of this.#seats) if (its === seat) this.#dismiss(other, "moved");
    this.#seats.set(ws, seat);
  }

  #dismiss(ws, why) {
    this.#forget(ws);
    send(ws, JSON.stringify({ t: "no", why }));
    shut(ws, [NO, why]);
  }

  #forget(ws) {
    this.#seats.delete(ws);
    ws.serializeAttachment(null);
  }

  /** Sends first and keeps the copies after, in one turn, so nobody waits for the copies and no frame comes in between. */
  #pass({ all, me }, ws) {
    for (const frame of me) send(ws, JSON.stringify(frame === "room" ? this.#room.view(this.#seats.get(ws)) : frame));
    if (!all.length) return;
    for (const frame of all) {
      const text = frame === "room" ? null : JSON.stringify(frame);
      for (const [each, seat] of this.#seats) send(each, text ?? JSON.stringify(this.#room.view(seat)));
    }
    const room = JSON.stringify(this.#room.s);
    for (const [each, seat] of this.#seats) each.serializeAttachment({ seat, room });
  }

  #floods(ws) {
    const now = Date.now();
    let count = this.#counts.get(ws);
    if (!count || now - count.since > FRAMES_MS) this.#counts.set(ws, (count = { since: now, n: 0 }));
    return ++count.n > MOST_FRAMES;
  }
}

function send(ws, text) {
  try {
    ws.send(text);
  } catch {
    // It has just closed. Its close event does the rest.
  }
}

function shut(ws, reason) {
  try {
    ws.close(...reason);
  } catch {
    // It was closed already.
  }
}
