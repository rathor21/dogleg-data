# Nine Greens: bring the ad's look into the game

The working code is in this folder: `world.js` is the renderer (ground, grass, light, ball, cup) and `index.html` holds the camera moves and the shots.

## What the game does now, and what the ad does

| | The game today | The ad |
|---|---|---|
| Drawing | Canvas 2D. `terrain.js` paints one still picture for each putt | WebGL2. The green is a real 3D surface, drawn again every frame |
| Camera on a putt | Stays behind the starting spot and zooms up to 1.7 times toward the ball | Rolls along behind the ball |
| Light | Flat daylight, shading baked into the colors | Floodlight with a pool of light, sheen on the grass, light from fireworks |
| Grass | Flat color with mowing stripes | Cut blades up close, soft mottling far off |
| Ball | White disc with a soft shadow | Dimples, spin that matches the roll, a real shadow |
| Hole | A cut to a close-up at half speed for the last half meter | One move over the lip, with depth and light inside the cup |
| Finish | Vibration, and a confetti burst for matching a famous putt | Fireworks that light the green |
| Sound | None | Putter tap, roll, cup rattle, music |

The greens, slopes, arrows and putt path are the same in both.

## Build in this order

**1. Camera that follows the ball** (you asked for this)
- Glide from behind the ball into a low chase, about 1 m back and 0.4 to 0.5 m up. Swing from one side to the other as the putt bends.
- Slide over the cup for the drop.
- See `camera(t)` in `index.html`.
- The ad used the camera with a putt that goes in. The game also needs it for misses, short putts and balls that leave the green.
- Return to the aiming view after each putt, so judging distance still works. The game holds that view fixed on purpose.

**2. The 3D green** (1, 3 and 4 depend on it)
- The still picture cannot follow a moving camera on a phone. Move the ground to WebGL2.
- See `makeWorld()` in `world.js`. It builds the surface from the same survey heights the game loads.
- Keep the 2D view as the fallback when WebGL2 is missing.

**3. Grass** (you asked for this)
- One small grass texture made in code, so there is no image to download. Blades fade out with distance.
- See `F_GROUND` and the "cut grass" part of `world.js`.

**4. Lighting** (you asked for this)
- Directional light, ball and flagpole shadows, sheen, darker edges.
- Start with a daytime version, then add dusk and night as looks. Night could be for the famous 9th or The Major.
- Slope colors must stay readable at night. They are how people read the putt.

**5. Better ball and cup**
- Dimples, spin and a contact shadow. A cup with real depth that the ball rattles into.

**6. Sound, off until tapped**
- Putter tap, cup rattle and a soft tick. Small, and it changes the feel a lot.

**7. A bigger finish**
- Fireworks for a one-putt on the famous 9th or a new best round. Rare, so it stays special.

**8. The build-up intro**
- The survey grid that turns into grass, about one second, on the first hole of the day. It shows the greens are real.

## Leave in the ad
- The oversized ball, the sped-up roll, motion blur, background blur, and the 5-4-3-2-1 countdown.
- Blur is the expensive part: the ad draws each frame 4 to 13 times. The game should draw it once.

## Rules to keep
- `analysis/023-nine-greens/CONTRACT.md` asks for a median of 30 frames a second at phone size with the processor slowed 4 times, and no frame over 250 ms at the cut to the cup. The ad was rendered offline, so its speed on a phone is **not tested**. Prototype step 2 on a real phone first.
- `.impeccable.md` is the design source of truth. It rules out "dark betting-site screens" and limits motion, so a night look and fireworks need a line added there.
- `prefers-reduced-motion` keeps the still view.
- Do not change the physics, scoring, slopes or arrows. Keep the ball and flag colors players unlock with a streak (`TINTS` in `record.js`).
