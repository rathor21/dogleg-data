/* ============================================================
   Augusta 12 scrollytelling chapters (issue #13).
   Canvas 2D, no libraries. Reads data/003_chapters.json once and
   redraws every figure deterministically from it -- the browser
   never invents a number.

   Deterministic hooks (QA / social capture):
     ?chapter=N&step=M   renders that chapter's figure in its
                         settled state inside a capture card sized
                         for a 1080x1350 carousel crop, sets
                         window.__phaseComplete = true once drawn.
     window.__chapterState  {chapter, step} of the active scroll
                             position (updated on scroll too).
   ============================================================ */
(function(){
"use strict";

var DATA_URL = "/augusta-12/data/003_chapters.json";
var AERIAL_MAP_URL = "/augusta-12/data/aerial_map.json";
var AERIAL_IMG_URL = "/assets/img/003_aerial.png";
var TIER_LABELS = {0: "Scratch", 5: "5 handicap", 10: "10 handicap", 15: "15 handicap", 20: "20 handicap"};
var PIN_LABELS = {left: "Left flag", center: "Center flag", sunday: "Sunday flag"};

var qs = new URLSearchParams(location.search);
// No JS-driven animation here (figures redraw instantly on step change,
// never tweened): the only motion this page adds is the step opacity/
// border-color transition in chapters.css, which its own
// prefers-reduced-motion media query already disables.

var chaptersData = null;
var aerialMap = null;
var aerialImg = null;
var aerialReady = false;

window.__chapterState = {chapter: null, step: null};

function fmt1(n){ return (Math.round(n * 10) / 10).toFixed(1); }
function fmtPct(p){ return (Math.round(p * 1000) / 10).toFixed(1) + "%"; }
function cellKey(tier, pin, wind){ return tier + "|" + pin + "|" + (wind ? 1 : 0); }

// ---------------------------------------------------------------
// Top-down projection: every chapter figure draws over 003_aerial.png,
// positioned/scaled through aerial_map.json's own shape-affine (model yd
// -> aerial pixels, analysis/003-augusta-12/art/fit_shapes.py) composed
// with a crop-and-scale that fits the same model-yard viewport this page
// always showed (VIEW_X_MIN/MAX, VIEW_Y_MIN/MAX) into the canvas. No
// separate y-flip is needed here the way the old code-drawn projector
// needed one: the aerial photo and its affine already agree on "tee near
// the bottom, green near the top."
// ---------------------------------------------------------------
var VIEW_X_MIN = -22, VIEW_X_MAX = 22;
var VIEW_Y_MIN = 108, VIEW_Y_MAX = 205;

function applyAerialAffine(affine, x_yd, y_yd){
  return [
    affine[0][0] * x_yd + affine[0][1] * y_yd + affine[0][2],
    affine[1][0] * x_yd + affine[1][1] * y_yd + affine[1][2]
  ];
}

function frontEdgeYd(x_yd, map){
  var f = map.short_affine_blend.front_edge;
  return f.front_edge_at_x0_yd + f.slope_yd_per_yd * x_yd;
}

// modelToAerialPx: model yd -> aerial_final.png pixel, blending
// green_affine / short_affine at the front edge exactly like hero.js's
// project() does (aerial_map.json carries the same short_affine_blend
// shape when a short_affine was needed; see fit_shapes.py).
function modelToAerialPx(x_yd, y_yd, map){
  if (!map.short_affine){
    return applyAerialAffine(map.affine, x_yd, y_yd);
  }
  var fe = frontEdgeYd(x_yd, map);
  var margin = map.short_affine_blend.blend_margin_yd;
  var g = applyAerialAffine(map.affine, x_yd, y_yd);
  if (y_yd >= fe + margin) return g;
  var s = applyAerialAffine(map.short_affine, x_yd, y_yd);
  if (y_yd <= fe - margin) return s;
  var t = Math.min(1, Math.max(0, (y_yd - (fe - margin)) / (2 * margin)));
  return [s[0] + (g[0] - s[0]) * t, s[1] + (g[1] - s[1]) * t];
}

// Every figure draws in CSS pixels, so its words keep their size on any screen. fit() sets the canvas to its box
// times the pixel density and returns the size to draw in. A capture canvas has data-scale and keeps its own size.
function fit(canvas){
  var k = Number(canvas.dataset.scale) || window.devicePixelRatio || 1;
  if (!canvas.dataset.scale){
    canvas.width = Math.round((canvas.clientWidth || 640) * k);
    canvas.height = Math.round((canvas.clientHeight || 640) * k);
  }
  var ctx = canvas.getContext("2d");
  ctx.setTransform(k, 0, 0, k, 0, 0);
  return {ctx: ctx, w: canvas.width / k, h: canvas.height / k};
}

function makeProjector(size){
  var w = size.w, h = size.h;
  if (!aerialReady){
    // Fallback while the aerial map/image are still loading: same model
    // viewport, no image, so a figure requested before boot still gets
    // sane (if imageless) coordinates instead of throwing.
    var xr0 = VIEW_X_MAX - VIEW_X_MIN, yr0 = VIEW_Y_MAX - VIEW_Y_MIN;
    var scale0 = Math.min(w / xr0, h / yr0);
    var offX0 = (w - xr0 * scale0) / 2, offY0 = (h - yr0 * scale0) / 2;
    return {
      scale: scale0,
      drawBase: function(){},
      toPx: function(x_yd, y_yd){
        return [offX0 + (x_yd - VIEW_X_MIN) * scale0, h - (offY0 + (y_yd - VIEW_Y_MIN) * scale0)];
      }
    };
  }

  var corners = [
    [VIEW_X_MIN, VIEW_Y_MIN], [VIEW_X_MAX, VIEW_Y_MIN],
    [VIEW_X_MIN, VIEW_Y_MAX], [VIEW_X_MAX, VIEW_Y_MAX]
  ].map(function(p){ return modelToAerialPx(p[0], p[1], aerialMap); });
  var minAx = Math.min.apply(null, corners.map(function(c){ return c[0]; }));
  var maxAx = Math.max.apply(null, corners.map(function(c){ return c[0]; }));
  var minAy = Math.min.apply(null, corners.map(function(c){ return c[1]; }));
  var maxAy = Math.max.apply(null, corners.map(function(c){ return c[1]; }));
  // Cover-fit (max), not contain-fit: the model viewport (44 x 97 yd,
  // portrait) and this square canvas rarely share an aspect ratio once
  // run through the aerial's own anisotropic px/yd scale, and a
  // contain-fit leaves bare canvas margins a wide dispersion oval (tier
  // 20, say) can visibly spill past. Cover-fit fills the whole canvas,
  // showing a little more surrounding fairway/trees on one axis instead.
  var scale = Math.max(w / (maxAx - minAx), h / (maxAy - minAy));
  var offX = (w - (maxAx - minAx) * scale) / 2;
  var offY = (h - (maxAy - minAy) * scale) / 2;

  // Effective model-yd -> canvas-px scale, for dispersion ovals: the mean
  // magnitude of the affine's two column vectors (px per yd of x, px per
  // yd of y) times the crop-to-canvas scale above. The aerial is close to
  // orthographic (art/README.md), so this isotropic approximation reads
  // the same as the old plain top-down projector did, now driven by the
  // fitted affine instead of a hand-typed constant.
  var A = aerialMap.affine;
  var colX = [A[0][0], A[1][0]], colY = [A[0][1], A[1][1]];
  var magX = Math.hypot(colX[0], colX[1]), magY = Math.hypot(colY[0], colY[1]);
  var modelScale = ((magX + magY) / 2) * scale;
  // Rotation of the model's x-axis (lateral, the oval's "line" axis) as it
  // lands in canvas space -- used to draw ovals at the aerial's own tilt
  // instead of assuming the tee-to-green line is perfectly vertical.
  var rotation = Math.atan2(colX[1], colX[0]);

  return {
    scale: modelScale,
    rotation: rotation,
    drawBase: function(ctx){
      ctx.drawImage(aerialImg, minAx, minAy, maxAx - minAx, maxAy - minAy,
        offX, offY, (maxAx - minAx) * scale, (maxAy - minAy) * scale);
    },
    toPx: function(x_yd, y_yd){
      var a = modelToAerialPx(x_yd, y_yd, aerialMap);
      return [offX + (a[0] - minAx) * scale, offY + (a[1] - minAy) * scale];
    }
  };
}

function readColors(){
  var cs = getComputedStyle(document.documentElement);
  function v(name){ return cs.getPropertyValue(name).trim(); }
  return { ink: v("--ink"), soft: v("--soft"), line: v("--line"), red: v("--red"), blue: v("--h20"), dark: v("--gd"), tile: v("--tile"), text: v("--text") };
}

// The hole itself is now carried entirely by the aerial photograph
// (proj.drawBase, wired through aerial_map.json) -- no code-drawn green
// parallelogram, creek band, or bunker boxes; see chapters.js's header
// comment and makeProjector above.

// tag: words on a white plate, so they read over the photo. at "end" puts the right edge at x.
function tag(ctx, x, y, text, colors, at){
  ctx.font = "600 15px " + colors.text;
  var w = ctx.measureText(text).width + 16;
  if (at === "end") x -= w;
  ctx.fillStyle = colors.tile;
  ctx.fillRect(x, y, w, 26);
  label(ctx, x + 8, y + 18.5, text, colors.ink, {}, colors);
  return w;
}
// The name sits on the side of the creek the shots leave clear.
function waterName(ctx, proj, pin, size){
  var p = pin === "sunday" ? proj.toPx(-4, 129) : proj.toPx(15, 146);
  ctx.font = "600 15px 'Libre Franklin', Helvetica, Arial, sans-serif";
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.fillText("Rae's Creek", Math.min(p[0], size.w - 54), p[1]);
}

function hexA(hex, alpha){
  // hex like #RRGGBB (dd.css tokens); fall back to rgba black if unparsed.
  var m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "rgba(0,0,0," + alpha + ")";
  var n = parseInt(m[1], 16);
  var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return "rgba(" + r + "," + g + "," + b + "," + alpha + ")";
}

function drawPinMarker(ctx, proj, x, y, colors){
  var p = proj.toPx(x, y);
  ctx.lineCap = "round";
  [["#fff", 5], [colors.dark, 2.5]].forEach(function(s){
    ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0], p[1] - 26);
    ctx.strokeStyle = s[0]; ctx.lineWidth = s[1]; ctx.stroke();
  });
  ctx.beginPath(); ctx.moveTo(p[0], p[1] - 27); ctx.lineTo(p[0] + 16, p[1] - 21); ctx.lineTo(p[0], p[1] - 15); ctx.closePath();
  ctx.fillStyle = colors.dark; ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.stroke();
}

