// The nines of the days gone by, newest first, each a tap away. None of them counts.
// play.js fills the fold under the game with it and today.js the games page, so both lists are one.
import { dayEntry, dayName, dayNumber } from "./greens.js";

const MIXED = "Nine courses"; // a Saturday
const MANY = 7; // nines. With more than a week of them the reader can pick a course
const NAMES = { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" };

/** Every nine before `today`, newest first: { day, when, course }. The year stands on a nine from another one. */
export function olderNines(calendar, today) {
  const first = dayNumber(calendar.days[0].date), from = dayNumber(today);
  return Array.from({ length: Math.max(0, from - first) }, (_, i) => {
    const day = dayName(from - 1 - i), when = new Date((from - 1 - i) * 864e5).toLocaleDateString("en-US", day.slice(0, 4) === today.slice(0, 4) ? NAMES : { ...NAMES, year: "numeric" });
    return { day, when, course: dayEntry(calendar, day).course ?? MIXED };
  });
}

/** The courses of these nines by name, each once. */
export const coursesOf = (nines) => [...new Set(nines.map((n) => n.course))].sort((a, b) => a.localeCompare(b));

const row = ({ day, when, course }, putts, base) => `<li><a href="${base}?d=${day}"><span><b>${course}</b>${when}</span><i>${putts === null ? "Play" : `${putts} putts`}</i></a></li>`;

/**
 * Fills `box` and returns how many nines there are. `puttsOn(day)` gives the putts this browser remembers, or null where it does not know. `base` leads to the game.
 * The course a reader picked stays picked when the list is drawn again.
 */
export function showOlder(box, { calendar, today, puttsOn, base }) {
  const nines = olderNines(calendar, today), courses = coursesOf(nines), had = box.querySelector("select")?.value ?? "", picked = courses.includes(had) ? had : "";
  box.innerHTML = (nines.length > MANY ? `<label class="field"><span>Course</span><select><option value="">All courses</option>${courses.map((c) => `<option${c === picked ? " selected" : ""}>${c}</option>`).join("")}</select></label>` : "")
    + '<ul tabindex="0" aria-label="Older nines, newest first"></ul>';
  const list = box.querySelector("ul"), select = box.querySelector("select");
  const draw = () => { list.innerHTML = nines.filter((n) => !select?.value || n.course === select.value).map((n) => row(n, puttsOn(n.day), base)).join(""); };
  select?.addEventListener("change", () => { draw(); list.scrollTop = 0; });
  draw();
  return nines.length;
}
