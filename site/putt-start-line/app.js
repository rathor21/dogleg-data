/*
 * Tool 017, putt start-line lab: the page. Reads the URL state, runs view.js on startline.js, and draws the answer,
 * the split, the top-down picture, the make chance, the chart, the ladder and the coach card.
 */

import { RH, FT, IN, URL_M, LEN_FT, FACE, PATH, SD, PRESETS, make, pMake, roundHalfUp } from "./startline.js";
import { parseQuery, toQuery, pageView, fmt, presetSd, MINUS, PRESET_INFO } from "./view.js";

const $ = (id) => document.getElementById(id);
let st = null;
let checks = null; // 015's real make rates, from data/checks.json

// ------------------------------------------------------------------ helpers

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}
const NUM_RE = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;
function parseNum(s) {
  const t = String(s).trim().replace(MINUS, "-").replace(/[\s,]/g, "");
  if (!NUM_RE.test(t)) return null;
  const x = Number(t);
  return Number.isFinite(x) ? x : null;
}
const sref = (n) => `<a class="sref" href="#s${n}">S${n}</a>`;
const NBSP = "\u00a0";
/** S-numbers in view texts become links. A bracket that holds S-numbers stays on one line (the .srcs span) and a
 * no-break space ties it to the word before it, so "(S1)" never starts a line on its own. */
const linkRefs = (s) => esc(s).replace(/ \(([^()]*?\bS\d{1,2}\b[^()]*)\)|(\()?\bS(\d{1,2})\b(\))?/g, (_, inner, o, n, c) => (
  inner !== undefined
    ? `${NBSP}<span class="srcs">(${inner.replace(/\bS(\d{1,2})\b/g, (__, k) => sref(k))})</span>`
    : `<span class="srcs">${o || ""}${sref(n)}${c || ""}</span>`));
/** A number and its unit never break: "0.83 deg right", "1.25 deg", "62 in 100", "17 in" (playbook, tool 013 c8). */
const keepNumbers = (html) => html.replace(/(\d+(?:\.\d+)? (?:deg(?: (?:right|left))?|in 100|cm|mm|in|ft|m\/s|m)(?![\w/]))/g, '<span class="nw">$1</span>');
const f1 = (x) => x.toFixed(1);
/** The Tour top and elite spreads are S1's, measured relative to each putt's own aim (SOURCES.md S1). */
const relAim = (who) => who.replace(/ deg, /, " deg relative to aim, ");
const snap1 = (x) => roundHalfUp(x, 1) + 0;

function fieldText(el, value) {
  if (document.activeElement === el) return;
  el.value = value;
}
function markBad(key, msg) {
  $(`${key}-in`).classList.toggle("bad", !!msg);
  $(`${key}-err`).textContent = msg || "";
}
const dM = () => (st.m ? st.d : st.d * FT);
const sdNow = () => (st.sd !== null ? st.sd : presetSd(st.c));

// ------------------------------------------------------------------ answer, inputs, split

function renderAnswer(v) {
  $("ans-label").innerHTML = keepNumbers(esc(v.ans_label));
  const deg = v.start_text.replace(/^Starts /, "");
  $("start").innerHTML = `Starts <span class="nw">${esc(deg)}</span>`;
  $("result").innerHTML = keepNumbers(esc(v.result_text));
  $("answer").dataset.result = v.drops ? "drops" : "misses";
}

function renderInputs(v) {
  fieldText($("d-in"), v.len_field);
  fieldText($("f-in"), v.face_field);
  fieldText($("p-in"), v.path_field);
  fieldText($("sd-in"), v.sd_field);
  $("d-unit").textContent = v.unit;
  $("f-side").textContent = v.face_side;
  $("p-side").textContent = v.path_side;
  const lo = st.m ? URL_M[0] : LEN_FT[0], hi = st.m ? URL_M[1] : LEN_FT[1];
  $("d-dn").disabled = st.d <= lo;
  $("d-up").disabled = st.d >= hi;
  const step = st.m ? "0.1 m" : "1 ft";
  $("d-dn").setAttribute("aria-label", `Shorter putt, ${step} down`);
  $("d-up").setAttribute("aria-label", `Longer putt, ${step} up`);
  $("f-dn").disabled = st.f <= FACE[0];
  $("f-up").disabled = st.f >= FACE[1];
  $("p-dn").disabled = st.p <= PATH[0];
  $("p-up").disabled = st.p >= PATH[1];
  $("chips").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(st.sd === null && b.dataset.key === st.c)));
  $("sd-in").classList.toggle("on", st.sd !== null);
  $("spread-note").innerHTML = keepNumbers(linkRefs(v.spread_note));
  $("speed-note").innerHTML = keepNumbers(linkRefs(v.speed_note));
  $("v-dying").setAttribute("aria-pressed", String(st.v === "dying"));
  $("v-firm").setAttribute("aria-pressed", String(st.v === "firm"));
  $("m-off").setAttribute("aria-pressed", String(!st.m));
  $("m-on").setAttribute("aria-pressed", String(st.m));
}