function drawOval(ctx, proj, cx, cy, sigmaD, sigmaL, opts){
  // sigmaD is the distance (y) axis sigma, sigmaL the line (x) axis sigma,
  // both in yards. Rotated by proj.rotation (the model's x/lateral axis's
  // own tilt as it lands in the aerial photo, from makeProjector) so the
  // oval sits true to the aerial's actual camera angle instead of assuming
  // the tee-to-green line renders perfectly vertical.
  var c = proj.toPx(cx, cy);
  var rx = sigmaL * proj.scale * opts.nSigma; // along the model's lateral (x) axis
  var ry = sigmaD * proj.scale * opts.nSigma; // along the model's depth (y) axis
  var rotation = proj.rotation || 0; // model x-axis's own tilt in canvas space
  ctx.beginPath();
  ctx.ellipse(c[0], c[1], Math.max(rx, 1), Math.max(ry, 1), rotation, 0, Math.PI * 2);
  if (opts.fill){ ctx.fillStyle = opts.fill; ctx.fill(); }
  ctx.setLineDash(opts.dashed ? [9, 7] : []);
  ctx.strokeStyle = "rgba(7,58,40,.75)"; // a dark edge, so every line reads on grass, sand and water
  ctx.lineWidth = (opts.lineWidth || 3) + 2.5;
  ctx.stroke();
  ctx.strokeStyle = opts.stroke;
  ctx.lineWidth = opts.lineWidth || 3;
  ctx.stroke();
  ctx.setLineDash([]);
}

