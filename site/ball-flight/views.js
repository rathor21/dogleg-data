/*
 * The moment of impact in two drawings: the club from above (path and face) and from the side (attack angle,
 * loft and spin loft). Angles are true. The pink wedge is the gap between the two arrows.
 */
import { DEG, show } from "./tiles.js";

const RAD = Math.PI / 180;
const n1 = (v) => v.toFixed(1);
const text = (x, y, s, attrs = "") => `<text x="${n1(x)}" y="${n1(y)}" font-size="15" fill="var(--gd)" ${attrs}>${s}</text>`;

/** A line with an arrow head at its end, pointing at angle a (screen radians, y down). */
function arrow(x0, y0, x1, y1, color) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const wing = (t) => `${n1(x1 + 15 * Math.cos(a + t))} ${n1(y1 + 15 * Math.sin(a + t))}`;
  return `<path d="M${n1(x0)} ${n1(y0)}L${n1(x1)} ${n1(y1)}M${wing(2.6)}L${n1(x1)} ${n1(y1)}L${wing(-2.6)}" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
}
const slice = (cx, cy, r, a0, a1) => `<path d="M${cx} ${cy}L${n1(cx + r * Math.cos(a0))} ${n1(cy + r * Math.sin(a0))}A${r} ${r} 0 0 ${a1 > a0 ? 1 : 0} ${n1(cx + r * Math.cos(a1))} ${n1(cy + r * Math.sin(a1))}Z" fill="var(--pink)" opacity=".85"/>`;
const ball = (x, y) => `<circle cx="${x}" cy="${y}" r="7" fill="#fff" stroke="var(--gd)" stroke-width="2.5"/>`;
const strike = (x, y) => `<circle cx="${n1(x)}" cy="${n1(y)}" r="4.5" fill="var(--red)" stroke="#fff" stroke-width="1.5"/>`;
const key = (y, color, s) => `<path d="M12 ${y - 5}h22" stroke="${color}" stroke-width="5" stroke-linecap="round"/>${text(42, y, s)}`;
const svg = (alt, inner) => `<svg viewBox="0 0 350 250" role="img" aria-label="${alt}"><rect width="350" height="250" rx="6" fill="var(--rough)"/>${inner}</svg>`;

function fromAbove(v, hand) {
  const [cx, cy, L] = [190, 165, 105];
  const up = (d) => (d - 90) * RAD; // 0 degrees points at the target, straight up
  const path = v.path_deg.disp, face = v.face_deg.disp;
  const [px, py] = [Math.cos(up(path)), Math.sin(up(path))];
  const [fx, fy] = [Math.cos(up(face)), Math.sin(up(face))];
  const heel = hand === "l" ? 1 : -1; // the golfer stands on this side of the ball
  const on = (k) => [cx - fy * k, cy + fx * k]; // along the clubface
  const [a, b] = [on(-34), on(34)];
  const toe = v.strike_toe_mm.disp;
  return svg(`From above: club path ${show("path_deg", path)}, face angle ${show("face_deg", face)}.`,
    `<path d="M${cx} 235V18" stroke="var(--gd)" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>${text(cx, 14, "Target", 'text-anchor="middle"')}`
    + slice(cx, cy, 92, up(path), up(face))
    + arrow(cx - px * 62, cy - py * 62, cx + px * L, cy + py * L, "var(--gd)") + arrow(cx, cy, cx + fx * L * 0.86, cy + fy * L * 0.86, "var(--red)")
    + `<path d="M${on(heel * 32).map(n1).join(" ")}L${on(heel * 92).map(n1).join(" ")}" stroke="var(--soft)" stroke-width="4"/>`
    + `<path d="M${a.map(n1).join(" ")}L${b.map(n1).join(" ")}" stroke="var(--ink)" stroke-width="10" stroke-linecap="round"/>`
    + ball(cx, cy) + (Math.abs(toe) >= 0.5 ? strike(...on(-heel * toe * 1.2)) : "")
    + key(24, "var(--gd)", "Path") + text(42, 42, show("path_deg", path)) + key(70, "var(--red)", "Face") + text(42, 88, show("face_deg", face)));
}

function fromTheSide(v) {
  const [cx, cy] = [150, 150];
  const attack = v.attack_deg.disp, loft = v.dyn_loft_deg.disp, high = v.strike_up_mm.disp;
  const [ax, ay] = [Math.cos(attack * RAD), -Math.sin(attack * RAD)];
  const [nx, ny] = [Math.cos(loft * RAD), -Math.sin(loft * RAD)];
  const on = (k) => [cx + ny * k, cy - nx * k];
  return svg(`From the side: attack angle ${show("attack_deg", attack)}, dynamic loft ${show("dyn_loft_deg", loft)}, spin loft ${show("spin_loft_deg", v.spin_loft_deg.disp)}.`,
    `<path d="M0 185H350V244a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6Z" fill="var(--fair)"/><path d="M${cx} ${cy}H340" stroke="var(--gd)" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>`
    + slice(cx, cy, 104, -attack * RAD, -loft * RAD)
    + arrow(cx - ax * 120, cy - ay * 120, cx + ax * 125, cy + ay * 125, "var(--gd)") + arrow(cx, cy, cx + nx * 112, cy + ny * 112, "var(--red)")
    + `<path d="M${on(-30).map(n1).join(" ")}L${on(48).map(n1).join(" ")}" stroke="var(--ink)" stroke-width="10" stroke-linecap="round"/>`
    + ball(cx, cy) + (Math.abs(high) >= 0.5 ? strike(...on(high * 1.4)) : "")
    + key(210, "var(--gd)", `Attack ${show("attack_deg", attack)}`) + key(236, "var(--red)", `Loft ${show("dyn_loft_deg", loft)}`)
    + text(338, 236, `Spin loft ${n1(v.spin_loft_deg.disp)}${DEG}`, 'text-anchor="end"'));
}

export function drawImpact(above, beside, c, hand) {
  above.innerHTML = fromAbove(c.values, hand);
  beside.innerHTML = fromTheSide(c.values);
}
