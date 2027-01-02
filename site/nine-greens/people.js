// Who you putted like: famous people by handicap. No page access. Who gets in, and every source: analysis/023-nine-greens/PEOPLE.md
// Plus handicaps are negative. A person is matched on handicap alone, so the words here never say how anyone putts.

const TRACKER = "https://handicap-tracker.com/players/";
const CHECKED = "2026-12-30";

// Handicap Tracker works these out from rounds on video. The id is its page.
const TRACKED = [
  // In the field of the Internet Invitational, 2025 or 2026
  ["brad-dalke", "Brad Dalke", "invitational", -8, "2025 Internet Invitational winner"],
  ["ryan-ruffels", "Ryan Ruffels", "invitational", -6.2, "The Lads on YouTube"],
  ["wesley-bryan", "Wesley Bryan", "invitational", -6.1, "Bryan Bros Golf"],
  ["micah-morris", "Micah Morris", "invitational", -5.1, "Golf YouTuber"],
  ["george-bryan", "George Bryan", "invitational", -4.5, "Bryan Bros Golf"],
  ["kyle-berkshire", "Kyle Berkshire", "invitational", -4.2, "Long drive champion"],
  ["luke-kwon", "Luke Kwon", "invitational", -3.9, "Luke Kwon Golf"],
  ["taco", "Taco", "invitational", -3.4, "Taco Golf on YouTube"],
  ["grant-horvat", "Grant Horvat", "invitational", -3.3, "Grant Horvat Golf"],
  ["peter-finch", "Peter Finch", "invitational", -2.9, "Peter Finch Golf"],
  ["cole-lantz", "Cole Lantz", "invitational", -2.7, "Madjack from BustaJack Golf"],
  ["rick-shiels", "Rick Shiels", "invitational", -2.5, "Rick Shiels Golf"],
  ["big-john", "Big John", "invitational", -2.5, "Big John Golf on YouTube"],
  ["claire-hogle", "Claire Hogle", "invitational", -2.1, "Golf YouTuber"],
  ["martin-borgmeier", "Martin Borgmeier", "invitational", -2.1, "Long drive champion"],
  ["mason-nutt", "Mason Nutt", "invitational", -2, "Busta from BustaJack Golf"],
  ["paige-spiranac", "Paige Spiranac", "invitational", -1.9, "Golf influencer"],
  ["roger-steele", "Roger Steele", "invitational", -1.5, "Golf creator"],
  ["seb-carmichael-brown", "Seb Carmichael-Brown", "invitational", -1.3, "Seb On Golf, Big Wedge Golf"],
  ["jake-adams", "Jake Adams", "invitational", 0.3, "Comedy, Country Club Adjacent"],
  ["fat-perez", "Fat Perez", "invitational", 0.4, "Bob Does Sports"],
  ["hailey-ostrom", "Hailey Ostrom", "invitational", 0.8, "Golf YouTuber"],
  ["riggs", "Riggs", "invitational", 4.1, "Barstool's Fore Play Golf"],
  ["frankie-borrelli", "Frankie Borrelli", "invitational", 5.3, "Barstool's Fore Play Golf"],
  ["francis-ellis", "Francis Ellis", "invitational", 6.7, "Barstool comedy"],
  ["bobby-fairways", "Robby Berger", "invitational", 10.3, "The Bob in Bob Does Sports"],
  ["joey-cold-cuts", "Joey Cold Cuts", "invitational", 10.6, "Bob Does Sports"],
  ["trent-ryan", "Trent Ryan", "invitational", 14.6, "Barstool's Fore Play Golf"],
  ["jersey-jerry", "Jersey Jerry", "invitational", 20.9, "Barstool Sports"],
  ["callux", "Callux", "invitational", 22.5, "YouTuber, Big Wedge Golf"],
];