function label(ctx, x, y, text, color, opts, colors){
  ctx.font = (opts.weight || "600") + " " + (opts.size || 15) + "px " + colors.text;
  ctx.fillStyle = color;
  ctx.textAlign = opts.align || "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(text, x, y);
}

// ---------------------------------------------------------------
// Chapter 1: the shot pattern of all five handicaps, calm, around the
// center flag. White is scratch and red is a 20 handicap.
// ---------------------------------------------------------------
var TIER_COLORS = {0: "#ffffff", 5: "#fbd9e3", 10: "#f6a9c0", 15: "#e85f77", 20: "#c8141e"};
function drawAllTiersFigure(canvas, data){
  var size = fit(canvas), ctx = size.ctx, colors = readColors(), proj = makeProjector(size);
  ctx.clearRect(0, 0, size.w, size.h);
  proj.drawBase(ctx);
  waterName(ctx, proj, "center", size);
  var ref = data.pins.center;
  data.tiers.slice().reverse().forEach(function(tier){
    var cell = data.cells[cellKey(tier, "center", false)];
    drawOval(ctx, proj, ref.x, ref.y, cell.sigma_d_calm_yd, cell.sigma_l_calm_yd, {
      stroke: TIER_COLORS[tier], nSigma: 1, dashed: tier === 15 || tier === 20
    });
  });
  drawPinMarker(ctx, proj, ref.x, ref.y, colors);

  // Sizes in yards, long by wide, from the widest to the tightest.
  var rows = data.tiers.slice().reverse(), x = 10, y = size.h - rows.length * 24 - 22;
  ctx.fillStyle = colors.tile;
  ctx.fillRect(x, y, 226, rows.length * 24 + 12);
  rows.forEach(function(tier, i){
    var cell = data.cells[cellKey(tier, "center", false)], cy = y + 22 + i * 24;
    ctx.fillStyle = colors.dark; ctx.fillRect(x + 8, cy - 10, 14, 12);
    ctx.fillStyle = TIER_COLORS[tier]; ctx.fillRect(x + 10, cy - 8, 10, 8);
    label(ctx, x + 30, cy, TIER_LABELS[tier], colors.ink, {}, colors);
    label(ctx, x + 218, cy, fmt1(cell.sigma_d_calm_yd) + " x " + fmt1(cell.sigma_l_calm_yd), colors.ink, {align: "right"}, colors);
  });
}

