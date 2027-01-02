/*
 * What each queued X post shows. scripts/seo/post-images.mjs draws them. One line per post:
 *   id: [page and address, picture, number, finding, supporting numbers, source line]
 * The number is the largest thing on the card, so it must be a number in the post.
 * A post with no number of its own has null there, and the finding is the headline.
 */
const EST = "An estimate from our ball flight model.";
const TOUR = "An estimate for a Tour player from our ball flight model.";
const AIM = "An estimate for a 15 handicap from 150 yards, from our model and Arccos averages.";
const DROP = "An estimate for a 15 handicap, from PGA Tour shots scaled to the handicap.";
const PUTT = "An estimate from Penner's physics of putting. A 10-foot putt on a stimp 10 green.";
const LINE = "An estimate from our start line model.";

export const CARDS = {
  "004-01": ["ball-flight/", "#fig-start", "3.3°", "right is where a driver starts with the face 4 degrees open", [["0.7°", "right with the path 4 degrees right"]], TOUR],
  "004-02": ["ball-flight/", "#fig-curve", "18.1 yd", "of driver curve with the face 2 degrees open to the path", [["2.6 yd", "from a wedge"]], TOUR],
  "004-03": ["ball-flight/", null, "322 yd", "is where a driver draw finishes. The fade stops sooner.", [["293 yd", "the fade"]], "An estimate for a Tour player from our ball flight model. Path 4 degrees one way, face square."],
  "004-04": ["ball-flight/", null, "16 yd", "of curve right from a driver hit half an inch toward the heel", [["2.1°", "left at the start"], ["11 yd", "less carry"]], TOUR],
  "004-05": ["ball-flight/", null, "15 yd", "of carry lost when you hit up on a 7-iron", [["172 yd", "hit 3.9 degrees down"], ["157 yd", "hit 3 degrees up"]], TOUR],

  "006-03": ["club-gapping/?h=15&g=m&s=88&c=hybrid", "#ladder", "4.2 yd", "between the hybrid and the 3-iron at 88 mph of driver speed", [], EST],

  "007-01": ["strokes-benchmark/?h=20&t=15", "#hole", "1.9", "of the 5 strokes between a 20 handicap and a 15 are in approach shots", [], "An estimate from Arccos data, via Golf Monthly."],
  "007-02": ["strokes-benchmark/?h=20&t=0", null, "14%", "of greens in regulation is what a 20 handicap hits", [["59%", "a scratch golfer"]], "Averages from Shot Scope."],
  "007-03": ["strokes-benchmark/?h=15&t=10", null, "4.9", "greens a round for a 15 handicap, says Arccos. Shot Scope says fewer.", [["3.78", "says Shot Scope"], ["1.12", "greens apart"]], "Averages from Arccos and Shot Scope."],

  "008-01": ["aim-sandbox/?g=water-right-pin-right&h=15&d=150", "#green", "9 left", "and 3 yards long of this flag beats aiming at it by 0.15 strokes", [], AIM],
  "008-02": ["aim-sandbox/?g=water-right-pin-right&h=15&d=150&ax=9&ay=0", "#green", "17%", "of shots find the water when you aim at this flag", [], AIM],
  "008-03": ["aim-sandbox/?g=open-green&h=15&d=150", "#green", "3.66", "strokes to finish from the flag, and 3.66 from the best aim. A toss-up.", [], AIM],
  "008-04": ["aim-sandbox/?g=water-right-pin-right&h=15&d=150", "#green", "23.0 yd", "front to back is how far a 15 handicap's shots spread from 150 yards", [["9.2 yd", "side to side"], ["2.5 to 1", "a ratio we assume"]], "An estimate from our model and Arccos averages."],
  "008-05": ["aim-sandbox/?g=water-right-pin-right&h=15&d=150&ol=6&od=12", "#green", "5 left", "of the flag is the best aim with a 6 by 12 yard spread", [["3.36", "strokes to finish"], ["0.11", "better than the flag"]], AIM],

  "009-01": ["shots-received/?i=15", "board", "18 shots", "for a 15.0 index in stroke play on this tee", [["18.6", "Course Handicap"], ["95%", "allowance"]], "From the Rules of Handicapping. Rating 73.1, slope 132, par 72."],
  "009-02": ["shots-received/?i=15&t2=69.8,121,72", null, "5 shots", "is what a 15.0 index gains or loses by picking a tee", [["18", "shots at 73.1 and 132"], ["13", "shots at 69.8 and 121"]], "From the Rules of Handicapping. Individual stroke play at 95%."],
  "009-03": ["shots-received/?i=-2.3", "board", "2 shots", "back to the course from a plus 2.3 index, on stroke indexes 18 and 17", [], "From the Rules of Handicapping. Stroke play at 95%."],
  "009-04": ["shots-received/?i=15&f=fourball_match&o=24", null, "9 shots", "for a 24.0 index against a 15.0 in four-ball match play", [["17", "Playing Handicap of the 15.0"], ["26", "Playing Handicap of the 24.0"]], "From the Rules of Handicapping. Four-ball match play at 90%."],
  "009-05": ["shots-received/?i=15", null, "18.6", "is the Course Handicap of a 15.0 index on this tee", [["+2.5", "for a 132 slope"], ["+1.1", "for a 73.1 rating"]], "From the Rules of Handicapping. Par 72."],

  "010-01": ["tee-height/?cs=95&u=1.3&t=1.3", "#tee-picture", "20", "players tested, and their usual tee height did not predict how far they drove it", [], "From an R&A and USGA test."],
  "010-02": ["tee-height/?cs=95&u=1.3&t=0.8", "#tee-picture", "2.3 yd", "of carry lost when the tee drops from 1.3 in to 0.8 in at 95 mph", [], EST],
  "010-03": ["tee-height/?cs=95&u=1.3&t=1.3", null, "3.9 yd", "of carry for each inch of tee in our model, at 95 mph. The test found more.", [["12.2 yd", "in the test of nine men"]], "Our model beside an R&A and USGA test."],
  "010-04": ["tee-height/?cs=95&u=1.3&t=1.3", "#thumb-picture", "1.25 in", "under the ball puts half of it above a 53 mm driver face", [], "A rule of thumb. No study backs it."],
  "010-05": ["tee-height/?cs=95&u=1.3&t=0.8", "#tee-picture", "2.1 mm", "lower on the face when you drop the tee half an inch", [], EST],

  "011-01": ["smash-factor/?cs=94&bs=133&h=15", null, "1.415", "is 133 mph of ball speed divided by 94 mph of club speed", [["1.44", "TrackMan's listed average"]], "Averages from TrackMan, for its average golfer."],
  "011-02": ["smash-factor/?cs=94&bs=133&h=15", "#flight", "5.2 yd", "more carry when a 94 mph swing goes from 1.415 to the average 1.44", [["15.2 yd", "at scratch's 1.49"]], EST],
  "011-03": ["smash-factor/?cs=94&bs=133&h=15", "#face-picture", "10.7 mph", "of ball speed lost when you hit it 25 mm toward the heel", [["2.5 mph", "lost toward the toe"]], "From an R&A robot test. One driver at 109 mph."],
  "011-04": ["smash-factor/?c=7i&cs=80&bs=104", null, "1.34", "is the PGA Tour's average 7-iron smash. We found none for amateurs.", [["1.24", "pitching wedge"]], "Averages from TrackMan."],
  "011-05": ["smash-factor/", "#flight", null, "What is a good smash factor?", [], "See yours beside TrackMan's averages."],

  "012-01": ["putting-speed/?s=12&d=10&r=44", "#roll", "44 in", "past the hole on stimp 12, from the stroke that goes 17 in past on stimp 10", [], "An estimate from Penner's physics of putting. A level 10-foot putt."],
  "012-02": ["putting-speed/?s=10&d=10", "#roll", "3.2 in", "of the hole is open to a putt that would finish 17 in past", [["1.5 in", "at 6 ft past"]], PUTT],
  "012-03": ["putting-speed/?s=10&d=10", null, "5.3 ft", "past on a 2% downhill, from the stroke that goes 17 in past on the flat", [], PUTT],
  "012-04": ["putting-speed/?s=12&d=10&p=-7", "#roll", "6.5%", "downhill or steeper on a stimp 12 green, and the ball does not stop", [], "An estimate from Penner's physics of putting."],
  "012-05": ["putting-speed/", "#roll", null, "How hard should you hit a putt?", [], "Set your green speed, putt length and slope."],

  "013-01": ["tee-picker/?d=225", "#hole", "5,800 to 6,000", "yards is the course length for a 225-yard drive", [], "From the Tee It Forward chart by the PGA of America and the USGA. A guideline."],
  "013-02": ["tee-picker/?d=225", "#hole", "4-iron", "left on a par 4 after a 225-yard drive from the 6,000-yard tees", [["6-iron", "what Longleaf plans for"]], "The par 4 is our estimate."],
  "013-03": ["tee-picker/?d=212", "#hole", "288 yd", "short of the chart: the nearest tees for a 212-yard drive", [["5,488 to 5,688", "the chart, between rows"], ["5,200", "the nearest set"]], "From the Tee It Forward chart and the USGA's suggested lengths."],
  "013-04": ["tee-picker/?d=225", null, "8,100 yd", "for a Tour player is the same test as 6,700 yards for an amateur", [], "From the 2011 Tee It Forward launch."],
  "013-05": ["tee-picker/?d=225", null, "200.0 yd", "is the average drive of UK men with a 13 to 20 handicap", [["239.2 yd", "under a 6 handicap"]], "Averages from the R&A."],

  "014-01": ["range-ball/?g=mid&c=165", "#range", "173 to 177", "yards with a premium ball, from a 165-yard mid iron on range balls", [], "From tests by Golf Monthly and GOLF.com."],
  "014-02": ["range-ball/?g=driver&c=254", "#range", "259 to 284", "yards with a premium ball, from a 254-yard drive on range balls", [["2.0%", "short in one test"], ["6.0%", "in another"], ["10.6%", "in a third"]], "From three published tests."],
  "014-03": ["range-ball/?g=wedge&c=128", null, "4 yd", "longer with a range ball, when a robot hit a pitching wedge", [["2 tests", "had it shorter"]], "The published tests disagree on wedges."],
  "014-04": ["range-ball/?g=driver&c=254", null, "10 of 10", "printed rows land short in our ball flight model", [["1.7% to 5.4%", "short of the printed carry"], ["23 yd", "driver gap in our model"], ["30 yd", "driver gap in print"]], "Launch numbers from two range ball tests."],
  "014-05": ["range-ball/?g=driver&c=240&s=yes", "#range", null, "Does the range screen already convert?", [], "If it does, add nothing."],

  "015-01": ["make-putt/?d=8&h=15&v=1", "#green", "23 in 100", "from 8 feet for a 15 handicap. Tour players make half.", [], "An estimate from Arccos and PGA Tour shot data."],
  "015-02": ["make-putt/?d=4&h=20&v=1", null, "43%", "of putts from 3 to 5 feet go in for a 20 handicap", [], "Average from Arccos."],
  "015-03": ["make-putt/?d=8&h=20&v=1", "#green", "21 in 100", "from 8 feet for a 20 handicap. Ask your student to guess first.", [], "An estimate from Arccos data."],
  "015-04": ["make-putt/?d=8&h=15&v=1", null, "19.58%", "of the time, a 15 handicap and up three-putts", [["9.44%", "a 1 to 5 handicap"]], "Averages from Arccos, 2017."],
  "015-05": ["make-putt/?d=8&h=15", "#green", null, "What is your make percent from 8 feet?", [], "Guess first. Then check it against Arccos and the PGA Tour."],

  "016-01": ["hole-in-one/?y=150&h=15", "#scatter", "1 in 14,800", "tee shots from 150 yards is an ace for a 15 handicap, with no bounce or spin", [], "An estimate from Shot Scope's average miss."],
  "016-02": ["hole-in-one/?y=150&h=15", null, "12,000 to 1", "is the famous number. The page that prints it shows no method, sample or time period.", [], "From a hole-in-one registry's page."],
  "016-03": ["hole-in-one/?y=150&h=15", "#rings", "4 times", "as likely to make an ace if you halve your average miss", [], "An estimate from our model."],
  "016-04": ["hole-in-one/?y=125&h=15", "#scatter", "1 in 8,670", "from 125 yards for a 15 handicap", [["1 in 32,900", "from 200 yards"]], "An estimate from Shot Scope's average miss."],
  "016-05": ["hole-in-one/?y=150&h=15&n=60", "#scatter", "247 years", "for one ace, at 60 par 3s a year from 150 yards with a 15 handicap", [], "An estimate from Shot Scope's average miss."],

  "017-01": ["putt-start-line/?m=1&d=4&f=1&v=dying", "#line", "0.4 cm", "past the edge with a face 1 degree open, on a flat 4-meter putt that just gets there", [], LINE],
  "017-02": ["putt-start-line/?d=10&c=hcp10", "#plot", "95 in 100", "from 10 feet for a Tour-top putter, on start line alone", [["66", "in 100 for a 10 handicap"]], "An estimate at firm pace. It leaves out read and speed."],
  "017-03": ["putt-start-line/?d=10&f=1", "#line", "80 to 92%", "of where a putt starts comes from the face", [["83%", "in our model"]], "From published putting studies."],
  "017-04": ["putt-start-line/?d=10&f=1", null, "0.58°", "is how far a Tour player's face moves the start from putt to putt. The path moves it less.", [["0.14°", "from the path"]], "From SAM PuttLab's Tour data, weighed by our model."],
  "017-05": ["putt-start-line/", "#line", null, "Why do you miss putts left or right?", [], "Set your face and path to see where the ball starts."],

  "018-01": ["uphill-yardage/?d=150&h=30&p=amateur", "#slope", "165 yd", "is what 150 yards plays like to a green 30 feet above you", [["4-iron", "for an average amateur"], ["6 yd", "to spare"]], EST],
  "018-02": ["uphill-yardage/?d=150&h=30&p=amateur", null, "9 yd", "is what a Tour 7-iron loses to a green 30 feet up. A lower flight loses more.", [["11 yd", "an average amateur's 7-iron"]], EST],
  "018-03": ["uphill-yardage/?d=150&h=30&p=pga", null, "0.91", "yards to add for each yard of climb, for a Tour 7-iron in our model", [["0.83", "Bushnell"], ["0.89", "Leupold"], ["1.0", "Nikon"]], "Our model beside examples from the makers' manuals. A green 30 feet up."],
  "018-04": ["uphill-yardage/?d=150&h=-30&p=amateur", "#slope", "11 yd", "lost to a green 30 feet up. The same 7-iron gains 9 yards to one 30 feet down.", [], "An estimate for an average amateur, from our ball flight model."],
  "018-05": ["uphill-yardage/?d=160&h=30&p=pga", "#slope", null, "How much club for an uphill shot?", [], "For practice. The Rules bar measuring slope in a round."],

  "019-01": ["swing-tempo/?t=24-8", "#swing", "24 and 8", "frames back and down is the count Tour Tempo found in most tour pros", [], "On 30 fps video, from a 2006 paper that reports the book."],
  "019-02": ["swing-tempo/?t=24-8", null, "1.04 s", "to the top for a group of 20 handicaps. The scratch golfers took less.", [], "From one small study, 2007."],
  "019-03": ["swing-tempo/?m=putt", "#swing", "2.1 to 1", "is the putting count of PGA Tour players, backswing to impact", [], "From SAM PuttLab."],
  "019-04": ["swing-tempo/?t=24-8", "#swing", "3 to 1", "is a fine count to practice with. No source shows a new ratio improves anything.", [], "From the tempo studies we found."],
  "019-05": ["swing-tempo/?t=24-8", "#swing", null, "Hear a tour swing count", [], "Or type your own two times."],

  "020-01": ["drop-options/?h=15&r=150", "#hole", "0.16", "strokes better: go back to 175 in the fairway, and skip the lateral drop in the rough", [], DROP],
  "020-02": ["drop-options/?h=15&s=bunker", "#hole", "5.46", "strokes, 2 of them penalties, if you drop outside the sand", [["4.29", "lateral drop in the sand"]], DROP],
  "020-03": ["drop-options/?h=15&s=lost&e=1", "#hole", "0.20", "strokes better: go back to the tee, and skip the 2-stroke drop by the fairway", [], "An estimate for a 15 handicap. The drop needs Local Rule E-5."],
  "020-04": ["drop-options/?h=15&r=150", "#areas", null, "Drop from knee height", [], "If it rolls out twice, place it where the second drop hit the ground."],
  "020-05": ["drop-options/?h=15&r=150", "#hole", null, "Where should you drop?", [], "The Rules decide where you may drop. The model scores each spot."],

  "021-01": ["swing-speed/?v=94&g=5", "#flight", "10 yd", "longer off the tee with 5 more mph, at 94 mph of club speed", [["1.0", "stroke a round, on average"]], EST],
  "021-02": ["swing-speed/?v=94&g=5", "#flight", "3.0 yd", "of carry for each extra mph at 94 mph. The roll gives some back.", [["2.0 yd", "of total distance"]], EST],
  "021-03": ["swing-speed/?v=94&g=5", null, "2.3 mph", "of club speed from training for 4 weeks or more, with low certainty", [["33", "studies"], ["798", "golfers"]], "From a review of controlled trials."],
  "021-04": ["swing-speed/?v=94&g=5", null, "94 mph", "is the driver speed of TrackMan's average man, a 14.5 handicap", [["96 mph", "the LPGA Tour average"]], "Averages from TrackMan."],
  "021-05": ["swing-speed/?v=94&g=5", "#flight", null, "How many yards is more swing speed worth?", [], EST],

  "022-01": ["practice-shuffler/?b=50&s=42", null, "0.63", "is the effect of mixed practice on what people kept: a medium one", [["54", "studies"], ["0.23", "in real sport, not significant"]], "Czyż and others, 2024."],
  "022-02": ["practice-shuffler/?b=50&s=42", null, "34.72 cm", "from the target 72 hours after random practice", [["45.85 cm", "after blocked practice"]], "One putting study, 10 beginners a group. Two others found no difference."],
  "022-03": ["practice-shuffler/?b=50&s=42", null, "30", "beginners in a study. The random-practice group putted worse that day and better a week later.", [], "From one putting study. No full swings."],
  "022-04": ["practice-shuffler/?b=50&s=42&l=high", null, "5 balls", "in a row at most before a break, for a high handicap", [["3 balls", "mid or low"]], "One researcher's advice, untested."],
  "022-05": ["practice-shuffler/?b=50&c=driver,7i,pw,pitch&t=2&l=mid&o=mixed&s=42", "#range", null, "How should you practice?", [], "A mixed shot list, with the research beside it."],

  "023-01": ["nine-greens/", "#play", null, "What handicap do you putt like?", [], "Nine real greens a day. A scale made for fun."],
  "023-02": ["nine-greens/?r=323232333", ".verdict", "21", "putts or more on nine greens makes you The Lawn Mower", [], "Nine Greens. Our own scale, made for fun."],
  "023-03": ["nine-greens/?r=111212112", ".verdict", "12", "putts on nine greens makes you a Tour Pro", [], "Nine Greens. Our own scale, made for fun."],
  "023-04": ["nine-greens/?d=20270120&r=2122122", "#play", null, "Can you read Bethpage Black?", [], "Slopes estimated. Not connected with any golf course."],
  "023-06": ["nine-greens/?m=sudden&d=20270106&s=4217&b=3", "#play", "3.3", "putts in a row is a Tour pro's average when each one is a foot longer", [["1.1", "a 15 handicap"]], "Estimates from PGA Tour and Arccos data. Start at 3 feet, miss and you're out."],
  "023-05": ["nine-greens/?m=major&r=2", "#play", "17.8", "putts is what a 15 handicap takes from The Major's distances", [["15.8", "a Tour pro"]], "Estimates from Arccos averages and PGA Tour shot data, normal green speed."],
};
