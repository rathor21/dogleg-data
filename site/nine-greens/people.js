// Who you putted like: known golfers by handicap. No page access. Every source and every name left out: analysis/023-nine-greens/PEOPLE.md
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
  // Golf on YouTube, outside that field
  ["mark-crossfield", "Mark Crossfield", "youtube", -3.6, "Golf YouTuber"],
  ["matt-fisher", "Matt Fisher", "youtube", -1.9, "MrShortGame on YouTube"],
  ["alex-elliott", "Alex Elliott", "youtube", -0.2, "Golf coach on YouTube"],
  ["erik-anders-lang", "Erik Anders Lang", "youtube", 4.2, "Random Golf Club"],
  ["aaron-chewning", "Aaron Chewning", "youtube", 6.8, "Golf comedy, St. André Golf"],
  ["dangelo-russell", "D'Angelo Russell", "youtube", 8.9, "Basketball, Backyard Golf"],
  ["harry", "W2S", "youtube", 12.8, "One of the Sidemen"],
  ["calfreezy", "Calfreezy", "youtube", 13.1, "YouTuber, Big Wedge Golf"],
  ["randy", "Randolph", "youtube", 25.1, "YouTuber, Big Wedge Golf"],
  ["simon", "Miniminter", "youtube", 26.5, "One of the Sidemen"],
  ["josh", "Zerkaa", "youtube", 30.3, "One of the Sidemen"],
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
  ["xander-schauffele", "Xander Schauffele", 1.68], ["cameron-young", "Cameron Young", 1.63], ["jj-spaun", "J.J. Spaun", 1.52],
  ["ludvig-aberg", "Ludvig Åberg", 1.48], ["collin-morikawa", "Collin Morikawa", 1.4], ["tommy-fleetwood", "Tommy Fleetwood", 1.38],
  ["shane-lowry", "Shane Lowry", 1.29], ["viktor-hovland", "Viktor Hovland", 1.16], ["adam-scott", "Adam Scott", 1.11],
  ["min-woo-lee", "Min Woo Lee", 1.08], ["jon-rahm", "Jon Rahm", 1.06], ["hideki-matsuyama", "Hideki Matsuyama", 1.01],
  ["justin-thomas", "Justin Thomas", 0.946], ["robert-macintyre", "Robert MacIntyre", 0.91], ["tyrrell-hatton", "Tyrrell Hatton", 0.88],
  ["justin-rose", "Justin Rose", 0.8], ["keegan-bradley", "Keegan Bradley", 0.747], ["jordan-spieth", "Jordan Spieth", 0.68],
  ["brooks-koepka", "Brooks Koepka", 0.49], ["max-homa", "Max Homa", 0.47], ["rickie-fowler", "Rickie Fowler", 0.46],
  ["sergio-garcia", "Sergio Garcia", 0.1497], ["zach-johnson", "Zach Johnson", 0.06], ["joel-dahmen", "Joel Dahmen", 0.04],
  ["dustin-johnson", "Dustin Johnson", -0.04], ["webb-simpson", "Webb Simpson", -0.32], ["bubba-watson", "Bubba Watson", -0.4],
  ["matt-kuchar", "Matt Kuchar", -0.41],
];

const LOW_2026 = "https://www.golfmonthly.com/features/which-pga-tour-player-had-lowest-handicap-index-2026";
const LPGA_2023 = "https://golfmonthly.com/features/what-handicap-are-lpga-tour-players";
const monthly = { kind: "tour", basis: "estimate", by: "Golf Monthly", as_of: "2026-11-06", source: LOW_2026 };

// Known away from golf, each with a published number. "youtube" stands for everyone outside the Tour and the Invitational.
const NFL = ["The USGA", "2026-09-10", "https://fantasynerds.com/news/story/2026/09/10/nfl-quarterbacks-golf-handicaps-revealed-allen-stafford-lead-the-pack-1619483", "NFL quarterback"];
const NCG = ["National Club Golfer", "2026-09-15", "https://www.nationalclubgolfer.com/club/features/celebrity-golf-handicaps/"];
const TAHOE = ["GOLF.com", "2023-07-13", "https://golf.com/lifestyle/2023-american-century-championship-celebrity-handicaps/"];
const KNOWN = [
  ["tom-holland", "Tom Holland", 3, ...NCG, "Spider-Man"],
  ["josh-allen", "Josh Allen", 3.8, ...NFL],
  ["patrick-mahomes", "Patrick Mahomes", 4.7, ...NFL],
  ["nadeshot", "Nadeshot", 7, "Golf Monthly", "2023-10-26", "https://golfmonthly.com/news/seven-handicap-youtube-star-defies-odds-to-complete-hole-in-one-challenge", "Founder of 100 Thieves"],
  ["colin-jost", "Colin Jost", 8.1, "GOLF.com", "2025-09-25", "https://golf.com/news/snl-star-ryder-cup-broadcast-colin-jost/", "Saturday Night Live"],
  ["travis-kelce", "Travis Kelce", 10, "GOLF.com", "2026-02-11", "https://golf.com/news/celebrity-handicaps-2026-att-pebble-beach-pro-am/", "NFL tight end"],
  ["baker-mayfield", "Baker Mayfield", 11.8, ...NFL],
  ["kirk-cousins", "Kirk Cousins", 13.1, ...NFL],
  ["caitlin-clark", "Caitlin Clark", 16, "Caitlin Clark", "2024-11-13", "https://golfmonthly.com/news/im-just-the-average-golfer-caitlin-clark-reveals-golf-handicap-and-hilarious-goal-for-lpga-pro-am", "WNBA star"],
  ["the-miz", "The Miz", 18, ...TAHOE, "WWE wrestler"],
  ["dylan-dreyer", "Dylan Dreyer", 20, ...TAHOE, "The Today show"],
  ["catherine-zeta-jones", "Catherine Zeta-Jones", 22, ...NCG, "Actor"],
  // One round on video says 29.5. His own number rests on more golf.
  ["lebron-james", "LeBron James", 22, "LeBron James", "2026-08-15", "https://www.complex.com/sports/a/markelibert/lebron-james-youtube-golf-channel-2016-cavs", "NBA star"],
];

