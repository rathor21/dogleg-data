// Sound for HELIOS: a synth (no audio files) and the spoken lines.
// Every pitch comes from one scale, D major pentatonic, so sounds that overlap always agree.

const sndScale = [0, 2, 4, 7, 9];
const sndD1 = 36.708;
const sndHz = (degree, root) =>
  root * 2 ** (Math.floor(degree / 5) + sndScale[((degree % 5) + 5) % 5] / 12);
const sndRand = (lo, hi) => lo + Math.random() * (hi - lo);
const sndClamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const sndSmooth = (x) => { const c = sndClamp(x, 0, 1); return c * c * (3 - 2 * c); };

// Peak level of each kind, its scale steps, the seconds between notes, and how long each rings.
const sndKinds = {
  watch: { peak: 0.022, steps: [[5], [7], [8]], gap: 0, ring: 0.3 },
  scout: { peak: 0.046, steps: [[8], [9]], gap: 0, ring: 0.5, echoes: 3 },
  plan:  { peak: 0.040, steps: [[0, 3], [1, 4], [3, 5]], gap: 0.11, ring: 0.45 },
  fix:   { peak: 0.046, steps: [[4, 2, 5], [3, 1, 5]], gap: 0.075, ring: 0.35 },
  build: { peak: 0.046, steps: [[0, 2, 3], [0, 1, 3], [2, 3, 5]], gap: 0.06, ring: 0.35 },
  gate:  { peak: 0.052, steps: [[5, 5], [8, 8]], gap: 0.062, ring: 0.07, tick: true },
  post:  { peak: 0.060, steps: [[3, 5, 8], [5, 7, 10]], gap: 0.085, ring: 0.7, air: true },
  merge: { peak: 0.072, steps: [[0, 3, 5, 7, 8, 10]], gap: 0.07, ring: 1.5, bloom: true },
};
// Where each agent plays: conductor high glass, evaluator low wood, publisher a pluck between them.
const sndSeats = [{ root: 587.33, lift: 0 }, { root: 293.66, lift: 0 }, { root: 293.66, lift: 3 }];

// The nodes of one sound. They all disconnect when its last source ends.
function sndVoice(ctx, noiseBuffer, out, onFree) {
  const nodes = [];
  const sources = [];
  let pending = 0;
  const bus = ctx.createGain();
  bus.connect(out);
  nodes.push(bus);
  const keep = (node) => { nodes.push(node); return node; };
  const play = (node, from, to, offset) => {
    pending += 1;
    sources.push(node);
    node.onended = () => {
      pending -= 1;
      if (pending) return;
      for (const n of nodes) n.disconnect();
      if (onFree) onFree();
    };
    if (offset === undefined) node.start(from); else node.start(from, offset);
    node.stop(to);
    return keep(node);
  };
  return {
    bus,
    osc(type, hz, from, to) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(hz, from);
      return play(o, from, to);
    },
    noise(from, to) {
      const n = ctx.createBufferSource();
      n.buffer = noiseBuffer;
      n.loop = true;
      return play(n, from, to, Math.random() * noiseBuffer.duration * 0.9);
    },
    gain(value = 0) { const g = ctx.createGain(); g.gain.value = value; return keep(g); },
    filter(type, hz, q = 0.7) {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = hz;
      f.Q.value = q;
      return keep(f);
    },
    pan(value) {
      if (!ctx.createStereoPanner) return keep(ctx.createGain());
      const p = ctx.createStereoPanner();
      p.pan.value = sndClamp(value, -1, 1);
      return keep(p);
    },
    fadeOut(at) {
      bus.gain.setTargetAtTime(0, at, 0.03);
      for (const s of sources) { try { s.stop(at + 0.25); } catch { /* already ended */ } }
    },
  };
}

// Rise to peak, then fall away to silence.
function sndPluck(param, at, attack, peak, decay) {
  param.setValueAtTime(0, at);
  param.linearRampToValueAtTime(peak, at + attack);
  param.exponentialRampToValueAtTime(peak * 0.002, at + attack + decay);
  param.linearRampToValueAtTime(0, at + attack + decay + 0.02);
}

// Grow to peak, hold nothing, cut at the end: the shape of a riser.
function sndSwell(param, at, length, peak, cut) {
  param.setValueAtTime(peak * 0.01, at);
  param.exponentialRampToValueAtTime(peak, at + length);
  param.linearRampToValueAtTime(0, at + length + cut);
}

function sndChain(...nodes) {
  nodes.reduce((a, b) => { a.connect(b); return b; });
}