function renderSplit(v) {
  const s = v.split;
  const term = (val, cap, cls = "") => `<span class="term ${cls}"><span class="tv">${esc(val)}</span><span class="tc">${esc(cap)}</span></span>`;
  $("sum").innerHTML = [
    term(`${s.wf} ${"\u00d7"} ${s.face}`, "share \u00d7 face"),
    '<span class="op">+</span>',
    term(`${s.wp} ${"\u00d7"} ${s.path}`, "share \u00d7 path"),
    '<span class="op">=</span>',
    term(s.sum, "start, deg", "t-sum"),
  ].join("");
  $("sum").setAttribute("aria-label", `${s.wf} times ${s.face} plus ${s.wp} times ${s.path} equals ${s.sum} deg`);
  $("split-range").textContent = v.split_range;
  $("split-parts").innerHTML = keepNumbers(esc(v.split_parts));
  $("impact").innerHTML = `<b>Strike point:</b> ${keepNumbers(linkRefs(v.impact_text))}`;
  $("impact-src").innerHTML = keepNumbers(linkRefs(v.impact_text));
}

// ------------------------------------------------------------------ the picture

const BAR_CM = [1, 2, 5, 10, 20, 50, 100];
const BAR_IN = [0.5, 1, 2, 4, 6, 12, 24, 36];
const BALL_R = 0.02134; // m, the 42.67 mm ball (012 S8)

