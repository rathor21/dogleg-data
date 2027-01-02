// Rules the relay enforces before a request reaches X or Brevo.
// Pure functions, no I/O, so node --test covers them without a Worker runtime.
// Source of the rules: issue 46 (X account identity and posting rules). Sunny
// took its daily caps off on 2027-01-02.

export const MAX_WEIGHTED_LENGTH = 280;
export const URL_WEIGHT = 23; // X counts every link as 23 characters.
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // X's limit for tweet_image.
export const MAX_ALT_TEXT = 1000;
export const MAX_VIDEO_BYTES = 16 * 1024 * 1024; // Ours. X takes 512 MB; a 35 second race is under 4 MB.

// A link is an explicit http(s) URL or a bare domain. X auto-links bare
// domains, so "doglegdata.com" in plain text counts as a link here too. Hosts
// may use any script, and full-width dots count as dots.
const LINK_PATTERN =
  /(?:https?:\/\/)?((?:[\p{L}\p{N}](?:[\p{L}\p{M}\p{N}-]*[\p{L}\p{M}\p{N}])?[.。．｡])+(?:xn--[a-z0-9-]+|\p{L}[\p{L}\p{M}]+))(?::\d+)?(?:\/[^\s]*)?/giu;
// X reads the full-width ＠ as @, and "RT@name" as a mention.
const MENTION_PATTERN = /(?:^|[^a-z0-9_@＠]|(?:^|[^a-z0-9_+~.-])rt:?)[@＠]([a-z0-9_]{1,15})\b/gi;

