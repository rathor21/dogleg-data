# Gemini image prompts

Use generated art for four things: real places, the mascot, banners, and photos for campaigns (stories, ads, merch ideas). Everything else comes from numbers. A tool's picture is drawn by `site/assets/js/pictures/`, and share images come from `scripts/seo/share-cards.mjs`. Tools and articles get no poster scenes and no decorative art.

Make four or more versions, pick one, and save the prompt beside the file you keep. Never let the model draw text or the logo. We set type in League Gothic and Libre Franklin and place the real mark on top.

## Context block for the mascot

Paste this into every mascot prompt. The mascot is for the site and a stitched hat patch. It stays out of ads, posts and film (brand spec, section 4).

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

Use prompt D with a wide, simple scene. Ask for the left third empty.

Place the mark, the name and "Play the percentages." in the empty third by hand. Keep the lower left clear on X, where the avatar covers it.

## Prompt D: last-light photos

For stories, ads and merch ideas, never for a page on the site. The look is in the brand spec, section 5, and three finished ones are in `brand/guidelines-2027/img/`.

> 35mm film photograph. [One worn, real golf thing: a scuffed ball, a beat-up cart, a cracked tee marker] at a tired public course in the last ten minutes of sunlight. Low hot orange sun behind it, thick warm haze, the sky going from orange to dusty pink to deep blue. Strong silhouettes, long shadows, real film grain. Serious, like a still from a crime film. Leave [the side the words go on] empty. No text, no letters, no numbers, no logos.

For a product:

> Studio product photograph, straight-on. [One object], on a plain flat [hot orange, bottle green or pink] background with one hard shadow. Simple, streetwear lookbook. No text, no letters, no logos, no people.

- People are unnamed and seen from behind, far off or out of focus. Never ask for a real person or someone who looks like one.
- No made-up picture of a course we name. That is prompt A.
- A hat or shirt nobody can buy is an idea. Say so when you show it.
- Check the golf: the ball is smaller than the hole, the grass is grass, and the shadows agree.

## Reject a picture that has

Text or numbers, a logo, badge borders, poster framing, a cream cast, neon, a glowing ball, crossed clubs, smiling stock-photo people, or, for a real place, one a golfer would not recognize.

## When you keep one

Save it in `brand/from_gemini/`, or in the release's `art/` folder for a place. Export at the size the page uses, add alt text that says what the picture shows, and write the prompt into that release's `NOTES.md`.