function renderPicture(v) {
  $("picture-readout").innerHTML = keepNumbers(esc(v.picture_readout));
  $("picture-width").innerHTML = keepNumbers(esc(v.picture_width));
  $("picture-fan").innerHTML = keepNumbers(linkRefs(v.picture_fan));
  const box = $("pic");
  const W = Math.max(260, Math.round(box.clientWidth || 320));
  const H = Math.round(Math.min(420, Math.max(250, W * 0.78)));
  const d = dM();
  const sd = sdNow();
  const r = make(d, st.f, st.p, sd, st.v);
  const mu = r.start;
  const rad = (a) => (a * Math.PI) / 180;
  const cx = W / 2;
  const yBall = H - 26, yHole = Math.round(H * 0.2);
  const ky = (yBall - yHole) / d; // px per m along the putt
  const far = (yBall - 4) / ky; // m from the ball to the top edge
  const ext = Math.max(3.2 * RH, 1.12 * (Math.abs(d * Math.tan(rad(mu))) + RH), 1.05 * d * Math.tan(rad(Math.abs(mu) + sd)));
  const kx = (W / 2 - 10) / ext; // px per m sideways
  const X = (along, ang) => cx + along * Math.tan(rad(ang)) * kx;
  const Y = (along) => yBall - along * ky;
  const out = [`<defs><clipPath id="pic-clip"><rect x="0" y="0" width="${W}" height="${H}"/></clipPath></defs>`];
  out.push(`<rect class="p-turf" x="0" y="0" width="${W}" height="${H}"/>`);
  const sw = W / 10;
  for (let i = 1; i < 10; i += 2) out.push(`<rect class="p-stripe" x="${f1(i * sw)}" y="0" width="${f1(sw)}" height="${H}"/>`);
  const fan = (k, cls) => {
    const lo = Math.max(-89, mu - k * sd), hi = Math.min(89, mu + k * sd);
    return `<polygon class="${cls}" points="${f1(cx)},${f1(yBall)} ${f1(X(far, lo))},${f1(Y(far))} ${f1(X(far, hi))},${f1(Y(far))}"/>`;
  };
  out.push(`<g clip-path="url(#pic-clip)">${fan(2, "p-fan2")}${fan(1, "p-fan1")}</g>`);
  // the hole to scale sideways, then its catch width at this speed as a bar under it
  // sideways to scale, lengthwise squashed like the rest of the drawing (at least 6 px so it reads as a hole)
  const hr = RH * kx, hry = Math.max(9, RH * ky, hr * 0.2);
  out.push(`<ellipse class="p-hole" cx="${f1(cx)}" cy="${yHole}" rx="${f1(hr)}" ry="${f1(hry)}"/>`);
  // aim line through the hole centre, start line from the ball
  out.push(`<line class="p-aim" x1="${f1(cx)}" x2="${f1(cx)}" y1="${f1(yBall)}" y2="4"/>`);
  out.push(`<g clip-path="url(#pic-clip)"><line class="p-start" x1="${f1(cx)}" y1="${f1(yBall)}" x2="${f1(X(far, mu))}" y2="${f1(Y(far))}"/></g>`);
  out.push(`<circle class="p-cross ${r.drops ? "in" : "out"}" cx="${f1(X(d, mu))}" cy="${yHole}" r="4"/>`);
  out.push(`<ellipse class="p-ball" cx="${f1(cx)}" cy="${f1(yBall)}" rx="${f1(Math.max(5, BALL_R * kx))}" ry="${f1(Math.max(5, BALL_R * ky, BALL_R * kx * 0.2))}"/>`);
  // The catch width gets its own labeled strip above the drawing, lined up with the hole, so no line crosses it and
  // it cannot pass for a scale bar (playbook, tool 016 c5).
  const ST = 30, ww = r.w_m * kx, cyS = ST / 2;
  const top = [`<rect class="p-strip" x="0" y="0" width="${W}" height="${ST}"/>`, `<line class="p-edge" x1="0" x2="${W}" y1="${ST}" y2="${ST}"/>`];
  top.push(`<line class="p-catch" x1="${f1(cx - ww)}" x2="${f1(cx + ww)}" y1="${cyS}" y2="${cyS}"/>`);
  top.push(`<line class="p-catch-t" x1="${f1(cx - ww)}" x2="${f1(cx - ww)}" y1="${cyS - 5}" y2="${cyS + 5}"/><line class="p-catch-t" x1="${f1(cx + ww)}" x2="${f1(cx + ww)}" y1="${cyS - 5}" y2="${cyS + 5}"/>`);
  const catchLabel = `catch width, ${st.v}`;
  const lw = catchLabel.length * 7.3;
  if (cx - ww - 8 - lw >= 6) top.push(`<text class="p-txt p-catch-l" x="${f1(cx - ww - 8)}" y="${cyS + 4}" text-anchor="end">${catchLabel}</text>`);
  else top.push(`<text class="p-txt p-catch-l" x="${f1(cx + ww + 8)}" y="${cyS + 4}">${catchLabel}</text>`);
  // scale bar in its own strip under the drawing (playbook, tool 016 c5)
  const SB = 32;
  const choices = st.m ? BAR_CM.map((b) => [b / 100, `${b} cm sideways`]) : BAR_IN.map((b) => [b * IN, `${b} in sideways`]);
  const bar = choices.filter(([b]) => b * kx <= W * 0.42).pop() || choices[0];
  const bpx = bar[0] * kx, by = H + SB / 2;
  out.push(`<rect class="p-strip" x="0" y="${H}" width="${W}" height="${SB}"/>`);
  out.push(`<line class="p-edge" x1="0" x2="${W}" y1="${H}" y2="${H}"/>`);
  out.push(`<line class="p-bar" x1="12" x2="${f1(12 + bpx)}" y1="${by}" y2="${by}"/>`);
  out.push(`<line class="p-bar" x1="12" x2="12" y1="${by - 5}" y2="${by + 5}"/><line class="p-bar" x1="${f1(12 + bpx)}" x2="${f1(12 + bpx)}" y1="${by - 5}" y2="${by + 5}"/>`);
  out.push(`<text class="p-txt" x="${f1(20 + bpx)}" y="${by + 4}">${bar[1]}</text>`);
  const label = `Top-down picture. ${v.picture_readout} ${v.picture_width} ${v.picture_fan}`;
  box.innerHTML = `<svg viewBox="0 0 ${W} ${ST + H + SB}" width="${W}" height="${ST + H + SB}" role="img" aria-label="${esc(label)}">${top.join("")}<g transform="translate(0 ${ST})">${out.join("")}</g></svg>`;
  $("picture-legend").innerHTML = [
    `<li><span class="sw sw-aim"></span>Aim line</li>`,
    `<li><span class="sw sw-start"></span>Start line</li>`,
    `<li><span class="sw sw-fan1"></span>1 SD fan</li>`,
    `<li><span class="sw sw-fan2"></span>2 SD fan</li>`,
    `<li><span class="sw sw-catch"></span>Catch width, ${esc(st.v)}</li>`,
  ].join("");
}

