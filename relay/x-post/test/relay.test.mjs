import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import { mergeSlate, slateBody } from "../../../scripts/org/engage.mjs";
import {
  buildMail,
  checkEngagement,
  checkImage,
  checkMail,
  checkText,
  checkVideo,
  findLinks,
  findMentions,
  weightedLength,
} from "../src/policy.mjs";
import { LOGIC } from "../src/send-page.mjs";
import worker from "../src/worker.mjs";

const RULES = { linkHosts: ["doglegdata.com", "www.doglegdata.com"], maxMentions: 1 };
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x20]), Buffer.from("ftypisom"), Buffer.alloc(9 * 1024 * 1024, 7)]);

describe("policy", () => {
  it("finds explicit and bare links", () => {
    assert.deepEqual(
      findLinks("see https://doglegdata.com/tools/004 and trackman.com").map((l) => l.host),
      ["doglegdata.com", "trackman.com"],
    );
    assert.deepEqual(findLinks("carry was 7.5 yards longer, e.g. with driver"), []);
  });

  it("finds mentions and skips email-like text", () => {
    assert.deepEqual(findMentions("credit to @SomeCoach for the data"), ["somecoach"]);
    assert.deepEqual(findMentions("mail me at a@b"), []);
  });

  it("finds links in other scripts and with full-width dots", () => {
    const hosts = (text) => findLinks(text).map((l) => l.host);
    assert.deepEqual(hosts("https://例え.com/x"), ["例え.com"]);
    assert.deepEqual(hosts("https://пример.рф and münchen.de"), ["пример.рф", "münchen.de"]);
    assert.deepEqual(hosts("evil。com, evil．com, evil｡com"), ["evil.com", "evil.com", "evil.com"]);
    assert.deepEqual(hosts("xn--e1afmkfd.xn--p1ai"), ["xn--e1afmkfd.xn--p1ai"]);
    assert.deepEqual(hosts("doglegdata。com"), ["doglegdata.com"]);
  });

  it("rejects a URL whose host it cannot read", () => {
    for (const text of ["http://1.2.3.4/x", "http://localhost/x", "https://[::1]/", "https://me@doglegdata.com"]) {
      assert.equal(checkText(text, RULES).ok, false, text);
    }
    assert.equal(checkText("doglegdata.com and http://1.2.3.4", RULES).ok, false);
    assert.equal(checkText("https://doglegdata.com and https://doglegdata.com", RULES).ok, true);
  });

  it("counts full-width and RT mentions", () => {
    assert.deepEqual(findMentions("＠a and @b"), ["a", "b"]);
    assert.deepEqual(findMentions("RT@a rt:@b"), ["a", "b"]);
    assert.deepEqual(findMentions("start@b"), []);
    assert.match(checkText("hi ＠a ＠b", RULES).error, /mentions/);
  });

  it("weighs a link as 23 and an emoji as 2", () => {
    assert.equal(weightedLength("ab https://doglegdata.com/a/very/long/path/to/a/tool"), 3 + 23);
    assert.equal(weightedLength("a⛳"), 2);
    assert.equal(weightedLength("a🏌"), 3);
  });

  it("accepts a plain post and flags an allowed link", () => {
    assert.deepEqual(checkText("Draws go farther than fades.", RULES), { ok: true, hasLink: false });
    assert.deepEqual(checkText("New tool: doglegdata.com/tools", RULES), { ok: true, hasLink: true });
  });

  it("rejects a foreign link, a long post, extra mentions and empty text", () => {
    assert.match(checkText("read bit.ly/abc", RULES).error, /bit\.ly/);
    assert.match(checkText("x".repeat(281), RULES).error, /281/);
    assert.match(checkText("@a and @b did this", RULES).error, /mentions/);
    assert.equal(checkText("   ", RULES).ok, false);
    assert.equal(checkText(42, RULES).ok, false);
  });

  it("reads the image type from its bytes", () => {
    assert.equal(checkImage(PNG).type, "image/png");
    assert.equal(checkImage(Buffer.from("GIF89a....")).category, "tweet_gif");
    assert.equal(checkImage(Buffer.from("RIFF0000WEBPVP8 ")).type, "image/webp");
    assert.equal(checkImage(Buffer.from("<svg></svg>")).ok, false);
    assert.equal(checkImage(new Uint8Array(5 * 1024 * 1024 + 1)).ok, false);
  });

  it("takes an MP4 up to the size limit and nothing else", () => {
    assert.deepEqual(checkVideo(MP4.subarray(0, 12), MP4.length), { ok: true, type: "video/mp4", category: "tweet_video" });
    assert.match(checkVideo(PNG, PNG.length).error, /MP4/);
    assert.match(checkVideo(MP4, 16 * 1024 * 1024 + 1).error, /limit/);
    assert.match(checkVideo(new Uint8Array(0), 0).error, /empty/);
  });

  it("accepts a post that replies to, quotes or mentions the account first", () => {
    const me = { id: "42", username: "doglegdata" };
    const reply = { id: "900", author_id: "7", in_reply_to_user_id: "42" };
    assert.equal(checkEngagement(reply, {}, me).ok, true);

    const quote = { id: "901", author_id: "7", referenced_tweets: [{ type: "quoted", id: "500" }] };
    assert.equal(checkEngagement(quote, { tweets: [{ id: "500", author_id: "42" }] }, me).ok, true);
    assert.equal(checkEngagement(quote, { tweets: [{ id: "500", author_id: "8" }] }, me).ok, false);

    const mention = { id: "902", author_id: "7", entities: { mentions: [{ username: "DoglegData" }] } };
    assert.equal(checkEngagement(mention, {}, me).ok, true);
  });

  it("accepts the account's own posts, its replies included, and refuses a cold post", () => {
    const me = { id: "42", username: "doglegdata" };
    assert.match(checkEngagement({ id: "903", author_id: "7" }, {}, me).error, /did not reply to/);
    assert.equal(checkEngagement({ id: "904", author_id: "42", in_reply_to_user_id: "42" }, {}, me).ok, true);
    assert.equal(checkEngagement({ id: "906", author_id: "42" }, {}, me).ok, true);
    assert.equal(checkEngagement(undefined, {}, me).ok, false);
  });
});