// Estimates from the same site: its own guess for golfers it has too few rounds of, and Tour pros, who carry no handicap.
const GUESSED = [
  ["bobby-ray", "Bobby Ray", "invitational", 2, "2026 Internet Invitational winner"],
  ["andrew-santino", "Andrew Santino", "invitational", 2.1, "Comedy"],
  ["ryan-whitney", "Ryan Whitney", "invitational", 2.1, "Hockey, Spittin' Chiclets"],
  ["tisha-alyn", "Tisha Alyn", "invitational", 3, "Golf trick shots"],
  ["keith-yandle", "Keith Yandle", "invitational", 3.8, "Hockey, Spittin' Chiclets"],
  ["tyler-toney", "Tyler Toney", "invitational", 4.6, "Dude Perfect"],
  ["josh-richards", "Josh Richards", "invitational", 8, "TikTok star"],
  ["biz", "Paul Bissonnette", "invitational", 10, "Hockey, Spittin' Chiclets"],
  ["pft-commenter", "PFT Commenter", "invitational", 17, "The Pardon My Take podcast"],
  ["the-duke", "The Duke", "invitational", 28, "The Bob Does Sports regular"],
  ["bryson-dechambeau", "Bryson DeChambeau", "tour", -8.9],
  ["jason-day", "Jason Day", "tour", -8.7],
  ["ian-poulter", "Ian Poulter", "tour", -8],
  ["charley-hull", "Charley Hull", "tour", -5.5, "LPGA Tour"],
  ["kevin-kisner", "Kevin Kisner", "tour", -5.5],
];

// Our estimate for a Tour pro with no figure from 2026: the average PGA Tour pro's handicap, +5.4 (golf.com, 2020),
// plus the strokes a round DataGolf has him better than an average Tour pro.
const TOUR_AVERAGE = 5.4;
const RATED = [
  ["xander-schauffele", "Xander Schauffele", 1.68], ["cameron-young", "Cameron Young", 1.63],
  ["ludvig-aberg", "Ludvig Åberg", 1.48], ["collin-morikawa", "Collin Morikawa", 1.4], ["tommy-fleetwood", "Tommy Fleetwood", 1.38],
  ["shane-lowry", "Shane Lowry", 1.29], ["viktor-hovland", "Viktor Hovland", 1.16], ["adam-scott", "Adam Scott", 1.11],
  ["min-woo-lee", "Min Woo Lee", 1.08], ["jon-rahm", "Jon Rahm", 1.06], ["hideki-matsuyama", "Hideki Matsuyama", 1.01],
  ["justin-thomas", "Justin Thomas", 0.946],
  ["justin-rose", "Justin Rose", 0.8], ["keegan-bradley", "Keegan Bradley", 0.747], ["jordan-spieth", "Jordan Spieth", 0.68],
  ["brooks-koepka", "Brooks Koepka", 0.49], ["max-homa", "Max Homa", 0.47], ["rickie-fowler", "Rickie Fowler", 0.46],
  ["sergio-garcia", "Sergio Garcia", 0.1497], ["zach-johnson", "Zach Johnson", 0.06],
  ["dustin-johnson", "Dustin Johnson", -0.04], ["bubba-watson", "Bubba Watson", -0.4],
  ["matt-kuchar", "Matt Kuchar", -0.41],
];

const LOW_2026 = "https://www.golfmonthly.com/features/which-pga-tour-player-had-lowest-handicap-index-2026";
const LPGA_2023 = "https://golfmonthly.com/features/what-handicap-are-lpga-tour-players";
const monthly = { kind: "tour", basis: "estimate", by: "Golf Monthly", as_of: "2026-11-06", source: LOW_2026 };

