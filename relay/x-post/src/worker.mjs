// X posting and mail relay for the Dogleg Data publisher task.
//
// The publisher holds one fixed bearer token for this Worker and no X key.
// The Worker holds the X OAuth 2.0 client, keeps the rotating refresh token
// in KV, and enforces the posting rules from issue 46 before calling X. It holds
// the Brevo key and Sunny's postal address for /mail the same way.
//
// Routes
//   GET  /health          relay token   state and today's counts
//   POST /post            relay token   { text, image_base64?, alt_text? }, or a form with text and video
//   POST /reply           relay token   { in_reply_to, text }
//   POST /mail            relay or mail token   { to, subject, text, target }, one email to one person
//   GET  /send            open          the page where Sunny sends comments, one tap each (send-page.mjs)
//   GET  /metrics?ids=    relay token   owner metrics for the account's posts
//   GET  /traffic/visits  relay token   the site's visits, read by workers/tally/
//   GET  /traffic/report  relay token   the counter's report, read by workers/tally/
//   GET  /oauth/start     setup token   one-time browser authorization
//   GET  /oauth/callback  state param   X redirects here

import {
  buildMail,
  checkAltText,
  checkEngagement,
  checkImage,
  checkMail,
  checkText,
  checkVideo,
  MAX_VIDEO_BYTES,
  parseCap,
  parseList,
  withoutAddresses,
} from "./policy.mjs";
import { sendPage } from "./send-page.mjs";

const X_API = "https://api.x.com";
const BREVO_MAIL = "https://api.brevo.com/v3/smtp/email";
const X_AUTHORIZE = "https://x.com/i/oauth2/authorize";
const SCOPES = "tweet.read tweet.write users.read media offline.access";
const TOKENS_KEY = "x:tokens";
const USER_ID_KEY = "x:user_id";
const STATE_TTL_SECONDS = 600;
const DEDUPE_TTL_SECONDS = 7 * 24 * 60 * 60;
const COUNT_TTL_SECONDS = 3 * 24 * 60 * 60;
const MAX_BODY_BYTES = 8 * 1024 * 1024;
const VIDEO_CHUNK_BYTES = 4 * 1024 * 1024; // X takes up to 8 MB a chunk
const VIDEO_WAIT_SECONDS = 120; // how long X gets to process a video

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname === "/health" && request.method === "GET") {
        return (await rejectUnlessToken(request, env.RELAY_TOKEN)) ?? (await health(env));
      }
      if (url.pathname === "/post" && request.method === "POST") {
        return (await rejectUnlessToken(request, env.RELAY_TOKEN)) ?? (await post(request, env));
      }
      if (url.pathname === "/reply" && request.method === "POST") {
        return (await rejectUnlessToken(request, env.RELAY_TOKEN)) ?? (await replyTo(request, env));
      }
      if (url.pathname === "/mail" && request.method === "POST") {
        return (await rejectUnlessToken(request, env.RELAY_TOKEN, env.MAIL_TOKEN)) ?? (await mail(request, env));
      }
      if (url.pathname === "/send" && request.method === "GET") return sendPage();
      if (url.pathname === "/metrics" && request.method === "GET") {
        return (await rejectUnlessToken(request, env.RELAY_TOKEN)) ?? (await metrics(url, env));
      }
      if (url.pathname.startsWith("/traffic/") && request.method === "GET") {
        // The address alone goes on, so the relay token stays here.
        return (await rejectUnlessToken(request, env.RELAY_TOKEN)) ?? (await env.TALLY.fetch(url.href));
      }
      if (url.pathname === "/oauth/start" && request.method === "GET") {
        return await oauthStart(url, env);
      }
      if (url.pathname === "/oauth/callback" && request.method === "GET") {
        return await oauthCallback(url, env);
      }
      return json(404, { error: "not found" });
    } catch (error) {
      if (error instanceof RelayError) return json(error.status, { error: error.message });
      console.error("relay failure", error?.message);
      return json(500, { error: "relay failure" });
    }
  },
};

