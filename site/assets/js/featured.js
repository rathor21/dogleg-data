/*
 * Draws the featured tool's picture on the home page: the ball flight lab's first shot.
 * scripts/design/home-defaults.mjs writes the shot from the lab's model, so the page does not load the model.
 */
import { drawFlight } from "./pictures/flight.js";

const el = document.getElementById("featured-shot");
try {
  const res = await fetch(new URL("../data/featured-shot.json", import.meta.url));
  if (!res.ok) throw new Error(`featured shot: ${res.status}`);
  drawFlight(el, await res.json());
} catch {
  // the words and the button work without the picture
  el.hidden = true;
  document.getElementById("featured-note").hidden = true;
}