// Known away from golf, each with a published number. "youtube" stands for everyone outside the Tour and the Invitational.
// A source: who printed it, when, where, and whether it is their number for a player in front of them ("reported") or passed on or old ("estimate").
const USGA = ["The USGA", "2026-09-10", "https://fantasynerds.com/news/story/2026/09/10/nfl-quarterbacks-golf-handicaps-revealed-allen-stafford-lead-the-pack-1619483", "reported"];
const PEBBLE_26 = ["GOLF.com", "2026-02-11", "https://golf.com/news/celebrity-handicaps-2026-att-pebble-beach-pro-am/", "reported"];
const PEBBLE_23 = ["GOLF.com", "2023-02-01", "https://golf.com/news/pebble-beach-pro-am-celebrity-handicaps-2023/", "reported"];
const PEBBLE_20 = ["Golf Channel", "2020-02-05", "https://www.golfchannel.com/news/notable-pro-am-pairings-and-amateur-handicaps-pebble-beach", "estimate"];
const TAHOE_23 = ["GOLF.com", "2023-07-13", "https://golf.com/lifestyle/2023-american-century-championship-celebrity-handicaps/", "reported"];
const TAHOE_22 = ["GOLF.com", "2022-07-06", "https://golf.com/lifestyle/handicaps-athletes-celebrities-2022-american-century-championship/", "estimate"];
const TAHOE_21 = ["GOLF.com", "2021-07-09", "https://golf.com/lifestyle/celebrity-handicaps-american-century-championship/", "estimate"];
const NCG = ["National Club Golfer", "2026-09-15", "https://www.nationalclubgolfer.com/club/features/celebrity-golf-handicaps/", "estimate"];
const COMPLEX = ["Complex", "2026-10-19", "https://complex.com/sports/a/aaron-mansfield/best-nba-golfers-ranked", "estimate"];
const ESSENTIAL = ["Essential Golf", "2024-10-07", "https://essential.golf/how-good-are-your-favorite-celebrities-and-athletes/2/", "estimate"];
const STARS_24 = ["Golf Monthly", "2024-03-20", "https://www.golfmonthly.com/features/which-famous-sports-stars-are-the-best-golfers", "estimate"];
const SWINGU = ["SwingU", "2024-02-11", "https://clubhouse.swingu.com/lifestyle/20-famous-faces-totally-hooked-on-golf", "estimate"];
const WHY = ["Why We Love Golf", "2027-01-02", "https://www.whywelovegolf.com/celebrity-handicaps.html", "estimate"];
const KNOWN = [
  // Football
  ["tony-romo", "Tony Romo", -3.3, STARS_24, "Cowboys quarterback"],
  ["john-elway", "John Elway", 2, TAHOE_23, "Broncos legend"],
  ["jerry-rice", "Jerry Rice", 2, TAHOE_23, "49ers legend"],
  ["brian-urlacher", "Brian Urlacher", 3, TAHOE_23, "Bears linebacker"],
  ["josh-allen", "Josh Allen", 3.8, USGA, "Bills quarterback"],
  ["aaron-rodgers", "Aaron Rodgers", 4, TAHOE_23, "Four-time NFL MVP"],
  ["matthew-stafford", "Matthew Stafford", 4.3, USGA, "Rams quarterback"],
  ["patrick-mahomes", "Patrick Mahomes", 4.7, USGA, "Chiefs quarterback"],
  ["drake-maye", "Drake Maye", 5.7, USGA, "Patriots quarterback"],
  ["peyton-manning", "Peyton Manning", 6.4, ["GOLF.com", "2020-05-24", "https://golf.com/news/peyton-manning-handicap-tiger-phil-match-medalist/", "estimate"], "Colts and Broncos legend"],
  ["justin-herbert", "Justin Herbert", 6.5, USGA, "Chargers quarterback"],
  ["michael-strahan", "Michael Strahan", 7, TAHOE_21, "Giants legend"],
  ["jared-goff", "Jared Goff", 7.1, USGA, "Lions quarterback"],
  ["tom-brady", "Tom Brady", 8, [ESSENTIAL[0], ESSENTIAL[1], "https://essential.golf/?p=16231", "estimate"], "Seven Super Bowl rings"],
  ["travis-kelce", "Travis Kelce", 10, PEBBLE_26, "Chiefs legend"],
  ["eli-manning", "Eli Manning", 10, PEBBLE_20, "Giants quarterback"],
  ["trevor-lawrence", "Trevor Lawrence", 10.2, USGA, "Jaguars quarterback"],
  ["baker-mayfield", "Baker Mayfield", 11.8, USGA, "Buccaneers quarterback"],
  ["steve-young", "Steve Young", 13, PEBBLE_26, "49ers legend"],
  ["kirk-cousins", "Kirk Cousins", 13.1, USGA, "NFL quarterback"],
  ["pat-mcafee", "Pat McAfee", 14, TAHOE_23, "The Pat McAfee Show"],
  ["saquon-barkley", "Saquon Barkley", 15, ["Saquon Barkley", "2025-02-13", "https://golfmonthly.com/news/super-bowl-star-saquon-barkley-sets-golfing-target-can-bryson-dechambeau-help-him-out", "reported"], "Eagles running back"],
  ["emmitt-smith", "Emmitt Smith", 17, TAHOE_23, "Cowboys legend"],
  // Basketball
  ["steph-curry", "Steph Curry", -2, NCG, "Warriors star"],
  ["ray-allen", "Ray Allen", 0.9, COMPLEX, "Basketball Hall of Famer"],
  ["michael-jordan", "Michael Jordan", 2, COMPLEX, "Six rings with the Bulls"],
  ["larry-bird", "Larry Bird", 4.1, ["Golf Channel", "2014-06-03", "https://www.golfchannel.com/media/past-and-present-nba-stars-who-love-golf", "estimate"], "Celtics legend"],
  ["charles-barkley", "Charles Barkley", 10, TAHOE_22, "Basketball legend"],
  ["klay-thompson", "Klay Thompson", 15, ["GOLF.com", "2023-06-29", "https://golf.com/news/the-match-player-handicaps-start-time-what-need-know", "estimate"], "NBA sharpshooter"],
  ["caitlin-clark", "Caitlin Clark", 16, ["Caitlin Clark", "2024-11-13", "https://golfmonthly.com/news/im-just-the-average-golfer-caitlin-clark-reveals-golf-handicap-and-hilarious-goal-for-lpga-pro-am", "reported"], "WNBA star"],
  // One round on video says 29.5. His own number rests on more golf.
  ["lebron-james", "LeBron James", 22, ["LeBron James", "2026-08-15", "https://www.complex.com/sports/a/markelibert/lebron-james-youtube-golf-channel-2016-cavs", "reported"], "NBA star"],
  // Other sports
  ["john-smoltz", "John Smoltz", -1.5, STARS_24, "Braves pitcher"],
  ["michael-phelps", "Michael Phelps", 7, ["Michael Phelps", "2024-01-30", "https://golf.com/news/michael-phelps-olympian-golf-obsessed-interview/", "reported"], "23 swimming golds"],
  ["rafael-nadal", "Rafael Nadal", 0.3, WHY, "22 tennis majors"],
  ["pete-sampras", "Pete Sampras", 0.5, WHY, "14 tennis majors"],
  ["wayne-gretzky", "Wayne Gretzky", 10, ESSENTIAL, "The Great One"],
  ["lewis-hamilton", "Lewis Hamilton", 15.5, ["Glenmuir", "2026-03-10", "https://www.glenmuir.com/news/f1-drivers-who-golf", "estimate"], "Formula 1 champion"],
  ["canelo-alvarez", "Canelo Alvarez", 16, TAHOE_23, "Boxing champion"],
  ["the-miz", "The Miz", 18, TAHOE_23, "WWE wrestler"],
  ["cc-sabathia", "CC Sabathia", 18, TAHOE_23, "Yankees pitcher"],
  // Screen and stage
  ["kenny-g", "Kenny G", -0.6, WHY, "King of smooth sax"],
  ["jake-owen", "Jake Owen", 1, PEBBLE_26, "Country singer"],
  ["tom-holland", "Tom Holland", 3, NCG, "Spider-Man"],
  ["justin-timberlake", "Justin Timberlake", 4, NCG, "Brought sexy back"],
  ["nick-jonas", "Nick Jonas", 5.8, TAHOE_22, "Jonas Brothers"],
  ["alfonso-ribeiro", "Alfonso Ribeiro", 6, TAHOE_23, "Carlton from The Fresh Prince"],
  ["samuel-l-jackson", "Samuel L. Jackson", 6.9, ESSENTIAL, "Pulp Fiction"],
  ["nadeshot", "Nadeshot", 7, ["Golf Monthly", "2023-10-26", "https://golfmonthly.com/news/seven-handicap-youtube-star-defies-odds-to-complete-hole-in-one-challenge", "reported"], "Founder of 100 Thieves"],
  ["mark-wahlberg", "Mark Wahlberg", 8, NCG, "Ted and The Departed"],
  ["jason-bateman", "Jason Bateman", 8, PEBBLE_23, "Ozark"],
  ["nate-bargatze", "Nate Bargatze", 8, TAHOE_23, "Comedian"],
  ["colin-jost", "Colin Jost", 8.1, ["GOLF.com", "2025-09-25", "https://golf.com/news/snl-star-ryder-cup-broadcast-colin-jost/", "reported"], "Saturday Night Live"],
  ["kurt-russell", "Kurt Russell", 9.2, WHY, "Miracle and Tombstone"],
  ["niall-horan", "Niall Horan", 10, ["Sky Sports", "2026-07-28", "https://skysports.com/golf/news/12040/13567783/niall-horan-exclusive-new-handicap-aig-womens-open-pro-am-return-and-golf-plans-during-upcoming-dinner-party-tour", "reported"], "One Direction"],
  ["larry-the-cable-guy", "Larry the Cable Guy", 10, TAHOE_23, "Git-R-Done"],
  ["justin-bieber", "Justin Bieber", 10.2, ["Yardbarker", "2025-05-07", "https://www.yardbarker.com/entertainment/articles/justin_biebers_golf_handicap_goes_viral_after_head_turning_video_emerges/s1_17615_42163544", "reported"], "Pop star"],
  ["george-lopez", "George Lopez", 10.8, SWINGU, "Comedian"],
  ["dj-khaled", "DJ Khaled", 11, ["Golf Digest", "2026-12-15", "https://www.yahoo.com/entertainment/celebrity/articles/inside-dj-khaled-golf-infused-145014884.html", "reported"], "We the Best"],
  ["brian-baumgartner", "Brian Baumgartner", 11, TAHOE_23, "Kevin from The Office"],
  ["sylvester-stallone", "Sylvester Stallone", 11.4, WHY, "Rocky"],
  ["jack-nicholson", "Jack Nicholson", 12, WHY, "The Shining"],
  ["ray-romano", "Ray Romano", 12.7, ["Ray Romano", "2024-07-07", "https://golf.com/lifestyle/celebrities/ray-romano-interview/", "reported"], "Everybody Loves Raymond"],
  ["miles-teller", "Miles Teller", 14, TAHOE_23, "Rooster in Top Gun"],
  ["clint-eastwood", "Clint Eastwood", 14.4, SWINGU, "Dirty Harry"],
  ["rob-lowe", "Rob Lowe", 14.5, WHY, "Parks and Recreation"],
  ["will-smith", "Will Smith", 15, SWINGU, "The Fresh Prince"],
  ["anthony-anderson", "Anthony Anderson", 15, TAHOE_22, "Black-ish"],
  ["macklemore", "Macklemore", 15, PEBBLE_23, "Thrift Shop"],
  ["will-arnett", "Will Arnett", 15, PEBBLE_23, "Arrested Development"],
  ["adam-sandler", "Adam Sandler", 16, SWINGU, "Happy Gilmore"],
  ["bill-murray", "Bill Murray", 17, PEBBLE_23, "Carl from Caddyshack"],
  ["celine-dion", "Celine Dion", 17, WHY, "My Heart Will Go On"],
  ["snoop-dogg", "Snoop Dogg", 18, ["Golfshake", "2018-04-12", "https://www.golfshake.com/news/view/12429/18_Celebrities_Who_Share_Our_Love_of_Golf.html", "estimate"], "Tha Doggfather"],
  ["kevin-nealon", "Kevin Nealon", 19, ["GOLF.com", "2020-12-05", "https://golf.com/news/features/kevin-nealon-reveals-hilarious-story-tee-shot-gone-awry/", "estimate"], "Happy Gilmore, Saturday Night Live"],
  ["larry-david", "Larry David", 20, ["Bleacher Report", "2014-10-23", "https://bleacherreport.com/articles/2240553-8-celebrities-who-wed-love-to-play-a-round-of-golf-with", "estimate"], "Curb Your Enthusiasm"],
  ["matt-damon", "Matt Damon", 20, WHY, "Jason Bourne"],
  ["catherine-zeta-jones", "Catherine Zeta-Jones", 22, NCG, "Chicago and The Mask of Zorro"],
  ["jessica-alba", "Jessica Alba", 22, WHY, "Fantastic Four"],
  ["tom-cruise", "Tom Cruise", 23, WHY, "Mission: Impossible"],
  ["arnold-schwarzenegger", "Arnold Schwarzenegger", 24, WHY, "The Terminator"],
  ["tom-selleck", "Tom Selleck", 24, WHY, "TV's Magnum"],
  ["flea", "Flea", 25, ["ShortList", "2011-02-21", "https://www.shortlist.com/news/rock-n-rolls-greatest-golf-handicaps", "estimate"], "Red Hot Chili Peppers"],
  ["kevin-hart", "Kevin Hart", 32.4, ["YT Golf Stats", "2026-10-20", "https://ytgolfstats.com/creators/kevin-hart/", "estimate"], "Comedian"],
  ["cameron-diaz", "Cameron Diaz", 36, WHY, "There's Something About Mary"],
];

