# Dogleg Data

**Play the percentages.**

Golf numbers for handicaps 0 to 30, live at [doglegdata.com](https://doglegdata.com). Most advice for the rest of us was built from tour numbers, so I rerun the math for our handicaps and name the source. This repo has the site, the models behind it and the source logs.

![Dogleg Data banner on scoreboard green: "Golf numbers for your handicap", with the tagline "Play the percentages." and a running dachshund in a bucket hat](site/assets/brand/og-banner.jpg)

Start here: [set your handicap and see where you lose strokes](https://doglegdata.com/strokes-benchmark/). It's free, with no sign-up.

## Three numbers to bring to the first tee

- From 150 yards the fairway is worth 75 yards to a Tour pro (Broadie) and 17 to a 20 handicap (Arccos). Say you're a 20 in a scramble, your buddy is in the fairway at 150, and your ball is in normal rough 20 yards closer. Tell him to pick up. [Read the article](https://doglegdata.com/fairway-vs-rough/)
- My model has a 15 handicap making 23% of 8-foot putts. Tour pros make 50% (Broadie). Whoever groaned at your last miss owes you an apology. [Check your own putt](https://doglegdata.com/make-putt/)
- On a 360-yard par 4, my model says a 10 handicap needs a 230-yard drive to score within a tenth of a stroke of other 10 handicaps. They average 259, by Shot Scope's count. The extra is for the group chat. [Read the article](https://doglegdata.com/tee-shot-distance/)

## Pick a question

| When | Questions the site answers |
|---|---|
| Before the round | [Where do I lose strokes?](https://doglegdata.com/strokes-benchmark/)<br>[Which tees should I play?](https://doglegdata.com/tee-picker/)<br>[How many shots do I get here?](https://doglegdata.com/shots-received/)<br>[How far will it carry in the cold?](https://doglegdata.com/weather-carry/)<br>[How far do I hit each club?](https://doglegdata.com/club-gapping/) |
| On the tee | [How far do I need to drive it?](https://doglegdata.com/tee-shot-distance/tool)<br>[How high should I tee it?](https://doglegdata.com/tee-height/)<br>[How many yards is 5 mph worth?](https://doglegdata.com/swing-speed/)<br>[Is the fairway worth less distance?](https://doglegdata.com/fairway-vs-rough/dashboard) |
| Into the green | [Where should I aim?](https://doglegdata.com/aim-sandbox/)<br>[How much more club uphill?](https://doglegdata.com/uphill-yardage/)<br>[Where do I drop?](https://doglegdata.com/drop-options/)<br>[What are my odds of an ace?](https://doglegdata.com/hole-in-one/)<br>[Where do I aim at Augusta's 12th?](https://doglegdata.com/augusta-12/tool) |
| On the green | [What putts should I make?](https://doglegdata.com/make-putt/)<br>[How hard should I hit it?](https://doglegdata.com/putting-speed/)<br>[Why do I miss left or right?](https://doglegdata.com/putt-start-line/) |
| At the range | [Why does my ball curve?](https://doglegdata.com/ball-flight/tool)<br>[Are range balls shorter?](https://doglegdata.com/range-ball/)<br>[Is my strike any good?](https://doglegdata.com/smash-factor/)<br>[What is a good tempo?](https://doglegdata.com/swing-tempo/)<br>[How should I practice?](https://doglegdata.com/practice-shuffler/) |
| Long reads | [Fairway vs. rough](https://doglegdata.com/fairway-vs-rough/)<br>[The drive you need](https://doglegdata.com/tee-shot-distance/)<br>[Augusta's 12th, flag by flag](https://doglegdata.com/augusta-12/)<br>[What the clubface does](https://doglegdata.com/ball-flight/) |

## How a number gets on the site

A new tool goes through four steps. The links open the files for the strokes tool.

1. [Source log](analysis/007-strokes-benchmark/SOURCES.md). Each input gets an ID, a link and the figure as printed.
2. [Python model](analysis/007-strokes-benchmark/benchmark.py). The first version is Python, with [pytest tests](analysis/007-strokes-benchmark/tests).
3. [JavaScript version](site/strokes-benchmark/benchmark.js). This is the same model with no dependencies. It runs in your browser, so no server sees your inputs.
4. [Parity check](site/strokes-benchmark/tests/parity.mjs). Python writes its answers to a file. A Node script runs the same inputs through the JavaScript and fails if they differ.

A number that comes from a model says "estimate" on the page. When I get one wrong, the page says what changed. My first greens-hit charts had a 20 handicap hitting 9% of greens from 150 yards. The corrected estimate is 30%, and [the article](https://doglegdata.com/fairway-vs-rough/) carries the correction. I owe the 20 handicaps a beer.

## Agents build it

Five Claude agents run in the cloud on a schedule.

- The [conductor](docs/agents/org/conductor.md) picks the next tool, writes the spec and directs five specialists: a researcher, a builder, a writer, an artist and a search specialist. It cannot merge its own work.
- The [evaluator](docs/agents/org/evaluator.md) writes the tests before the build starts and keeps a private set the builder never sees. It decides what merges, checks the live page four hours later and reverts what fails.
- The [publisher](docs/agents/org/publisher.md) is the marketing director. It runs the campaign for the game, writes everything on X and reads the numbers. It cannot edit the site's code. It drafted this README.
- The [studio](docs/agents/org/studio.md) makes the clips, pictures and copy, lists the game in directories and writes to people who might cover it. It cannot post on X or make an account.
- The [game director](docs/agents/org/director.md) plays [Nine Greens](https://doglegdata.com/nine-greens/), studies other games and decides what to build next in it. It cannot build or merge.

I set the goals, the budget and the design. I also post on LinkedIn myself, and I send any comment the publisher writes for someone else's X post. One label on a GitHub issue stops all five agents. [Read their rules](docs/agents/org/README.md) or [follow one tool from idea to live](https://github.com/rathor21/dogleg-data/issues/156).

## What's in the repo

| Folder | What it holds |
|---|---|
| [`site/`](site) | The live site: static HTML, CSS and JavaScript, no build step |
| [`analysis/`](analysis) | One numbered folder per analysis or tool, with its Python model and tests |
| [`docs/`](docs) | Agent charters, design decisions, plans, peer reviews and the older source logs |
| [`eval/`](eval) | The scenarios and rubrics that tools, posts and comments are judged against |
| [`scripts/`](scripts) | Checks, share images and the agents' run commands |
| [`relay/`](relay) | The Cloudflare Worker that posts to X and enforces the posting caps |
| [`launch/`](launch) | Social images and launch copy |
| [`brand/`](brand) | Logo art, bios and the Percentages Card generator |
| [`.claude/`](.claude) | Skills the agents use, and the ball flight lab's design scoring |

## Run it yourself

Serve the site with Python, then open http://localhost:8000:

```bash
python3 -m http.server 8000 --directory site
```

Run the model tests, parity checks and exports for the tools. You need Node and Python 3.12 or newer:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r analysis/001-fairway-vs-rough/requirements.txt -r analysis/004-ball-flight-laws/requirements.txt
node scripts/org/check.mjs --models
```

Run one tool's tests, then the tests for the agents' scripts and the X relay:

```bash
(cd analysis/007-strokes-benchmark && python -m pytest)
npm run test:org
npm run test:relay
```

## Found a wrong number?

[Open an issue](https://github.com/rathor21/dogleg-data/issues) with the page, the number and the source that disagrees. Pull requests are limited to collaborators.

## Use the charts

Every chart is free to use when you credit "Dogleg Data" and link doglegdata.com. Keep the source line and the word "estimate" on the image. The [cite page](https://doglegdata.com/cite/) has the downloads and the credit line. This repo has no license file.

## Who runs it

I'm Sunny Rathor, and I run Dogleg Data. The [About page](https://doglegdata.com/about/) has my background and the method.
