// The two rare shows: fireworks for a one-putt on the famous 9th and for a new best round, and the opening on the first hole of the day.
// What they draw is in finish/ and loads when a show may be near. A show that is not ready in time does not run, and nothing waits for one.
// `#game` says in data-show which one is on.

const KEY = "dd-nine-greens-opening"; // the last day the opening ran
const LONGEST = { fireworks: 3500, opening: 1400 }; // ms. A show whose frames stop coming ends all the same
const TOUCH = ["pointerdown", "keydown"]; // what ends the opening
const LATE_MS = 1500; // from the start of the 3D work: a file that takes longer is not waited for
const VEIL_MS = 260; // the 2D picture fades off the lines

/** `quiet()` is true while the player is doing nothing: programs are built then. */
export function createFinish({ scene, sound, view, quiet }) {
  const game = document.getElementById("game"), still = matchMedia("(prefers-reduced-motion: reduce)"), may = () => !still.matches && !document.hidden;
  let end = null, turn = 0, sparks = null;

  const stop = () => end?.();
  /** `start` gets what ends the show, and returns what to take away then. */
  function run(name, start) {
    stop();
    let clear = null;
    const timer = setTimeout(stop, LONGEST[name]);
    end = () => {
      end = null;
      clearTimeout(timer);
      delete game.dataset.show;
      clear?.();
    };
    game.dataset.show = name;
    clear = start(stop);
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });

  // ---------------------------------------------------------------- fireworks

  /** A round is on its last hole: gets the fireworks. While `on()` is true they may go up over the green, so the 3D view gets its own, once it is there and the player is thinking. */
  async function near(on) {
    const mine = ++turn;
    if (still.matches) return;
    sparks ??= await import("./finish/sparks.js").catch(() => null);
    const wait = (ms) => new Promise((done) => setTimeout(done, ms)), over = () => mine !== turn || !on();
    while (!over() && !scene.deep) await wait(300);
    if (over()) return;
    try {
      const { buildSky } = await import("./finish/sky.js"), steps = buildSky(scene.deep);
      do {
        do await wait(16); while (!over() && !quiet());
      } while (!over() && !steps.next().done);
    } catch { /* the light version does */ }
  }

  /** Over the green when there is a `hole`, else in `box`, behind its words. */
  function fireworks({ box, flag, hole = null }) {
    if (!may() || !sparks) return;
    for (const { t } of sparks.SHELLS) sound.pop(t);
    run("fireworks", (done) => {
      const { deep } = scene, show = hole && deep?.level > 1 && deep.sky?.(hole, flag, done);
      if (!show) {
        const timer = setTimeout(done, sparks.SHOW_MS), clear = sparks.lightShow(box, flag, { under: !hole });
        return () => { clearTimeout(timer); clear(); };
      }
      deep.play(show);
      scene.draw();
      return () => deep.play(null);
    });
  }

  // ---------------------------------------------------------------- the opening

  const seen = () => { try { return localStorage.getItem(KEY); } catch { return "blocked"; } }; // a browser that cannot remember gets none, or it would run on every visit

  let tee = () => {}; // the first putt of a hole is up

  /** Gets the opening of `day` ready. It runs once, when the 3D view shows or later, on the first putt of the day's nine: `on()` says when that is. */
  function open(day, on) {
    if (still.matches || [day, "blocked"].includes(seen())) return;
    scene.extra = (deep) => { // only a 3D view on its way in asks for this, so a player in 2D loads none of it
      let build = null;
      const late = performance.now() + LATE_MS, file = import("./finish/opening.js").then((f) => { build = f.buildOpening; }, () => {});
      file.finally(() => { build ??= () => []; });
      return (function* () {
        while (!build && performance.now() < late) yield "wait";
        yield* build?.(deep) ?? [];
      })();
    };
    scene.entered = tee = () => { if (on() && quiet()) opening(day); };
  }

  function opening(day) {
    const { deep } = scene;
    if (!may() || !deep?.opening || seen() === day) return;
    try { localStorage.setItem(KEY, day); } catch { return; }
    // The last 2D picture goes over the lines and fades.
    const veil = view.cloneNode();
    veil.removeAttribute("id");
    veil.className = "sparks";
    veil.getContext("2d").drawImage(view, 0, 0);
    run("opening", (done) => {
      view.after(veil);
      veil.animate({ opacity: [1, 0] }, { duration: VEIL_MS, fill: "forwards" });
      deep.play(deep.opening(done));
      for (const type of TOUCH) addEventListener(type, stop, { capture: true, passive: true });
      return () => {
        for (const type of TOUCH) removeEventListener(type, stop, { capture: true });
        veil.remove();
        deep.play(null);
        scene.draw();
      };
    });
  }

  return { near, fireworks, open, stop, tee: () => tee() };
}
