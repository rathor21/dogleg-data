// Prose rules a machine can check, on the text a reader sees. Judgment calls
// (active voice, throat-clearing, contrasts) stay with the writer and the gate.

// Words ending in -ly that are not adverbs of manner, or that carry a fact.
const LY_OK = new Set(
  ("only early daily weekly monthly yearly hourly apply supply reply rely imply comply multiply fly family likely unlikely " +
    "italy july assembly anomaly ally belly bully jelly rally tally ugly silly hilly friendly butterfly mcnally nelly").split(" "),
);

const DETERMINERS = "the|a|an|your|my|our|their|his|her|its|this|that|these|those";

export function lintProse(text) {
  const found = [];
  const add = (rule, sample) => found.push({ rule, sample: sample.trim().replace(/\s+/g, " ").slice(0, 100) });
  // One table cell or one line at a time, so words in neighboring cells never read as a sentence.
  // Web addresses are names: golfmonthly.com holds no adverb.
  const words = String(text).replace(/(https?:\/\/\S+|\b[\w-]+(\.[\w-]+)*\.(com|org|net|io|edu|gov|co\.uk)\b\S*)/gi, "(link)");
  for (const line of words.split(/[\n\t]+/)) {
    const near = (m) => line.slice(Math.max(0, m.index - 30), m.index + m[0].length + 30);
    for (const m of line.matchAll(/\u2014/g)) add("em dash", near(m));
    for (const m of line.matchAll(/\b(NaN|undefined|Infinity|\[object Object\])/g)) add("code value on the page", near(m));
    // "your guess,<br>27 points high": HTML set as text. "3<x and y>2" is not a tag: attributes need an equals sign.
    for (const m of line.matchAll(/<\/?[a-z][a-z0-9-]*(\s[^<>]*=[^<>]*)?\s*\/?>/gi)) add("HTML tag on the page", near(m));
    // "than the your tee": a template put an article in front of a name that has its own.
    for (const m of line.matchAll(new RegExp(`\\b(the|a|an|your|my|our|their|its) (${DETERMINERS})\\b(?!-)`, "gi"))) add("two determiners", near(m));
    for (const m of line.matchAll(/\b([a-z]{2,}) \1\b/gi)) if (!/^(that|had)$/i.test(m[1])) add("doubled word", near(m));
    for (const m of line.matchAll(/\b[a-z]{2,}ly\b/gi)) if (!LY_OK.has(m[0].toLowerCase())) add("-ly adverb", near(m));
  }
  return found;
}
