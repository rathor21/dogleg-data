# Redesign launch carousel

Ten 4:5 pages for the LinkedIn post on December 23, 2026. Upload `out/carousel.pdf` as a document titled "The new Dogleg Data".

```
node launch/redesign-social/export.mjs --site <site folder of the redesigned main>
```

The before image is `docs/design/redesign-2026-12/today-tool-d.jpg`, shot on December 22 before the launch. Tool pages come from the site with the inputs hidden, so every number is the page's own.

Page 2 is the analytics factory. Its steps come from `docs/agents/org/`, and the 18 tools are 005 to 022.

`banner.mjs` draws the profile banners to `out/linkedin-banner.png` and `out/x-banner.png`, with the same `--site` flag. The LinkedIn one went live on December 23, 2026. The old one is `brand/from_gemini/linkedin banner final.png`. The X banner went live on @DoglegData the same day, replacing `brand/from_gemini/social banner.jpg`. `out/x-avatar.jpg` became the X profile photo that afternoon. X hides the blue checkmark after a photo change until it reviews the account. `out/x-avatar-old-screenshot.jpg` is a screenshot of the old badge.
