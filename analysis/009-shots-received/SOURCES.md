# Tool 009 source log: how many shots does a 15 handicap get on this course, shots-received converter

Issue #99. All pages read 2026-12-21. Quotes are under 15 words. "Derived" lines are my arithmetic, not a source claim.
Reading note: S1 to S8 were read directly. The USGA Rules of Handicapping PDF was downloaded and read locally with pdftotext. usga.org pages returned 403 to my fetch tool, so USGA web pages appear below only as search summaries and are marked UNVERIFIED. The randa.org page was read through WebFetch, which returns a small-model summary.
Edition caution: the PDF cover reads "Effective January 2020", but its Rule 6 text already carries the unrounded Course Handicap note that randa.org presents as current. I could not find a dated 2024 PDF (the scga.org 2024 URL returned an HTML page, not a PDF). Treat the PDF as "current as served by SCGA" and confirm the edition before launch.

## A. Core formula and rounding (primary)

- **S1** USGA and R&A, Rules of Handicapping, Rule 6.1a, 18-hole Course Handicap = Handicap Index x (Slope Rating / 113) + (Course Rating - par). Unit: strokes. https://scga.org/pdfs/Rules%20of%20Handicapping_USGA_Final.pdf (PDF p.63)
  Quote: "converts a Handicap Index to the number of strokes a player requires"
- **S1b** Same PDF, Rule 6.1 note on rounding. The calculated 18-hole and 9-hole Course Handicap is rounded to the nearest whole number, .5 rounded up, only for: maximum hole score (net double bogey, Rule 3.1), holes not played (Rule 3.2), and Score Differential where applicable. Otherwise the full calculated value is kept and rounding happens after the Playing Handicap calculation. (PDF p.64)
  Quote: "the full calculated value is retained and rounding occurs only after"
- **S1c** Same PDF, Rule 6.2a. Playing Handicap = Course Handicap x handicap allowance, rounded to nearest whole number, .5 up. At 100% allowance the Playing Handicap equals the Course Handicap. (PDF p.65, Principle of Rule 6 on p.62)
  Quote: "rounded to the nearest whole number, with .5 rounded upwards"
- **S1d** Same PDF, Rule 6.1b, 9-hole Course Handicap = (Handicap Index / 2) x (9-hole Slope Rating / 113) + (9-hole Course Rating - 9-hole par). Must use the 9-hole Slope Rating. A separate note gives an 18-hole Course Handicap based on the same 9 holes: Index x (9-hole Slope / 113) + (2 x 9-hole Course Rating - 2 x 9-hole par). (PDF p.63 to 64)
  Quote: "must use the correct Slope Rating for the 9-hole golf course"
- **S2** R&A, Rules of Handicapping interpretations, Rule 6.2a/1, via WebFetch summary, no edition date shown. Apply allowances to the unrounded Course Handicap to avoid double rounding. Limited exceptions may use the rounded value. https://www.randa.org/roh/interpretations/rule-6
  Quote: "handicap allowances should be applied to the unrounded Course Handicap"
  Confirms S1b. Rule 6.1a text itself was not on that page.
- **S2b** USGA FAQ "Where does rounding occur?" and the 2024 revision summary PDF appeared in search results. Content not read. UNVERIFIED. https://www.usga.org/content/usga/home-page/handicapping/world-handicap-system/world-handicap-system-usga-golf-faqs/faqs---where-does-rounding-occur-.html

## B. Allowances (primary)

- **S3** Same PDF, Appendix C, recommended handicap allowances (medium-sized net events). Stroke play: individual 95%, individual Stableford 95%, individual par/bogey 95%, individual maximum score 95%, four-ball 85%, four-ball Stableford 85%, four-ball par/bogey 90%. Match play: individual 100%, four-ball 90%. Foursomes: 50% of combined team handicap. (PDF p.91)
  Quote: "recommended handicap allowances based on medium-sized field net events"
  Fields under 30 players: Interpretation C/1 recommends 100% for individual stroke play. National Associations may set their own. Appendix C says the allowance is the final step after the unrounded Course Handicap.
- **S3b** Same PDF, Appendix C, match play: the lowest Playing Handicap plays off zero and others get the difference. Stroke play: player gets full Playing Handicap after the allowance. (PDF p.92)
  Quote: "the player with the lowest Playing Handicap plays off zero strokes"
- **S3c** Same PDF, Appendix C/2 worked example, singles match play (100%) and four-ball match play (90%). Course Handicaps 10, 18, 27, 39 give 9, 16, 24, 35 at 90%. (PDF p.93)
  Derived: 18 x 0.9 = 16.2 rounds to 16; 27 x 0.9 = 24.3 to 24; 39 x 0.9 = 35.1 to 35; 10 x 0.9 = 9.0 to 9. Matches the table.