function sndNoiseBuffer(ctx, seconds) {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

// A large soft hall: decaying noise that gets darker as it fades.
function sndHall(ctx, seconds) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const buffer = ctx.createBuffer(2, length, rate);
  const pre = Math.floor(rate * 0.018);
  for (let c = 0; c < 2; c += 1) {
    const data = buffer.getChannelData(c);
    let low = 0;
    for (let i = pre; i < length; i += 1) {
      const x = (i - pre) / (length - pre);
      const open = 0.05 + 0.6 * (1 - x) ** 3;
      low += open * (Math.random() * 2 - 1 - low);
      data[i] = low * Math.min(1, (i - pre) / (rate * 0.012)) * Math.exp(-6.2 * x) * (1 - x);
    }
  }
  return buffer;
}

function sndSynth(ctx) {
  const node = (make, set) => { const n = ctx[make](); if (set) set(n); return n; };
  const gain = (value) => node('createGain', (g) => { g.gain.value = value; });
  const noiseBuffer = sndNoiseBuffer(ctx, 11.3);

  // Master: everything meets at `mix`, and only `gate` knows about mute.
  const mix = gain(1);
  const rumble = node('createBiquadFilter', (f) => { f.type = 'highpass'; f.frequency.value = 24; });
  const glue = node('createDynamicsCompressor', (c) => {
    c.threshold.value = -15; c.knee.value = 14; c.ratio.value = 2.5; c.attack.value = 0.02; c.release.value = 0.28;
  });
  const limit = node('createDynamicsCompressor', (c) => {
    c.threshold.value = -6; c.knee.value = 0; c.ratio.value = 20; c.attack.value = 0.002; c.release.value = 0.12;
  });
  const master = gain(10 ** (-10 / 20));
  const gate = gain(1);
  const analyser = node('createAnalyser', (a) => { a.fftSize = 1024; });
  sndChain(mix, rumble, glue, limit, master, gate, ctx.destination);
  master.connect(analyser);

  const send = node('createBiquadFilter', (f) => { f.type = 'highpass'; f.frequency.value = 170; });
  const hall = node('createConvolver', (c) => { c.buffer = sndHall(ctx, 4.8); });
  sndChain(send, hall, mix);

  const bed = gain(0);
  const bedDuck = gain(1);
  sndChain(bed, bedDuck, mix);
  const fx = gain(1);
  const fxDuck = gain(1);
  sndChain(fx, fxDuck, mix);
  sndChain(fxDuck, gain(0.55), send);
  const cine = gain(1);
  cine.connect(mix);
  sndChain(cine, gain(0.4), send);

  let live = 0;
  const voice = (out) => { live += 1; return sndVoice(ctx, noiseBuffer, out, () => { live -= 1; }); };

  // ---- the reactor hum: fixed oscillators, moved by slow waves whose periods never line up
  let humming = false;
  function startBed(at) {
    if (humming) return;
    humming = true;
    const wave = (hz, depth, param) => {
      const o = ctx.createOscillator();
      const g = gain(depth);
      o.frequency.value = hz;
      sndChain(o, g);
      g.connect(param);
      o.start(at);
    };
    const warm = node('createBiquadFilter', (f) => { f.type = 'lowpass'; f.frequency.value = 340; f.Q.value = 0.4; });
    wave(0.0313, 90, warm.frequency);
    wave(0.0471, 50, warm.frequency);
    warm.connect(bed);
    const hum = (type, hz, level, drift, out) => {
      const o = ctx.createOscillator();
      const g = gain(level);
      o.type = type;
      o.frequency.value = hz;
      sndChain(o, g);
      g.connect(out);
      wave(drift, level * 0.3, g.gain);
      o.start(at);
    };
    hum('sine', sndD1, 0.0050, 0.041, warm);
    hum('sine', sndD1 * 2, 0.0065, 0.029, warm);
    hum('sine', sndD1 * 2 + 0.17, 0.0022, 0.053, warm);
    hum('sine', sndD1 * 3, 0.0042, 0.037, warm);
    hum('triangle', sndD1 * 4 - 0.11, 0.0034, 0.061, warm);
    hum('sine', sndD1 * 6 + 0.09, 0.0016, 0.073, warm);

    // Far-off tones that swell and go, one at a time more often than not.
    [[10, 0.0137, -0.5], [13, 0.0191, 0.45], [16, 0.0233, 0.1]].forEach(([degree, hz, side]) => {
      const g = gain(0);
      const o = ctx.createOscillator();
      o.frequency.value = sndHz(degree, sndD1 * 4);
      wave(hz, 0.0007, g.gain);
      sndChain(o, g);
      if (ctx.createStereoPanner) sndChain(g, node('createStereoPanner', (p) => { p.pan.value = side; }), bed);
      else g.connect(bed);
      o.start(at);
    });

    const air = (type, hz, q, level, rate, drift) => {
      const n = ctx.createBufferSource();
      n.buffer = noiseBuffer;
      n.loop = true;
      n.playbackRate.value = rate;
      const f = node('createBiquadFilter', (b) => { b.type = type; b.frequency.value = hz; b.Q.value = q; });
      const g = gain(level);
      wave(drift, level * 0.4, g.gain);
      sndChain(n, f, g, bed);
      n.start(at);
    };
    air('bandpass', 5200, 0.5, 0.0016, 1, 0.043);
    air('bandpass', 7400, 0.6, 0.0010, 0.83, 0.059);
    air('lowpass', 210, 0.5, 0.0075, 0.71, 0.067);

    bed.gain.setValueAtTime(0, at);
    bed.gain.linearRampToValueAtTime(0.35, at + 3);
    bed.gain.linearRampToValueAtTime(1, at + 8);
  }

  // ---- cinema: riser and impact, shared by boot and surge
  function riser(v, at, length) {
    // A short gap of near silence before the hit makes the hit feel bigger.
    const rise = Math.max(0.2, length - 0.16);
    const cut = 0.07;
    const top = at + rise;
    const stop = top + cut + 0.05;

    const sub = v.osc('sine', 27.5, at, stop);
    sub.frequency.exponentialRampToValueAtTime(sndD1 * 2, top);
    const subGain = v.gain();
    sndSwell(subGain.gain, at, rise, 0.13, cut);
    sndChain(sub, subGain, v.bus);

    const open = v.filter('lowpass', 110, 1.1);
    open.frequency.setValueAtTime(110, at);
    open.frequency.exponentialRampToValueAtTime(2600, top);
    const tone = v.gain();
    sndSwell(tone.gain, at, rise, 0.028, cut);
    const throb = v.gain(0.75);
    const beat = v.osc('sine', 2.5, at, stop);
    beat.frequency.exponentialRampToValueAtTime(15, top);
    const beatDepth = v.gain(0.25);
    sndChain(beat, beatDepth);
    beatDepth.connect(throb.gain);
    for (const [mult, cents] of [[2, -7], [2, 6], [3, 4], [4, -5]]) {
      const o = v.osc('sawtooth', sndD1 * mult, at, stop);
      o.detune.setValueAtTime(cents - 200, at);
      o.detune.linearRampToValueAtTime(cents, top);
      o.connect(open);
    }
    sndChain(open, throb, tone, v.bus);

    const wind = v.noise(at, stop);
    const band = v.filter('bandpass', 180, 1.3);
    band.frequency.setValueAtTime(180, at);
    band.frequency.exponentialRampToValueAtTime(5600, top);
    const windGain = v.gain();
    sndSwell(windGain.gain, at, rise, 0.055, cut);
    const windPan = v.pan(-0.5);
    if (windPan.pan) {
      windPan.pan.setValueAtTime(-0.5, at);
      windPan.pan.linearRampToValueAtTime(0.35, top);
    }
    sndChain(wind, band, windGain, windPan, v.bus);
  }

  function sparkle(v, at, hz, level, attack, decay, side) {
    const o = v.osc('sine', hz, at, at + attack + decay + 0.05);
    const g = v.gain();
    sndPluck(g.gain, at, attack, level, decay);
    sndChain(o, g, v.pan(side), v.bus);
  }

  function impact(v, at) {
    const sub = v.osc('sine', 104, at, at + 5.7);
    sub.frequency.exponentialRampToValueAtTime(sndD1, at + 0.42);
    const subGain = v.gain();
    sndPluck(subGain.gain, at, 0.014, 0.95, 5.5);
    sndChain(sub, subGain, v.bus);

    // The octave above carries the hit on speakers that cannot play the sub.
    const body = v.osc('triangle', 208, at, at + 3);
    body.frequency.exponentialRampToValueAtTime(sndD1 * 2, at + 0.3);
    const bodyGain = v.gain();
    sndPluck(bodyGain.gain, at, 0.01, 0.42, 2.8);
    sndChain(body, bodyGain, v.bus);

    const thump = v.noise(at, at + 1.3);
    const dark = v.filter('lowpass', 1400, 0.5);
    dark.frequency.setValueAtTime(1400, at);
    dark.frequency.exponentialRampToValueAtTime(80, at + 0.7);
    const thumpGain = v.gain();
    sndPluck(thumpGain.gain, at, 0.008, 0.3, 1.1);
    sndChain(thump, dark, thumpGain, v.bus);

    const spray = v.noise(at, at + 3.4);
    const bright = v.filter('highpass', 3400, 0.5);
    const sprayGain = v.gain();
    sndPluck(sprayGain.gain, at, 0.05, 0.02, 3.2);
    sndChain(spray, bright, sprayGain, v.bus);

    const soft = v.filter('lowpass', 1900, 0.5);
    soft.frequency.setValueAtTime(1900, at);
    soft.frequency.exponentialRampToValueAtTime(420, at + 5);
    soft.connect(v.bus);
    for (const degree of [0, 3, 6, 7, 8, 10]) {
      const o = v.osc('triangle', sndHz(degree, sndD1 * 4), at, at + 8.8);
      o.detune.value = sndRand(-5, 5);
      const g = v.gain();
      sndPluck(g.gain, at, 0.09, 0.065, 8.5);
      sndChain(o, g, soft);
    }
    for (let i = 0; i < 12; i += 1) {
      sparkle(v, at + 0.05 + i * sndRand(0.07, 0.13), sndHz(Math.floor(sndRand(0, 9)), 1174.66),
        0.011, 0.02, sndRand(1.6, 3.4), sndRand(-0.9, 0.9));
    }
  }

  let pendingCine = null; // the riser still on its way to its hit
  function startCine(landsAt) {
    const now = ctx.currentTime;
    if (pendingCine && pendingCine.landsAt > now) pendingCine.voice.fadeOut(now);
    pendingCine = { voice: voice(cine), landsAt };
    return pendingCine.voice;
  }

  function boot() {
    const at = ctx.currentTime;
    const hit = at + 4.2;
    const v = startCine(hit);
    startBed(at);

    // The switch under your finger.
    const click = v.osc('sine', 150, at, at + 0.5);
    click.frequency.exponentialRampToValueAtTime(sndD1 * 2, at + 0.12);
    const clickGain = v.gain();
    sndPluck(clickGain.gain, at, 0.004, 0.13, 0.4);
    sndChain(click, clickGain, v.bus);

    riser(v, at, 4.2);

    // Struck-metal partials played backwards: they swell into the hit.
    [1, 2.756, 5.404, 8.933].forEach((ratio, i) => {
      const from = at + 1.1 + i * 0.35;
      for (const side of [-0.6, 0.6]) {
        const o = v.osc('sine', 293.66 * ratio * (1 + side * 0.003), from, hit);
        const g = v.gain();
        sndSwell(g.gain, from, hit - 0.16 - from, 0.014 / (1 + i * 0.5), 0.07);
        sndChain(o, g, v.pan(side), v.bus);
      }
    });
    // Systems waking up, faster and higher as they come.
    for (let i = 0; i < 14; i += 1) {
      const when = at + 0.5 + 3.4 * (i / 14) ** 0.7;
      sparkle(v, when, sndHz(i % 2 ? i : i + 2, 587.33), 0.009 + i * 0.0006, 0.006, 0.5, i % 2 ? 0.6 : -0.6);
    }
    impact(v, hit);
  }

  function surge(seconds) {
    const length = sndClamp(Number(seconds) || 3, 0.02, 30);
    const at = ctx.currentTime;
    const v = startCine(at + length);
    if (length > 0.6) riser(v, at, length); // any shorter is just the hit
    impact(v, at + length);
  }

  let lastFocus = -1;
  function focus() {
    const at = ctx.currentTime;
    if (at - lastFocus < 0.25 && lastFocus >= 0) return;
    lastFocus = at;
    const v = voice(cine);
    const side = Math.random() < 0.5 ? -0.5 : 0.5;
    const wind = v.noise(at, at + 1.1);
    const band = v.filter('bandpass', 260, 0.9);
    band.frequency.setValueAtTime(260, at);
    band.frequency.exponentialRampToValueAtTime(1500, at + 0.34);
    band.frequency.exponentialRampToValueAtTime(300, at + 1);
    const g = v.gain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(0.075, at + 0.32);
    g.gain.exponentialRampToValueAtTime(0.0002, at + 1);
    g.gain.linearRampToValueAtTime(0, at + 1.05);
    const p = v.pan(side);
    if (p.pan) {
      p.pan.setValueAtTime(side, at);
      p.pan.linearRampToValueAtTime(-side, at + 0.9);
    }
    sndChain(wind, band, g, p, v.bus);
  }

  // ---- events
  function note(v, out, agent, at, hz, level, ring) {
    const end = at + ring + 0.08;
    const amp = v.gain();
    amp.connect(out);
    if (agent === 1) { // wood: a round body and a short knock two octaves up
      sndPluck(amp.gain, at, 0.004, level, ring);
      v.osc('sine', hz, at, end).connect(amp);
      const knock = v.gain();
      sndPluck(knock.gain, at, 0.002, level * 0.4, 0.05);
      sndChain(v.osc('sine', hz * 4, at, at + 0.12), knock, out);
    } else if (agent === 2) { // pluck: two detuned saws behind a closing filter
      sndPluck(amp.gain, at, 0.006, level * 0.85, ring);
      const lid = v.filter('lowpass', hz * 5, 1.2);
      lid.frequency.setValueAtTime(hz * 5, at);
      lid.frequency.exponentialRampToValueAtTime(hz * 1.1, at + ring * 0.6);
      lid.connect(amp);
      for (const cents of [-6, 6]) {
        const o = v.osc('sawtooth', hz, at, end);
        o.detune.value = cents;
        o.connect(lid);
      }
    } else { // glass: a sine whose overtones flash and vanish
      sndPluck(amp.gain, at, 0.003, level, ring);
      const carrier = v.osc('sine', hz, at, end);
      const flash = v.gain();
      sndPluck(flash.gain, at, 0.002, hz * 1.5, 0.12);
      sndChain(v.osc('sine', hz * 3, at, at + 0.2), flash);
      flash.connect(carrier.frequency);
      carrier.connect(amp);
    }
  }

  // In a flood each event becomes one grain of a shared shimmer.
  function grain(agent, kind, at, side, density) {
    const v = voice(fx);
    const level = (kind === 'watch' ? 0.018 : 0.036) * Math.sqrt(10 / density);
    const { root, lift } = sndSeats[agent];
    const o = v.osc(agent === 1 ? 'triangle' : 'sine', sndHz(Math.floor(sndRand(5, 12)) + lift, root), at, at + 0.36);
    const g = v.gain();
    sndPluck(g.gain, at, 0.012, level * sndRand(0.6, 1), 0.3);
    sndChain(o, g, v.pan(side), v.bus);
  }

  let density = 0;
  let lastCall = 0;
  let nextSlot = 0;
  let lastMerge = -10;
  const lastPick = {};
  function event(agentIndex, kind, pan) {
    const now = ctx.currentTime;
    const agent = [0, 1, 2].includes(agentIndex) ? agentIndex : 0;
    const spec = sndKinds[kind] || sndKinds.watch;
    const side = sndClamp(Number(pan) || 0, -1, 1) * 0.85;

    density = density * Math.exp((lastCall - now) / 0.6) + 1 / 0.6; // events a second, smoothed
    lastCall = now;
    const at = Math.max(now + 0.005, nextSlot);
    if (at > now + 0.16 || live > 40) return;
    nextSlot = at + 0.028;

    const fullMerge = kind === 'merge' && at - lastMerge > 0.6;
    if (density > 11 && !fullMerge) { grain(agent, kind, at, side, density); return; }
    if (fullMerge) lastMerge = at;

    const v = voice(fx);
    const out = v.pan(side);
    out.connect(v.bus);
    // A crowd of full sounds gets quieter, so the sum stays level.
    const level = spec.peak / Math.sqrt(Math.max(1, density / 4));
    const { root, lift } = sndSeats[agent];
    let pick = Math.floor(Math.random() * spec.steps.length);
    if (pick === lastPick[kind]) pick = (pick + 1) % spec.steps.length;
    lastPick[kind] = pick;
    spec.steps[pick].forEach((degree, i) => {
      const when = at + i * spec.gap;
      note(v, out, agent, when, sndHz(degree + lift, root), level * (0.8 + 0.2 * (i % 2)), spec.ring);
      if (spec.tick) {
        const g = v.gain();
        sndPluck(g.gain, when, 0.001, level * 1.6, 0.02);
        sndChain(v.noise(when, when + 0.05), v.filter('bandpass', i ? 4200 : 3200, 2.5), g, out);
      }
    });
    for (let i = 1; i <= (spec.echoes || 0); i += 1) {
      note(v, out, agent, at + i * 0.19, sndHz(spec.steps[pick][0] + lift, root), level * 0.42 ** i, spec.ring * 0.7);
    }
    if (spec.air) {
      const band = v.filter('bandpass', 900, 1.1);
      band.frequency.setValueAtTime(900, at);
      band.frequency.exponentialRampToValueAtTime(6000, at + 0.4);
      const g = v.gain();
      sndPluck(g.gain, at, 0.2, level * 0.7, 0.4);
      sndChain(v.noise(at, at + 0.7), band, g, out);
    }
    if (spec.bloom) {
      const thud = v.osc('sine', 120, at, at + 0.9);
      thud.frequency.exponentialRampToValueAtTime(sndD1 * 2, at + 0.12);
      const thudGain = v.gain();
      sndPluck(thudGain.gain, at, 0.008, level * 1.5, 0.8);
      sndChain(thud, thudGain, out);
      const crown = at + spec.gap * 6;
      [5, 8, 10, 11, 13].forEach((degree, i) => {
        sparkle(v, crown + i * 0.05, sndHz(degree, 587.33), level * 0.3, 0.03, 2.6 - i * 0.2, side * 0.4 + (i - 2) * 0.3);
      });
    }
  }

  const glide = (param, to, seconds) => {
    const now = ctx.currentTime;
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(now); else param.cancelScheduledValues(now);
    param.setTargetAtTime(to, now, seconds / 4);
  };
  const samples = new Float32Array(analyser.fftSize);
  return {
    boot, surge, focus, event,
    mute(on, seconds = 0.25) { glide(gate.gain, on ? 0 : 1, seconds); },
    duck(on) {
      glide(bedDuck.gain, on ? 0.32 : 1, on ? 0.35 : 1.6);
      glide(fxDuck.gain, on ? 0.45 : 1, on ? 0.35 : 1.2);
    },
    // Loudness now, 0 to 1. Read before mute, so the picture keeps moving with the sound off.
    meter() {
      analyser.getFloatTimeDomainData(samples);
      let sum = 0;
      for (const s of samples) sum += s * s;
      const db = 10 * Math.log10(sum / samples.length + 1e-12);
      return sndClamp((db + 52) / 38, 0, 1) ** 1.4;
    },
  };
}