// ------------------------------------------------------------------ make chance

function renderChance(v) {
  $("chance-ctx").innerHTML = keepNumbers(linkRefs(v.chance_ctx));
  $("caution").textContent = v.caution;
  $("chance-big").innerHTML = keepNumbers(esc(v.chance_text));
  $("chance-rows").innerHTML = v.chance_rows.map((r) => `<div class="crow"><span class="c-who">${keepNumbers(esc(r.src === "S1" ? relAim(r.who) : r.who))}${r.src ? `${NBSP}<span class="srcs">(${sref(r.src.slice(1))})</span>` : ""}</span><span class="c-val">${esc(r.val)}</span></div>`).join("");
}

// ------------------------------------------------------------------ the chart

function renderChart(v) {
  $("chart-caution").textContent = v.caution;
  $("chart-ctx").innerHTML = keepNumbers(esc(v.chart_ctx));
  $("chart-at").textContent = v.chart_at;
  $("chart-checks").innerHTML = keepNumbers(esc(v.chart_checks));
  const box = $("plot");
  const W = Math.max(280, Math.round(box.clientWidth || 320));
  const H = Math.round(Math.min(330, Math.max(220, W * 0.58)));
  const pad = { l: 40, r: 14, t: checks ? 34 : 10, b: 30 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
  const lo = v.chart_lo, hi = v.chart_hi;
  const toM = (x) => (st.m ? x : x * FT);
  const X = (x) => pad.l + ((x - lo) / (hi - lo)) * pw;
  const Y = (p) => pad.t + (1 - p / 100) * ph;
  const out = [];
  for (const p of [0, 25, 50, 75, 100]) {
    out.push(`<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${f1(Y(p))}" y2="${f1(Y(p))}"/>`);
    out.push(`<text class="tick" x="${pad.l - 6}" y="${f1(Y(p) + 4)}" text-anchor="end">${p}</text>`);
  }
  const ticks = st.m ? [1, 2, 3, 4, 5, 6] : [3, 5, 10, 15, 20];
  ticks.forEach((t, i) => {
    const x = f1(X(t));
    const last = i === ticks.length - 1;
    out.push(`<line class="axis" x1="${x}" x2="${x}" y1="${H - pad.b}" y2="${H - pad.b + 4}"/>`);
    out.push(`<text class="tick" x="${x}" y="${H - pad.b + 17}" text-anchor="${last ? "end" : "middle"}">${t}${last ? ` ${st.m ? "m" : "ft"}` : ""}</text>`);
  });
  out.push(`<line class="axis" x1="${pad.l}" x2="${W - pad.r}" y1="${H - pad.b}" y2="${H - pad.b}"/>`);
  const curve = (mu, sd) => {
    const pts = [];
    for (let i = 0; i <= 80; i++) {
      const x = lo + ((hi - lo) * i) / 80;
      pts.push(`${i ? "L" : "M"}${f1(X(x))},${f1(Y(100 * pMake(toM(x), mu, sd, st.v)))}`);
    }
    return pts.join("");
  };
  // 015's real make rates, all causes, dotted
  if (checks) {
    const line = (key) => {
      const pts = [];
      checks.ft.forEach((ft, i) => {
        const val = checks[key][i];
        const x = st.m ? ft * FT : ft;
        if (val === null || x < lo - 1e-9 || x > hi + 1e-9) return;
        pts.push(`${pts.length ? "L" : "M"}${f1(X(x))},${f1(Y(val))}`);
      });
      return pts.join("");
    };
    // the check lines' label sits in its own band above the 100 line, clear of every curve
    const ly = 14;
    out.push(`<line class="chk chk-tour" x1="${pad.l}" x2="${pad.l + 16}" y1="${ly - 4}" y2="${ly - 4}"/><line class="chk chk-15" x1="${pad.l + 22}" x2="${pad.l + 38}" y1="${ly - 4}" y2="${ly - 4}"/>`);
    out.push(`<text class="tick chk-label" x="${pad.l + 46}" y="${ly}">real make rates, all causes</text>`);
    out.push(`<path class="chk chk-tour" d="${line("tour_pct")}"/>`);
    out.push(`<path class="chk chk-15" d="${line("hcp_15")}"/>`);
  }
  const mu = make(dM(), st.f, st.p, sdNow(), st.v).start;
  out.push(`<path class="ln-tour" d="${curve(0, presetSd("tour"))}"/>`);
  out.push(`<path class="ln-elite" d="${curve(0, presetSd("elite"))}"/>`);
  out.push(`<path class="ln-you" d="${curve(mu, sdNow())}"/>`);
  const mx = f1(X(st.d));
  out.push(`<line class="mark" x1="${mx}" x2="${mx}" y1="${pad.t}" y2="${H - pad.b}"/>`);
  const at = (m, sd) => f1(Y(100 * pMake(dM(), m, sd, st.v)));
  out.push(`<circle class="dot-tour" cx="${mx}" cy="${at(0, presetSd("tour"))}" r="4.5"/>`);
  out.push(`<circle class="dot-elite" cx="${mx}" cy="${at(0, presetSd("elite"))}" r="4.5"/>`);
  out.push(`<circle class="dot-you" cx="${mx}" cy="${at(mu, sdNow())}" r="5.5"/>`);
  const label = `${v.chart_ctx} ${v.chart_at} ${v.chart_rows.map((r) => `${r.who}: ${r.val}`).join("; ")}.`;
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(label)}">${out.join("")}</svg>`;
  const items = v.chart_rows.map((r) => `<li><span class="sw sw-${r.key}"></span><span class="lg-who">${keepNumbers(linkRefs(r.key === "you" ? r.who : relAim(r.who)))}</span><b>${esc(r.val)}</b></li>`);
  items.push(`<li><span class="sw sw-chk-tour"></span><span class="lg-who">Tour, real make rates, all causes, 015</span></li>`);
  items.push(`<li><span class="sw sw-chk-15"></span><span class="lg-who">15 hcp, real make rates, all causes, 015</span></li>`);
  $("chart-legend").innerHTML = items.join("");
}