class RelayError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

function config(env) {
  return {
    username: String(env.ALLOWED_USERNAME ?? "").toLowerCase(),
    maxMentions: parseCap(env.MAX_MENTIONS, 1),
    linkHosts: parseList(env.LINK_HOSTS),
    // Anything but the exact string "false" keeps the relay from posting.
    dryRun: String(env.DRY_RUN ?? "true") !== "false",
  };
}

// ---------- auth ----------

async function sha256(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return new Uint8Array(digest);
}

function toHex(bytes) {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

// Compares digests so the check takes the same time for any input.
async function sameSecret(given, expected) {
  if (!expected) return false;
  const [a, b] = await Promise.all([sha256(String(given ?? "")), sha256(expected)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function rejectUnlessToken(request, ...accepted) {
  const header = request.headers.get("authorization") ?? "";
  const given = header.startsWith("Bearer ") ? header.slice(7) : "";
  const matches = await Promise.all(accepted.map((expected) => sameSecret(given, expected)));
  return matches.includes(true) ? null : json(401, { error: "unauthorized" });
}

// ---------- X OAuth 2.0 ----------

function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function randomToken() {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}

function callbackUrl(url) {
  return `${url.origin}/oauth/callback`;
}

async function tokenRequest(env, params) {
  const response = await fetch(`${X_API}/2/oauth2/token`, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      authorization: `Basic ${btoa(`${env.X_CLIENT_ID}:${env.X_CLIENT_SECRET}`)}`,
    },
    body: new URLSearchParams(params),
  });
  const body = await response.json().catch(() => ({}));
  return { ok: response.ok && Boolean(body.access_token), status: response.status, body };
}

async function saveTokens(env, body) {
  const tokens = {
    access_token: body.access_token,
    refresh_token: body.refresh_token,
    expires_at: Date.now() + (body.expires_in ?? 7200) * 1000,
  };
  await env.STATE.put(TOKENS_KEY, JSON.stringify(tokens));
  return tokens;
}

async function oauthStart(url, env) {
  if (!(await sameSecret(url.searchParams.get("setup"), env.SETUP_TOKEN))) {
    return json(401, { error: "unauthorized" });
  }
  const state = randomToken();
  const verifier = randomToken();
  const challenge = base64url(await sha256(verifier));
  await env.STATE.put(`oauth:${state}`, verifier, { expirationTtl: STATE_TTL_SECONDS });
  const authorize = new URL(X_AUTHORIZE);
  authorize.search = new URLSearchParams({
    response_type: "code",
    client_id: env.X_CLIENT_ID,
    redirect_uri: callbackUrl(url),
    scope: SCOPES,
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  }).toString();
  return Response.redirect(authorize.toString(), 302);
}

async function oauthCallback(url, env) {
  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code") ?? "";
  const verifier = state ? await env.STATE.get(`oauth:${state}`) : null;
  if (!verifier || !code) return json(400, { error: "unknown or expired authorization attempt" });
  await env.STATE.delete(`oauth:${state}`);

  const exchange = await tokenRequest(env, {
    grant_type: "authorization_code",
    code,
    redirect_uri: callbackUrl(url),
    code_verifier: verifier,
  });
  if (!exchange.ok) return json(502, { error: `X refused the code exchange (${exchange.status})` });
  if (!exchange.body.refresh_token) {
    return json(502, { error: "X returned no refresh token; check the offline.access scope" });
  }

  // Store tokens only for the one account the relay posts from.
  const me = await fetch(`${X_API}/2/users/me`, {
    headers: { authorization: `Bearer ${exchange.body.access_token}` },
  });
  const account = (await me.json().catch(() => ({}))).data ?? {};
  const username = String(account.username ?? "").toLowerCase();
  const expected = config(env).username;
  if (!expected || username !== expected) {
    return json(403, { error: `authorized as @${username || "unknown"}, expected @${expected}` });
  }
  await saveTokens(env, exchange.body);
  if (account.id) await env.STATE.put(USER_ID_KEY, String(account.id));
  return json(200, { authorized: true, username });
}

async function accessToken(env) {
  const tokens = await env.STATE.get(TOKENS_KEY, "json");
  if (!tokens?.refresh_token) {
    throw new RelayError(503, "relay is not authorized with X; run /oauth/start");
  }
  if (tokens.access_token && tokens.expires_at - Date.now() > 60_000) return tokens.access_token;

  // X retires a refresh token on use, so the new pair goes to KV at once.
  const refreshed = await tokenRequest(env, {
    grant_type: "refresh_token",
    refresh_token: tokens.refresh_token,
  });
  if (!refreshed.ok) {
    throw new RelayError(503, `X refused the token refresh (${refreshed.status}); run /oauth/start`);
  }
  if (!refreshed.body.refresh_token) refreshed.body.refresh_token = tokens.refresh_token;
  return (await saveTokens(env, refreshed.body)).access_token;
}

const xJson = (token, path, body) => xSend(token, path, JSON.stringify(body), { "content-type": "application/json" });

// A form sets its own content type, with the boundary between its parts.
async function xSend(token, path, body, headers = {}) {
  const response = await fetch(`${X_API}${path}`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, ...headers },
    body,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data.detail ?? data.title ?? "no detail";
    throw new RelayError(502, `X ${path} returned ${response.status}: ${detail}`);
  }
  return data;
}

async function xGet(token, path) {
  const response = await fetch(`${X_API}${path}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data.detail ?? data.title ?? "no detail";
    throw new RelayError(502, `X ${path.split("?")[0]} returned ${response.status}: ${detail}`);
  }
  return data;
}

// The account id is saved at authorization. A relay authorized before that
// change looks it up once and keeps it.
async function accountId(env, token) {
  const saved = await env.STATE.get(USER_ID_KEY);
  if (saved) return saved;
  const id = (await xGet(token, "/2/users/me")).data?.id;
  if (!id) throw new RelayError(502, "X returned no account id");
  await env.STATE.put(USER_ID_KEY, String(id));
  return String(id);
}

// ---------- counters ----------

function today() {
  return new Date().toISOString().slice(0, 10); // UTC day
}

async function readCounts(env, day) {
  return { posts: 0, replies: 0, links: 0, mails: 0, ...(await env.STATE.get(`count:${day}`, "json")) };
}

// Counts what went out, for /health alone: a count holds nothing back. KV has no
// atomic add, so two sends in one second can count as one. What went out stays
// out, so a count KV refuses is logged and the caller still gets its answer.
async function countSent(env, kind, hasLink = false) {
  const day = today();
  try {
    const counts = await readCounts(env, day);
    counts[kind] += 1;
    if (hasLink) counts.links += 1;
    await env.STATE.put(`count:${day}`, JSON.stringify(counts), { expirationTtl: COUNT_TTL_SECONDS });
  } catch (error) {
    console.error("count not saved", kind, error?.message);
  }
}

// ---------- routes ----------

async function health(env) {
  const settings = config(env);
  const tokens = await env.STATE.get(TOKENS_KEY, "json");
  return json(200, {
    authorized: Boolean(tokens?.refresh_token),
    username: settings.username,
    dry_run: settings.dryRun,
    today: await readCounts(env, today()),
    caps: { mentions: settings.maxMentions }, // a relay that still has daily caps lists them here too
    link_hosts: settings.linkHosts,
    own_replies: true, // one reply under each of the account's own posts and replies
    mail: missingForMail(env).length === 0, // true once POST /mail can send
    video: true, // a relay deployed before 2027-01-02 takes images only and leaves this out
  });
}

function decodeBase64(value) {
  try {
    return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
  } catch {
    return null;
  }
}

async function readJson(request) {
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) throw new RelayError(413, "request body too large");
  try {
    return JSON.parse(raw);
  } catch {
    throw new RelayError(400, "body must be JSON");
  }
}

// A video comes as a form, so its bytes never pass through base64 or JSON.parse in the Worker.
async function readVideoForm(request) {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_VIDEO_BYTES + 64 * 1024) {
    throw new RelayError(413, "request body too large");
  }
  const form = await request.formData().catch(() => null);
  if (!form) throw new RelayError(400, "the form could not be read");
  const video = form.get("video");
  if (!video || typeof video === "string") throw new RelayError(422, "a form needs a video file");
  const extra = [...form.keys()].filter((key) => key !== "text" && key !== "video");
  if (extra.length) throw new RelayError(422, `a video post takes text and video, not ${extra.join(", ")}`);
  return { text: form.get("text"), video };
}

// X's chunked upload: initialize, append, finalize, then ask until the video is ready.
// docs.x.com/x-api/media/quickstart/media-upload-chunked
async function uploadVideo(token, video, { type, category }) {
  const started = await xJson(token, "/2/media/upload/initialize", {
    media_type: type,
    media_category: category,
    total_bytes: video.size,
  });
  const id = started.data?.id;
  if (!id) throw new RelayError(502, "X returned no media id");
  for (let index = 0; index * VIDEO_CHUNK_BYTES < video.size; index++) {
    const chunk = new FormData();
    chunk.set("segment_index", String(index));
    chunk.set("media", video.slice(index * VIDEO_CHUNK_BYTES, (index + 1) * VIDEO_CHUNK_BYTES), "chunk");
    await xSend(token, `/2/media/upload/${id}/append`, chunk);
  }
  let state = (await xSend(token, `/2/media/upload/${id}/finalize`)).data?.processing_info;
  for (let waited = 0; state && state.state !== "succeeded"; ) {
    if (state.state === "failed") throw new RelayError(502, `X could not process the video: ${state.error?.message ?? "no reason given"}`);
    if (waited >= VIDEO_WAIT_SECONDS) throw new RelayError(502, `X was still processing the video after ${waited} seconds`);
    const wait = Math.min(Math.max(state.check_after_secs ?? 5, 3), 15);
    await new Promise((done) => setTimeout(done, wait * 1000));
    waited += wait;
    state = (await xGet(token, `/2/media/upload?command=STATUS&media_id=${id}`)).data?.processing_info;
  }
  return id;
}

async function post(request, env) {
  const settings = config(env);
  const isForm = (request.headers.get("content-type") ?? "").startsWith("multipart/form-data");
  const input = isForm ? await readVideoForm(request) : await readJson(request);

  const text = checkText(input?.text, settings);
  if (!text.ok) return json(422, { error: text.error });
  const alt = checkAltText(input.alt_text);
  if (!alt.ok) return json(422, { error: alt.error });
  if (input.alt_text && !input.image_base64) {
    return json(422, { error: "alt_text needs image_base64" });
  }

  let image = null;
  if (input.image_base64 !== undefined) {
    const bytes = typeof input.image_base64 === "string" ? decodeBase64(input.image_base64) : null;
    if (!bytes) return json(422, { error: "image_base64 must be base64" });
    image = checkImage(bytes);
    if (!image.ok) return json(422, { error: image.error });
  }

  let video = null;
  if (isForm) {
    const head = new Uint8Array(await input.video.slice(0, 12).arrayBuffer());
    video = checkVideo(head, input.video.size);
    if (!video.ok) return json(422, { error: video.error });
  }

  const dedupeKey = `posted:${toHex(await sha256(input.text.trim()))}`;
  const earlier = await env.STATE.get(dedupeKey);
  if (earlier) return json(409, { error: "this text was posted already", id: earlier });

  if (settings.dryRun) {
    return json(200, { dry_run: true, would_post: true, has_link: text.hasLink, ...(video ? { has_video: true } : {}) });
  }

  const token = await accessToken(env);

  const body = { text: input.text };
  if (image) {
    const upload = await xJson(token, "/2/media/upload", {
      media: input.image_base64,
      media_category: image.category,
    });
    const mediaId = upload.data?.id;
    if (!mediaId) throw new RelayError(502, "X returned no media id");
    if (input.alt_text) {
      await xJson(token, "/2/media/metadata", {
        id: mediaId,
        metadata: { alt_text: { text: input.alt_text } },
      });
    }
    body.media = { media_ids: [mediaId] };
  }
  if (video) body.media = { media_ids: [await uploadVideo(token, input.video, video)] };
  const created = await xJson(token, "/2/tweets", body);
  const id = created.data?.id;
  if (!id) throw new RelayError(502, "X returned no post id");
  await env.STATE.put(dedupeKey, id, { expirationTtl: DEDUPE_TTL_SECONDS });
  await countSent(env, "posts", text.hasLink);
  console.log("posted", id, "link", text.hasLink, "image", Boolean(image), "video", Boolean(video));
  return json(201, {
    id,
    url: `https://x.com/${settings.username}/status/${id}`,
    has_link: text.hasLink,
  });
}

