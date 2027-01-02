# The deposition, for Nine Greens

The source of the 20 second Instagram story made for January 2, 2027. A man answers four questions under oath about a four foot putt he missed for five dollars. The last hot light of the day, one sodium lamp, no music.

The video is not in the repo. Render it, in about half an hour on 4 cores:

```
node launch/023-social/deposition-story/render.mjs story.mp4
node launch/023-social/deposition-story/render.mjs stills.png --at 1.5,4.5,8.2,12,14.8,19
```

| File | Holds |
| --- | --- |
| `film.js` | The edit: the questions and answers, five shots, the path of the putt, the end lines |
| `world.js` | The picture: one fragment shader for the grass, ball, cup and far lights, averaged over a lens and a shutter, then graded |
| `mix.py` | The sound: night air, one low note, the putt. All synthesized, with filters from `../nye-story/soundkit.py` |
| `index.html` | Loads the font from `../nye-story/` and the film |
| `render.mjs` | Frames, sound and encoding. The same method as `../nye-story/render.mjs`, which serves only its own folder |

## What is real

- The sizes of the hole and the ball, and the putt's distance: the ball starts 3.9 feet from the middle of the hole.
- The end lines: Nine Greens is free, needs no download and has a new nine every day.

Everything else is a bit. Nobody gave this testimony, and the witness is no real person. No frame comes from the game, the green is no real green, and the path of the ball is drawn by hand, not by the game's physics. The bet is between buddies. The game pays nothing.

## Posting

- Link for the sticker: `https://doglegdata.com/nine-greens/?utm_source=instagram&utm_campaign=deposition-story`
- Put the sticker low, between 1460 and 1570 px from the top. It stays up for the whole story, and any higher it covers the testimony. The web address shows from 18.1 seconds.
- Words and action stay out of the top 250 px and the bottom 340 px, where Instagram draws its own buttons.
