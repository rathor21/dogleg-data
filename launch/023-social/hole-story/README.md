# The hole's side of the story, for Nine Greens

The source of the 24 second Instagram story made for January 2, 2027. One shot, from the bottom of a golf hole, looking up. Balls miss. Four golfers stare in as if the hole did it. Night comes. In the morning a ball stops on the edge, thinks about it, and drops. It blocks the sun like an eclipse, and the name of the game comes up on its dark side.

The video is not in the repo. Render it, in about 7 minutes on 4 cores:

```
node launch/023-social/hole-story/render.mjs story.mp4
node launch/023-social/hole-story/render.mjs stills.png --at 0,6.6,10.1,13,16,22
```

| File | Holds |
| --- | --- |
| `film.js` | The edit: what the hole says, the path of each ball, the light over one day, the end title |
| `world.js` | The picture: one fragment shader that traces the cup, soil, grass, ball, flag, sky and golfers |
| `mix.py` | The sound and the tune, all synthesized with `../nye-story/soundkit.py` |
| `index.html` | Loads the fonts from `../nye-story/` and the film |
| `render.mjs` | Frames, sound and encoding. The same method as `../nye-story/render.mjs`, which serves only its own folder |

## What is real

- The sizes of the hole and the ball: 10.8 cm and 4.26 cm across.
- The end title: Nine Greens is a daily putting game, free, with no download. "Eight more of us" is the other eight holes of the nine.

Everything else is film. No frame comes from the game, and the green is no real green. The golfers are made up and look like nobody. The ball falls slower than a real one, and the camera could not fit under it.

## Posting

- Link for the sticker: `https://doglegdata.com/nine-greens/?utm_source=instagram&utm_campaign=hole-story`
- Put the sticker under the web address, in the empty dark wall. The address shows from 21 seconds.
- Words and action stay out of the top 250 px and the bottom 340 px, where Instagram draws its own buttons.