// One reply per target post.
async function replyTo(request, env) {
  const settings = config(env);
  const input = await readJson(request);

  const target = typeof input?.in_reply_to === "string" ? input.in_reply_to : "";
  if (!/^\d{1,19}$/.test(target)) {
    return json(422, { error: "in_reply_to must be a post id string" });
  }
  const text = checkText(input.text, settings);
  if (!text.ok) return json(422, { error: text.error });

  const targetKey = `replied-post:${target}`;
  const earlier = await env.STATE.get(targetKey);
  if (earlier) return json(409, { error: "this post has a reply already", id: earlier });

  if (settings.dryRun) {
    return json(200, { dry_run: true, would_reply: true, has_link: text.hasLink, engagement: "unchecked" });
  }

  const token = await accessToken(env);
  const me = { id: await accountId(env, token), username: settings.username };
  const lookup = await xGet(
    token,
    `/2/tweets/${target}?tweet.fields=author_id,in_reply_to_user_id,referenced_tweets,entities` +
      "&expansions=referenced_tweets.id",
  );
  if (!lookup.data) {
    // X answers 200 with an errors array for a missing, deleted or protected post.
    const reasons = (lookup.errors ?? []).map((e) => [e.title, e.detail].filter(Boolean).join(": "));
    console.log("lookup failed", target, JSON.stringify(lookup.errors ?? null));
    return json(422, { error: "post not found", x_errors: reasons });
  }
  if (!lookup.data.author_id) {
    console.log("lookup without author_id", target, Object.keys(lookup.data).join(","));
    return json(502, { error: "X returned the post without author_id", fields: Object.keys(lookup.data) });
  }
  const engagement = checkEngagement(lookup.data, lookup.includes, me);
  if (!engagement.ok) {
    const status = engagement.error === "post not found" ? 422 : 403;
    return json(status, { error: engagement.error });
  }

  const created = await xJson(token, "/2/tweets", {
    text: input.text,
    reply: { in_reply_to_tweet_id: target },
  });
  const id = created.data?.id;
  if (!id) throw new RelayError(502, "X returned no post id");
  await env.STATE.put(targetKey, id, { expirationTtl: DEDUPE_TTL_SECONDS });
  await countSent(env, "replies", text.hasLink);
  console.log("replied", id, "to", target, "link", text.hasLink);
  return json(201, {
    id,
    url: `https://x.com/${settings.username}/status/${id}`,
    in_reply_to: target,
    has_link: text.hasLink,
  });
}