// ---------------------------------------------------------------
// Chapters 2 to 4: the pattern at the best aim in red, and at the flag
// in dashed white.
// ---------------------------------------------------------------
function drawPinFigure(canvas, data, pin, tier, wind){
  var size = fit(canvas), ctx = size.ctx, colors = readColors(), proj = makeProjector(size);
  ctx.clearRect(0, 0, size.w, size.h);
  proj.drawBase(ctx);
  waterName(ctx, proj, pin, size);
  var p = data.pins[pin];
  var cell = data.cells[cellKey(tier, pin, wind)];
  drawOval(ctx, proj, p.x, p.y, cell.sigma_d_yd, cell.sigma_l_yd, {stroke: "#fff", nSigma: 1, dashed: true, lineWidth: 2.5});
  drawOval(ctx, proj, cell.aim.x, cell.aim.y, cell.sigma_d_yd, cell.sigma_l_yd, {stroke: colors.red, fill: hexA(colors.red, 0.16), nSigma: 1, lineWidth: 4});
  drawPinMarker(ctx, proj, p.x, p.y, colors);
  var a = proj.toPx(cell.aim.x, cell.aim.y);
  ctx.fillStyle = colors.red; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(a[0], a[1], 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(a[0] - 4, a[1]); ctx.lineTo(a[0] + 4, a[1]); ctx.moveTo(a[0], a[1] - 4); ctx.lineTo(a[0], a[1] + 4); ctx.lineWidth = 2; ctx.stroke();

  tag(ctx, 10, 10, PIN_LABELS[pin] + ", " + TIER_LABELS[tier] + (wind ? ", wind" : ""), colors);
  var side = cell.aim.lateral_offset_yd, deep = cell.aim.carry_adjustment_yd;
  tag(ctx, 10, size.h - 36, "Aim " + fmt1(Math.abs(side)) + " yd " + (side < 0 ? "left" : "right") + ", " + fmt1(Math.abs(deep)) + " yd " + (deep < 0 ? "short" : "long"), colors);
}

// ---------------------------------------------------------------
// Chapter 5: one handicap at the Sunday flag, calm in red and windy in
// blue.
// ---------------------------------------------------------------
function drawWindFigure(canvas, data, tier, showWind){
  var size = fit(canvas), ctx = size.ctx, colors = readColors(), proj = makeProjector(size);
  ctx.clearRect(0, 0, size.w, size.h);
  proj.drawBase(ctx);
  waterName(ctx, proj, "sunday", size);
  var p = data.pins.sunday;
  var calm = data.cells[cellKey(tier, "sunday", false)];
  drawOval(ctx, proj, p.x, p.y, calm.sigma_d_calm_yd, calm.sigma_l_calm_yd, {stroke: colors.red, fill: hexA(colors.red, 0.14), nSigma: 1, lineWidth: 4});
  if (showWind){
    var windy = data.cells[cellKey(tier, "sunday", true)];
    drawOval(ctx, proj, p.x, p.y - data.wind.carry_penalty_yd, windy.sigma_d_yd, windy.sigma_l_yd, {stroke: "#7fc1f5", fill: hexA(colors.blue, 0.16), nSigma: 1, lineWidth: 4});
  }
  drawPinMarker(ctx, proj, p.x, p.y, colors);
  tag(ctx, 10, 10, "Sunday flag, " + TIER_LABELS[tier], colors);
  tag(ctx, 10, size.h - 36, showWind ? "Wind: " + data.wind.carry_penalty_yd + " yd shorter, " + data.wind.dispersion_inflation + " times wider" : "Calm", colors);
}

// ---------------------------------------------------------------
// Chapter 7: per-year bar chart with the model's season mean line.
// Static figures the article states in prose (Anchor 9 / VALIDATION_
// NOTES.md), not part of data/003_chapters.json -- this chapter is
// about the Tour oval's own validation record, not an aim verdict.
// ---------------------------------------------------------------
var HOLE12_YEARS = [
  {year: 2019, avg: 3.053}, {year: 2021, avg: 3.11}, {year: 2022, avg: 3.233},
  {year: 2023, avg: 3.058}, {year: 2024, avg: 3.198}, {year: 2025, avg: 3.139}
];
var MODEL_SEASON_MEAN = 3.1142; // tour.tour_season_analytic_mean(), docs/sources/003_Chapter_Numbers.md, chapter 7

function drawYearBarChart(canvas){
  // Dots, because the scale starts at 3.0 and a bar would have to start at zero.
  var size = fit(canvas), ctx = size.ctx, colors = readColors(), w = size.w, h = size.h;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  var padL = 40, padR = 22, padT = 34, padB = 34, plotW = w - padL - padR, plotH = h - padT - padB, vMin = 3.0, vMax = 3.3;
  function yFor(v){ return padT + plotH * (1 - (v - vMin) / (vMax - vMin)); }
  function across(v, color, dash, width){
    ctx.setLineDash(dash); ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(padL, yFor(v)); ctx.lineTo(w - padR, yFor(v)); ctx.stroke(); ctx.setLineDash([]);
  }
  label(ctx, 0, 15, "Average score on 12", colors.ink, {}, colors);
  [3.0, 3.1, 3.2, 3.3].forEach(function(v){ across(v, colors.line, [], 1); label(ctx, padL - 8, yFor(v) + 5, v.toFixed(1), colors.ink, {align: "right"}, colors); });
  across(MODEL_SEASON_MEAN, colors.red, [9, 6], 3);
  var step = plotW / HOLE12_YEARS.length;
  HOLE12_YEARS.forEach(function(d, i){
    var x = padL + step * (i + 0.5), y = yFor(d.avg);
    ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fillStyle = colors.ink; ctx.fill();
    label(ctx, x, h - 12, String(d.year), colors.ink, {align: "center"}, colors);
    label(ctx, x, d.avg < MODEL_SEASON_MEAN ? y + 24 : y - 14, d.avg.toFixed(w < 420 ? 2 : 3), colors.ink, {align: "center"}, colors);
  });
  var words = "Our model: " + MODEL_SEASON_MEAN.toFixed(3);
  ctx.font = "800 15px " + colors.text;
  label(ctx, w - padR, 15, words, colors.red, {align: "right", weight: "800"}, colors);
}

// ---------------------------------------------------------------
// Step -> figure wiring per chapter.
// ---------------------------------------------------------------
function renderStep(chapterEl, stepEl){
  if (!chaptersData) return;
  var canvas = chapterEl.querySelector("canvas");
  if (!canvas) return;
  var kind = chapterEl.getAttribute("data-figure");
  var tier = parseInt(stepEl.getAttribute("data-tier"), 10);
  var wind = stepEl.getAttribute("data-wind") === "1";
  var pin = stepEl.getAttribute("data-pin");

  if (kind === "all-tiers"){
    drawAllTiersFigure(canvas, chaptersData);
  } else if (kind === "pin-walk"){
    drawPinFigure(canvas, chaptersData, pin, tier, wind);
    updateStatChips(chapterEl, chaptersData, pin, tier, wind);
  } else if (kind === "wind"){
    drawWindFigure(canvas, chaptersData, isNaN(tier) ? 15 : tier, wind);
  } else if (kind === "bar-chart"){
    drawYearBarChart(canvas);
  }
}

function updateStatChips(chapterEl, data, pin, tier, wind){
  var cell = data.cells[cellKey(tier, pin, wind)];
  if (!cell) return;
  function put(name, text){ var el = chapterEl.querySelector('[data-stat="' + name + '"]'); if (el) el.textContent = text; }
  put("water", fmtPct(cell.p_water_at_aim));
  put("water-flag", fmtPct(cell.p_water_at_pin));
  put("green", fmtPct(cell.p_green_at_aim));
  put("green-flag", fmtPct(cell.p_green_at_pin));
  put("delta", cell.delta_vs_at_pin_strokes.toFixed(3));
}

function setActiveStep(chapterEl, stepEl, stepIndex){
  var steps = chapterEl.querySelectorAll(".step");
  steps.forEach(function(s){ s.classList.remove("is-active"); });
  stepEl.classList.add("is-active");
  renderStep(chapterEl, stepEl);
  var chapterIndex = parseInt(chapterEl.getAttribute("data-chapter"), 10);
  window.__chapterState = {chapter: chapterIndex, step: stepIndex};
}

function wireScrolly(){
  var chapters = document.querySelectorAll(".chapter[data-figure]");
  chapters.forEach(function(chapterEl){
    var steps = chapterEl.querySelectorAll(".step");
    if (!steps.length) return;

    // Render the first step immediately so the figure is never blank
    // before the observer fires (also covers reduced-motion / no-IO
    // environments).
    setActiveStep(chapterEl, steps[0], 0);

    // A new width needs a new drawing, or the browser stretches the words.
    var canvas = chapterEl.querySelector("canvas"), wide = canvas.clientWidth;
    if ("ResizeObserver" in window) new ResizeObserver(function(){
      if (canvas.clientWidth === wide) return;
      wide = canvas.clientWidth;
      renderStep(chapterEl, chapterEl.querySelector(".step.is-active") || steps[0]);
    }).observe(canvas);

    if (!("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(entry){
        if (entry.isIntersecting){
          var idx = Array.prototype.indexOf.call(steps, entry.target);
          setActiveStep(chapterEl, entry.target, idx);
        }
      });
    }, {threshold: 0.5, rootMargin: "-15% 0px -35% 0px"});
    steps.forEach(function(s){ io.observe(s); });
  });
}