// Who counts as a household name: these golfers and Invitational players, and everyone in KNOWN but the few below.
const STARS = new Set(("tiger-woods annika-sorenstam scottie-scheffler rory-mcilroy bryson-dechambeau jordan-spieth justin-thomas rickie-fowler xander-schauffele "
  + "collin-morikawa jon-rahm brooks-koepka dustin-johnson bubba-watson justin-rose tommy-fleetwood jason-day nelly-korda max-homa rick-shiels grant-horvat "
  + "wesley-bryan george-bryan paige-spiranac fat-perez bobby-fairways tyler-toney biz").split(" "));
const LESS_KNOWN = new Set(["nadeshot", "ray-allen", "kenny-g", "jake-owen", "flea", "kevin-nealon"]);
const OFTEN = 5; // times as likely as the next person at the same level

/** weight: 5 for a household name, absent for the rest. hcp: plus handicaps negative. basis: "estimate" | "reported". by: who published the number, null when the estimate is ours. */
export const PEOPLE = [
  ...TRACKED.map(([id, name, kind, hcp, known_for]) => ({ id, name, kind, hcp, basis: "reported", by: "Handicap Tracker", as_of: CHECKED, source: TRACKER + id, known_for })),
  ...GUESSED.map(([id, name, kind, hcp, known_for]) => ({ id, name, kind, hcp, basis: "estimate", by: "Handicap Tracker", as_of: CHECKED, source: TRACKER + id, ...(known_for && { known_for }) })),
  ...RATED.map(([id, name, better]) => ({ id, name, kind: "tour", hcp: -Math.round((TOUR_AVERAGE + better) * 10) / 10, basis: "estimate", by: null, as_of: CHECKED, source: "https://datagolf.com/datagolf-rankings" })),
  { id: "scottie-scheffler", name: "Scottie Scheffler", hcp: -9.2, ...monthly },
  { id: "rory-mcilroy", name: "Rory McIlroy", hcp: -8.7, ...monthly },
  { id: "matt-fitzpatrick", name: "Matt Fitzpatrick", hcp: -8, ...monthly },
  { id: "nelly-korda", name: "Nelly Korda", hcp: -7.1, ...monthly, as_of: "2023-08-17", source: LPGA_2023, known_for: "LPGA Tour" },
  { id: "tiger-woods", name: "Tiger Woods", hcp: -9.4, ...monthly, as_of: "2022-10-25", source: "https://golfmonthly.com/news/the-incredible-stat-on-what-tiger-woods-handicap-would-have-been", known_for: "In his 2008 prime" },
  { id: "annika-sorenstam", name: "Annika Sorenstam", kind: "tour", hcp: 0, basis: "reported", by: TAHOE_23[0], as_of: TAHOE_23[1], source: TAHOE_23[2], known_for: "LPGA legend" },
  ...KNOWN.map(([id, name, hcp, [by, as_of, source, basis], known_for]) => ({ id, name, kind: id === "nadeshot" ? "invitational" : "youtube", hcp, basis, by, as_of, source, known_for, ...(!LESS_KNOWN.has(id) && { weight: OFTEN }) })),
].map((p) => (STARS.has(p.id) ? { ...p, weight: OFTEN } : p));

