/*
 * The model code as it stood inside tool.html before the redesign, copied line for line. parity.mjs runs it
 * beside teeshot.js over every input to prove the move changed no number. Nothing on the site loads this file.
 */
export function oldPage(DATA) {
const HOLES = DATA.holes;
const DRIVES = DATA.drives;
function holeIdx(h){ return (h-280)/10; }
function driveIdx(d){ return (d-140)/5; }

// Standard normal CDF via the Abramowitz-Stegun erf approximation (7.1.26):
// max error ~1.5e-7 on erf, ample against the blob's 4-decimal rounding.
function erf(x){
  const sign = x < 0 ? -1 : 1;
  x = Math.abs(x);
  const a1=0.254829592, a2=-0.284496736, a3=1.421413741, a4=-1.453152027, a5=1.061405429, p=0.3275911;
  const t = 1/(1+p*x);
  const y = 1 - (((((a5*t+a4)*t)+a3)*t+a2)*t+a1)*t*Math.exp(-x*x);
  return sign*y;
}
function Phi(z){ return 0.5*(1+erf(z/Math.SQRT2)); }

// Mirrors model.hazard_share: below the 36-yd reference width, a growing
// share of the trouble zone is priced at the OB cost instead of playable
// trouble (rev 5); zero at or above the reference, 1.0 at the floor width.
function hazardShare(W){
  const ref = DATA.geometry.hazard_ref_width;
  const floor = DATA.geometry.hazard_floor_width;
  if(W >= ref) return 0;
  return Math.min(1, (ref - W) / (ref - floor));
}
// Blended trouble increment at width W, per tier.
function tcAt(tier, W){
  const h = hazardShare(W);
  return (1 - h) * DATA.tc_pl[tier] + h * DATA.tc_hz[tier];
}
// Mirrors model._lie_probs: fairway/trouble odds from a club's lateral sd
// and the chosen fairway width; rough is the residual so the three sum to 1.
// The rough band scales with W/ref below the reference width (rev 5).
function lieProbs(sdLat, W){
  const fw = W/2;
  const edge = fw + DATA.geometry.rough_band * Math.min(W / DATA.geometry.hazard_ref_width, 1);
  const pFw = Phi(fw/sdLat) - Phi(-fw/sdLat);
  const pTr = 2*(1-Phi(edge/sdLat));
  return { fairway: pFw, trouble: pTr, rough: 1 - pFw - pTr };
}

// Mirrors model.score_components' decomposition:
//   E(W) = base + p_fw(W)*gap + p_tr(W)*((1-h(W))*tc_pl + h(W)*tc_hz)
// Exact indexing on the base/gap grids (hi/di are grid indices, not yards).
function scoreAt(tier, club, hi, di, W){
  const base = DATA.base[tier][club][hi][di];
  const gap = DATA.gap[tier][club][hi][di];
  const tcEff = tcAt(tier, W);
  const sdLat = DATA.sd_lat[tier][club];
  const p = lieProbs(sdLat, W);
  return base + p.fairway * gap + p.trouble * tcEff;
}

// scoreAt requires drive to land exactly on the DRIVES grid (5-yd steps).
// The backup club's equivalent-driver distance rarely does, so this
// linearly interpolates base and gap between the two nearest grid points on
// the same hole row, then applies the width-aware lie mix on top.
function scoreAtInterp(tier, club, hi, drive, W){
  const baseRow = DATA.base[tier][club][hi];
  const gapRow = DATA.gap[tier][club][hi];
  const tcEff = tcAt(tier, W);
  const sdLat = DATA.sd_lat[tier][club];
  const p = lieProbs(sdLat, W);
  const combine = (b, g) => b + p.fairway * g + p.trouble * tcEff;
  if(drive <= DRIVES[0]) return combine(baseRow[0], gapRow[0]);
  if(drive >= DRIVES[DRIVES.length - 1]) return combine(baseRow[baseRow.length - 1], gapRow[gapRow.length - 1]);
  let i = 0;
  while(DRIVES[i + 1] < drive) i++;
  const t = (drive - DRIVES[i]) / (DRIVES[i + 1] - DRIVES[i]);
  const b = baseRow[i] + t * (baseRow[i + 1] - baseRow[i]);
  const g = gapRow[i] + t * (gapRow[i + 1] - gapRow[i]);
  return combine(b, g);
}

// The full driver expected-strokes curve across the drives axis, at width W.
function driverCurveAtWidth(tier, hi, W){
  const baseRow = DATA.base[tier]['driver'][hi];
  const gapRow = DATA.gap[tier]['driver'][hi];
  const tcEff = tcAt(tier, W);
  const sdLat = DATA.sd_lat[tier]['driver'];
  const p = lieProbs(sdLat, W);
  return baseRow.map((b, i) => b + p.fairway * gapRow[i] + p.trouble * tcEff);
}

// Mirrors model.neutral_distance: walks the drives axis (this tool's own
// grid, 5-yd steps, standing in for the Python model's finer 2-yd
// DRIVE_GRID) for the first point within `margin` of the benchmark, then
// linearly interpolates the crossing. Same two edge cases as the model:
// always within margin (no threshold needed) or never within margin (no
// threshold reachable).
function costLineAtWidth(tier, hi, W){
  const bench = DATA.benchmark[tier][hi];
  const margin = DATA.margin;
  const curve = driverCurveAtWidth(tier, hi, W);
  const within = curve.map(v => v <= bench + margin);
  if(within.every(Boolean)){
    return { threshold: null, always_at_benchmark: true, never_at_benchmark: false };
  }
  if(!within.some(Boolean)){
    return { threshold: null, always_at_benchmark: false, never_at_benchmark: true };
  }
  const i = within.indexOf(true);
  if(i === 0){
    return { threshold: DRIVES[0], always_at_benchmark: false, never_at_benchmark: false };
  }
  const x0 = DRIVES[i - 1], x1 = DRIVES[i];
  const y0 = curve[i - 1], y1 = curve[i];
  const t = y0 === y1 ? x1 : x0 + (y0 - (bench + margin)) * (x1 - x0) / (y0 - y1);
  return { threshold: t, always_at_benchmark: false, never_at_benchmark: false };
}

return { holeIdx, driveIdx, lieProbs, scoreAt, scoreAtInterp, driverCurveAtWidth, costLineAtWidth };
}
