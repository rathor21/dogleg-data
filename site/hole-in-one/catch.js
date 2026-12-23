/*
 * The hole from above, and the ground behind it where a rolling ball would still have dropped in. To scale.
 * drawCatch(el, { alt, stimp, metric }) draws into el and redraws when el changes width. Returns update(data).
 */

import { FT, RH, rmaxM } from "./ace.js";

const n = (v) => v.toFixed(1);

function catchSvg({ alt, stimp, metric }, W) {
  const H = 128, rm = rmaxM(stimp), pad = 16;
  const k = (W - 2 * pad) / (rm + RH), cx = pad + RH * k, cy = 58; // pixels a meter
  const edge = Array.from({ length: 41 }, (_, i) => { const r = (rm * i) / 40; return [cx + r * k, RH * Math.sqrt(Math.max(0, 1 - Math.sqrt(r / rm))) * k]; });
  const zone = [...edge.map(([x, w]) => `${n(x)},${n(cy - w)}`), ...edge.reverse().map(([x, w]) => `${n(x)},${n(cy + w)}`)].join(" ");
  const bars = metric ? [[0.25, "25 cm"], [0.5, "50 cm"], [1, "1 m"]] : [[0.5 * FT, "6 in"], [FT, "1 ft"], [2 * FT, "2 ft"]];
  const [size, name] = bars.filter(([b]) => b * k <= W * 0.3).pop() ?? bars[0], end = pad + size * k;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${alt}"><rect width="${W}" height="${H}" rx="6" fill="var(--grn)"/>` +
    `<polygon points="${zone}" fill="var(--pink)"/><circle cx="${n(cx)}" cy="${cy}" r="${n(Math.max(3, RH * k))}" fill="var(--gd)" stroke="#fff" stroke-width="2"/>` +
    `<path d="M${pad} ${H - 14}H${n(end)}M${pad} ${H - 20}v12M${n(end)} ${H - 20}v12" stroke="#fff" stroke-width="3"/>` +
    `<text x="${n(end + 10)}" y="${H - 9}" font-size="15" fill="#fff">${name}</text><text x="${W - 12}" y="22" text-anchor="end" font-size="15" fill="#fff">The ball rolls this way \u2192</text></svg>`;
}

export function drawCatch(el, data) {
  let drawn = 0;
  const draw = () => {
    drawn = Math.round(el.clientWidth);
    if (drawn) el.innerHTML = catchSvg(data, drawn);
  };
  new ResizeObserver(() => { if (Math.round(el.clientWidth) !== drawn) draw(); }).observe(el);
  draw();
  return (next) => { data = next; draw(); };
}
