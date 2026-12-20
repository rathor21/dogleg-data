# LinkedIn draft: 005 weather and altitude carry adjuster

Trigger: tool promoted to live (publisher.md, trigger 1). Hold until the issue carries `stage:live`. Post by hand. Link goes in the first comment: https://doglegdata.com/weather-carry/
Image: `launch/005-social/02.png` (yardage card at 5,000 ft). No carousel PDF: `launch/004-social/export.mjs` does not exist in this repo.

---

Every golfer has hit a 7-iron in cold air and watched it come up short.

I built a tool that puts a number on it. Enter the air temperature and the course elevation. It shows each club's carry today next to its carry on a standard day (70 F, sea level), with the change in yards.

A few results from the model:

- An amateur 7-iron carries 141 yards on a standard day. At 40 F it carries 138. At 5,000 feet and 70 F it carries 152.
- At 5,000 feet the air is 17% thinner than at sea level when the temperature is the same. Titleist's "about 14%" cools the air with height too.
- Your weather app reports sea-level pressure. Typed in as station pressure at altitude, it makes the air 20% denser and erases the altitude gain. The tool converts it for you.

The page also shows where it can be wrong. Published rules of thumb run 1 to 2.5 yards per 10 F. My model gives an amateur driver 0.87. Those field figures include ball temperature. The model leaves out ball temperature, wind and roll, and the page says so. Every number on the page cites a source.

A coach can print the yardage card before a trip, with the conditions and the date on it.

Link in the first comment.
