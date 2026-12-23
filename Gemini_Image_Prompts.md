# Gemini image prompts

Use generated art for three things: real places, the mascot and brand banners. Everything else comes from numbers. A tool's picture is drawn by `site/assets/js/pictures/`, and share images come from `scripts/seo/share-cards.mjs`. Tools and articles get no poster scenes and no decorative art.

Make four or more versions, pick one, and save the prompt beside the file you keep. Never let the model draw text or the logo. We set type in League Gothic and Libre Franklin and place the real mark on top.

## Context block for the mascot and banners

Paste this into every mascot or banner prompt.

> Brand: "Dogleg Data", golf numbers for everyday golfers. Flat illustration with clean edges, like a printed yardage book. Flat fills, no gradients, no 3D, no drop shadows, no paper texture. Palette: scoreboard green #0c5239, dark green #073a28, azalea pink #f6b3c6, pale rough #dcefd2, fairway green #86c589, white, ink #141414. Red #c8141e only as one small accent. No text, no letters, no numbers, no logo.

## Prompt A: a real place

Skip the context block. A real place keeps its real colors, green included.

> [Course, hole number], seen from [the tee, an elevated view behind the tee, above the green]. Daylight, natural color, painted or photographic, in the character of the real hole. The green is [shape, size, angle to the player]. [Water, bunkers, trees, bridges]: [where each one sits and how large it is]. No people, no flags, no text, no logos.

Rules:

1. **The picture must look like the real place.** Describe the hole from yardage books and published descriptions. Someone who has played it should name it without a caption.
2. Generate from scratch. Then fit the page's camera and overlays to the picture. Never bend a picture to match our geometry.
3. Use no club's own photographs and no broadcast frames, as an input or as a trace ([ADR 0001](docs/adr/0001-name-augusta-in-003.md)).
4. Compare the result with the hole's known features before you show it to anyone: width of the water, angle of the green, number and place of the bunkers.

Today two places qualify: Augusta National's 12th and the range in the ball flight lab. The prompts behind them are in `analysis/003-augusta-12/art/` and `analysis/004-ball-flight-laws/art/`.

## Prompt B: the mascot

Give the model the approved character sheet in `brand/from_gemini/` as a reference image, so the dog stays the same dog.

> The same dachshund as in the reference image, same colors, same bucket hat, same line weight. Its long body bends in a smooth 90-degree curve, like a dogleg hole seen from above. New pose: [pose]. Plain white background, one character, nothing else.

Keep the dog's own coat and hat colors. The page around it supplies the green and pink.

## Prompt C: banners

X is 1500 x 500. LinkedIn is 1584 x 396.

> A wide flat map of one dogleg-right golf hole seen from above, like a page of a yardage book. Tee at the lower left, fairway bending right to a putting green at the upper right. Pale rough #dcefd2 background, fairway #86c589, putting green #3f9c66, one pond #9fd4ea, one bunker #f3e7cd. Leave the left third empty.

Place the mark, the name and "Play the percentages." in the empty third by hand. Keep the lower left clear on X, where the avatar covers it.

## Reject a picture that has

Text or numbers, a logo, badge borders, poster framing, a cream or brown cast, neon, a glowing ball, crossed clubs, or a place a golfer would not recognize.

## When you keep one

Save it in `brand/from_gemini/`, or in the release's `art/` folder for a place. Export at the size the page uses, add alt text that says what the picture shows, and write the prompt into that release's `NOTES.md`.