describe("mail policy", () => {
  const letter = (over = {}) => ({ to: "editor@example.com", subject: "A putting game", text: "Play it: https://doglegdata.com/nine-greens/", target: "golf-blog", ...over });
  const error = (over) => checkMail(letter(over), RULES).error;

  it("takes one plain letter to one plain address", () => {
    assert.deepEqual(checkMail(letter(), RULES), { ok: true });
    assert.equal(checkMail(letter({ to: "First.Last+tips@mail.example.co.uk" }), RULES).ok, true);
  });

  it("refuses more than one recipient, a display name and anything that is not an address", () => {
    for (const to of ["a@example.com,b@example.com", "a@example.com b@example.com", "Ann <a@example.com>", ["a@example.com"], "example.com", "a@localhost", "", undefined]) {
      assert.match(error({ to }), /^to must be one/, String(to));
    }
  });

  it("refuses a line break that could add a header", () => {
    for (const end of ["\r\nBcc: b@example.com", "\n", "\r", "\u2028"]) {
      assert.match(error({ to: `a@example.com${end}` }), /^to must/);
      assert.match(error({ subject: `Hello${end}` }), /^subject must/);
    }
  });

  it("needs a subject, a text and a target id", () => {
    for (const subject of ["", "  ", undefined, 7]) assert.match(error({ subject }), /^subject must/);
    for (const text of ["", " \n", undefined]) assert.match(error({ text }), /^text must/);
    for (const target of ["", "Golf Blog", "golf_blog", "-golf", undefined]) assert.match(error({ target }), /^target must/);
    assert.equal(checkMail(null, RULES).ok, false);
  });

  it("links to our site alone, and reads an email address as no link", () => {
    assert.equal(checkMail(letter({ text: "Write to sunny@doglegdata.com. Or tips@example.com, if you like." }), RULES).ok, true);
    assert.match(error({ text: "See bit.ly/abc" }), /bit\.ly/);
    assert.match(error({ subject: "About golf.example.com" }), /golf\.example\.com/);
    assert.match(error({ text: "See sunny@evil.example/login" }), /evil\.example/);
    for (const text of ["https://sunny@evil.example/x", "https://doglegdata.com@evil.example/", "http://1.2.3.4/"]) {
      assert.match(error({ text }), /cannot read|allowlist/, text);
    }
  });

  it("writes the same letter as text and as HTML, with the address and the way out under it", () => {
    const text = "Hi <b>Ann</b> & co,\r\n\r\nPlay: https://doglegdata.com/nine-greens/?utm_source=email&utm_campaign=golf-blog.\nReply to sunny@doglegdata.com";
    const mail = buildMail(letter({ text }), { from: "sunny@doglegdata.com", address: "1 Main St, Town", linkHosts: RULES.linkHosts });
    assert.deepEqual(mail.sender, { name: "Sunny Rathor, Dogleg Data", email: "sunny@doglegdata.com" });
    assert.deepEqual(mail.replyTo, mail.sender);
    assert.deepEqual(mail.to.map((t) => t.email), ["editor@example.com"]);
    assert.equal(mail.textContent, `${text.replaceAll("\r", "")}\n\n1 Main St, Town\nIf you would rather not hear from me, reply and say so.`);
    const link = "https://doglegdata.com/nine-greens/?utm_source=email&amp;utm_campaign=golf-blog";
    assert.equal(mail.htmlContent, `<html><body><p>Hi &lt;b&gt;Ann&lt;/b&gt; &amp; co,<br>\n<br>\nPlay: <a href="${link}">${link}</a>.<br>\nReply to sunny@doglegdata.com<br>\n<br>\n1 Main St, Town<br>\nIf you would rather not hear from me, reply and say so.</p></body></html>`);
  });

  it("gives a bare link of ours its https, and never links the postal address", () => {
    const { htmlContent } = buildMail(letter({ text: 'Go to "doglegdata.com/nine-greens/"' }), { from: "sunny@doglegdata.com", address: "1 Main St.Louis", linkHosts: RULES.linkHosts });
    assert.ok(htmlContent.includes('&quot;<a href="https://doglegdata.com/nine-greens/">doglegdata.com/nine-greens/</a>&quot;'), htmlContent);
    assert.equal(htmlContent.split("<a ").length - 1, 1);
  });
});

