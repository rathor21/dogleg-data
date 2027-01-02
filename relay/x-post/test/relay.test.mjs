import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import {
  checkCaps,
  checkEngagement,
  checkImage,
  checkText,
  checkVideo,
  findLinks,
  findMentions,
  weightedLength,
} from "../src/policy.mjs";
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

  it("applies the post, reply and link caps", () => {
    const caps = { postCap: 3, replyCap: 2, linkCap: 1 };
    const ok = (counts, kind, hasLink) => checkCaps({ posts: 0, replies: 0, links: 0, ...counts }, kind, hasLink, caps).ok;
    assert.equal(ok({ posts: 2 }, "posts", false), true);
    assert.equal(ok({ posts: 3 }, "posts", false), false);
    assert.equal(ok({ posts: 3 }, "replies", false), true);
    assert.equal(ok({ replies: 2 }, "replies", false), false);
    assert.equal(ok({ replies: 2 }, "posts", false), true);
    assert.equal(ok({ posts: 1, links: 1 }, "posts", true), false);
    assert.equal(ok({ posts: 1, links: 1 }, "replies", true), false);
    assert.equal(ok({ posts: 1, links: 1 }, "posts", false), true);
  });

  it("accepts a post that replies to, quotes or mentions the account first", () => {
    const me = { id: "42", username: "doglegdata" };
    const reply = { id: "900", author_id: "7", in_reply_to_user_id: "42" };
    assert.deepEqual(checkEngagement(reply, {}, me), { ok: true, authorId: "7" });

    const quote = { id: "901", author_id: "7", referenced_tweets: [{ type: "quoted", id: "500" }] };
    assert.equal(checkEngagement(quote, { tweets: [{ id: "500", author_id: "42" }] }, me).ok, true);
    assert.equal(checkEngagement(quote, { tweets: [{ id: "500", author_id: "8" }] }, me).ok, false);

    const mention = { id: "902", author_id: "7", entities: { mentions: [{ username: "DoglegData" }] } };
    assert.equal(checkEngagement(mention, {}, me).ok, true);
  });

  it("accepts the account's own original post, and refuses a cold post and its own reply", () => {
    const me = { id: "42", username: "doglegdata" };
    assert.match(checkEngagement({ id: "903", author_id: "7" }, {}, me).error, /did not reply to/);
    const own = { id: "904", author_id: "42", in_reply_to_user_id: "42" };
    assert.match(checkEngagement(own, {}, me).error, /own reply/);
    const quoted = { id: "905", author_id: "42", referenced_tweets: [{ type: "replied_to", id: "1" }] };
    assert.match(checkEngagement(quoted, {}, me).error, /own reply/);
    assert.deepEqual(checkEngagement({ id: "906", author_id: "42" }, {}, me), { ok: true, own: true, authorId: "42" });
    assert.equal(checkEngagement(undefined, {}, me).ok, false);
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
    DAILY_POST_CAP: "3",
    DAILY_REPLY_CAP: "2",
    DAILY_LINK_CAP: "1",
    MAX_MENTIONS: "1",
    LINK_HOSTS: "doglegdata.com,www.doglegdata.com",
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
      911: { id: "911", author_id: "42", text: "our other race" },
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

    it("gives the slot back when X cannot process it", async () => {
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
      for (const text of ["one", "two", "three"]) assert.equal(await status({ text, video }), 201);
      assert.equal(await status({ text: "one", video }), 409);
      assert.equal(await status({ text: "four", video }), 429);
    });

    it("uploads nothing in dry run, and says it takes video", async () => {
      const env = makeEnv({ DRY_RUN: "true" });
      const response = await worker.fetch(form({ text: "Tiger has 36.", video }), env);
      assert.deepEqual(await response.json(), { dry_run: true, would_post: true, has_link: false, has_video: true });
      assert.equal(calls.length, 0);
      assert.equal((await (await send(env, "/health")).json()).video, true);
    });
  });

  it("adds one reply with a link under each of its own posts, and keeps the day's link", async () => {
    const env = makeEnv({ DAILY_REPLY_CAP: "3" });
    const reply = (id, text) => send(env, "/reply", { method: "POST", body: { in_reply_to: id, text } });
    assert.equal((await reply("910", "Play: doglegdata.com/a")).status, 201);
    assert.equal((await reply("911", "Play: doglegdata.com/b")).status, 201);
    assert.equal((await reply("910", "Again: doglegdata.com/c")).status, 409);
    assert.equal((await reply("912", "Chain: doglegdata.com/d")).status, 403);
    assert.deepEqual((await (await send(env, "/health")).json()).today, { posts: 0, replies: 2, links: 0 });
    assert.equal((await send(env, "/post", { method: "POST", body: { text: "Clip: doglegdata.com/e" } })).status, 201);
    assert.equal((await reply("900", "No link here.")).status, 201, "somebody else can still be answered");
    assert.equal((await reply("902", "Nor here.")).status, 429, "all three count toward the reply cap");
  });

  it("still holds a reply to somebody else to the day's one link", async () => {
    const env = makeEnv();
    assert.equal((await send(env, "/post", { method: "POST", body: { text: "Clip: doglegdata.com/e" } })).status, 201);
    const response = await send(env, "/reply", { method: "POST", body: { in_reply_to: "900", text: "Source: doglegdata.com/f" } });
    assert.equal(response.status, 429);
    assert.match((await response.json()).error, /link/);
    assert.equal(calls.filter((c) => c.path === "/2/tweets").length, 1);
  });

  it("stops at the daily post cap", async () => {
    const env = makeEnv();
    for (const text of ["one", "two", "three"]) {
      assert.equal((await send(env, "/post", { method: "POST", body: { text } })).status, 201);
    }
    const fourth = await send(env, "/post", { method: "POST", body: { text: "four" } });
    assert.equal(fourth.status, 429);
    assert.equal(calls.filter((c) => c.path === "/2/tweets").length, 3);
  });

  it("allows one link post a day", async () => {
    const env = makeEnv();
    const first = await send(env, "/post", { method: "POST", body: { text: "New: doglegdata.com/a" } });
    assert.equal(first.status, 201);
    const second = await send(env, "/post", { method: "POST", body: { text: "Also: doglegdata.com/b" } });
    assert.equal(second.status, 429);
    assert.equal((await send(env, "/post", { method: "POST", body: { text: "no link" } })).status, 201);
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

  it("gives the slot back when X refuses the post", async () => {
    const env = makeEnv();
    const ok = respond;
    respond = (path) => (path === "/2/tweets" ? [403, { detail: "restricted" }] : ok(path));
    const response = await send(env, "/post", { method: "POST", body: { text: "hello" } });
    assert.equal(response.status, 502);
    assert.match((await response.json()).error, /403: restricted/);
    const health = await (await send(env, "/health")).json();
    assert.deepEqual(health.today, { posts: 0, replies: 0, links: 0 });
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

  it("replies once per post and once per person a day", async () => {
    const env = makeEnv();
    assert.equal((await reply(env, { in_reply_to: "900", text: "one" })).status, 201);
    assert.equal((await reply(env, { in_reply_to: "900", text: "two" })).status, 409);
    const sameAuthor = await reply(env, { in_reply_to: "901", text: "three" });
    assert.equal(sameAuthor.status, 429);
    assert.match((await sameAuthor.json()).error, /already replied to this person today/);
    assert.equal((await reply(env, { in_reply_to: "902", text: "four" })).status, 201);
  });

  it("counts replies apart from posts, with one link between them", async () => {
    const env = makeEnv();
    assert.equal((await reply(env, { in_reply_to: "900", text: "Tool: doglegdata.com/a" })).status, 201);
    assert.equal((await send(env, "/post", { method: "POST", body: { text: "doglegdata.com/b" } })).status, 429);
    assert.equal((await reply(env, { in_reply_to: "902", text: "two" })).status, 201);
    for (const text of ["one", "two", "three"]) {
      assert.equal((await send(env, "/post", { method: "POST", body: { text } })).status, 201);
    }
    const health = await (await send(env, "/health")).json();
    assert.deepEqual(health.today, { posts: 3, replies: 2, links: 1 });
    assert.deepEqual(health.caps, { posts: 3, replies: 2, links: 1, mentions: 1 });
    assert.equal((await send(env, "/post", { method: "POST", body: { text: "four" } })).status, 429);
    const third = await reply(env, { in_reply_to: "901", text: "three" });
    assert.equal(third.status, 429);
    assert.match((await third.json()).error, /daily reply cap of 2/);
  });

  it("reads a count saved before replies had their own cap", async () => {
    const env = makeEnv();
    env.STATE.store.set(`count:${new Date().toISOString().slice(0, 10)}`, JSON.stringify({ posts: 3, links: 0 }));
    assert.equal((await reply(env, { in_reply_to: "900", text: "one" })).status, 201);
    assert.deepEqual((await (await send(env, "/health")).json()).today, { posts: 3, replies: 1, links: 0 });
  });

  it("frees the person and the post when X refuses the reply", async () => {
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

  it("does not count metrics reads toward the post caps", async () => {
    const env = makeEnv();
    await metrics(env, "700");
    const health = await (await send(env, "/health")).json();
    assert.deepEqual(health.today, { posts: 0, replies: 0, links: 0 });
  });
});
