// Turns the org's GitHub records into events for the screen. Pure: no I/O.
//
// Guests read `text`, so it is built only from facts found in the record (PR
// numbers, verdicts, tool names, counts). Raw prose gets through in one place,
// the description of a fix, and only when guestSafe() passes it.

export const AGENT_NAMES = ["conductor", "evaluator", "publisher"];
export const TEXT_LIMIT = 64;
export const CLAIM_LIFE_SECONDS = 90 * 60; // CLAIM_MINUTES in org.mjs

const LEDGER_TITLE_LIMIT = 70;

// Short names, so that a line fits. A tool that is not here reads "Tool 024".
const LEDGER_TOOLS = {
  1: "Fairway vs. rough", 2: "Tee shot calculator", 3: "Augusta 12th aim sandbox", 4: "Ball flight lab",
  5: "Weather carry adjuster", 6: "Club gapping chart", 7: "Strokes benchmark", 8: "Aim sandbox",
  9: "Shots received", 10: "Tee height lab", 11: "Smash factor check", 12: "Putting speed lab",
  13: "Tee picker", 14: "Range ball converter", 15: "Make-putt odds", 16: "Hole-in-one odds",
  17: "Putt start-line lab", 18: "Uphill yardage", 19: "Swing tempo trainer", 20: "Drop options helper",
  21: "Swing speed calculator", 22: "Range session shuffler", 23: "Nine Greens",
};

// Ledger lines often name a tool by its GitHub issue instead of its number.
const LEDGER_TOOL_ISSUES = {
  74: 5, 75: 6, 76: 7, 14: 8, 99: 9, 96: 10, 97: 11, 98: 12, 115: 13, 116: 14, 117: 15, 118: 16,
  137: 17, 138: 18, 139: 19, 153: 20, 154: 21, 156: 22, 206: 23,
};

const LEDGER_UNSAFE = /[@—–]|https?:|sunny|impression|visits?\b|metric|token|credential|secret|password|cloudflare|deploy|usage|permission|blocked|exit \d|\b[0-9a-f]{7,}\b|#\d|\.(?:mjs|js|py|md)\b/i;

export function guestSafe(text) {
  return !LEDGER_UNSAFE.test(text);
}

const ledgerSeconds = (value) => {
  const ms = Date.parse(value ?? "");
  return Number.isFinite(ms) ? Math.round(ms / 1000) : null;
};

const ledgerToolName = (number) => LEDGER_TOOLS[number] ?? `Tool ${String(number).padStart(3, "0")}`;

