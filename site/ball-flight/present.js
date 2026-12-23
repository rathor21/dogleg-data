/*
 * Big screen: the picture, the shot name and the numbers fill a TV or a projector. Fullscreen where the
 * browser allows it, and body.presenting either way. Escape leaves. tool.css lays it out once, for a screen
 * of 1280 by 720, and --tv scales that to the real one, so a 4K TV shows the same picture.
 */
// Smaller screens have no button for it, and a tablet turned upright leaves.
const FITS = matchMedia("(min-width: 1000px) and (min-height: 600px)");

export function createPresenter({ onChange }) {
  const btn = document.querySelector("#present-btn");
  const root = document.documentElement;
  let on = false;

  const size = () => root.style.setProperty("--tv", Math.max(1, Math.min(innerWidth / 1280, innerHeight / 720)).toFixed(3));

  function set(next) {
    if (on === next) return;
    on = next;
    document.body.classList.toggle("presenting", on);
    btn.textContent = on ? "Leave big screen" : "Big screen";
    size();
    if (on) root.requestFullscreen?.().catch(() => {}); // refused: the page still fills the window
    else if (document.fullscreenElement) document.exitFullscreen();
    scrollTo(0, 0);
    btn.focus({ preventScroll: true });
    onChange(on);
  }

  btn.addEventListener("click", () => set(!on));
  addEventListener("resize", size);
  FITS.addEventListener("change", () => { if (!FITS.matches) set(false); });
  // The browser's own Escape ends fullscreen first and sends no key.
  document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) set(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });
}