// ---- speech

const sndVoiceRanks = [
  /^daniel.*premium/i, /\bryan\b.*natural/i, /\bthomas\b.*natural/i, /^daniel.*enhanced/i,
  /google uk english male/i, /^daniel\b/i, /\b(ryan|thomas|arthur|oliver|jamie|george|noah|alfie|elliot|ethan)\b/i,
];
const sndNotHim = /\bfemale\b|\b(kate|serena|stephanie|martha|hazel|susan|libby|sonia|maisie|abbi|bella|hollie|olivia|fiona|moira|samantha|victoria|karen|tessa|zira|jenny|aria|ava|allison|nicky|catherine|linda|heera|emma|michelle|ana|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|google us english)\b/i;
const sndMan = /\bmale\b|\b(alex|aaron|evan|nathan|tom|guy|davis|david|mark|lee|william|rishi|gordon|christopher|eric|roger|steffan|andrew|brian|james|liam|connor)\b/i;

function sndRankVoices(voices) {
  const score = (voice) => {
    const british = /^en[-_](gb|uk)/i.test(voice.lang);
    const english = /^en/i.test(voice.lang);
    if (!english) return 0;
    if (sndNotHim.test(voice.name)) return british ? 2 : 1;
    const rank = british ? sndVoiceRanks.findIndex((r) => r.test(voice.name)) : -1;
    if (rank >= 0) return 100 - rank;
    if (sndMan.test(voice.name)) return british ? 50 : 40;
    return british ? 45 : 5;
  };
  return voices.map((voice) => ({ voice, rank: score(voice) })).filter((v) => v.rank > 0)
    .sort((a, b) => b.rank - a.rank).map((v) => v.voice);
}

