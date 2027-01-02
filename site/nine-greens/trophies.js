// The pictures in the trophy room: one for each badge in record.js. No page access.
// Each badge is drawn by hand on the same 64 by 64 field with the same dark green line: a round patch of color, the thing itself over it.
// The colors are dd.css variables. Gold is the one extra, and .is-left in record.css turns a drawing gray.

const GOLD = "#e9b949", INK = 'fill="var(--gd)" stroke="none"';
const spot = (color) => `<circle cx="32" cy="32" r="30" fill="var(--${color})" stroke="none"/>`;
/** The lower part of the patch, from height y down. */
const ground = (y, color) => {
  const half = +Math.sqrt(900 - (y - 32) ** 2).toFixed(1);
  return `<path d="M${32 - half} ${y}A30 30 0 ${y < 32 ? 1 : 0} 0 ${32 + half} ${y}z" fill="var(--${color})" stroke="none"/>`;
};
const draw = (body) => `<svg viewBox="0 0 64 64" fill="none" stroke="var(--gd)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

/** A drawing for each badge, by its id. */
export const ICONS = {
  // a ball on a tee, shaking
  "first-tee": draw(`${spot("water")}${ground(47, "fair")}
<path d="M24 36h16l-5.5 6v12h-5V42z" fill="var(--pink)"/><circle cx="32" cy="23.5" r="13.5" fill="#fff"/>
<path d="M28 19h.01M35 17h.01M32 24h.01M39 23h.01M26 26h.01M36 30h.01"/><path d="M13.5 17q-3.5 6.5 0 13M50.5 17q3.5 6.5 0 13"/>`),
  // three balls and a top hat
  "hat-trick": draw(`${spot("pink")}
<path d="M17 11q15 4.5 30 0l-3.5 27h-23z" fill="var(--g)"/><path d="M19.4 29q12.6 4 25.2 0l-1.2 9h-22.8z" fill="var(--tile)"/><path d="M8 36q3.5 7.5 24 7.5T56 36q-4 .5-12.5 3-11.5 2.5-23 0Q12 36.5 8 36z" fill="var(--g)"/>
<circle cx="18" cy="52" r="5.5" fill="#fff"/><circle cx="32" cy="54" r="5.5" fill="#fff"/><circle cx="46" cy="52" r="5.5" fill="#fff"/>`),
  // a name tag on a clip: the starter knows who this is
  regular: draw(`${spot("sand")}
<path d="M26 4h12v10H26z" fill="var(--water)"/><rect x="11" y="13" width="42" height="40" rx="4" fill="#fff"/><path d="M11 23v-6q0-4 4-4h34q4 0 4 4v6z" fill="var(--g)"/>
<path d="M28 18h8" stroke="#fff"/><path d="M18 47q0-8 8-8t8 8z" fill="var(--fair)"/><circle cx="26" cy="33" r="5" fill="var(--sand)"/><path d="M20.5 32q.5-6 5.5-6t5.5 6h3.5z" fill="var(--pink)"/><path d="M40 33h7M40 40h7M40 47h4"/>`),
  // a ticket with a flag on it, and the next one behind
  "season-ticket": draw(`${spot("rough")}
<g transform="rotate(-12 32 32)"><path d="M11 14h42v5a3.5 3.5 0 0 0 0 7v6H15v-6l-4 0a3.5 3.5 0 0 0 0-7z" fill="var(--fair)" transform="rotate(9 32 32)"/>
<path d="M6 25h52v7a4 4 0 0 0 0 8v7H6v-7a4 4 0 0 0 0-8z" fill="var(--pink)"/><path d="M43 29v14" stroke-dasharray="2.3 3.6"/><path d="M21 43V29l12 4-12 4" fill="var(--g)"/><path d="M50 33v6"/></g>`),
  // an armchair the mower goes around
  fixture: draw(`${spot("water")}${ground(44, "fair")}
<path d="M19 50v5M45 50v5"/><path d="M17 32V19q0-8 8-8h14q8 0 8 8v13z" fill="var(--pink)"/><path d="M19 34h26v10H19z" fill="var(--tile)"/>
<path d="M17 50q-5 0-5-5V34q0-5 5-5t5 5v8h20v-8q0-5 5-5t5 5v11q0 5-5 5z" fill="var(--pink)"/><path d="M27 20h.01M37 20h.01"/><path d="M6 52l-1-5M9 53l1-6M55 53l-1-5M58 52l1-5"/>`),
  // a car with the clubs on the roof
  "road-trip": draw(`${spot("sand")}${ground(46, "semi")}
<path d="M24 10.5h-8M24 18.5H13"/><path d="M16 13V6q-7 0-7 7zM13 21v-6.5q-7 0-7 6.5z" fill="var(--tile)"/><path d="M24 8.5h20q4 0 4 4V17q0 4-4 4H24z" fill="var(--g)"/><path d="M30 8.5V21M42 8.5V21"/>
<path d="M15 34l5-10q1-2.5 4-2.5h17q3 0 4.5 2.5l6.5 10 6 2q3 1 3 4v7H4v-9q0-3 3-3.5z" fill="var(--pink)"/><path d="M20 34l4-7.5h6V34zM35 26.5h6l5 7.5H35z" fill="#fff"/>
<circle cx="18" cy="47" r="6.5" fill="var(--gd)"/><circle cx="47" cy="47" r="6.5" fill="var(--gd)"/><path d="M18 47h.01M47 47h.01" stroke="#fff" stroke-width="4.5"/>`),
  // a suitcase with a sticker from each stop
  "well-traveled": draw(`${spot("fair")}