// Twice as likely as the next person of the same kind. The rule for who is here: PEOPLE.md, "Who comes up more often".
const FAMOUS = new Set(("scottie-scheffler rory-mcilroy bryson-dechambeau jordan-spieth justin-thomas rickie-fowler xander-schauffele collin-morikawa jon-rahm "
  + "brooks-koepka dustin-johnson justin-rose tommy-fleetwood jason-day nelly-korda max-homa rick-shiels grant-horvat wesley-bryan george-bryan peter-finch "
  + "paige-spiranac fat-perez bobby-fairways joey-cold-cuts tyler-toney harry simon josh tom-holland josh-allen patrick-mahomes colin-jost travis-kelce "
  + "baker-mayfield kirk-cousins caitlin-clark the-miz lebron-james").split(" "));

/** weight: 2 for the best known, absent for the rest. hcp: plus handicaps negative. basis: "estimate" | "reported". by: who published the number, null when the estimate is ours. */
export const PEOPLE = [
  ...TRACKED.map(([id, name, kind, hcp, known_for]) => ({ id, name, kind, hcp, basis: "reported", by: "Handicap Tracker", as_of: CHECKED, source: TRACKER + id, known_for })),
  ...GUESSED.map(([id, name, kind, hcp, known_for]) => ({ id, name, kind, hcp, basis: "estimate", by: "Handicap Tracker", as_of: CHECKED, source: TRACKER + id, ...(known_for && { known_for }) })),
  ...RATED.map(([id, name, better]) => ({ id, name, kind: "tour", hcp: -Math.round((TOUR_AVERAGE + better) * 10) / 10, basis: "estimate", by: null, as_of: CHECKED, source: "https://datagolf.com/datagolf-rankings" })),
  { id: "scottie-scheffler", name: "Scottie Scheffler", hcp: -9.2, ...monthly },
  { id: "rory-mcilroy", name: "Rory McIlroy", hcp: -8.7, ...monthly },
  { id: "matt-fitzpatrick", name: "Matt Fitzpatrick", hcp: -8, ...monthly },
  { id: "nelly-korda", name: "Nelly Korda", hcp: -7.1, ...monthly, as_of: "2023-08-17", source: LPGA_2023, known_for: "LPGA Tour" },
  { id: "lottie-woad", name: "Lottie Woad", hcp: -6.5, ...monthly, basis: "reported", as_of: "2023-08-17", source: LPGA_2023, known_for: "LPGA Tour" },
  ...KNOWN.map(([id, name, hcp, by, as_of, source, known_for]) => ({ id, name, kind: id === "nadeshot" ? "invitational" : "youtube", hcp, basis: "reported", by, as_of, source, known_for })),
].map((p) => (FAMOUS.has(p.id) ? { ...p, weight: 2 } : p));

export const NOT_CONNECTED = "Not connected with any player.";

const KINDS = ["tour", "youtube", "invitational"];
const REACH = [[1.5, 5], [2, 5], [3, 3], [4, 1]]; // strokes either side, widened until this many people fit
const MOST = 5; // a kind counts for this many people at most, so 20 Tour pros at +6 do not crowd out the rest

const LAST = 27; // past 30 the list has nobody, so its highest handicaps stand in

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

/** The person for a level. number null means past 30, where likeLine() says "closest". Same input, same person. */
export function playedLike(number, seed) {
  const pool = near(number), groups = KINDS.map((kind) => pool.filter((p) => p.kind === kind));
  const slots = groups.flatMap((g) => Array(Math.min(g.length, MOST)).fill(g));
  const h = hash(String(seed)), group = slots[h % slots.length];
  const names = group.flatMap((p) => Array(p.weight ?? 1).fill(p));
  return names[Math.floor(h / slots.length) % names.length];
}

/** The line that names them. Past 30 nobody on the list is a match, so it says closest. */
export const likeLine = (number, person) => (number === null ? `Closest on our list: ${person.name}.` : `You putted like ${person.name}.`);

const MONTHS = "January February March April May June July August September October November December".split(" ");
const month = (iso) => `${MONTHS[iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`;
const written = (hcp) => (hcp < 0 ? `+${-hcp}` : `${hcp}`);

/** The small line under the name: how the match was made, and where the number came from. */
export function matchLine(person) {
  const { name, kind, basis, by, hcp, as_of } = person, about = basis === "estimate" ? "about " : "";
  const last = name.split(" ").pop(), n = written(hcp), when = month(as_of);
  const matched = "Matched on handicap, not putting stats.";
  if (person.id === "lottie-woad") return `${matched} ${by} had ${last} at ${n} in ${when}, before she turned pro.`;
  if (kind === "tour") return `${matched} Pros have no official one. ${by ? `${by} put ${last} at ${about}${n} in ${when}` : `Ours for ${last} is an estimate, ${about}${n}`}.`;
  const how = by === name ? `${name} gave it as about ${n} in ${when}` : `${by} ${about ? "put" : "had"} ${name} at ${about}${n} in ${when}`;
  return `${matched} ${how}.`;
}