const missingForMail = (env) => ["BREVO_API_KEY", "MAIL_ADDRESS", "MAIL_FROM"].filter((name) => !env[name]);

// KV refuses a second write to one key within a second, and Brevo answers sooner than that.
async function writeAgain(write) {
  try {
    return await write();
  } catch {
    await new Promise((done) => setTimeout(done, 1100));
    return write();
  }
}

// One address is mailed once, ever. The key is a hash, so the store holds no
// address. It is written before the call to Brevo and given back only when Brevo
// refused, so after a crash or a lost answer the address stays closed.
async function mail(request, env) {
  const missing = missingForMail(env);
  if (missing.length) return json(503, { error: `mail is not set up: the relay has no ${missing.join(", ")}` });
  const settings = config(env);
  const input = await readJson(request);
  const letter = checkMail(input, settings);
  if (!letter.ok) return json(422, { error: letter.error });

  const { to, target } = input;
  const key = `mailed:${toHex(await sha256(to.toLowerCase()))}`;
  const earlier = await env.STATE.get(key, "json");
  if (earlier) return json(409, { error: "this address was mailed already", ...earlier });
  if (settings.dryRun) return json(200, { dry_run: true, would_mail: true });

  const at = new Date().toISOString();
  const save = (id) => env.STATE.put(key, JSON.stringify({ target, at, id }));
  await save(null);
  const body = buildMail(input, { from: env.MAIL_FROM, address: env.MAIL_ADDRESS, linkHosts: settings.linkHosts });
  const response = await fetch(BREVO_MAIL, {
    method: "POST",
    headers: { "api-key": env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(body),
  }).catch(() => null);
  const answer = (await response?.json().catch(() => null)) ?? {};

  if (response?.ok) {
    const id = answer.messageId ?? null;
    await writeAgain(() => save(id)).catch((error) => console.error("mail id not saved", target, error?.message));
    await countSent(env, "mails");
    console.log("mailed", target, id);
    return json(201, { id, target });
  }
  // Brevo signs a refusal with a code. A 5xx without one comes from a gateway that cannot say what Brevo did.
  if (response && (response.status < 500 || answer.code)) {
    await writeAgain(() => env.STATE.delete(key));
    const said = [answer.code, answer.message].filter(Boolean).join(": ") || "no detail";
    const detail = withoutAddresses(said).replaceAll(env.MAIL_ADDRESS, "(postal address)");
    console.log("mail refused", target, response.status, answer.code);
    return json(502, { error: `Brevo refused the mail (${response.status}): ${detail}` });
  }
  console.log("mail unknown", target, response?.status);
  return json(502, { error: "Brevo gave no clear answer, so the mail may have gone out. The address stays closed: look in Brevo's log" });
}

// Owner metrics (link clicks, profile clicks) need the account's own token,
// so the publisher reads them here. Read only, and not counted.
const MAX_METRIC_IDS = 100;

async function metrics(url, env) {
  const ids = parseList(url.searchParams.get("ids"));
  if (ids.length === 0 || ids.length > MAX_METRIC_IDS || !ids.every((id) => /^\d{1,19}$/.test(id))) {
    return json(422, { error: `ids must list 1 to ${MAX_METRIC_IDS} post ids, comma separated` });
  }
  const token = await accessToken(env);
  const me = await accountId(env, token);
  const lookup = await xGet(
    token,
    `/2/tweets?ids=${ids.join(",")}` +
      "&tweet.fields=author_id,created_at,public_metrics,non_public_metrics,organic_metrics",
  );
  const posts = lookup.data ?? [];
  const foreign = posts.filter((post) => post.author_id !== me).map((post) => post.id);
  if (foreign.length) {
    return json(403, { error: "these posts belong to another account", foreign });
  }
  const found = new Set(posts.map((post) => post.id));
  return json(200, {
    posts,
    missing: ids.filter((id) => !found.has(id)),
    x_errors: (lookup.errors ?? [])
      .filter((e) => !ids.includes(String(e.value ?? e.resource_id ?? "")))
      .map((e) => [e.title, e.detail].filter(Boolean).join(": ")),
  });
}