describe("the send page", () => {
  // The very text the browser runs.
  const { readSlate, waiting, openUrl, timeLeft } = new Function(`${LOGIC}; return { readSlate, waiting, openUrl, timeLeft };`)();
  const now = Date.parse("2027-01-02T18:00:00Z");
  const item = (over = {}) => ({ kind: "comment", target: "2139157482866135391", author: "GolfWRX", posted_at: "2027-01-02T12:30:00Z", why: "Asks about putting.", entry: "none", text: "Same bag all year.", ...over });
  const issue = (body, login = "rathor21") => ({ user: { login }, body });
  const fresh = (...items) => waiting(items, now).map((i) => i.target);

  it("reads the list engage.mjs writes, whatever a comment holds", () => {
    const text = 'Aim --> left <b>\n<!-- slate [] --> & "pray" @GolfWRX';
    const [read] = readSlate(issue(`${slateBody([item({ text })])}\n\n---\n_Generated by Claude Code_`));
    assert.equal(read.text, text);
    assert.equal(read.author, "GolfWRX");
  });

  it("reads nothing from another author, a broken list or an issue with none", () => {
    const body = slateBody([item()]);
    assert.equal(readSlate(issue(body, "stranger")), null);
    for (const bad of ["no list here", "<!-- slate [{ -->", '<!-- slate {"a":1} -->', null]) assert.equal(readSlate(issue(bad)), null);
    assert.equal(readSlate(null), null);
  });

  it("shows what can still be sent, in the order of the list", () => {
    const list = mergeSlate([], [item({ target: "3" }), item({ target: "1", posted_at: "2027-01-02T17:00:00Z" }), item({ target: "2" })], now);
    assert.deepEqual(fresh(...list), ["3", "1", "2"]);
    assert.deepEqual(fresh(item({ sent: "99" }), item({ posted_at: "2027-01-01T18:00:00Z" }), item({ posted_at: "soon" })), []);
    assert.deepEqual(fresh(item({ kind: "repost", text: undefined, target: "7" })), ["7"]);
  });

  it("drops an item whose id, handle, kind or text could not go in a link", () => {
    for (const over of [{ target: "1/../x" }, { target: "1&text=x" }, { author: "a/b" }, { author: "sixteen_letters_" }, { kind: "constructor" }, { text: "" }, { text: undefined }, { text: "half \ud83c" }]) {
      assert.deepEqual(fresh(item(over)), [], JSON.stringify(over));
    }
    assert.deepEqual(waiting([null, 5], now), []);
  });

  it("opens X with the words filled in", () => {
    const text = "50% & a 3-putt?\nYes ⛳ #golf + more";
    const filled = "50%25%20%26%20a%203-putt%3F%0AYes%20%E2%9B%B3%20%23golf%20%2B%20more";
    for (const kind of ["comment", "answer"]) assert.equal(openUrl(item({ kind, text })), `https://x.com/intent/post?in_reply_to=2139157482866135391&text=${filled}`);
    assert.equal(openUrl(item({ kind: "quote", text })), `https://x.com/intent/post?text=${filled}&url=https%3A%2F%2Fx.com%2FGolfWRX%2Fstatus%2F2139157482866135391`);
    assert.equal(openUrl(item({ kind: "repost", text: undefined })), "https://x.com/intent/retweet?tweet_id=2139157482866135391");
  });

  it("says how long an item has", () => {
    const left = (posted_at) => timeLeft(item({ posted_at }), now);
    assert.equal(left("2027-01-02T12:30:00Z"), "18 hours left");
    assert.equal(left("2027-01-01T19:10:00Z"), "1 hour left");
    assert.equal(left("2027-01-01T18:40:00Z"), "40 minutes left");
    assert.equal(left("2027-01-01T18:00:10Z"), "1 minute left");
  });
});

// ---------- Worker against a fake X API ----------

function fakeKv() {
  const store = new Map();
  return {
    store,
    async get(key, type) {
      const value = store.get(key) ?? null;
      return value !== null && type === "json" ? JSON.parse(value) : value;
    },
    async put(key, value) {
      store.set(key, value);
    },
    async delete(key) {
      store.delete(key);
    },
  };
}

function makeEnv(overrides = {}) {
  const env = {
    STATE: fakeKv(),
    RELAY_TOKEN: "relay-token",
    SETUP_TOKEN: "setup-token",
    X_CLIENT_ID: "client-id",
    X_CLIENT_SECRET: "client-secret",
    ALLOWED_USERNAME: "doglegdata",
    MAX_MENTIONS: "1",
    LINK_HOSTS: "doglegdata.com,www.doglegdata.com",
    MAIL_FROM: "sunny@doglegdata.com",
    MAIL_TOKEN: "mail-token",
    MAIL_ADDRESS: "1 Main St, Town",
    BREVO_API_KEY: "brevo-key",
    DRY_RUN: "false",
    ...overrides,
  };
  env.STATE.store.set(
    "x:tokens",
    JSON.stringify({ access_token: "at-1", refresh_token: "rt-1", expires_at: Date.now() + 3_600_000 }),
  );
  return env;
}