export function parseList(value) {
  return String(value ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

export function parseCap(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
}

export function findLinks(text) {
  const links = [];
  for (const match of text.matchAll(LINK_PATTERN)) {
    links.push({ raw: match[0], index: match.index, host: match[1].replace(/[。．｡]/g, ".").toLowerCase() });
  }
  return links;
}

// A link at the end of a sentence or in quotes takes the next mark with it.
export function trimLink(raw) {
  return raw.replace(/[.,;:!?)"'”’]+$/, "");
}

// Says what is wrong with the links in a text, or null.
export function linkProblem(text, linkHosts) {
  const links = findLinks(text);
  const foreign = links.find((link) => !linkHosts.includes(link.host));
  if (foreign) return `link host "${foreign.host}" is not on the allowlist`;
  // An IP address, "localhost" or a user name before the host leaves a scheme behind.
  const unread = links.reduce((rest, link) => rest.replace(link.raw, " "), text);
  return /https?:\/\//i.test(unread) ? "the text holds a URL whose host the relay cannot read" : null;
}

// "a@b.com/x" is left alone: that opens b.com.
const ADDRESS_PATTERN = /[\w.%+-]+@[\w-]+(?:\.[\w-]+)+(?![\w/-])/g;

// An email address is no link. Spaces keep the place of everything around it.
export function withoutAddresses(text) {
  return text.replace(ADDRESS_PATTERN, (address) => " ".repeat(address.length));
}

export function findMentions(text) {
  return [...text.matchAll(MENTION_PATTERN)].map((match) => match[1].toLowerCase());
}

// Approximates X's weighted count: links weigh 23, astral code points
// (emoji) weigh 2, the rest weigh 1. X stays the final judge of length.
export function weightedLength(text) {
  let length = 0;
  let rest = text;
  for (const link of findLinks(text)) {
    rest = rest.replace(link.raw, "");
    length += URL_WEIGHT;
  }
  for (const char of rest) {
    length += char.codePointAt(0) > 0xffff ? 2 : 1;
  }
  return length;
}

// Returns { ok: true, hasLink } or { ok: false, error }.
export function checkText(text, { linkHosts, maxMentions }) {
  if (typeof text !== "string" || text.trim() === "") {
    return { ok: false, error: "text must be a non-empty string" };
  }
  const length = weightedLength(text);
  if (length > MAX_WEIGHTED_LENGTH) {
    return { ok: false, error: `text weighs ${length}, the limit is ${MAX_WEIGHTED_LENGTH}` };
  }
  const problem = linkProblem(text, linkHosts);
  if (problem) return { ok: false, error: problem };
  const mentions = findMentions(text);
  if (mentions.length > maxMentions) {
    return { ok: false, error: `${mentions.length} mentions, the limit is ${maxMentions}` };
  }
  return { ok: true, hasLink: findLinks(text).length > 0 };
}

const SIGNATURES = [
  { type: "image/png", category: "tweet_image", bytes: [0x89, 0x50, 0x4e, 0x47] },
  { type: "image/jpeg", category: "tweet_image", bytes: [0xff, 0xd8, 0xff] },
  { type: "image/gif", category: "tweet_gif", bytes: [0x47, 0x49, 0x46, 0x38] },
];

function isWebp(bytes) {
  const ascii = (start) => String.fromCharCode(...bytes.slice(start, start + 4));
  return bytes.length >= 12 && ascii(0) === "RIFF" && ascii(8) === "WEBP";
}

// Takes decoded image bytes. Returns { ok: true, type, category } or an error.
export function checkImage(bytes) {
  if (bytes.length === 0) return { ok: false, error: "image is empty" };
  if (bytes.length > MAX_IMAGE_BYTES) {
    return { ok: false, error: `image is ${bytes.length} bytes, the limit is ${MAX_IMAGE_BYTES}` };
  }
  if (isWebp(bytes)) return { ok: true, type: "image/webp", category: "tweet_image" };
  const hit = SIGNATURES.find((sig) => sig.bytes.every((byte, i) => bytes[i] === byte));
  if (!hit) return { ok: false, error: "image must be PNG, JPEG, GIF or WEBP" };
  return { ok: true, type: hit.type, category: hit.category };
}

// Takes the first bytes of a video and its size. An MP4 opens with a box named "ftyp".
export function checkVideo(head, size) {
  if (size === 0) return { ok: false, error: "video is empty" };
  if (size > MAX_VIDEO_BYTES) {
    return { ok: false, error: `video is ${size} bytes, the limit is ${MAX_VIDEO_BYTES}` };
  }
  if (String.fromCharCode(...head.slice(4, 8)) !== "ftyp") return { ok: false, error: "video must be MP4" };
  return { ok: true, type: "video/mp4", category: "tweet_video" };
}

export function checkAltText(altText) {
  if (altText === undefined || altText === null) return { ok: true };
  if (typeof altText !== "string" || altText.trim() === "") {
    return { ok: false, error: "alt_text must be a non-empty string" };
  }
  if (altText.length > MAX_ALT_TEXT) {
    return { ok: false, error: `alt_text is ${altText.length} characters, the limit is ${MAX_ALT_TEXT}` };
  }
  return { ok: true };
}

// X refuses an API reply to someone who did not engage the account first. A
// target post qualifies when it replies to, quotes or mentions the relay's
// account, or when the account wrote it, so it can write a thread. Takes the
// X v2 tweet object and its includes.
export function checkEngagement(tweet, includes, me) {
  if (!tweet?.id || !tweet.author_id) return { ok: false, error: "post not found" };
  if (tweet.author_id === me.id) return { ok: true };
  const repliedToUs = tweet.in_reply_to_user_id === me.id;
  const quoted = (tweet.referenced_tweets ?? [])
    .filter((ref) => ref.type === "quoted")
    .map((ref) => (includes?.tweets ?? []).find((included) => included.id === ref.id));
  const quotedUs = quoted.some((included) => included?.author_id === me.id);
  const mentionedUs = (tweet.entities?.mentions ?? []).some(
    (mention) => String(mention.username ?? "").toLowerCase() === me.username,
  );
  if (!repliedToUs && !quotedUs && !mentionedUs) {
    return { ok: false, error: `the target did not reply to, quote or mention @${me.username} first` };
  }
  return { ok: true };
}

// ---------- mail ----------

const MAIL_NAME = "Sunny Rathor, Dogleg Data";
const WAY_OUT = "If you would rather not hear from me, reply and say so.";

// One letter to one person. Returns { ok: true } or { ok: false, error }.
export function checkMail(input, { linkHosts }) {
  const { to, subject, text, target } = input ?? {};
  const refuse = (error) => ({ ok: false, error });
  const filled = (value) => typeof value === "string" && value.trim() !== "";
  if (typeof to !== "string" || to.length > 254 || !/^[\w.%+'-]+@(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(to)) {
    return refuse("to must be one plain email address");
  }
  if (!filled(subject) || /[\p{Cc}\u2028\u2029]/u.test(subject)) return refuse("subject must be one line of text");
  if (!filled(text)) return refuse("text must be a non-empty string");
  if (typeof target !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(target)) return refuse("target must be an id such as golf-blog");
  const problem = linkProblem(withoutAddresses(`${subject}\n${text}`), linkHosts);
  return problem ? refuse(problem) : { ok: true };
}

const ENTITY = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (text) => text.replace(/[&<>"']/g, (char) => ENTITY[char]);

function toHtml(text, linkHosts) {
  let html = "";
  let end = 0;
  for (const { raw, index } of findLinks(withoutAddresses(text)).filter((link) => linkHosts.includes(link.host))) {
    const url = trimLink(raw);
    const href = /^https?:/i.test(url) ? url : `https://${url}`;
    html += `${escapeHtml(text.slice(end, index))}<a href="${escapeHtml(href)}">${escapeHtml(url)}</a>`;
    end = index + url.length;
  }
  html += escapeHtml(text.slice(end));
  return `<html><body><p>${html.replaceAll("\n", "<br>\n")}</p></body></html>`;
}

// The body of Brevo's POST /v3/smtp/email, for a letter checkMail passed. The
// postal address and the way out are what US law (CAN-SPAM) wants in the mail.
export function buildMail({ to, subject, text }, { from, address, linkHosts }) {
  const sender = { name: MAIL_NAME, email: from };
  const whole = `${text.replace(/\r\n?/g, "\n").trim()}\n\n${address}\n${WAY_OUT}`;
  return {
    sender,
    replyTo: sender,
    // Asks Brevo for no open pixel. Only an Enterprise account gets that; see "Setup of the mail" in README.md.
    to: [{ email: to, contactPixelTrackingConsent: false, removeTrackingPixel: true }],
    subject: subject.trim(),
    textContent: whole,
    htmlContent: toHtml(whole, linkHosts),
  };
}
