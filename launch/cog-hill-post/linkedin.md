# LinkedIn draft: the lake over Cog Hill

Trigger 4 in `docs/agents/org/publisher.md`: the agent org's own story. Sunny asked for it on 2027-01-01. Sunny posts by hand, with `image.png`. It is separate from the "Analytics Factory" draft in `launch/agent-org-social/`, so leave a week or more between them.

---

36 tests passed on a golf course that was under water.

My AI agents were building a daily putting game on real greens. The tests checked the length of every putt, the slope around every hole and the calendar. All 36 passed.

Then an agent drew the holes and looked at them. All 18 at Cog Hill No. 4 sat in a lake.

There is a canal near the course. Our map download cut it off at the edge, and the code joined the loose ends into one big shape. That shape covered the course.

The first fix threw out any shape with loose ends. That erased Lake Michigan from Whistling Straits, because the lake runs off the edge of the download too.

Each test did its job. None of them asked if the course was dry.

One does now. No green, ball or hole may sit in water, and Whistling Straits has to keep its lake. On the old files it flags all 18 holes at Cog Hill. It takes less than a second to run.

If agents build things from your data, have one draw the data and look at it before you trust the tests.

What has a picture shown you that your tests missed?

---

First comment:

> The game: https://doglegdata.com/nine-greens/
> The test: https://github.com/rathor21/dogleg-data/blob/main/analysis/023-nine-greens/tests/test_water.py

## Where the facts come from

| Fact | Source |
|---|---|
| 36 tests passed with the lake in the data | `tests/test_contract_courses.py` run at commit `5b3e473`, 2027-01-01: 36 passed. The same file has 34 tests today, because the game went from ten courses to nine |
| An agent drew the holes and saw it | `analysis/023-nine-greens/results/nines.csv` and `NOTES.md`, build attempt 1 |
| The canal, and the fix that took Lake Michigan | `NOTES.md`, and the change to `rings()` in commit `96310ab` |
| All 18 holes, and the new test | `NINE_GREENS_DATA=<the data folder at 5b3e473> python3 -m pytest tests/test_water.py` fails on both Cog Hill files, nine holes each, and on ten Saturday holes that reuse Cog Hill greens |
| Under a second | 51 tests in 0.14 s on 2027-01-01 |

The fault never reached a player: the data was fixed before the page existed. To redraw the picture: `CHROME_PATH=/path/to/chrome node launch/cog-hill-post/build.mjs`.