## C. Plus handicaps, Slope range, limits

- **S4** Same PDF, Appendix C and Rule 6.2b note. A plus Playing Handicap gives strokes back to the course, starting at stroke index 18 and working back, so +3 gives back at indexes 18, 17, 16. A plus Handicap Index is a negative calculated value (Rule 5.2c). A reduction by an allowance moves a plus handicap toward zero (+4 at 85% gives +3 in the PDF example). (PDF p.52, 92, 94)
  Quote: "give strokes back to the course, beginning at the hole with stroke index"
- **S5** Same PDF, Appendix G. Slope Rating of a course of standard relative difficulty is 113. (PDF p.103)
  Quote: "A golf course of standard relative difficulty has a Slope Rating of 113."
- **S5b** Slope Rating range 55 to 155. Source: web search summary of USGA pages only, no direct read. **UNVERIFIED**. The Rules PDF text does not state the range. Candidate to confirm: https://www.usga.org/handicapping/roh/Content/rules/Appendix%20G%20Golf%20Course%20CourseRatingSlopeRating.htm (403 to my tool).
- **S5c** Same PDF, Rule 5.2 note. The maximum Handicap Index issuable is 54.0 (both genders). (PDF p.52)
  Quote: "The maximum Handicap Index that can be issued to a player is 54.0."

## D. Stroke allocation by hole (primary)

- **S6** Same PDF, Appendix E. Strokes go to holes in order of the published stroke index, 1 first. When a player receives more than 18 strokes, the order repeats: index 1 also takes stroke 19, 37 and 55, and so on up. Derived: a Course Handicap of 22 gives 2 strokes on indexes 1 to 4 and 1 stroke on indexes 5 to 18. (PDF p.98 to 99)
  Quote: "stroke index 1 repeating as stroke index 19, 37 and 55"
- **S6b** Same PDF, Appendix E, 9-hole play. Strokes come in ascending order from the published 18-hole stroke index. The committee may instead re-rank the nine holes 1 to 9. (PDF p.99)
- **S6c** Same PDF, Appendix E method: odd indexes on the front nine, even on the back nine, unless the back nine is much harder. Recommended, not mandatory. (PDF p.98)
- **S7** Same PDF, Definitions and Rule 3.1. Net double bogey is par plus 2 plus handicap strokes received on the hole. Net par is par adjusted for handicap strokes on the hole. Both use the Course Handicap rounded to nearest whole number. (PDF p.13 to 14, 36)
  Quote: "A score equal to the par of a hole plus two strokes"
  Rule 3.1 adds that above 54 and with 4 or more strokes on a hole, the cap is par + 5. Not needed for the converter.

## E. Context (secondary or UNVERIFIED)

- **S8** USGA article, Sept 2024, average Handicap Index 14.2 men, 28.7 women. Source: search summary naming the USGA 2024 article and the 2024 USGA Golf Scoreboard PDF. Pages returned 403 to my tool. **UNVERIFIED** (not read directly). https://usga.org/content/usga/home-page/articles/2024/09/average-golfer-handicap-index.html
  The same summary notes older figures differ (14.1 men and 28.0 women for 2022). Check the year before quoting.
- **S9** Worked example ratings. The PDF Rule 6.1b/1 gives sample numbers: White tees men 18 holes Course Rating 73.1, Slope 132; women 75.5 and 138. These are illustrative, not a named course. (PDF p.64)
  Derived (my arithmetic, par 72 assumed, no par given in the source): Index 15.0 at men's 73.1/132 gives 15 x 132/113 + 1.1 = 18.62, so Playing Handicap 19 at 100%. At 95%: 17.69, rounds to 18.
  Real named-course ratings: none found from a primary source. **UNVERIFIED**. The USGA Course Rating database (ncrdb.usga.org) is the likely source. I did not query it.

## Conflicts and gaps

- Edition: PDF cover says 2020 but the rounding text matches randa.org's current wording. Confirm the edition date.
- Slope range 55 to 155 and the 14.2 / 28.7 averages are search-summary only (S5b, S8).
- Rule 6.2b (multiple tees with different pars) not summarised here. Rule 6.2b matters if the tool lets a user pick different tees by gender. Read PDF p.65 to 66 if needed.
- Allowances are recommendations. National or regional bodies and clubs may set others. The tool should say "recommended".

## Pages holding instructions

none