export const NOT_CONNECTED = "Not connected with any player.";

const REACH = [[1.5, 5], [2, 5], [3, 5], [4, 4], [5, 4], [6, 1]]; // strokes either side, widened until this many people fit

const LAST = 24; // past 30 the list has few people, so its highest handicaps stand in

/** Everyone who can come up at a number. */
export function near(number) {
  if (number === null) return PEOPLE.filter((p) => Math.round(p.hcp) >= LAST);
  for (const [reach, enough] of REACH) {
    const pool = PEOPLE.filter((p) => Math.abs(p.hcp - number) <= reach);
    if (pool.length >= enough) return pool;
  }
  return [];
}

/** FNV-1a, then a mix, so seeds one digit apart land far apart. */
function hash(text) {
  let h = 0x811c9dc5;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** The person for a level. number null means past 30. Same input, same person. */
export function playedLike(number, seed) {
  const names = near(number).flatMap((p) => Array(p.weight ?? 1).fill(p));
  return names[hash(String(seed)) % names.length];
}

export const likeLine = (person) => `You putted like ${person.name}.`;

/** The small line under the name: their handicap, with "about" when it is a guess. Who says so is on the list page. */
export function matchLine({ name, basis, by, hcp }) {
  const about = basis === "estimate" || by === name, n = about ? Math.round(Math.abs(hcp)) : Math.abs(hcp);
  const a = /^(8|11|18)/.test(n) && hcp >= 0 ? "an" : "a";
  if (n === 0) return about ? "About a scratch golfer." : "Plays off scratch.";
  return about ? `About ${a} ${hcp < 0 ? "+" : ""}${n} handicap.` : `Plays off ${a} ${hcp < 0 ? "+" : ""}${n}.`;
}
