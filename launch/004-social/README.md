# 004 social export

One command captures the LinkedIn carousel for the Ball flight lab release
(Analysis Nº 004) straight from the lab's static files. No manual screenshots,
no cropping.

## Run it

From the repo root:

```
node launch/004-social/export.mjs
```

Options:

- `--out launch/004-social/out`: output directory. Default `launch/004-social/out` next to this script.
- `--cards slice,compare`: capture only the named entries from `cards.json` (numbering restarts at 00, and no PDF is built).
- `--dpr 2`: device scale factor for the 1080x1350 cards. Default 2, so each PNG is 2160x2700.

The script serves `site/` itself on a free port, drives headless Chrome through
`puppeteer-core` (the repo's `node_modules` copy, pointed at the installed
Google Chrome), writes every card, bundles the PDF with Pillow, and shuts the
server down. Page driving (the `__labReady` check, the `pin`, `set`, `flyAll`
and `openDrawer` actions) mirrors `eval/lab/run.mjs`.

## What it produces

In the output directory:

- `card_00_cover-straight.png` through `card_08_phone.png`: one 4:5 PNG per
  entry in `cards.json`, in carousel order. Eight are the lab at a 1080x1350
  viewport (the laptop layout: header, mode tabs, range, swing panel, tiles).
  The phone card is a 390x844 capture with the Adjust shot drawer open,
  centred on a cream card.
- `carousel.pdf`: the cards bundled into one PDF, page order matching the card
  numbers. LinkedIn's carousel post type takes a PDF upload, not images.
- `labels.json`: the on-screen shot name and finish text per card, read from
  the lab after capture. Check the captions in
  `docs/sources/004_Post_Copy_LinkedIn.md` against it after any model change.

## Cards

Each entry in `cards.json` has a `url` (the lab's query string, keys as
`site/ball-flight/state.js` spells them), optional `actions`, and a `note`
saying what the card shows and what label the lab printed when the manifest
was written. Edit the manifest to change the set; `--cards` previews one or
two before a full run.

## LinkedIn specs this targets

- Document carousel: PDF, one page per card, 4:5 pages. Six to nine pages.
- The same PNGs work as the up-to-four images on an X post.
