/*
 * A driver face from the front with the ball speed lost at each spot, heel on the left. drawFace(el, data) draws
 * into el and redraws when el changes width. data comes from facePicture() in words.js. The face is 53 mm tall and
 * the spots are to scale. The width of the head is a sketch.
 */
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const DIR = { toe: [1, 0], heel: [-1, 0], high: [0, -1], low: [0, 1] };

function faceSvg({ alt, center, unit, strikes }, W) {
  const k = Math.min(5.2, (W - 20) / 118); // px in a mm
  const [cx, cy, half, up] = [W / 2, 26 + 30 * k, 54 * k, 26.5 * k];
  const H = Math.round(cy + up + 40);
  const size = k > 4 ? 30 : 24;
  const label = (x, y, s, anchor = "middle") => `<text class="digits" x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" font-size="${size}" fill="#fff">${esc(s)}</text>`;
  const dot = (x, y, fill, r) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${fill}" stroke="#fff" stroke-width="2.5"/>`;
  const spots = strikes.map(({ position, mm, text }) => {
    const [dx, dy] = DIR[position];
    const [x, y] = [cx + dx * mm * k, cy + dy * mm * k];
    return dot(x, y, "var(--grn)", 6) + label(x, dy < 0 || mm > 20 ? y - 11 : y + size + 3, text);
  }).join("");
  const say = (x, s, anchor) => `<text x="${x.toFixed(1)}" y="${H - 10}" text-anchor="${anchor}" font-size="15" fill="var(--gd)">${esc(s)}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(alt)}">`
    + `<path d="M${(cx - half * 0.86).toFixed(1)} ${(cy - up * 0.55).toFixed(1)}l${(-9 * k).toFixed(1)} ${(-17 * k).toFixed(1)}h${(9 * k).toFixed(1)}l${(9 * k).toFixed(1)} ${(12 * k).toFixed(1)}Z" fill="var(--soft)"/>`
    + `<path d="M${(cx - half).toFixed(1)} ${(cy + up * 0.2).toFixed(1)}C${(cx - half).toFixed(1)} ${(cy - up * 0.9).toFixed(1)} ${(cx - half * 0.4).toFixed(1)} ${(cy - up).toFixed(1)} ${cx.toFixed(1)} ${(cy - up).toFixed(1)}S${(cx + half).toFixed(1)} ${(cy - up * 0.8).toFixed(1)} ${(cx + half).toFixed(1)} ${(cy - up * 0.1).toFixed(1)}S${(cx + half * 0.5).toFixed(1)} ${(cy + up).toFixed(1)} ${cx.toFixed(1)} ${(cy + up).toFixed(1)}S${(cx - half).toFixed(1)} ${(cy + up).toFixed(1)} ${(cx - half).toFixed(1)} ${(cy + up * 0.2).toFixed(1)}Z" fill="var(--gd)"/>`
    + `<path d="M${(cx - half * 0.9).toFixed(1)} ${cy.toFixed(1)}H${(cx + half * 0.9).toFixed(1)}M${cx.toFixed(1)} ${(cy - up * 0.92).toFixed(1)}V${(cy + up * 0.92).toFixed(1)}" stroke="#fff" stroke-width="1.5" stroke-dasharray="3 6" opacity=".5"/>`
    + spots + dot(cx, cy, "var(--red)", 8) + say(Math.max(4, cx - half), "Heel", "start") + say(cx, `Center: ${center} ${unit}`, "middle") + say(Math.min(W - 4, cx + half), "Toe", "end") + "</svg>";
}

export function drawFace(el, data) {
  let width = 0;
  const draw = () => { width = el.clientWidth; if (width) el.innerHTML = faceSvg(data, width); };
  new ResizeObserver(() => { if (el.clientWidth !== width) draw(); }).observe(el);
  draw();
  return (next) => { data = next; draw(); };
}
