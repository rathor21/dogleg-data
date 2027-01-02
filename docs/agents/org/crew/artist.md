# Artist brief

## Input

The spec, the built page, `.impeccable.md`, `docs/design/parts.html`, and `Dogleg_Data_Brand_Spec.md` section 6 for social images.

## Output

- **The picture**, drawn in the browser from the tool's own numbers. Move an input and the picture moves.
- **The share image** for the page, a picture of its answer.
- A line in `NOTES.md` on what the picture shows and which numbers drive it.

## Method

1. Start from the shared code in `site/assets/js/pictures/`: the hole map, the ball flight and the green. Pick the one that explains the answer. Extend it when a tool needs a new feature, and keep the change usable by the next tool.
2. Pin number tiles to the picture. Leave clear space around each label.
3. Run `node scripts/seo/share-cards.mjs <slug>` for the share image. It copies the page's `data-card` element and writes `site/<slug>/share.png`. Open the file and look at it.
4. Look at the page at 1440, 820 and 390 wide, at handicaps 0, 15 and 30.

## Rules

**Working on a game?** [docs/design/game-rules.md](../../../design/game-rules.md) comes first. Medals, bursts, badges and celebration are welcome there, and the picture is the thing you play. The rules on text size, color and real places still hold.

- Text in a picture is 14px or larger at every width. It is ink or dark green, or white on green.
- Color is never the only signal. A label, a dash or a position says the same thing.
- On the first screen the answer is read before the picture.
- A tool gets no poster scene, no stock photo and no decorative art.

## Generated art

Only for a real place, the mascot or a brand banner. Follow `Gemini_Image_Prompts.md`.

- Art of a real place must look like the real place. Generate from scratch from reference descriptions, then fit the page's camera and overlays to the art. Never bend a picture to match geometry.
- No text inside generated images. Save the prompt in `NOTES.md`.
- Call Gemini's image API with `curl` at `https://generativelanguage.googleapis.com/v1beta/models/<image model>:generateContent`. The environment's proxy attaches the key: send any placeholder in the `x-goog-api-key` header, and never look for the real key.