// ------------------------------------------------------------------ ladder, coach

function renderLadder(v) {
  $("s3-head").hidden = st.m;
  $("ladder-body").innerHTML = v.ladder.map((r) => {
    const s3 = st.m ? "" : /^\d/.test(r.s3) ? `<td class="num s3">${esc(r.s3)}</td>` : `<td class="num words">${esc(r.s3)}</td>`;
    return `<tr class="${r.mine ? "mine" : ""}"><th scope="row">${esc(r.len_text)}</th><td class="num">${esc(r.dying)}</td><td class="num">${esc(r.firm)}</td>${s3}</tr>`;
  }).join("");
  $("ladder-you").innerHTML = keepNumbers(esc(v.ladder_you));
  $("ladder-s3").innerHTML = keepNumbers(linkRefs(v.ladder_s3_line));
  $("ladder-s3").hidden = !v.ladder_s3_line;
}

function renderCoach(v) {
  // The worked putt in the first row ("starts 0.83 deg right") is the model's, so it carries the MODELED tag.
  const tagModeled = (html) => html.replace(/(On this )/, '<span class="tag tag-model">MODELED</span> $1');
  $("coach-card").innerHTML = v.coach.map(([k, val], i) => `<div class="co-row"><dt>${esc(k)}</dt><dd>${(i === 0 ? tagModeled : String)(keepNumbers(linkRefs(val)))}</dd></div>`).join("");
}

// ------------------------------------------------------------------ main loop

function update() {
  const v = pageView(st);
  renderAnswer(v);
  renderInputs(v);
  renderSplit(v);
  renderPicture(v);
  renderChance(v);
  renderChart(v);
  renderLadder(v);
  renderCoach(v);
  const url = `${location.pathname}?${toQuery(st)}${location.hash}`;
  if (url !== `${location.pathname}${location.search}${location.hash}`) history.replaceState(null, "", url);
}

