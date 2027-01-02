// Every sentence of the page that changes with the green. Pure: a green goes in, words come out. prerender.mjs prints the same ones.
// A green is a row of results/real_greens.csv: { slug, course, index, hole, heights, rise, survey, flown }.
export const FIRST = "torrey-pines-south";

const MONTHS = "January February March April May June July August September October November December".split(" ");
const feet = (inches) => (inches / 12).toFixed(1);

export const title = ({ course, hole }) => `${course}, hole ${hole}`;
export const unit = (g) => `survey heights on this green: hole ${g.hole} at ${g.course}`;
/** The two figures under the heights, in the order facts() prints them. */
export const figures = ({ rise, flown }) => [`${feet(rise)} ft`, flown.slice(0, 4)];
export const facts = (g) => { const [high, year] = figures(g); return `<li><b>${high}</b>from its lowest spot to its highest</li><li><b>${year}</b>the year of the survey</li>`; };
export const source = ({ flown }) => `Heights: U.S. Geological Survey, ${MONTHS[+flown.slice(5, 7) - 1]} ${+flown.slice(8)}, ${flown.slice(0, 4)}.`;
export const options = (greens, on) => greens.map((g) => `<option value="${g.slug}"${g.slug === on ? " selected" : ""}>${title(g)}</option>`).join("");

/** Every green on the page. */
export const table = (greens) => `<thead><tr><th scope="col">Green</th><th scope="col">Heights</th><th scope="col">Rise</th><th scope="col" class="l">Survey</th></tr></thead>\n<tbody>${greens.map((g) =>
  `<tr><th scope="row">${title(g)}</th><td data-label="Heights">${g.heights}</td><td data-label="Rise">${feet(g.rise)} ft</td><td data-label="Survey" class="l">${g.survey.replaceAll("_", " ")}, ${g.flown.slice(0, 4)}</td></tr>`).join("\n")}</tbody>`;

/** What each picture shows, for a reader who cannot see it. */
export const pictures = (g) => [
  `The green of hole ${g.hole} at ${g.course} as ${g.heights} dots, one for each survey height. Higher dots are paler.`,
  "The same green with a line for every 4 inches of height.",
  "The same green colored by slope: pale where it is close to flat, orange where it is steep.",
  "The same green with the ball and the hole where we put them.",
  "The same green seen from behind the ball, as in the game, with arrows that point downhill, white where the slope is gentle and orange where it is steep.",
];

/** The green to open on: the one in the address, or the first. */
export const pick = (greens, search) => {
  const want = new URLSearchParams(search).get("c");
  return greens.find((g) => g.slug === want) ?? greens.find((g) => g.slug === FIRST);
};
