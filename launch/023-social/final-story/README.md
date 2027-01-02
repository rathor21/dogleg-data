# He needs one, for Nine Greens

The source of the 18 second film made for Sunday, January 3, 2027, the day of most fantasy football finals. Nine putts are live on one wall. Your commissioner needs any one of them, and his projection stays at 99% through eight misses. Then the ninth lips out.

The marketing director picked the idea and wrote the words. The videos are not in the repo. Each run makes both endings of one size:

```
node launch/023-social/final-story/render.mjs <folder> --size story     1080 x 1920, for a Reel and a story
node launch/023-social/final-story/render.mjs <folder> --size post      1024 x 1280, for X
node launch/023-social/final-story/render.mjs sheet.png --at 0,5,9,13.6,17 --ending tournament
```

| File | Holds |
| --- | --- |
| `times.json` | When each thing happens. The picture and the sound both read it |
| `film.js` | The wall, the strip, the last putt, the two end cards |
| `roll.js` | The path of each ball, drawn by hand |
| `mix.py` | The sound: eight layers of drums and bass, and each miss takes one away |
| `render.mjs` | Frames, sound and encoding |

The grass, ball and sky come from `../deposition-story/world.js`, the fonts and sound kit from `../nye-story/`.

## Which ending

- **`group`** is true today. Finish today's nine, tap Invite under the result, send the link. Everybody has the same greens.
- **`tournament`** waits. On 2027-01-02 tournaments were not live: issues 348 and 350 to 353 were open, and so was the deploy in 349. Post it after someone starts a tournament on the live site and a second phone joins from the link.

## What is real

Nothing on the wall. The greens, the putts, the commissioner and the 99% are a bit. Do not present a frame as the game or as a person's round. The end card's words are the only claims.

No league, team, channel or fantasy app is named or shown, and no host's name, face, voice or catchphrase. Keep it that way in captions: write "your commish", since "the commissioner" beside football is a real person.

## The posts

Every X text passes `node scripts/org/post.mjs check game`. The link goes in the reply.

### `group`, true today

X:

```
Your fantasy commissioner had nine putts. He needed one.

Your turn. Putt today's nine, then invite the league. Same greens for everybody, fewest putts wins.
```

Reply:

```
Finish the nine and tap Invite, down below your score. Today's greens close at midnight.

He had all season.

https://doglegdata.com/nine-greens/?utm_source=x&utm_campaign=final-group
```

Instagram Reel, bio link `https://doglegdata.com/nine-greens/?utm_source=instagram&utm_campaign=final-group-reel`:

```
Projected to win: your commissioner.

Putt today's nine, then invite the league. Same greens for everybody, fewest putts wins. Free, no download. Link in bio.
```

Story sticker `Putt today's nine`, to `https://doglegdata.com/nine-greens/?utm_source=instagram&utm_campaign=final-group-story`.

### `tournament`, once it is live

X:

```
Your fantasy commissioner had nine putts. He needed one.

Nine Greens has tournaments now. Send the league a link. You get a day, and the fewest putts wins.
```

Reply:

```
Pick how many rounds, make the link, drop it in the league chat. The clock starts right then.

He had all season.

https://doglegdata.com/nine-greens/?utm_source=x&utm_campaign=final-tournament
```

Instagram Reel, bio link `https://doglegdata.com/nine-greens/?utm_source=instagram&utm_campaign=final-tournament-reel`:

```
Projected to win: your commissioner.

Nine Greens has tournaments now. One link for the whole league, 24 hours, fewest putts wins. Free, no download. Link in bio.
```

Story sticker `Start a tournament`, to `https://doglegdata.com/nine-greens/?utm_source=instagram&utm_campaign=final-tournament-story`.

Put a story's sticker between 1480 and 1570 px from the top. The captions end above it, and it covers only grass.