// ---------------------------------------------------------------
// Deterministic capture mode: ?chapter=N&step=M
// ---------------------------------------------------------------
function buildCaptureCard(chapterEl, stepEl){
  document.body.classList.add("capture-mode");
  chapterEl.classList.add("is-captured");

  var h2 = chapterEl.querySelector("h2");
  var captionSource = stepEl.querySelector(".verdict-line") || stepEl.querySelector("p");
  var caption = captionSource ? captionSource.textContent.trim() : "";

  var card = document.createElement("div");
  card.className = "capture-card";
  card.innerHTML =
    '<div class="capture-title"></div>' +
    '<div class="capture-figure"></div>' +
    '<div class="capture-caption"></div>' +
    '<div class="capture-wordmark">Dogleg Data, doglegdata.com/augusta-12</div>';
  card.querySelector(".capture-title").textContent = h2 ? h2.textContent : "";
  document.body.insertBefore(card, document.body.firstChild);

  // Native card is 1080 CSS px wide (see chapters.css); a 968px canvas
  // (card width minus its 56px side padding) renders every figure at 1:1
  // pixel density or better at the export's deviceScaleFactor 1 capture,
  // never upscaled the way the old 640px canvas was inside the old 420px
  // card (which the social export then upscaled again to 1080, softening
  // it twice over).
  var CAPTURE_CANVAS_PX = 968;
  var figureHost = card.querySelector(".capture-figure");
  var canvas = document.createElement("canvas");
  canvas.width = CAPTURE_CANVAS_PX; canvas.height = chapterEl.getAttribute("data-figure") === "bar-chart" ? 620 : CAPTURE_CANVAS_PX;
  canvas.dataset.scale = 1.7; // draws at 570 wide, so the words come out near 26px
  figureHost.appendChild(canvas);
  card.querySelector(".capture-caption").textContent = caption;

  var origCanvas = chapterEl.querySelector("canvas");
  var kind = chapterEl.getAttribute("data-figure");
  var tier = parseInt(stepEl.getAttribute("data-tier"), 10);
  var wind = stepEl.getAttribute("data-wind") === "1";
  var pin = stepEl.getAttribute("data-pin");
  if (origCanvas) origCanvas.remove();

  if (kind === "all-tiers"){
    drawAllTiersFigure(canvas, chaptersData);
  } else if (kind === "pin-walk"){
    drawPinFigure(canvas, chaptersData, pin, tier, wind);
  } else if (kind === "wind"){
    drawWindFigure(canvas, chaptersData, isNaN(tier) ? 15 : tier, wind);
  } else if (kind === "bar-chart"){
    drawYearBarChart(canvas);
  }

  window.__chapterState = {
    chapter: parseInt(chapterEl.getAttribute("data-chapter"), 10),
    step: Array.prototype.indexOf.call(chapterEl.querySelectorAll(".step"), stepEl)
  };
  // hero.js owns this same global for its own settled-state hook and
  // resets it to false once its own (async-loaded, off-screen in capture
  // mode but still running) animation assets finish loading -- a race
  // that can stomp this capture's own "true" shortly after it is set,
  // well after the QA/social-export reader has already moved on. Pin the
  // flag read-only true from here on, once chapters capture mode has
  // settled, so a later hero.js write can never flip it back.
  try {
    Object.defineProperty(window, "__phaseComplete", {
      configurable: true, enumerable: true,
      get: function(){ return true; },
      set: function(){ /* ignored: capture mode has already settled */ }
    });
  } catch (e) {
    window.__phaseComplete = true;
  }
}