// The first tool a piece of a line is about, as a name, or null.
function ledgerToolIn(text) {
  const byNumber = text.match(/(?<![#\w.:-])(0\d\d)(?![\w-]|\.\d)/);
  if (byNumber && Number(byNumber[1]) > 0) return ledgerToolName(Number(byNumber[1]));
  if (/nine greens/i.test(text)) return LEDGER_TOOLS[23];
  for (const [, issue] of text.matchAll(/#(\d+)/g)) {
    if (LEDGER_TOOL_ISSUES[issue]) return LEDGER_TOOLS[LEDGER_TOOL_ISSUES[issue]];
  }
  return null;
}

const ledgerNumbersIn = (text) => [...text.matchAll(/#(\d+)/g)].map((m) => Number(m[1]));

function ledgerPrList(numbers) {
  if (numbers.length > 4) return `${numbers.length} PRs`;
  if (numbers.length === 1) return `PR ${numbers[0]}`;
  return `PRs ${numbers.slice(0, -1).join(", ")} and ${numbers.at(-1)}`;
}

// A stable choice per comment, so a line reads the same live and in the replay.
function ledgerSeed(comment) {
  let hash = 2166136261;
  for (const char of `${comment.id}${comment.created_at}`) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return hash >>> 0;
}

const ledgerPick = (options, seed) => options[seed % options.length];

// Adds sentences in order while they fit.
function ledgerPack(sentences) {
  let text = "";
  for (const sentence of sentences) {
    if (!sentence || text.includes(sentence)) continue;
    const next = text ? `${text} ${sentence}` : sentence;
    if (next.length <= TEXT_LIMIT) text = next;
  }
  return text;
}

const ledgerRotate = (list, seed) => list.map((_, i) => list[(i + seed) % list.length]);

// ---- what a quiet run saw ----

function ledgerStandDown(did, seed) {
  if (/preflight/i.test(did)) return ledgerPick(["Stood down at preflight.", "Preflight said stop. Stood down."], seed);
  if (!/holds? the claim/i.test(did)) return "Stood down. Another run already had the job.";
  return ledgerPick([
    "Stood down. Another run held the claim.",
    "Another run has the controls. Stood down.",
    "Claim already taken. Stood down.",
    "Two runs woke at once. This one stood down.",
  ], seed);
}

function ledgerPagesUp(did, seed) {
  const m = did.match(/(\d+) (?:of (\d+) )?(?:sitemap |live )?(?:URLs|pages)\b(?:(?! at phone)[^.;,])*(?:200|load|answer)/i);
  if (m && Number(m[1]) > 1 && (!m[2] || m[1] === m[2])) {
    return ledgerPick([`${m[1]} pages answer.`, `All ${m[1]} pages up.`, `${m[1]} of ${m[1]} pages online.`], seed >>> 3);
  }
  return /home (?:page|and tools pages)[^.;]*(?:200|load)/i.test(did) ? "Home page answers." : null;
}

function ledgerLiveCheck(did) {
  const m = did.match(/(\d+) of (\d+) (?:live )?(?:page )?(?:loads )?clean/i) ?? did.match(/live(?: and)?(?: check| smoke| page)?:? (\d+) of (\d+)\b/i);
  return m && m[1] === m[2] ? `${m[1]} of ${m[2]}` : null;
}

// "no tool in flight, stuck PR or open PR": one "no" covers the whole list.
const ledgerNone = (did, thing) => new RegExp(`\\bno [^.;:]*?\\b${thing}`, "i").test(did);

function ledgerQuiet(agentIndex, did, seed) {
  const queued = did.match(/(\d+)(?: posts)? waiting\b/);
  const idle = /nothing in flight|nothing ready/i.test(did) || ledgerNone(did, "tools? in flight");
  const atGate = did.match(/#(\d+)[^;#]{0,50}? (?:waits?|waiting) for (?:the gate|the evaluator|its first gate)/i);
  const heldPr = did.match(/(?<!merged )#(\d+)(?: and (?:new )?#(\d+))?(?: both)?(?: \([^)]*\))?(?: is green and)?(?: still)? (?:on hold|held|waits? (?:for|on)|awaits|still on hold)/i);
  const held = heldPr ? [heldPr[1], heldPr[2]].filter((n) => n && n !== atGate?.[1] && !LEDGER_TOOL_ISSUES[n]).map(Number) : [];
  const waiting = did.split(/[;.] /).map((part) => {
    const tool = ledgerToolIn(part);
    if (!tool || /merged|noted|closed|\bno\b/i.test(part)) return null;
    if (/(?:wait|stage:contract)[^;]*contract/i.test(part)) return `${tool} awaits its test plan.`;
    if (/(?:wait|stage:review)[^;]*gate/i.test(part)) return `${tool} awaits the gate.`;
    if (/soak|unlisted|day-later/i.test(part)) return `${tool} is in its soak test.`;
    return null;
  }).find(Boolean);
  const facts = agentIndex === 1
    ? [
        ledgerPagesUp(did, seed),
        ledgerNone(did, "open (?:or outside )?PRs?") && ledgerPick(["No open PRs.", "PR queue empty.", "No PR at the gate."], seed >>> 5),
        /(?:main|checks?)\b[^.;,]*\bgreen|checks? green/i.test(did) && "Main is green.",
        /security headers/i.test(did) && "Security headers live.",
        ledgerNone(did, "soak") && ledgerNone(did, "contract") && "No tests due.",
      ]
    : [
        queued && ledgerPick([`${queued[1]} posts queued.`, `${queued[1]} posts in the queue.`, `Post queue at ${queued[1]}.`], seed >>> 3),
        idle && ledgerPick(["No tool in flight.", "Build bay clear."], seed >>> 5),
        /stuck (?:none|empty)|nothing[^.;]*stuck/i.test(did) || ledgerNone(did, "stuck") ? ledgerPick(["Nothing stuck.", "No PR stuck."], seed >>> 6) : null,
        ledgerNone(did, "reverts?") && "No reverts.",
        ledgerNone(did, "open PRs?") && "No open PRs.",
      ];
  const opener = agentIndex === 1
    ? ledgerPick(["Watch pass.", "Gate check.", "Patrol done.", "Hourly sweep.", "All quiet."], seed)
    : ledgerPick(["Watch pass.", "Board check.", "Hourly sweep.", "Standing by.", "All quiet."], seed);
  const text = ledgerPack([
    opener,
    waiting,
    atGate && !LEDGER_TOOL_ISSUES[atGate[1]] && !waiting?.endsWith("the gate.") ? `PR ${atGate[1]} awaits the gate.` : null,
    held.length ? `${ledgerPrList(held)} on hold.` : null,
    ...ledgerRotate(facts.filter(Boolean), seed >>> 8),
  ]);
  if (text !== opener) return text;
  if (!/\bidle\b|nothing/i.test(did)) return null;
  return `${opener} ${agentIndex === 1 ? "Nothing to gate." : "Nothing to launch."}`;
}

// ---- evaluator ----

// Splits a line into its statements. A semicolon inside brackets does not split.
function ledgerParts(did) {
  const masked = did.replace(/\([^()]*\)/g, (group) => group.replace(/[;.]/g, "\u0000"));
  const cuts = [];
  let from = 0;
  for (const m of masked.matchAll(/; |\. (?=[A-Z#\d])/g)) {
    cuts.push(did.slice(from, m.index));
    from = m.index + m[0].length;
  }
  return [...cuts, did.slice(from)];
}

// PRs the run says it merged. Tool issues (#117 moves to stage:live) are not PRs.
export function mergedPrs(did) {
  const found = new Set();
  const failed = ledgerFailedPrs(did);
  const add = (numbers) => numbers.filter((n) => !LEDGER_TOOL_ISSUES[n] && !failed.includes(n)).forEach((n) => found.add(n));
  const flat = did.replace(/\([^()]*\)/g, (group) => (/#\d+/.test(group) || /\bmerged\b/i.test(group) ? group : "")).replace(/ {2,}/g, " ").replace(/ ,/g, ",");
  const list = "((?:PRs? )?#\\d+(?:(?:, and | and |, | )(?:PR |new )?#\\d+(?! ?(?:\\w+ )?(?:to stage|stage:|unlisted|live|unchanged|still|on hold|wait|stands|passes|FAIL|PASS|now|inside)))*)";
  const patterns = [
    `\\b(?:merged(?: both)?|promoted(?: via| in)?|promotion|listed)(?: with)?:?,? \\(?${list}`,
    `\\bmerged the \\d{3} contract(?: on)? \\(?${list}`,
    `\\bmerged [0-9a-f]{7} from ${list}`,
    `#\\d+[^;.#]{0,60}?\\b(?:and|PASS,?|passed,?) merged\\b`,
    `#\\d+ merged\\b`,
  ];
  for (const pattern of patterns) {
    for (const m of flat.matchAll(new RegExp(pattern, "gi"))) {
      if (/\b(?:not|when|after|waits?|since|no)\b[^;.]*$/i.test(flat.slice(Math.max(0, m.index - 24), m.index))) continue;
      add(ledgerNumbersIn(m[1] ?? m[0]));
    }
  }
  // "Gated #106 (009): PASS, merged 9ddd2be": the PR is the last one named before the commit.
  const parts = ledgerParts(flat);
  parts.forEach((part, i) => {
    for (const m of part.matchAll(/\bmerged(?: [0-9a-f]{7}\b|,|$)/gi)) {
      const before = m.index < 2 && i > 0 ? parts[i - 1] : part.slice(0, m.index);
      if (/\b(?:not|when|after|no|contract)\b[^;]{0,12}$/i.test(before)) continue;
      add(ledgerNumbersIn(before).filter((n) => !LEDGER_TOOL_ISSUES[n]).slice(-1));
    }
  });
  return [...found].sort((a, b) => a - b);
}

// PRs this run failed. An old verdict that still stands is not news.
function ledgerFailedPrs(did) {
  const now = did.replace(/[^;]*\b(?:FAIL stands|since (?:its )?(?:gate )?FAIL)\b[^;.]*/gi, "");
  const found = new Set();
  for (const pattern of [
    /gated PR #(\d+)(?: \([^)]*\))?: ?FAIL/gi,
    /\bFAIL(?:ED)? (?:on )?(?:PR )?#(\d+)/gi,
    /#(\d+)(?: \([^)]*\))?(?: reply cap)? (?:gate )?fail(?:ed)?\b/gi,
  ]) for (const m of now.matchAll(pattern)) found.add(Number(m[1]));
  return [...found];
}

const LEDGER_FAIL_REASONS = [
  [/conflict/i, "Merge conflict."], [/speed bar/i, "Too slow."], [/false /i, "One claim sent back."],
  [/sourcing/i, "Sourcing gaps."], [/arrows/i, "Slope arrows missing."], [/label/i, "Labels off."],
  [/prose|adverb/i, "Copy slip."],
];

function ledgerEvaluator(line, seed) {
  const did = line.replace(/^\d\d:\d\d(?:-\d\d:\d\d UTC)?(?: hourly)?: /, "");
  const parts = ledgerParts(did);
  const merged = mergedPrs(did);
  const failed = ledgerFailedPrs(did);
  const soaked = /soak (?:check )?(?:pass|clean)|passed its soak/i;
  const soakPart = parts.find((part) => soaked.test(part));
  const live = soakPart && ledgerToolIn(soakPart);
  const contractPart = parts.find((part) => /\b(?:wrote|written|amended|contract merged)\b/i.test(part) && /contract/i.test(part) && !/next run/i.test(part));
  const contract = contractPart && ledgerToolIn(contractPart.slice(Math.max(0, contractPart.search(/\d{3} (?:\w+ \w+ )?contract/))));
  const isGate = (part) => /\b(?:re-?)?gated?\b|\bPASS(?:ED)?\b|\bjudge\b/i.test(part);
  const passPart = parts.find((part) => isGate(part) && !soaked.test(part) && ledgerToolIn(part)
    && !/fail|no judge|daily|nothing to gate|wrote|written|contract merged|inbound|link to|facts|picture/i.test(part));
  const followUps = passPart && /\d{3} (?:follow-ups?|small fixes)/i.test(passPart) ? " follow-ups" : "";
  const passed = passPart && merged.length ? `${ledgerToolIn(passPart)}${followUps}` : null;
  const gated = Boolean(failed.length || passed
    || (merged.length && /\bgated\b|\bPASS(?:ED)?\b|passed the gate|after the gate|\bjudge [01]\./i.test(parts.filter((part) => !/daily|audits?\b|after its merge/i.test(part)).join("; ").replace(new RegExp(soaked, "gi"), ""))));

  const own = parts.filter((part) => !/after its merge/i.test(part)).join("; "); // leaves out a look at a PR someone else merged
  const judge = own.match(/judge (?:\d+ )?(0\.\d+)/i);
  const hidden = did.match(/holdout (?:pass )?(\d[\d,]*?)(?:\/| of )([\d,]*\d)/i);
  const hiddenMissed = hidden && hidden[1] !== hidden[2];
  const hiddenLine = hidden && !/counted/.test(did) ? `Hidden tests ${hidden[1]} of ${hidden[2]}.`
    : /holdout[),]* (?:pass|passed)\b/i.test(did) ? "Hidden tests pass." : null;
  const mergedLine = merged.length ? `${ledgerPrList(merged)} ${ledgerPick(["merged", "merged", "landed"], seed >>> 4)}.` : null;
  const liveLine = live && `${live} goes live.`;
  const check = ledgerLiveCheck(did);
  const proof = [...ledgerRotate([judge && `Judge score ${judge[1]}.`, hiddenLine, check && `Live check ${check}.`].filter(Boolean), seed >>> 6), ledgerPagesUp(did, seed)];

  if (failed.length) {
    const failPart = parts.find((part) => part.includes(`#${failed[0]}`) && /fail/i.test(part)) ?? "";
    const failTool = !passed && failPart.match(new RegExp(`#${failed[0]} \\((\\d{3})\\b`));
    const reason = LEDGER_FAIL_REASONS.find(([pattern]) => pattern.test(failPart));
    return ["gate", ledgerPack([
      passed && `Gate PASS: ${passed}.`,
      `Gate FAIL: ${failTool ? `${ledgerToolName(Number(failTool[1]))}, ` : ""}${ledgerPrList(failed)} held back.`,
      hiddenMissed && hiddenLine,
      liveLine,
      reason?.[1],
      mergedLine,
    ])];
  }
  if (gated) {
    const verdict = passed
      ? ledgerPick([`Gate PASS: ${passed}.`, `Gate PASS: ${passed}.`, `${passed} cleared the gate.`], seed)
      : contract ? `Gate PASS. Test plan set: ${contract}.` : `Gate PASS: ${mergedLine}`;
    return ["gate", ledgerPack([verdict, liveLine, mergedLine, ...proof])];
  }
  if (live) return ["merge", ledgerPack([liveLine, "Soak test clean.", mergedLine, ...proof])];
  if (contract) {
    const verb = /amended/i.test(contractPart) ? "Test plan revised" : "Test plan set";
    return ["plan", ledgerPack([`${verb}: ${contract}.`, /\d scenarios/.test(did) && `${did.match(/(\d+) scenarios/)[1]} scenarios.`, mergedLine, ...proof])];
  }
  if (merged.length) return ["merge", ledgerPack([mergedLine, ...proof])];
  if (/daily live check/i.test(did) && check) {
    return ["watch", ledgerPack([
      ledgerPick(["Daily live check.", "Daily sweep."], seed),
      ledgerPick([`${check} page loads clean.`, `All ${check.split(" ")[0]} page loads clean.`], seed >>> 2),
      /audits?[^;]*(?:clean|pass|match)/i.test(did) && "Audits clean.",
    ])];
  }
  const reviewed = did.match(/^read #(\d+) after its merge/i);
  if (reviewed) return ["watch", ledgerPack([`PR ${reviewed[1]} read after its merge.`, ledgerPagesUp(did, seed)])];
  const scanned = did.match(/scanned (\d+) page states/i);
  if (scanned) return ["scout", ledgerPack([`Scanned ${scanned[1]} page states.`, /filed #\d/.test(did) && "One fault filed."])];
  return ["watch", ledgerQuiet(1, did, seed)];
}

// ---- conductor ----

// What a PR does, when the line says it in a whole clause that fits.
function ledgerFixNote(did, number, room) {
  const at = did.search(new RegExp(`#${number}\\b`));
  const m = did.slice(at).match(/^#\d+(?: \(Nine Greens\))?(?:: |, | \()([^;()]+)/);
  if (!m) return null;
  const sentence = m[1].split(/\. (?=[A-Z])/)[0].replace(/^(?:the |Nine Greens: )/i, "").replace(/\.$/, "").trim();
  const clauses = sentence.split(/, /);
  for (let keep = clauses.length; keep > 0; keep--) {
    const note = clauses.slice(0, keep).join(", ");
    if (note.length <= room && note.length > 12 && guestSafe(note) && !/\b(?:checks? pass|merged|conflict|issue|NOTES|canonical|showed|follow-ups?|small fix)\b/i.test(note)) return note;
  }
  return null;
}

function ledgerConductor(raw, seed) {
  const did = raw.replace(/^(?:woke )?(?:on (?:the )?)?(?:#\d+ merge|merge(?:[- ]wake|[- ]triggered| run)?(?: (?:of|after|on|PR))* ?(?:#\d+)?)\s*[:.] /i, "");
  const parts = ledgerParts(did);

  const study = did.match(/demand study ?(\d)?/i);
  if (study) {
    const range = did.match(/filed (?:tool ideas )?#(\d+)-#(\d+)/);
    const several = did.match(/filed tool ideas ((?:#\d+ ?)+)/);
    const ideas = range ? range[2] - range[1] + 1 : several ? ledgerNumbersIn(several[1]).length : 0;
    if (ideas && !/overlapped/.test(did)) return ["scout", `Demand study ${study[1] ? `${study[1]} ` : ""}done. ${ideas} new tool ideas filed.`];
    return ["scout", ledgerPack(["Demand study, second pass.", did.match(/found (\d)/) && `${did.match(/found (\d)/)[1]} candidates noted.`])];
  }

  const idle = /^idle\b/i.test(did) || /^no new/i.test(did);
  const build = !idle && parts.find((part) => /\bbuil[dt]\b/i.test(part) && ledgerToolIn(part) && !/stood|waits|idle|already|no new/i.test(part));
  if (build) {
    const attempt = Number(did.match(/attempt (\d)/)?.[1] ?? 1);
    const crew = did.match(/crew of (\d|four)|(\d|four|five) (?:crew (?:sub)?(?:runs|agents)|subagents|crew subagents|crew)/i);
    const crewSize = crew && (crew[1] ?? crew[2]).replace("four", "4").replace("five", "5");
    const tests = did.match(/pytest (\d+)|(\d+) (?:tests|pass)|tests (\d+) pass/);
    const pr = did.match(/PR #(\d+)/);
    return ["build", ledgerPack([
      attempt > 1 ? `Build ${attempt}: ${ledgerToolIn(build)}.` : `Built: ${ledgerToolIn(build)}.`,
      crewSize ? `Crew of ${crewSize}.` : /builder, artist, writer/.test(did) ? "Crew of 4." : null,
      tests && `${tests[1] ?? tests[2] ?? tests[3]} tests pass.`,
      pr && `PR ${pr[1]} ${attempt > 1 ? "updated" : "is up"}.`,
    ])];
  }

  const spec = !idle && /\bspec\b/i.test(did) && (parts.find((part) => /\b(?:spec|SOURCES)\b|^started/i.test(part) && ledgerToolIn(part) && !/\bwaits\b/.test(part))
    ?? parts.find((part) => /^took #/i.test(part) && ledgerToolIn(part)));
  if (spec) {
    const sources = did.match(/S1-S(\d+)/);
    const started = spec.match(/(?:started|as|took)\b.*/i)?.[0] ?? spec;
    return ["plan", ledgerPack([`Spec filed: ${ledgerToolIn(started) ?? ledgerToolIn(spec)}.`, sources && `${sources[1]} sources logged.`, /follow-ups?/i.test(did) && "Follow-up fixes sent too."])];
  }

  const closed = did.match(/^closed (?:PR )?#(\d+) as a duplicate/i);
  if (closed) return ["fix", `PR ${closed[1]} closed as a duplicate.`];
  const resolved = did.match(/^resolved .*?conflict on PR #(\d+)/i);
  if (resolved) return ["fix", ledgerPack([`Merge conflict cleared on PR ${resolved[1]}.`, /all checks/.test(did) && "All checks pass."])];

  const repaired = did.match(/^fixed (?:both|the|stuck)[^;]*?#(\d+)/i) ?? did.match(/^fixed #(\d+) gate/i);
  const opened = did.match(/\b(?:opened|in|with) (?:PR )?#?(\d{2,})/i) ?? did.match(/\bPR #?(\d+)/);
  if (repaired || (opened && !/^(?:idle|checked main|resolved)|merged and live/i.test(did) && /\bopened\b|\bfix|follow-up/i.test(did))) {
    const number = Number((repaired ?? opened)[1]);
    const head = `PR ${number} ${repaired ? "repaired" : "opened"}`;
    const note = repaired ? null : ledgerFixNote(did, number, TEXT_LIMIT - `PR ${number}: .`.length);
    const tool = ledgerToolIn(parts.find((part) => part.includes(`#${number}`)) ?? did);
    return ["fix", ledgerPack([
      note ? `${head.length + note.length + 3 <= TEXT_LIMIT ? head : `PR ${number}`}: ${note}.` : tool ? `${head}: ${tool} ${/follow-up/i.test(did) ? "follow-ups" : "fixes"}.` : `${head}.`,
      !note && !tool && !repaired && "Next stop, the gate.",
      /gate fail|failures|gate faults|stuck/i.test(did) && "Back to the gate.",
      /checks? pass|check\.mjs|check exit 0/i.test(did) && "Checks pass.",
      /lessons/.test(did) && "Lessons logged.",
    ])];
  }

  const checked = did.match(/^checked main after ((?:#\d+(?:, | and )?)+)/i);
  if (checked) {
    const shared = did.match(/all (\d+) shared checks/);
    return ["watch", ledgerPack([`${ledgerPrList(ledgerNumbersIn(checked[1]))} verified on main.`, shared ? `All ${shared[1]} checks pass.` : "Checks pass."])];
  }
  const live = did.match(/^#(\d+)[^;]*merged and live, checked/i);
  if (live) return ["watch", ledgerPack([`PR ${live[1]} is live and checked.`, did.match(/(\d+) tests pass/) && `${did.match(/(\d+) tests pass/)[1]} tests pass.`])];
  if (/found #\d+ and #\d+ are duplicate/.test(did)) {
    return ["watch", "Two fixes for one fault. Compared both for the evaluator."];
  }
  return ["watch", ledgerQuiet(0, did, seed)];
}

// ---- publisher ----

function ledgerPublisher(did, seed) {
  const slot = did.match(/\b(09|13|18):00\b/);
  const entry = did.match(/(?:posted |second try: )(\d{3}-\d{2})/i);
  const judge = did.match(/(?:judge|judged|judge bar|,) ?\(?(\d) ?(?:of|\/) ?6\b/i);
  const topics = did.match(/hot topics: ([^.]+)/i)?.[1].split(/[,;] /).map((t) => t.replace(/ \(.*\)/, "").trim()).filter((t) => t.length < 34 && guestSafe(t)) ?? [];
  const topicLine = topics.length ? `Hot topic: ${ledgerPick(topics, seed)}.` : null;
  const extras = [
    judge && `Judge ${judge[1]} of 6.`,
    topicLine,
    /3 of 3 posts/.test(did) && "Daily set of 3 complete.",
    /with image|\(image/.test(did) && "Image attached.",
  ];
  if (entry && topicLine && seed % 2) return ["post", ledgerPack([`Post ${entry[1]} is out.`, topicLine, ...extras])];
  if (entry) return ["post", ledgerPack([`Post ${entry[1]} is out: ${ledgerToolName(Number(entry[1].slice(0, 3)))}.`, ...extras])];
  if (/\briff posted|posted a riff/i.test(did)) return ["post", ledgerPack(["Riff posted.", ...extras])];
  return ["scout", ledgerPack([
    slot ? `No post in the ${slot[1]}:00 slot.` : "No post this run.",
    /queue waits/.test(did) ? "Queue waits for a live tool." : /spent 3 of 3/.test(did) ? "Daily set of 3 already out." : null,
  ])];
}

// ---- exports ----

const LEDGER_FALLBACK = [
  { watch: "Watch pass. Board checked.", plan: "Spec work filed.", build: "Build run complete.", fix: "Fix sent to the gate.", scout: "Demand study run." },
  { watch: "Watch pass. Gate checked.", plan: "Test plan set.", gate: "Gate run complete.", merge: "Merge run complete.", scout: "Site scan complete." },
  { post: "Post run complete.", scout: "Scout run complete." },
];

// A finished ledger comment as [start, seconds, agentIndex, kind, text], or null.
export function parseLedger(comment) {
  const body = comment?.body ?? "";
  const head = body.match(/^\*\*(\w+)\*\* (\S+) to (\S+)/);
  const agentIndex = AGENT_NAMES.indexOf(head?.[1]);
  const at = body.indexOf("- Did: ");
  if (agentIndex < 0 || at < 0) return null;

  const created = ledgerSeconds(comment.created_at);
  const end = ledgerSeconds(head[3]) ?? ledgerSeconds(comment.updated_at) ?? created;
  // A conductor's comment is made at the start of its run, the others' at the end.
  let start = ledgerSeconds(head[2]) ?? (agentIndex === 0 ? created : end);
  if (start === null || end === null) return null;
  if (end - start > CLAIM_LIFE_SECONDS || end < start) start = end - 60; // a stale or broken start reading
  const seconds = Math.max(5, end - start);

  const did = body.slice(at + 7).split(/\n-{3,}/)[0].replace(/\s+/g, " ").trim()
    .replace(/[,;.(]? ?\(?(?:usage )?5h [\d.]+,? ?(?:7d [\d.]+)?\)?/gi, "");
  const seed = ledgerSeed(comment);
  const standDown = /^(?:skipped|stopped|stood aside)\b|stood (?:aside|down)|deferred to avoid/i.test(did);
  const [kind, text] = standDown
    ? ["watch", ledgerStandDown(did, seed)]
    : [ledgerConductor, ledgerEvaluator, ledgerPublisher][agentIndex](did, seed);
  const usable = text && text.length <= TEXT_LIMIT && guestSafe(text);
  return [start, seconds, agentIndex, kind, usable ? text : LEDGER_FALLBACK[agentIndex][kind]];
}

// A run still in progress. The caller decides if it is too old to believe.
export function parseClaim(comment) {
  const m = (comment?.body ?? "").match(/^\*\*(\w+)\*\* running since (\S+)/);
  const agentIndex = AGENT_NAMES.indexOf(m?.[1]);
  const start = ledgerSeconds(m?.[2]) ?? ledgerSeconds(comment?.created_at);
  return agentIndex < 0 || start === null ? null : { agentIndex, start };
}

// The reading at the end of a run as shares of 1, or null.
export function parseUsage(comment) {
  const m = (comment?.body ?? "").match(/- End: 5h ([\d.]+), 7d ([\d.]+)/);
  return m ? { h5: Number(m[1]), d7: Number(m[2]) } : null;
}

// Titles that tell guests about growth tactics or plumbing get a plain name.
const LEDGER_TITLE_RULES = [
  [/token|credential|secret|password|cloudflare|trust only/i, "Relay security upgrade"],
  [/tested a tool|tester|\bTODO\b/i, "Housekeeping"],
  [/label report|reach audit/i, "Publisher reach audit"],
  [/post shapes/i, "Publisher tests new post shapes"],
  [/posts to \d+ a day/i, "Publisher cadence raised"],
  [/\bcomments?\b|\brepl(?:y|ies)\b/i, "Publisher conversation rules"],
  [/traffic|count visits/i, "Site telemetry upgrade"],
  [/launch kit from/i, "Nine Greens launch kit"],
  [/disclaimer/i, "Nine Greens: maps open over the green"],
  [/agent-org/i, "Agent org story and checks"],
  [/\.(?:mjs|js|md|css)\b/i, "Org tooling upgrade"],
  [/probe/i, "Capability probe"],
];

// A pull request title as a headline of 70 characters at most.
export function cleanTitle(raw) {
  let title = String(raw ?? "").replace(/\s*\([^)]*\)/g, (group, at) => (at > 8 ? "" : group)).replace(/[—–]/g, "-").replace(/#(\d+)/g, "$1").trim();
  const conventional = title.match(/^(?:feat|fix|ci|docs|chore|refactor|perf|test|style|build)(?:\([^)]*\))?!?: (.+)$/);
  if (conventional) title = conventional[1];
  const rule = LEDGER_TITLE_RULES.find(([pattern]) => pattern.test(title));
  if (rule) return rule[1];
  const promoted = title.match(/^Promote (\d{3})\b/);
  if (promoted) return `${ledgerToolName(Number(promoted[1]))} goes live`;
  title = title.replace(/^\d{3} spec: /, "Spec: ")
    .replace(/^(\d{3})(?: (follow-ups|contract|fix|lab))?: (.+)$/, (_, number, word, rest) => {
      const name = ledgerToolName(Number(number));
      if ((!word && /^[A-Z]/.test(rest)) || rest.toLowerCase().includes(name.toLowerCase())) return rest;
      return `${name}${word && word !== "lab" ? ` ${word}` : ""}: ${rest}`;
    });
  title = title ? title[0].toUpperCase() + title.slice(1) : "Merge to main";
  if (title.length > LEDGER_TITLE_LIMIT) {
    const room = title.slice(0, LEDGER_TITLE_LIMIT + 1);
    const breaks = [...room.matchAll(/[,;] | (?:when|until|with|from|so that) /g)].map((m) => m.index).filter((at) => at > 24);
    title = room.slice(0, breaks.at(-1) ?? room.lastIndexOf(" ")).replace(/(?: (?:and|or|the|a|an|of|to|at|in|on|for|by))*[\s,:;]*$/i, "");
  }
  return guestSafe(title) ? title : "Merge to main";
}

// A pull request from the REST API as [epoch, number, title], or null if it did not reach main.
export function parseMerge(pr) {
  const at = ledgerSeconds(pr?.merged_at);
  if (at === null || (pr.base?.ref ?? pr.base) !== "main") return null;
  return [at, pr.number, cleanTitle(pr.title)];
}

// A "Post log" comment as [epoch, label], or null. Comments on other people's
// posts are sent by hand, so they are not the org's posts.
export function parsePost(comment) {
  const m = (comment?.body ?? "").match(/^(?:Entry (\d{3})-(\d{2})|(Riff|Reply|Quote|Repost)) · X post \d+ .*?· (\d{4}-\d\d-\d\d \d\d:\d\d) UTC/);
  if (!m) return null;
  const at = ledgerSeconds(`${m[4].replace(" ", "T")}:00Z`) ?? ledgerSeconds(comment.created_at);
  return [at, m[3] ?? `${m[1]}-${m[2]} ${ledgerToolName(Number(m[1]))}`];
}
