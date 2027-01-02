// A stand-in for the live server, for the checks of this page alone: the frames of workers/live over a real WebSocket, with the room in memory.
// The real one has the limits, the sleep and the waking up. Run the checks against it too: nine-greens-live-check.mjs --server <port>.
import http from "node:http";
import { WebSocketServer } from "ws";

const SILENT_MS = 19500;

export async function standIn() {
  const rooms = new Map(), server = http.createServer((req, res) => res.writeHead(200, { "content-type": "application/json", "access-control-allow-origin": "*" }).end('{"ok":true,"v":1}'));
  const wss = new WebSocketServer({ server });
  wss.on("connection", (ws, req) => {
    const code = req.url.split("/").pop();
    if (!rooms.has(code)) rooms.set(code, { day: "", m: 0, seed: null, state: "wait", players: [], strikes: [], openAt: 0 });
    const room = rooms.get(code);
    let me = null;
    const out = (p, frame) => { if (p.ws?.readyState === 1) p.ws.send(JSON.stringify(frame)); };
    const view = (p) => ({ t: "room", v: 1, seat: p.seat, day: room.day, m: room.m, seed: room.seed, state: room.state, strikes: room.strikes, players: room.players.map((q) => ({ seat: q.seat, here: Boolean(q.ws), in: q.in, again: q.again })) });
    const all = (frame) => { for (const p of room.players) out(p, frame ?? view(p)); };
    const struck = (seat, h) => room.strikes.some(([s, at]) => s === seat && at === h);
    const hole = () => { const inside = room.players.filter((p) => p.in); let h = 0; while (inside.length && inside.every((p) => struck(p.seat, h))) h++; return h; };
    const book = (seat, h, p) => { const was = hole(); room.strikes.push([seat, h, p]); if (hole() !== was) room.openAt = Date.now(); };
    const go = () => {
      Object.assign(room, { m: Math.max(room.m + 1, Math.floor(Date.now() / 1000)), seed: 1 + Math.floor(Math.random() * 999999), state: "play", strikes: [], openAt: Date.now() + 3000 });
      for (const p of room.players) Object.assign(p, { in: Boolean(p.ws), again: false });
      all({ t: "go", m: room.m, seed: room.seed, in: 3000 });
      all();
    };
    const does = {
      hi({ key, day }) {
        me = room.players.find((p) => p.key === key);
        if (!me) room.players.push(me = { seat: room.players.length, key, in: false, again: false });
        me.ws = ws;
        if (room.state === "play" && !me.in) me.again = true; // whoever can only watch wants the next one
        room.day ||= day;
        all();
      },
      start() { if (room.state === "wait" && room.players.filter((p) => p.ws).length > 1) go(); },
      strike({ m, h, p }) {
        if (m !== room.m || h !== hole() || struck(me.seat, h)) return out(me, view(me));
        book(me.seat, h, p);
        all({ t: "strike", m, h, seat: me.seat, p });
      },
      skip({ m, h, seat }) {
        const them = room.players.find((p) => p.seat === seat);
        if (m !== room.m || h !== hole() || struck(seat, h) || Date.now() - Math.min(room.openAt, them.ws ? Infinity : them.goneAt) < SILENT_MS) return out(me, view(me));
        book(seat, h, null);
        all();
      },
      again({ m }) {
        if (m !== room.m) return out(me, view(me));
        me.again = true;
        if (room.players.filter((p) => p.ws && p.again).length > 1) go();
        else all();
      },
      bye() { Object.assign(me, { key: null, ws: null, in: false }); all(); ws.close(1000); },
    };
    ws.on("message", (data) => {
      const text = String(data);
      if (text === "ping") return ws.send("pong");
      const frame = JSON.parse(text);
      does[frame.t](frame);
    });
    ws.on("close", () => { if (me?.ws === ws) { Object.assign(me, { ws: null, goneAt: Date.now() }); all(); } });
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const cut = () => { for (const ws of wss.clients) ws.terminate(); };
  return { port: server.address().port, /** Every line drops, as when the signal goes. */ cut, close() { cut(); server.close(); } };
}