function maybeRenderCaptureMode(){
  var chapterN = qs.get("chapter");
  var stepN = qs.get("step");
  if (chapterN === null) return false;
  var chapterEl = document.querySelector('.chapter[data-chapter="' + chapterN + '"]');
  if (!chapterEl) return false;
  var steps = chapterEl.querySelectorAll(".step");
  var idx = stepN === null ? 0 : parseInt(stepN, 10);
  var stepEl = steps[idx] || steps[0];
  if (!stepEl) return false;
  buildCaptureCard(chapterEl, stepEl);
  return true;
}

// ---------------------------------------------------------------
// Boot
// ---------------------------------------------------------------
function loadAerialImage(){
  return new Promise(function(resolve, reject){
    var img = new Image();
    img.onload = function(){ resolve(img); };
    img.onerror = function(){ reject(new Error("failed to load " + AERIAL_IMG_URL)); };
    img.src = AERIAL_IMG_URL;
  });
}

function init(){
  Promise.all([
    fetch(DATA_URL).then(function(r){ return r.json(); }),
    fetch(AERIAL_MAP_URL).then(function(r){ return r.json(); }),
    loadAerialImage(),
    Promise.all(["600", "800"].map(function(w){ return document.fonts.load(w + " 15px 'Libre Franklin'"); })).catch(function(){})
  ]).then(function(results){
    chaptersData = results[0];
    aerialMap = results[1];
    aerialImg = results[2];
    aerialReady = true;
    var captured = maybeRenderCaptureMode();
    if (!captured) wireScrolly();
  }).catch(function(err){
    console.error("chapters: failed to load " + DATA_URL + " / " + AERIAL_MAP_URL, err);
  });
}

if (document.readyState === "loading"){
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}

})();
