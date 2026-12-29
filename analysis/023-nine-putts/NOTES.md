# 023 build notes

- 2026-12-29, spec, first draft. Researcher (Sonnet) wrote S1 to S36. No fetched page held instructions aimed at an AI. It favored a quiz on golf odds; the conductor kept the putting game and took its two warnings: no handicap from one round, and no thumb over the line.
- 2026-12-29, spec, second draft. Sunny asked for real greens, both maps and the QB Dimes loop. The conductor wrote QB_DIMES.md and S37 to S39.
- A throwaway prototype put nine putts on the front nine of Bethpage Black with real heights. Lessons for the build:
  - Fairways can be OpenStreetMap relations. Reading ways alone left holes 1, 8 and 9 bare.
  - Skip patches of ground that face away from the camera, or a hump shows the far side through it.
  - Hole 8's outline runs onto the bank of the pond, so its edge reads 15%. The edge rules matter there.
  - Sand behind a hump needs a depth check. The prototype draws it over the hump on hole 2.
  - The nine as plain JSON is 730 KB. Heights stored as steps and packed come to about 120 KB.
- 2026-12-29, spec, third draft, after Sunny played the prototype. "Everything goes short" and "the momentum just stops" had three causes, none in the roll itself, which matched v² / 2a:
  - The dot marked where the ball stops dead, so a putt aimed at the hole arrived with nothing left. It now carries a foot past.
  - The roll played 1.35 times too fast, and the zoom grew as the ball slowed, which hid the slowing.
  - The ball moved in steps of 1/50 s with no blending between them.
- A shape cut where it passes behind the camera must follow the ground along the cut. A straight cut through a dip hid the whole green in the cup view.
- The prototype is not in the repo.
- This one runs in a cloud session Sunny started, on branch `claude/pensive-thompson-qis4b8`.
