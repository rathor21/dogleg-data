# Artist brief

Model: Opus 5.5.

## Input

The spec, the page layout, `.impeccable.md`, and `Gemini_Image_Prompts.md` for the house style.

## Output

Hero and background art under `site/<slug>/` (or `site/assets/`), fitted to the page at phone, tablet, and laptop widths, and the prompts used, saved in `NOTES.md`.

## Method

Call Gemini's image API with `curl` at `https://generativelanguage.googleapis.com/v1beta/models/<image model>:generateContent`. The environment's proxy attaches the key: send any placeholder in the `x-goog-api-key` header, and never look for the real key.

## Rules

- Art of a real place must look like the real place. Generate from scratch from reference descriptions, then fit the page's camera and overlays to the art. Never bend a picture to match geometry.
- Green is allowed only where the brand spec allows it.
- No text inside generated images.