function bindAngle(key, box, word) {
  const el = $(`${key}-in`);
  el.addEventListener("input", () => {
    const x = parseNum(el.value);
    const ok = x !== null && x >= box[0] && x <= box[1];
    markBad(key, ok ? "" : `Type a ${word} from ${fmt(box[0], 1)} to ${fmt(box[1], 1)} deg, right is +.`);
    if (!ok) return;
    st[key] = snap1(x);
    update();
  });
  el.addEventListener("blur", () => { markBad(key, ""); update(); });
  $(`${key}-dn`).addEventListener("click", () => { st[key] = Math.max(box[0], snap1(st[key] - 0.1)); markBad(key, ""); update(); });
  $(`${key}-up`).addEventListener("click", () => { st[key] = Math.min(box[1], snap1(st[key] + 0.1)); markBad(key, ""); update(); });
}

function bind() {
  $("chips").innerHTML = PRESETS.map(([k, sd]) => {
    const info = PRESET_INFO[k];
    return `<button type="button" class="chip" data-key="${k}" aria-pressed="false"><span class="ch-name">${esc(info.name)}</span><span class="ch-src"><b>${fmt(sd, 2)}</b> ${esc(info.src)}</span></button>`;
  }).join("");
  $("chips").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
    st.c = b.dataset.key;
    st.sd = null;
    $("sd-in").value = "";
    markBad("sd", "");
    update();
  }));

  const d = $("d-in");
  d.addEventListener("input", () => {
    const x = parseNum(d.value);
    const box = st.m ? URL_M : LEN_FT;
    const ok = x !== null && x >= box[0] && x <= box[1];
    markBad("d", ok ? "" : st.m ? "Type 0.5 to 6.0 m." : "Type a whole number of feet from 2 to 20.");
    if (!ok) return;
    st.d = st.m ? snap1(x) : roundHalfUp(x, 0);
    update();
  });
  d.addEventListener("blur", () => { markBad("d", ""); update(); });
  const stepD = (dir) => () => {
    if (st.m) st.d = Math.min(URL_M[1], Math.max(URL_M[0], snap1(st.d + dir * 0.1)));
    else st.d = Math.min(LEN_FT[1], Math.max(LEN_FT[0], st.d + dir));
    markBad("d", "");
    update();
  };
  $("d-dn").addEventListener("click", stepD(-1));
  $("d-up").addEventListener("click", stepD(1));

  bindAngle("f", FACE, "face");
  bindAngle("p", PATH, "path");

  const sdIn = $("sd-in");
  sdIn.addEventListener("input", () => {
    if (sdIn.value.trim() === "") {
      markBad("sd", "");
      st.sd = null;
      update();
      return;
    }
    const x = parseNum(sdIn.value);
    const ok = x !== null && x >= SD[0] && x <= SD[1];
    markBad("sd", ok ? "" : "Type a spread from 0.2 to 2.0 deg, or pick a preset.");
    if (!ok) return;
    st.sd = roundHalfUp(x, 2) + 0;
    update();
  });
  sdIn.addEventListener("blur", () => { markBad("sd", ""); update(); });

  $("v-dying").addEventListener("click", () => { st.v = "dying"; update(); });
  $("v-firm").addEventListener("click", () => { st.v = "firm"; update(); });
  $("m-off").addEventListener("click", () => {
    if (!st.m) return;
    st.d = Math.min(LEN_FT[1], Math.max(LEN_FT[0], roundHalfUp(st.d / FT, 0)));
    st.m = false;
    markBad("d", "");
    update();
  });
  $("m-on").addEventListener("click", () => {
    if (st.m) return;
    st.d = Math.min(URL_M[1], Math.max(URL_M[0], snap1(st.d * FT)));
    st.m = true;
    markBad("d", "");
    update();
  });

  $("copy-btn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}${location.pathname}?${toQuery(st)}`);
      $("copy-msg").textContent = "Link copied.";
    } catch (e) {
      $("copy-msg").textContent = "Copy the address bar to share.";
    }
  });
  let last = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === last) return;
    last = window.innerWidth;
    const v = pageView(st);
    renderPicture(v);
    renderChart(v);
  });
}

async function loadChecks() {
  try {
    const res = await fetch("/putt-start-line/data/checks.json");
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    return null;
  }
}

async function start() {
  st = parseQuery(location.search.slice(1));
  checks = await loadChecks();
  $("app").hidden = false;
  bind();
  update();
  $("app-loading").hidden = true;
  window.__startReady = true;
}

start().catch((e) => {
  $("app-loading").hidden = true;
  $("app-error").hidden = false;
  throw e;
});
