# New Year's Eve story for Nine Greens

The source of the 21 second Instagram story made for Dec 31, 2026. The video is 33 MB, so it is not in the repo. Render it:

```
node launch/023-social/nye-story/render.mjs story.mp4
node launch/023-social/nye-story/render.mjs stills.png --at 0,6.8,13.7,17.2,20
```

| File | Holds |
| --- | --- |
| `index.html` | The edit: timing, camera moves, words, chat, end card |
| `world.js` | The WebGL renderer: ground, grass, light, ball, cup, flag, fireworks |
| `engine.js` | The game's holes, physics and arrows, loaded from `site/nine-greens/` |
| `chat.js` | The boss's messages and the replies |
| `mix.py`, `soundkit.py` | The sound, all synthesized |
| `fonts/` | League Gothic and Libre Franklin from Google Fonts, both under the SIL Open Font License |
| `render.mjs` | Frames, sound and encoding |
| `UPGRADES.md` | What the ad has that the game does not, in the order to build it |

The putt is the 64-footer on the 9th in the game on Dec 31. The heights, slopes, arrows and path come from the game. The path is sped up, the ball is drawn larger, and the night light, grass and fireworks are only in the ad.

`engine.js` imports from `site/nine-greens/`, so a change to those modules can break this page. The video is done, so fix it only to render again.