function send(env, path, { method = "GET", token = "relay-token", body } = {}) {
  const headers = token ? { authorization: `Bearer ${token}` } : {};
  return worker.fetch(
    new Request(`https://relay.doglegdata.com${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    env,
  );
}

describe("worker", () => {
  const realFetch = globalThis.fetch;
  let calls;
  let respond;
  let targets;
  let owned;
  let lookupMany;

  beforeEach(() => {
    calls = [];
    targets = {
      900: { id: "900", author_id: "7", in_reply_to_user_id: "42", text: "@doglegdata source?" },
      901: { id: "901", author_id: "7", entities: { mentions: [{ username: "doglegdata" }] } },
      902: { id: "902", author_id: "8", in_reply_to_user_id: "42" },
      903: { id: "903", author_id: "9", text: "a cold post" },
      910: { id: "910", author_id: "42", text: "our race" },
      912: { id: "912", author_id: "42", in_reply_to_user_id: "42", text: "our own reply" },
    };
    let nextId = 100;
    owned = {
      700: { id: "700", author_id: "42", public_metrics: { like_count: 3 }, non_public_metrics: { url_link_clicks: 5, user_profile_clicks: 2 } },
      701: { id: "701", author_id: "42", public_metrics: { like_count: 1 }, non_public_metrics: { url_link_clicks: 0, user_profile_clicks: 1 } },
      702: { id: "702", author_id: "7", public_metrics: { like_count: 9 } },
    };
    lookupMany = (ids) => {
      const data = [];
      const errors = [];
      for (const id of String(ids).split(",")) {
        if (owned[id]) data.push(owned[id]);
        else errors.push({ value: id, title: "Not Found Error" });
      }
      return { ...(data.length ? { data } : {}), ...(errors.length ? { errors } : {}) };
    };
    respond = (path) => {
      if (path === "/2/oauth2/token") {
        return [200, { access_token: "at-2", refresh_token: "rt-2", expires_in: 7200 }];
      }
      if (path === "/2/users/me") return [200, { data: { id: "42", username: "DoglegData" } }];
      if (path === "/2/tweets") {
        const call = calls[calls.length - 1];
        if (call.method === "GET") return [200, lookupMany(call.query.get("ids"))];
      }
      if (path.startsWith("/2/tweets/")) {
        const id = path.slice("/2/tweets/".length);
        const target = targets[id];
        return target ? [200, { data: target, includes: {} }] : [200, { errors: [{ title: "Not Found Error" }] }];
      }
      if (path === "/2/media/upload") return [200, { data: { id: "555" } }];
      if (path === "/2/media/metadata") return [200, { data: { id: "555" } }];
      if (path === "/2/tweets") return [201, { data: { id: String(nextId++) } }];
      return [404, {}];
    };
    globalThis.fetch = async (input, init = {}) => {
      const url = new URL(typeof input === "string" ? input : input.url);
      const headers = new Headers(init.headers);
      calls.push({
        path: url.pathname,
        method: init.method ?? "GET",
        query: url.searchParams,
        auth: headers.get("authorization"),
        host: url.hostname,
        apiKey: headers.get("api-key"),
        body: String(init.body ?? ""),
        form: init.body instanceof FormData ? init.body : null,
      });
      const [status, body] = respond(url.pathname);
      return new Response(JSON.stringify(body), { status });
    };
  });

  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  it("refuses a request without the relay token", async () => {
    const env = makeEnv();
    assert.equal((await send(env, "/post", { method: "POST", token: "", body: { text: "hi" } })).status, 401);
    assert.equal((await send(env, "/health", { token: "wrong" })).status, 401);
    assert.equal(calls.length, 0);
  });

  it("serves the send page to anyone, locked down, and reads nothing for it", async () => {
    const response = await worker.fetch(new Request("https://relay.doglegdata.com/send"), {});
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /^text\/html/);
    assert.equal(response.headers.get("x-robots-tag"), "noindex");
    assert.equal(response.headers.get("referrer-policy"), "no-referrer");
    const rules = Object.fromEntries(response.headers.get("content-security-policy").split("; ").map((rule) => rule.split(/ (.*)/)));
    assert.equal(rules["default-src"], "'none'");
    assert.equal(rules["connect-src"], "https://api.github.com");
    const page = await response.text();
    const nonces = [...page.matchAll(/<(?:script|style)[^>]*>/gi)].map(([tag]) => tag.match(/nonce="([^"]+)"/)[1]);
    assert.equal(nonces.length, 2);
    for (const nonce of nonces) assert.deepEqual([rules["script-src"], rules["style-src"]], [`'nonce-${nonce}'`, `'nonce-${nonce}'`]);
    assert.doesNotMatch(page, /<[^>]+\s(?:style|on\w+)=/, "nothing the policy would block");
    const second = await (await worker.fetch(new Request("https://relay.doglegdata.com/send"), {})).text();
    assert.ok(!second.includes(nonces[0]), "a new nonce each time");
    assert.equal((await send(makeEnv(), "/send", { method: "POST", body: {} })).status, 404);
  });

  it("hands traffic to its reader, and keeps the relay token to itself", async () => {
    const env = makeEnv(), asked = [];
    env.TALLY = { fetch: async (...args) => (asked.push(args), Response.json({ visits: 130 })) };
    const path = "/traffic/report?days=28&end=2027-01-04";
    assert.equal((await send(env, path, { token: "wrong" })).status, 401);
    assert.equal((await send(env, path, { method: "POST", body: {} })).status, 404);
    assert.equal(asked.length, 0);
    assert.deepEqual(await (await send(env, path)).json(), { visits: 130 });
    const seen = new Request(...asked[0]);
    assert.equal(new URL(seen.url).pathname + new URL(seen.url).search, path);
    assert.equal(seen.headers.get("authorization"), null);
    assert.equal(calls.length, 0);
  });

  it("posts text with an image and alt text", async () => {
    const env = makeEnv();
    const response = await send(env, "/post", {
      method: "POST",
      body: { text: "Draws go farther.", image_base64: PNG.toString("base64"), alt_text: "A chart" },
    });
    assert.equal(response.status, 201);
    const result = await response.json();
    assert.equal(result.url, "https://x.com/doglegdata/status/100");
    assert.deepEqual(calls.map((c) => c.path), ["/2/media/upload", "/2/media/metadata", "/2/tweets"]);
    assert.ok(calls.every((c) => c.auth === "Bearer at-1"));
    assert.deepEqual(JSON.parse(calls[2].body), { text: "Draws go farther.", media: { media_ids: ["555"] } });
    assert.equal(JSON.parse(calls[0].body).media_category, "tweet_image");
  });

  describe("with a video", () => {
    const realTimeout = globalThis.setTimeout;
    let states;
    beforeEach(() => {
      states = [{ state: "pending", check_after_secs: 1 }, { state: "in_progress", check_after_secs: 1 }, { state: "succeeded" }];
      const others = respond;
      respond = (path) => {
        if (path === "/2/media/upload/initialize") return [200, { data: { id: "777" } }];
        if (path === "/2/media/upload/777/append") return [200, {}];
        if (path === "/2/media/upload/777/finalize" || path === "/2/media/upload") return [200, { data: { id: "777", processing_info: states.length > 1 ? states.shift() : states[0] } }];
        return others(path);
      };
      globalThis.setTimeout = (run) => realTimeout(run, 0);
    });
    afterEach(() => {
      globalThis.setTimeout = realTimeout;
    });
    const form = (parts) => {
      const body = new FormData();
      for (const [key, value] of Object.entries(parts)) body.set(key, value);
      return new Request("https://relay.doglegdata.com/post", { method: "POST", headers: { authorization: "Bearer relay-token" }, body });
    };
    const video = new File([MP4], "race.mp4", { type: "video/mp4" });

    it("uploads it in chunks, waits for X and posts it", async () => {
      const env = makeEnv();
      const response = await worker.fetch(form({ text: "Tiger has 36.", video }), env);
      assert.equal(response.status, 201);
      assert.deepEqual(calls.map((c) => c.path.replace("/2/media/upload", "")), ["/initialize", "/777/append", "/777/append", "/777/append", "/777/finalize", "", "", "/2/tweets"]);
      assert.deepEqual(JSON.parse(calls[0].body), { media_type: "video/mp4", media_category: "tweet_video", total_bytes: MP4.length });
      const sent = calls.slice(1, 4).map((c) => c.form);
      assert.deepEqual(sent.map((f) => f.get("segment_index")), ["0", "1", "2"]);
      const bytes = Buffer.concat(await Promise.all(sent.map(async (f) => Buffer.from(await f.get("media").arrayBuffer()))));
      assert.ok(bytes.equals(MP4), "the chunks put together are the file");
      assert.deepEqual(JSON.parse(calls.at(-1).body), { text: "Tiger has 36.", media: { media_ids: ["777"] } });
      assert.equal(calls[5].query.get("media_id"), "777");
    });

    it("does not count a video X cannot process", async () => {
      const env = makeEnv();
      states = [{ state: "failed", error: { message: "InvalidMedia" } }];
      const response = await worker.fetch(form({ text: "Tiger has 36.", video }), env);
      assert.equal(response.status, 502);
      assert.match((await response.json()).error, /InvalidMedia/);
      assert.equal(calls.some((c) => c.path === "/2/tweets"), false);
      assert.equal((await (await send(env, "/health")).json()).today.posts, 0);
    });

    it("stops waiting when X never finishes", async () => {
      states = [{ state: "in_progress", check_after_secs: 60 }];
      const response = await worker.fetch(form({ text: "Tiger has 36.", video }), makeEnv());
      assert.equal(response.status, 502);
      assert.match((await response.json()).error, /still processing/);
    });

    it("holds a video post to every rule of a text post", async () => {
      const env = makeEnv();
      const status = async (parts) => (await worker.fetch(form(parts), env)).status;
      assert.equal(await status({ text: "go to evil.example/x", video }), 422);
      assert.equal(await status({ text: "no file" }), 422);
      assert.equal(await status({ video }), 422);
      assert.equal(await status({ text: "a picture", video: new File([PNG], "a.mp4") }), 422);
      assert.equal(await status({ text: "both", video, alt_text: "x" }), 422);
      assert.equal(await status({ text: "too big", video: new File([new Uint8Array(17 * 1024 * 1024)], "a.mp4") }), 422);
      assert.equal(calls.length, 0);
      const noToken = new Request("https://relay.doglegdata.com/post", { method: "POST", body: new FormData() });
      assert.equal((await worker.fetch(noToken, env)).status, 401);
      assert.equal(await status({ text: "one", video }), 201);
      assert.equal(await status({ text: "one", video }), 409);
    });

    it("uploads nothing in dry run, and says it takes video", async () => {
      const env = makeEnv({ DRY_RUN: "true" });
      const response = await worker.fetch(form({ text: "Tiger has 36.", video }), env);
      assert.deepEqual(await response.json(), { dry_run: true, would_post: true, has_link: false, has_video: true });
      assert.equal(calls.length, 0);
      assert.equal((await (await send(env, "/health")).json()).video, true);
    });
  });

  it("writes a thread under its own post, one reply to each part", async () => {
    const env = makeEnv();
    const reply = (id, text) => send(env, "/reply", { method: "POST", body: { in_reply_to: id, text } });
    assert.equal((await reply("910", "Play: doglegdata.com/a")).status, 201);
    assert.equal((await reply("912", "And the source: doglegdata.com/b")).status, 201, "912 is a reply of our own");
    assert.equal((await reply("910", "Again: doglegdata.com/c")).status, 409);
  });

  it("posts as often as it is asked, links included", async () => {
    const env = makeEnv();
    for (let i = 0; i < 12; i++) {
      assert.equal((await send(env, "/post", { method: "POST", body: { text: `Hole ${i}: doglegdata.com/a` } })).status, 201);
    }
    assert.equal(calls.filter((c) => c.path === "/2/tweets").length, 12);
  });

  it("answers for a post that went out even when KV refuses the count", async () => {
    const env = makeEnv();
    const put = env.STATE.put;
    env.STATE.put = async (key, ...rest) => {
      if (key.startsWith("count:")) throw new Error("KV PUT failed: 429 Too Many Requests");
      return put(key, ...rest);
    };
    assert.equal((await send(env, "/post", { method: "POST", body: { text: "hello" } })).status, 201);
  });

  it("rejects a foreign link before any call to X", async () => {
    const env = makeEnv();
    const response = await send(env, "/post", { method: "POST", body: { text: "go to evil.example/x" } });
    assert.equal(response.status, 422);
    assert.equal(calls.length, 0);
  });

  it("refuses the same text twice", async () => {
    const env = makeEnv();
    await send(env, "/post", { method: "POST", body: { text: "same" } });
    const again = await send(env, "/post", { method: "POST", body: { text: "same" } });
    assert.equal(again.status, 409);
    assert.equal(calls.filter((c) => c.path === "/2/tweets").length, 1);
  });

  it("does not count a post X refuses", async () => {
    const env = makeEnv();
    const ok = respond;
    respond = (path) => (path === "/2/tweets" ? [403, { detail: "restricted" }] : ok(path));
    const response = await send(env, "/post", { method: "POST", body: { text: "hello" } });
    assert.equal(response.status, 502);
    assert.match((await response.json()).error, /403: restricted/);
    const health = await (await send(env, "/health")).json();
    assert.deepEqual(health.today, { posts: 0, replies: 0, links: 0, mails: 0 });
  });

  it("refreshes an expired access token and stores the new pair", async () => {
    const env = makeEnv();
    env.STATE.store.set(
      "x:tokens",
      JSON.stringify({ access_token: "old", refresh_token: "rt-1", expires_at: Date.now() - 1 }),
    );
    assert.equal((await send(env, "/post", { method: "POST", body: { text: "fresh" } })).status, 201);
    assert.equal(calls[0].path, "/2/oauth2/token");
    assert.match(calls[0].body, /refresh_token=rt-1/);
    assert.equal(calls[0].auth, `Basic ${btoa("client-id:client-secret")}`);
    assert.equal(calls[1].auth, "Bearer at-2");
    assert.equal(JSON.parse(env.STATE.store.get("x:tokens")).refresh_token, "rt-2");
  });

  it("validates in dry run and calls nothing", async () => {
    const env = makeEnv({ DRY_RUN: "true" });
    const response = await send(env, "/post", { method: "POST", body: { text: "practice" } });
    assert.deepEqual(await response.json(), { dry_run: true, would_post: true, has_link: false });
    assert.equal(calls.length, 0);
    const unset = makeEnv({ DRY_RUN: undefined });
    assert.equal((await (await send(unset, "/post", { method: "POST", body: { text: "x" } })).json()).dry_run, true);
  });

  it("reports 503 when nobody has authorized the relay", async () => {
    const env = makeEnv();
    env.STATE.store.delete("x:tokens");
    assert.equal((await send(env, "/post", { method: "POST", body: { text: "hi" } })).status, 503);
  });

  it("runs the authorization flow for the allowed account only", async () => {
    const env = makeEnv();
    env.STATE.store.delete("x:tokens");
    assert.equal((await send(env, "/oauth/start?setup=wrong", { token: "" })).status, 401);

    const start = await send(env, "/oauth/start?setup=setup-token", { token: "" });
    assert.equal(start.status, 302);
    const authorize = new URL(start.headers.get("location"));
    assert.equal(authorize.origin + authorize.pathname, "https://x.com/i/oauth2/authorize");
    assert.equal(authorize.searchParams.get("redirect_uri"), "https://relay.doglegdata.com/oauth/callback");
    assert.equal(authorize.searchParams.get("code_challenge_method"), "S256");
    assert.match(authorize.searchParams.get("scope"), /offline\.access/);
    const state = authorize.searchParams.get("state");

    assert.equal((await send(env, "/oauth/callback?state=bogus&code=c", { token: "" })).status, 400);

    const done = await send(env, `/oauth/callback?state=${state}&code=the-code`, { token: "" });
    assert.deepEqual(await done.json(), { authorized: true, username: "doglegdata" });
    assert.match(calls[0].body, /code_verifier=/);
    assert.equal(JSON.parse(env.STATE.store.get("x:tokens")).refresh_token, "rt-2");
    assert.equal((await send(env, `/oauth/callback?state=${state}&code=the-code`, { token: "" })).status, 400);
  });

  it("stores no tokens for a different account", async () => {
    const env = makeEnv();
    env.STATE.store.delete("x:tokens");
    const ok = respond;
    respond = (path) => (path === "/2/users/me" ? [200, { data: { username: "sunny_rathor" } }] : ok(path));
    const start = await send(env, "/oauth/start?setup=setup-token", { token: "" });
    const state = new URL(start.headers.get("location")).searchParams.get("state");
    const done = await send(env, `/oauth/callback?state=${state}&code=c`, { token: "" });
    assert.equal(done.status, 403);
    assert.equal(env.STATE.store.has("x:tokens"), false);
  });

  // ---------- POST /reply ----------

  const reply = (env, body) => send(env, "/reply", { method: "POST", body });

  it("replies to a person who replied first", async () => {
    const env = makeEnv();
    const response = await reply(env, { in_reply_to: "900", text: "Source: TrackMan 2024 data." });
    assert.equal(response.status, 201);
    const result = await response.json();
    assert.equal(result.url, "https://x.com/doglegdata/status/100");
    assert.equal(result.in_reply_to, "900");
    assert.deepEqual(calls.map((c) => `${c.method} ${c.path}`), [
      "GET /2/users/me",
      "GET /2/tweets/900",
      "POST /2/tweets",
    ]);
    assert.deepEqual(JSON.parse(calls[2].body), {
      text: "Source: TrackMan 2024 data.",
      reply: { in_reply_to_tweet_id: "900" },
    });
    assert.equal(env.STATE.store.get("x:user_id"), "42");
  });

  it("refuses a reply to a post that did not engage first", async () => {
    const env = makeEnv();
    const response = await reply(env, { in_reply_to: "903", text: "hi" });
    assert.equal(response.status, 403);
    assert.equal(calls.some((c) => c.method === "POST"), false);
  });

  it("reports a missing target post", async () => {
    const env = makeEnv();
    const response = await reply(env, { in_reply_to: "999", text: "hi" });
    assert.equal(response.status, 422);
    const body = await response.json();
    assert.match(body.error, /not found/);
    assert.deepEqual(body.x_errors, ["Not Found Error"]);
  });

  it("reports a post that comes back without its author", async () => {
    const env = makeEnv();
    targets[905] = { id: "905", text: "no author field" };
    const response = await reply(env, { in_reply_to: "905", text: "hi" });
    assert.equal(response.status, 502);
    assert.match((await response.json()).error, /author_id/);
  });

  it("rejects bad input before any call to X", async () => {
    const env = makeEnv();
    assert.equal((await reply(env, { in_reply_to: "abc", text: "hi" })).status, 422);
    assert.equal((await reply(env, { text: "hi" })).status, 422);
    assert.equal((await reply(env, { in_reply_to: "900", text: "see evil.example" })).status, 422);
    assert.equal((await send(env, "/reply", { method: "POST", token: "", body: {} })).status, 401);
    assert.equal(calls.length, 0);
  });

  it("replies once per post, and to one person as often as they engage", async () => {
    const env = makeEnv();
    assert.equal((await reply(env, { in_reply_to: "900", text: "one" })).status, 201);
    assert.equal((await reply(env, { in_reply_to: "900", text: "two" })).status, 409);
    assert.equal((await reply(env, { in_reply_to: "901", text: "three" })).status, 201, "901 is by the same person");
  });

  it("reports what went out today, and holds no cap but the mentions", async () => {
    const env = makeEnv();
    assert.equal((await reply(env, { in_reply_to: "900", text: "Tool: doglegdata.com/a" })).status, 201);
    assert.equal((await reply(env, { in_reply_to: "910", text: "Play: doglegdata.com/b" })).status, 201);
    assert.equal((await reply(env, { in_reply_to: "902", text: "no link" })).status, 201);
    assert.equal((await send(env, "/post", { method: "POST", body: { text: "doglegdata.com/b" } })).status, 201);
    const health = await (await send(env, "/health")).json();
    assert.deepEqual(health.today, { posts: 1, replies: 3, links: 3, mails: 0 });
    assert.deepEqual(health.caps, { mentions: 1 });
    assert.equal(health.own_replies, true);
  });

  it("reads a day's count that began before mail was counted", async () => {
    const env = makeEnv();
    env.STATE.store.set(`count:${new Date().toISOString().slice(0, 10)}`, JSON.stringify({ posts: 3, replies: 0, links: 0 }));
    assert.equal((await reply(env, { in_reply_to: "900", text: "one" })).status, 201);
    assert.deepEqual((await (await send(env, "/health")).json()).today, { posts: 3, replies: 1, links: 0, mails: 0 });
  });

  it("frees the post when X refuses the reply", async () => {
    const env = makeEnv();
    const ok = respond;
    respond = (path) => (path === "/2/tweets" ? [403, { detail: "reply restricted" }] : ok(path));
    assert.equal((await reply(env, { in_reply_to: "900", text: "one" })).status, 502);
    respond = ok;
    assert.equal((await reply(env, { in_reply_to: "900", text: "one" })).status, 201);
  });

  it("checks the reply in dry run and calls nothing", async () => {
    const env = makeEnv({ DRY_RUN: "true" });
    const response = await reply(env, { in_reply_to: "903", text: "practice" });
    assert.deepEqual(await response.json(), {
      dry_run: true,
      would_reply: true,
      has_link: false,
      engagement: "unchecked",
    });
    assert.equal(calls.length, 0);
  });

  it("stores the account id at authorization", async () => {
    const env = makeEnv();
    env.STATE.store.delete("x:tokens");
    const start = await send(env, "/oauth/start?setup=setup-token", { token: "" });
    const state = new URL(start.headers.get("location")).searchParams.get("state");
    await send(env, `/oauth/callback?state=${state}&code=c`, { token: "" });
    assert.equal(env.STATE.store.get("x:user_id"), "42");
  });

  // ---------- POST /mail ----------

  describe("mail", () => {
    const realTimeout = globalThis.setTimeout;
    const letter = { to: "editor@example.com", subject: "A putting game", text: "Play it: https://doglegdata.com/nine-greens/\n\nSunny Rathor", target: "golf-blog" };
    const mail = (env, over = {}, token) => send(env, "/mail", { method: "POST", token, body: { ...letter, ...over } });
    const sends = () => calls.filter((c) => c.host === "api.brevo.com");
    const mailed = (env) => [...env.STATE.store].filter(([key]) => key.startsWith("mailed:"));
    let brevo;
    let logged;
    const real = { log: console.log, error: console.error };

    beforeEach(() => {
      const others = respond;
      brevo = () => [201, { messageId: "<1@smtp-relay.example>" }];
      respond = (path) => (path === "/v3/smtp/email" ? brevo() : others(path));
      globalThis.setTimeout = (run) => realTimeout(run, 0);
      logged = "";
      for (const name of ["log", "error"]) console[name] = (...args) => void (logged += `${args.join(" ")}\n`);
    });
    afterEach(() => {
      globalThis.setTimeout = realTimeout;
      Object.assign(console, real);
    });

    it("sends one email through Brevo and counts it", async () => {
      const env = makeEnv();
      const response = await mail(env);
      assert.equal(response.status, 201);
      assert.deepEqual(await response.json(), { id: "<1@smtp-relay.example>", target: "golf-blog" });
      const [call, ...more] = sends();
      assert.equal(more.length, 0);
      assert.equal(`${call.method} ${call.path}`, "POST /v3/smtp/email");
      assert.equal(call.apiKey, "brevo-key");
      const sent = JSON.parse(call.body);
      assert.deepEqual(sent.to.map((t) => t.email), ["editor@example.com"]);
      assert.equal(sent.subject, "A putting game");
      assert.match(sent.textContent, /Sunny Rathor\n\n1 Main St, Town\nIf you would rather not/);
      assert.match(sent.htmlContent, /<a href="https:\/\/doglegdata\.com\/nine-greens\/">/);
      assert.equal((await (await send(env, "/health")).json()).today.mails, 1);
    });

    it("mails one address once, whatever the case or the target", async () => {
      const env = makeEnv();
      await mail(env);
      const again = await mail(env, { to: "Editor@Example.com", target: "other-blog" });
      assert.equal(again.status, 409);
      const body = await again.json();
      assert.equal(body.target, "golf-blog");
      assert.equal(body.id, "<1@smtp-relay.example>");
      assert.ok(Date.parse(body.at));
      assert.equal((await mail(env, { to: "someone@example.com" })).status, 201);
      assert.equal(sends().length, 2);
    });

    it("keeps both addresses out of the store, the log and every answer", async () => {
      const env = makeEnv();
      brevo = () => [400, { code: "invalid_parameter", message: "editor@example.com at 1 Main St, Town is not valid" }];
      const refused = await (await mail(env)).text();
      assert.match(refused, /invalid_parameter/);
      brevo = () => [201, { messageId: "<1@smtp-relay.example>" }];
      const answers = [refused];
      for (let i = 0; i < 2; i++) answers.push(await (await mail(env)).text());
      answers.push(await (await send(env, "/health")).text());
      assert.match(logged, /mailed golf-blog/);
      for (const text of [...answers, logged, JSON.stringify([...env.STATE.store])]) {
        assert.doesNotMatch(text, /editor@example|Main St/i);
      }
      assert.match(mailed(env)[0][0], /^mailed:[0-9a-f]{64}$/);
    });

    it("frees the address when Brevo refuses the mail", async () => {
      const env = makeEnv();
      for (const answer of [[400, { code: "invalid_parameter", message: "bad" }], [500, { code: "internal_error", message: "bad" }], [429, {}]]) {
        brevo = () => answer;
        const response = await mail(env);
        assert.equal(response.status, 502);
        assert.match((await response.json()).error, new RegExp(`Brevo refused the mail \\(${answer[0]}`));
        assert.equal(mailed(env).length, 0);
      }
      assert.equal((await (await send(env, "/health")).json()).today.mails, 0);
      brevo = () => [201, { messageId: "<2@smtp-relay.example>" }];
      assert.equal((await mail(env)).status, 201);
    });

    it("keeps the address closed when nobody can say whether the mail went out", async () => {
      const lost = () => { throw new TypeError("network connection lost"); };
      for (const answer of [lost, () => [504, "gateway timeout"]]) {
        const env = makeEnv();
        brevo = answer;
        const response = await mail(env);
        assert.equal(response.status, 502);
        assert.match((await response.json()).error, /may have gone out/);
        const again = await mail(env);
        assert.equal(again.status, 409);
        const body = await again.json();
        assert.deepEqual([body.target, body.id], ["golf-blog", null]);
      }
      assert.equal(sends().length, 2);
    });

    it("outlasts KV's refusal of two writes to one key in a second", async () => {
      const strict = (env) => {
        const { put, delete: remove } = env.STATE;
        const touched = new Map();
        const guard = (write) => async (key, ...rest) => {
          const seen = touched.get(key) ?? 0;
          touched.set(key, seen + 1);
          if (key.startsWith("mailed:") && seen === 1) throw new Error("KV PUT failed: 429 Too Many Requests");
          return write(key, ...rest);
        };
        Object.assign(env.STATE, { put: guard(put), delete: guard(remove) });
        return env;
      };
      const env = strict(makeEnv());
      assert.equal((await mail(env)).status, 201);
      assert.equal((await (await mail(env)).json()).id, "<1@smtp-relay.example>");
      brevo = () => [400, { code: "invalid_parameter", message: "bad" }];
      const refusing = strict(makeEnv());
      assert.equal((await mail(refusing)).status, 502);
      assert.equal(mailed(refusing).length, 0);
    });

    it("opens to the mail token or the relay token, and the mail token opens nothing else", async () => {
      const env = makeEnv();
      assert.equal((await mail(env, {}, "wrong")).status, 401);
      assert.equal((await mail(env, {}, "")).status, 401);
      assert.equal((await mail(env, {}, "mail-token")).status, 201);
      for (const [path, options] of [["/health"], ["/metrics?ids=700"], ["/traffic/visits"], ["/post", { method: "POST", body: { text: "hi" } }], ["/reply", { method: "POST", body: { in_reply_to: "900", text: "hi" } }]]) {
        assert.equal((await send(env, path, { ...options, token: "mail-token" })).status, 401, path);
      }
      assert.equal((await mail(makeEnv({ MAIL_TOKEN: undefined }), {}, "undefined")).status, 401);
    });

    it("says so when mail is not set up, here and in /health", async () => {
      assert.equal((await (await send(makeEnv(), "/health")).json()).mail, true);
      for (const name of ["BREVO_API_KEY", "MAIL_ADDRESS", "MAIL_FROM"]) {
        const env = makeEnv({ [name]: undefined });
        const response = await mail(env);
        assert.equal(response.status, 503);
        assert.match((await response.json()).error, new RegExp(`mail is not set up.*${name}`));
        assert.equal((await (await send(env, "/health")).json()).mail, false);
      }
      assert.equal(sends().length, 0);
    });

    it("sends nothing for a bad letter or in dry run", async () => {
      const env = makeEnv();
      assert.equal((await mail(env, { text: "See evil.example" })).status, 422);
      const dry = makeEnv({ DRY_RUN: "true" });
      assert.equal((await mail(dry, { text: "See evil.example" })).status, 422);
      assert.deepEqual(await (await mail(dry)).json(), { dry_run: true, would_mail: true });
      assert.equal(sends().length, 0);
      assert.equal(mailed(env).length + mailed(dry).length, 0);
    });
  });

  // ---------- GET /metrics ----------

  const metrics = (env, ids, token) => send(env, `/metrics?ids=${ids}`, { token });

  it("returns owner metrics for the account's posts", async () => {
    const env = makeEnv();
    const response = await metrics(env, "700,701");
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.deepEqual(body.posts.map((p) => [p.id, p.non_public_metrics.url_link_clicks]), [["700", 5], ["701", 0]]);
    assert.deepEqual(body.missing, []);
    const lookup = calls.find((c) => c.path === "/2/tweets");
    assert.equal(lookup.method, "GET");
    assert.match(lookup.query.get("tweet.fields"), /non_public_metrics/);
    assert.equal(lookup.auth, "Bearer at-1");
  });

  it("lists ids X could not find", async () => {
    const env = makeEnv();
    const body = await (await metrics(env, "700,999")).json();
    assert.deepEqual(body.posts.map((p) => p.id), ["700"]);
    assert.deepEqual(body.missing, ["999"]);
  });

  it("refuses a post the account did not write", async () => {
    const env = makeEnv();
    const response = await metrics(env, "700,702");
    assert.equal(response.status, 403);
    assert.deepEqual((await response.json()).foreign, ["702"]);
  });

  it("rejects bad ids and a missing token before any call to X", async () => {
    const env = makeEnv();
    assert.equal((await metrics(env, "")).status, 422);
    assert.equal((await metrics(env, "12,abc")).status, 422);
    assert.equal((await metrics(env, Array.from({ length: 101 }, (_, i) => i + 1).join(","))).status, 422);
    assert.equal((await metrics(env, "700", "")).status, 401);
    assert.equal(calls.length, 0);
  });

  it("does not count metrics reads", async () => {
    const env = makeEnv();
    await metrics(env, "700");
    const health = await (await send(env, "/health")).json();
    assert.deepEqual(health.today, { posts: 0, replies: 0, links: 0, mails: 0 });
  });
});
