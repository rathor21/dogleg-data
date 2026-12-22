/*
 * Tool 019: the Web Audio scheduler (CONTRACT.md decision 1).
 *
 * Every tone time comes from schedule() (three tones a rep) or beatSchedule() (the steady beat) in tempo.js, and each
 * tone starts with osc.start(ctx0 + t) on the AudioContext clock. A look-ahead loop books the tones that fall in the
 * next LOOKAHEAD_S seconds; setTimeout only wakes that loop and never sets a tone's time. A chunk of reps is booked
 * from one schedule() call; the next chunk starts at the takeaway of the rep after it, read from the same call.
 * The AudioContext is created on the first tap on play, so the page makes no sound before a tap.
 */

import { schedule, beatSchedule } from "./tempo.js";

const REPS = 4; // reps a chunk, tones mode
const BEATS = 16; // beats a chunk, beat mode
const LOOKAHEAD_S = 0.2; // book tones this far ahead of the audio clock
const LOOKAHEAD_HIDDEN_S = 30; // with the screen off or the tab hidden, timers slow down: book further ahead
const WAKE_MS = 25; // how often the loop wakes; it never sets a tone's time
const LEAD_S = 0.12; // the first takeaway, after the tap

const VOICE = {
  takeaway: { f: 660, dur: 0.09, gain: 0.45 },
  top: { f: 880, dur: 0.09, gain: 0.45 },
  impact: { f: 1320, dur: 0.12, gain: 0.6 },
  beat: { f: 990, dur: 0.06, gain: 0.45 },
};

export function createPlayer() {
  let ctx = null;
  let timer = null;
  let plan = null; // { events: [{t, kind}], next: t of the next chunk's first event, mode, st }
  let ctx0 = 0; // audio clock time of the current chunk's t = 0
  let start0 = 0; // audio clock time of the first takeaway or beat
  let idx = 0; // next event in the chunk
  let nodes = [];

  function chunk(st) {
    if (st.sound === "beat") {
      const ts = beatSchedule(st.down_s, BEATS + 1);
      return { events: ts.slice(0, BEATS).map((t) => ({ t, kind: "beat" })), next: ts[BEATS] };
    }
    const ev = schedule(st.back_s, st.down_s, st.pause_s, REPS + 1);
    return { events: ev.slice(0, 3 * REPS), next: ev[3 * REPS].t };
  }

  function tone(at, kind) {
    const v = VOICE[kind];
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = v.f;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(v.gain, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, at + v.dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + v.dur + 0.02);
    nodes.push(osc);
    osc.onended = () => {
      nodes = nodes.filter((n) => n !== osc);
      g.disconnect();
    };
  }

  function loop() {
    timer = null;
    if (!plan) return;
    const ahead = ctx.currentTime + (document.hidden ? LOOKAHEAD_HIDDEN_S : LOOKAHEAD_S);
    for (;;) {
      if (idx >= plan.events.length) {
        ctx0 += plan.next; // the next chunk starts where schedule() puts the rep after this chunk
        idx = 0;
      }
      const e = plan.events[idx];
      if (ctx0 + e.t > ahead) break;
      tone(ctx0 + e.t, e.kind);
      idx++;
    }
    timer = setTimeout(loop, WAKE_MS);
  }

  function silence() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    for (const n of nodes) {
      try {
        n.stop();
      } catch (e) {
        /* already stopped */
      }
    }
    nodes = [];
  }

  document.addEventListener("visibilitychange", () => {
    if (plan && timer !== null) {
      clearTimeout(timer);
      loop();
    }
  });

  return {
    get playing() {
      return plan !== null;
    },
    /** Starts, or restarts with new settings. Call only from a tap (or after one). */
    play(st) {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) throw new Error("This browser has no Web Audio.");
        ctx = new AC();
      }
      if (ctx.state === "suspended") ctx.resume();
      silence();
      plan = { ...chunk(st), st };
      start0 = ctx.currentTime + LEAD_S;
      ctx0 = start0;
      idx = 0;
      loop();
    },
    stop() {
      silence();
      plan = null;
    },
    /** Seconds since the first takeaway or beat on the audio clock, for the visual count. Null when stopped. */
    elapsed() {
      if (!plan || !ctx) return null;
      return ctx.currentTime - start0;
    },
  };
}