<path d="M24 18v-6q0-3 3-3h10q3 0 3 3v6M16 52v4M48 52v4"/><rect x="7" y="18" width="50" height="34" rx="5" fill="var(--sand)"/>
<circle cx="20" cy="29" r="6.5" fill="var(--water)"/><path d="M14 30q3-3 6 0t6 0"/><path d="M33 24l15 3-2.5 11-15-3z" fill="#fff"/><path d="M38 34l1.2-5.5 4.3 3-4 .8"/><path d="M13 41h12v6H13z" fill="var(--g)"/><path d="M34 47v-3q0-3.5 3.5-3.5H47q3.5 0 3.5 3.5v3z" fill="var(--pink)"/>`),
  // a snake out of the hole
  "snake-charmer": draw(`${spot("fair")}
<ellipse cx="31" cy="51" rx="19" ry="5.5" ${INK}/><path d="M47 51V6"/><path d="M47 6l13 5.5L47 17z" fill="var(--pink)"/>
<path d="M28 51c0-6 10-6.5 10-14S22 31 22 22q0-7 7-7" stroke-width="11"/><path d="M28 51c0-6 10-6.5 10-14S22 31 22 22q0-7 7-7" stroke="${GOLD}" stroke-width="6.2"/>
<path d="M34 42h.01M35.5 34.5h.01M28 29.5h.01M22.5 24h.01" stroke-width="3"/>
<path d="M32 9.5h-9Q13 10 13 15t10 5.5h9q5-.5 5-5.5t-5-5.5z" fill="${GOLD}"/><path d="M23 14h.01" stroke-width="3.6"/><path d="M12 17H8l-2.5-2M8 17l-2.5 2" stroke="var(--red)" stroke-width="2"/>`),
  // a scorecard in a frame, the good holes circled
  "clean-card": draw(`${spot("pink")}
<path d="M23 14l9-8 9 8"/><path d="M32 6h.01" stroke-width="5"/><rect x="6" y="14" width="52" height="40" rx="1.5" fill="${GOLD}"/><path d="M6.5 14.5L14 22M57.5 14.5L50 22M6.5 53.5L14 46M57.5 53.5L50 46"/><path d="M14 22h36v24H14z" fill="#fff"/><path d="M14 22h8v24h-8z" fill="var(--g)"/>
<path d="M22 34h28M31.3 22v24M40.7 22v24" stroke-width="1.4"/><path d="M26.6 28h.01M36 40h.01M45.4 28h.01M26.6 40h.01" stroke-width="3.2"/><circle cx="36" cy="28" r="2.6" fill="var(--pink)" stroke-width="1.8"/><circle cx="45.4" cy="40" r="2.6" fill="var(--pink)" stroke-width="1.8"/>`),
  // the one for all of them, on its hanger
  "green-jacket": draw(`
<path d="M32 11V8.5q0-1.5 1.6-2.2Q36 5.3 36 3.3 36 1 32.8 1q-2.8 0-3.3 2.3"/><path d="M19 17l13-6.5L45 17v4H19z" fill="var(--sand)"/>
<path d="M22 13q10 6 20 0l3 9-13 19-13-19z" fill="var(--pink)"/><path d="M28.5 19h7v3.5h-7z" fill="#fff"/>
<path d="M14.5 17q-4.8 1.5-5.8 6L3 51.5q3.5 2.6 8.5 2.5L17 35z" fill="var(--grn)"/><path d="M49.5 17q4.8 1.5 5.8 6L61 51.5q-3.5 2.6-8.5 2.5L47 35z" fill="var(--grn)"/>
<path d="M50 60.5q-8 2-16.5 1L31 40 43 13.5q3.5 2.5 7 3.8Q46.5 36 50 60.5z" fill="var(--grn)"/><path d="M14 60.5q8 2.3 18 1 1.5-4 1.5-9L33 40 21 13.5q-3.5 2.5-7 3.8Q17.5 36 14 60.5z" fill="var(--grn)"/>
<path d="M21 13l-5 10.5 4.5 1.5-2.5 4 15 12Q24.5 27 23.5 13.8z" fill="var(--g)"/><path d="M43 13l5 10.5-4.5 1.5 2.5 4-13 12Q39.5 27 40.5 13.8z" fill="var(--g)"/>
<path d="M39.5 34.5l1-4 2 1.8 1.8-2.3 1.2 4z" fill="var(--pink)"/><path d="M39 35h7.5"/><path d="M17 48h8v4h-8zM38 48h8v4h-8z" fill="var(--g)"/>
<g fill="${GOLD}" stroke-width="1.2"><circle cx="29.3" cy="44" r="2.3"/><circle cx="29.3" cy="53.5" r="2.3"/><circle cx="7.3" cy="48.5" r="1.6"/><circle cx="56.7" cy="48.5" r="1.6"/></g>`),
};