// Pieces of 160 characters or less, cut at sentences first, then commas, then spaces:
// Chrome stalls on anything that takes it more than about 15 seconds to say.
function sndPieces(text) {
  const pieces = [];
  const add = (part, joiner) => {
    const last = pieces.length - 1;
    if (last >= 0 && pieces[last].length + part.length < 160) pieces[last] += joiner + part;
    else pieces.push(part);
  };
  for (const sentence of text.split(/(?<=[.!?\u2026]["')\u2019\u201d]?)\s+/)) {
    if (sentence.length <= 160) { add(sentence, ' '); continue; }
    for (const clause of sentence.split(/(?<=[,;:\u2014])\s+/)) {
      if (clause.length <= 160) { add(clause, ' '); continue; }
      for (const word of clause.split(/\s+/)) add(word, ' ');
    }
  }
  return pieces.filter((p) => /[\p{L}\p{N}]/u.test(p));
}

function sndSyllables(word) {
  const digits = (word.match(/\d/g) || []).length;
  const letters = word.replace(/[^a-z]/gi, '');
  if (letters.length > 1 && letters.length < 6 && letters === letters.toUpperCase()) return letters.length + digits * 2;
  const groups = (letters.toLowerCase().replace(/(?<=[^aeiouyl])e$/, '').match(/[aeiouy]+/g) || []).length;
  return Math.max(1, groups + Math.ceil(digits * 1.6));
}

// When each syllable of a piece falls, in seconds, and how hard it lands.
function sndScore(text) {
  const beats = [];
  const words = [];
  let t = 0.04;
  let seed = 7;
  const noise = () => { seed = (seed * 16807 + text.length) % 2147483647; return (seed % 1000) / 1000; };
  for (const match of text.matchAll(/\S+/g)) {
    const word = match[0];
    const count = sndSyllables(word);
    const stress = count > 2 ? 1 : 0;
    const small = /^(a|an|the|of|to|in|is|and|or|at|for|on|by|are|it)\W*$/i.test(word);
    words.push({ char: match.index, t });
    for (let i = 0; i < count; i += 1) {
      const strong = i === stress || count === 1;
      const length = (small ? 0.13 : 0.19) * (strong ? 1.1 : 0.88) * (0.88 + noise() * 0.24);
      const last = i === count - 1;
      const peak = small ? 0.5 : (strong ? 0.92 : 0.64);
      beats.push({ t, length, peak: peak * (0.82 + noise() * 0.18), floor: last ? 0.1 : 0.34 });
      t += length;
    }
    if (/[.!?\u2026]["')\u2019\u201d]?$/.test(word)) t += 0.42;
    else if (/[,;:\u2014]$/.test(word)) t += 0.22;
    else t += 0.025;
  }
  return { beats, words, length: t };
}

function sndEnvelope(score, t) {
  // The engine is slower than the guess: keep talking, from the middle of the piece.
  const at = t <= score.length ? t : score.length * 0.25 + ((t - score.length) % (score.length * 0.6));
  const beat = score.beats.findLast
    ? score.beats.findLast((b) => b.t <= at)
    : score.beats.filter((b) => b.t <= at).pop();
  if (!beat) return 0;
  const x = (at - beat.t) / beat.length;
  if (x >= 1) return beat.peak * beat.floor * Math.max(0, 1 - (at - beat.t - beat.length) / 0.08);
  const shape = x < 0.28 ? 0.2 + 0.8 * sndSmooth(x / 0.28) : 1 - (1 - beat.floor) * sndSmooth((x - 0.28) / 0.72);
  return beat.peak * shape * (0.94 + 0.06 * Math.sin(at * 78));
}

function sndSpeaker(duck) {
  let synth = null;
  let Utterance = null;
  try {
    synth = globalThis.speechSynthesis || null;
    Utterance = globalThis.SpeechSynthesisUtterance || null;
  } catch { /* blocked by the frame: every line plays silently */ }

  const clock = () => performance.now() / 1000;
  const giveUpAt = clock() + 1.5;
  const badVoices = new Set();
  const waiting = [];
  const dropped = [];
  let muted = false;
  let silentUntil = 0; // after speech fails outright, do not make each line wait to find out again
  let pace = 1;        // how this voice's speed compares with the guess; learned as it talks
  let line = null;
  let part = null;     // the piece being said: { score, began, shift, voiced }
  let turn = 0;        // goes up whenever the engine's pending callbacks stop mattering
  let timer = 0;

  const voices = () => { try { return synth.getVoices() || []; } catch { return []; } };
  if (synth) voices(); // the first call makes Chrome load the list

  // A caller's bug must not stop the queue, and must not be hidden either.
  const fire = (fn) => {
    if (typeof fn !== 'function') return;
    try { fn(); } catch (error) { setTimeout(() => { throw error; }); }
  };
  const after = (seconds, fn) => {
    clearTimeout(timer);
    const mine = turn;
    timer = setTimeout(() => { if (mine === turn) fn(); }, Math.max(0, seconds * 1000));
  };
  let stoppedAt = 0;
  const stopEngine = () => {
    stoppedAt = clock();
    try { synth.cancel(); } catch { /* nothing to stop */ }
  };
  if (synth) stopEngine(); // a reload can leave the last page's line stuck in Chrome's queue

  function begin(voiced) {
    if (part.began) return;
    part.began = clock();
    part.voiced = voiced;
    if (voiced) duck(true);
    if (!line.started) { line.started = true; fire(line.onStart); }
  }

  function playSilently() {
    begin(false);
    part.voiced = false;
    after(part.score.length * pace - (clock() - part.began), nextPiece);
  }

  function speak(tries) {
    // Chrome can lose an utterance that follows a cancel too closely.
    const settle = stoppedAt + 0.09 - clock();
    if (settle > 0) { after(settle, () => speak(tries)); return; }
    const voice = sndRankVoices(voices()).find((v) => !badVoices.has(v.voiceURI));
    if (!voice) { playSilently(); return; }
    turn += 1;
    const mine = turn;
    const current = (fn) => (event) => { if (mine === turn) fn(event); };
    const fail = () => {
      turn += 1;
      stopEngine();
      if (part.began) { playSilently(); return; }
      badVoices.add(voice.voiceURI);
      if (tries > 0) { speak(tries - 1); return; }
      badVoices.clear();
      silentUntil = clock() + 180;
      playSilently();
    };
    const began = () => {
      begin(true);
      after(part.score.length * pace * 1.8 + 3, () => { stopEngine(); nextPiece(); });
    };
    const u = new Utterance(line.pieces[line.index]);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = 0.98;
    u.pitch = 0.9;
    u.volume = 1;
    u.onstart = current(began);
    u.onboundary = current((event) => {
      if (!part.began) began();
      const word = part.score.words.filter((w) => w.char <= event.charIndex).pop();
      if (word) part.shift = word.t - (clock() - part.began) / pace;
    });
    u.onend = current(() => {
      const ratio = part.began ? (clock() - part.began) / part.score.length : 0;
      if (ratio < 0.25) { turn += 1; playSilently(); return; } // ended without really speaking
      if (ratio < 2.2) pace = sndClamp(pace * 0.5 + ratio * 0.5, 0.6, 1.8);
      nextPiece();
    });
    u.onerror = current(fail);
    part.utterance = u; // Chrome forgets to fire `end` on an utterance nobody holds
    after(tries > 0 ? 2.5 : 1.5, fail);
    try { synth.resume(); synth.speak(u); } catch { fail(); }
  }

  function startPiece() {
    part = { score: sndScore(line.pieces[line.index]), began: 0, shift: 0, voiced: false };
    const tryVoice = () => {
      if (muted || !synth || !Utterance || clock() < silentUntil) playSilently();
      else if (!voices().length && clock() < giveUpAt) after(0.1, tryVoice); // covers a missed voiceschanged
      else speak(1);
    };
    tryVoice();
  }

  function nextPiece() {
    turn += 1;
    clearTimeout(timer);
    line.index += 1;
    if (line.index < line.pieces.length) { startPiece(); return; }
    const done = line;
    line = null;
    part = null;
    fire(done.onEnd);
    after(0.2, nextLine);
  }

  function nextLine() {
    if (line) return;
    // Lines that lost their place still get their callbacks, between lines so no caption is cut off.
    for (const d of dropped.splice(0)) { fire(d.onStart); fire(d.onEnd); }
    line = waiting.shift() || null;
    if (!line) { duck(false); return; }
    if (line.pieces.length) { startPiece(); return; }
    const empty = line;
    line = null;
    fire(empty.onStart);
    fire(empty.onEnd);
    after(0, nextLine);
  }

  return {
    say(text, { onStart, onEnd } = {}) {
      const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
      waiting.push({ pieces: sndPieces(clean), index: 0, started: false, onStart, onEnd });
      // One line speaking and two behind it. A newcomer pushes out the oldest line not yet up next.
      const next = line ? 0 : 1;
      if (waiting.length > 2 + next) dropped.push(...waiting.splice(next, 1));
      if (!line) after(0, nextLine);
    },
    mute(on) {
      muted = on;
      if (!on || !part) return;
      turn += 1;
      if (synth) stopEngine();
      playSilently(); // the line finishes on screen, without sound
    },
    // Drop everything being said or waiting. Each line still gets its onEnd.
    hush() {
      turn += 1;
      clearTimeout(timer);
      const ended = [...dropped.splice(0), line, ...waiting.splice(0)].filter(Boolean);
      if (part && part.utterance) stopEngine();
      line = null;
      part = null;
      duck(false);
      for (const l of ended) fire(l.onEnd);
    },
    // 0 to 1 while a line is being said, or null.
    envelope() {
      if (!part || !part.began) return null;
      return sndEnvelope(part.score, Math.max(0, (clock() - part.began) / pace + part.shift));
    },
  };
}

export function createAudio() {
  let ctx = null;
  let synth = null;
  let startedAt = 0;
  let wasRunning = false;
  let triedResume = 0;
  let muted = false;
  let level = 0;
  let levelAt = 0;

  // Sound is decoration: if the browser refuses it, the show goes on without it.
  const attempt = (fn) => { try { return fn(); } catch { return undefined; } };
  const resume = () => attempt(() => { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); });
  const speaker = sndSpeaker((on) => attempt(() => synth && synth.duck(on)));

  // Nothing is scheduled on a clock that is not running, or it would all pile up and play at once.
  const ready = () => {
    if (!synth) return false;
    if (ctx.state === 'running') { wasRunning = true; return true; }
    const now = performance.now();
    if (wasRunning && now - triedResume > 3000) { triedResume = now; resume(); }
    return now - startedAt < 1500;
  };

  return {
    start() {
      attempt(() => {
        if (!ctx) {
          const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
          if (!Context) return;
          ctx = new Context({ latencyHint: 'balanced' });
          synth = sndSynth(ctx);
          startedAt = performance.now();
          if (muted) synth.mute(true, 0);
        }
        if (ctx.state !== 'running') resume();
      });
    },
    get muted() { return muted; },
    setMuted(on) {
      muted = Boolean(on);
      attempt(() => synth && synth.mute(muted));
      attempt(() => speaker.mute(muted));
    },
    boot() { if (ready()) attempt(() => synth.boot()); },
    event(agentIndex, kind, pan) { if (ready()) attempt(() => synth.event(agentIndex, kind, pan)); },
    focus() { if (ready()) attempt(() => synth.focus()); },
    surge(seconds) { if (ready()) attempt(() => synth.surge(seconds)); },
    say(text, callbacks) { attempt(() => speaker.say(text, callbacks || {})); },
    hush() { attempt(() => speaker.hush()); },
    level() {
      const now = performance.now();
      const dt = Math.min(0.1, (now - levelAt) / 1000);
      if (dt < 0.003) return level;
      levelAt = now;
      const sound = (synth && ctx.state === 'running' && attempt(() => synth.meter())) || 0;
      const voice = attempt(() => speaker.envelope());
      const target = typeof voice === 'number' ? Math.max(voice, sound * 0.4) : sound;
      level += (target - level) * (1 - Math.exp(-dt / (target > level ? 0.022 : 0.07)));
      return level;
    },
  };
}
