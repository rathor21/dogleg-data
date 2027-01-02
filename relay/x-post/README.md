# X posting and mail relay

Live since 2026-12-20. A Cloudflare Worker that posts to @doglegdata and sends outreach mail from sunny@doglegdata.com for the publisher task.

The publisher cannot hold an X posting credential as a network secret. OAuth 2.0 hands out a refresh token that X replaces on each use, and OAuth 1.0a makes the client sign each request with the keys. Both put a key where the agent can read it. This Worker keeps the X client and the refresh token on Cloudflare. The publisher holds one fixed bearer token for the Worker, saved as a network secret, and no X key. The Brevo key and Sunny's postal address sit on Cloudflare for the same reason.

## Rules the Worker enforces

From [X account identity and posting rules](https://github.com/rathor21/dogleg-data/issues/46). A steered publisher cannot talk past them, because the Worker checks each request before it calls X. Sunny took the daily caps on posts, replies and links off on 2027-01-02, and the limit of one reply a day to each person.

| Rule | Setting | Default |
|---|---|---|
| How many posts, replies and links | none | no cap |
| Who a reply may answer | none | someone who replied to, quoted or mentioned the account first, or the account itself |
| Replies to one post | none | 1 |
| Hosts a post or an email may link to | `LINK_HOSTS` | doglegdata.com, www.doglegdata.com |
| Mentions per post | `MAX_MENTIONS` | 1 |
| Account the Worker posts from | `ALLOWED_USERNAME` | doglegdata |
| How many emails | none | no cap |
| Emails to one address | none | 1, ever |
| People in one email | none | 1 |
| Address the mail comes from | `MAIL_FROM` | sunny@doglegdata.com |
| Switch for posts and mail | `DRY_RUN` | `true` (validates, sends nothing) |

The Worker also refuses text it posted in the last 7 days, text over 280 weighted characters, images that are not PNG, JPEG, GIF or WEBP under 5 MB, and videos that are not MP4 under 16 MB.

A bare domain such as `doglegdata.com` counts as a link, since X turns it into one. X bills a post with a link at $0.20 and one without at $0.015, so a post that only names the site writes "Dogleg Data".

Hosts in any script and full-width dots (`evil。com`) count as links too. The Worker refuses a URL whose host it cannot read, such as an IP address. A full-width `＠name` and `RT@name` count as mentions.

The mention cap is a backstop. The rule "tags only to credit work" stays with the publisher's charter.

## Two addresses

The Worker answers at two addresses with the same code and the same token check.

- `dogleg-x-relay.<your-subdomain>.workers.dev`: the publisher and any script call this one.
- `relay.doglegdata.com`: people use this one, for the send page and the browser authorization step. X holds it as the callback URL.

Scripts stay off the custom domain. The doglegdata.com zone runs on Cloudflare's Free plan, and its security settings answered curl with a managed challenge on 2026-12-20. A custom rule cannot exempt a host from Bot Fight Mode on that plan. Zone settings do not apply to workers.dev.

## API

Every route below but `/send` needs `Authorization: Bearer <RELAY_TOKEN>`. `/mail` also takes `MAIL_TOKEN`, which opens nothing else.

`GET /health` returns the authorization state and, under `today`, how many `posts`, `replies`, `links` and `mails` went out this UTC day. A count holds nothing back. `"mail": true` says `/mail` is set up. `caps` lists only `mentions`. An older relay lists `posts`, `replies` and `links` there too, and refuses past them.

`POST /post` takes JSON:

```json
{ "text": "Draws go farther than fades.", "image_base64": "<base64>", "alt_text": "Chart of carry by shot shape" }
```

`image_base64` and `alt_text` are optional. A post returns 201 with `id` and `url`.

A video goes as a form with two parts, `text` and `video`. Every rule of a text post holds.

```bash
curl -s -X POST https://dogleg-x-relay.sunnyrathor3921.workers.dev/post -H "Authorization: Bearer proxy" -F "text=<post.txt" -F "video=@launch/races/video/tour-wins.mp4;type=video/mp4"
```

The Worker sends the file to X in 4 MB chunks, waits up to two minutes for X to process it, then posts. If X refuses at any step, nothing is counted and the same text may go again. `"video": true` in `/health` says the deployed relay can do this.

| Status | Meaning |
|---|---|
| 401 | Missing or wrong relay token |
| 409 | Same text posted in the last 7 days |
| 413 | The file is too big |
| 422 | Text, image, video or alt text breaks a rule; `error` names it |
| 502 | X refused the call; `error` carries X's status and detail |
| 503 | The Worker holds no valid X authorization; rerun the browser step |

`POST /reply` takes JSON:

```json
{ "in_reply_to": "2134450704039240062", "text": "Source: the 004 results CSV." }
```

The Worker reads the target post from X and replies when another account wrote it and it replies to, quotes or mentions @doglegdata. It also replies under any post of our own, such as the link to the game under a ranking race. A reply of our own counts as one, so a thread goes out by answering the last part each time. `"own_replies": true` in `/health` says the deployed relay can reply to our own posts. It replies once to each post, and to one person as often as they engage. Replies take text only. A reply returns 201 with `id`, `url` and `in_reply_to`. In dry run the Worker checks the text, skips the call to X, and answers `"engagement": "unchecked"`.

| Status | Meaning |
|---|---|
| 403 | The target did not engage @doglegdata first |
| 409 | The relay replied to this post already |
| 422 | Bad `in_reply_to`, a text rule broken, or X found no such post |

Each reply reads one post from X before it posts, so it costs a read plus a post.

`GET /send` is a page for Sunny's phone: <https://relay.doglegdata.com/send>. X lets only a person answer somebody who has not engaged us, so the publisher writes those comments and a person sends them. The page gives each one a button that opens X with the words filled in. It reads the list from the public [issue 191](https://github.com/rathor21/dogleg-data/issues/191) in the browser, as `scripts/org/engage.mjs` left it, best first. It needs no token, since it shows nothing that is not on the issue and can write nothing. What you sent or skipped is remembered on that phone alone. The code is in `src/send-page.mjs`.

`POST /mail` takes JSON and sends one plain, personal email:

```json
{ "to": "editor@example.com", "subject": "A daily putting game", "text": "Hi Ann,\n\n...\n\nSunny Rathor, Dogleg Data", "target": "golf-blog" }
```

`target` is the id of the entry in `docs/agents/outreach-targets.json`. `scripts/org/outreach.mjs` checks the draft, calls this route and keeps the log, so call that and not the route. The Worker adds the postal address and "If you would rather not hear from me, reply and say so." under the text. An email address in the text is no link. A 201 returns Brevo's message `id` and the `target`.

One address is mailed once, ever. The Worker keeps `{ target, at, id }` under a hash of the address, never the address. It writes that before it calls Brevo and takes it back only when Brevo refuses. If the answer is lost on the way, the address stays closed, because nobody can say whether the mail went out. `id` is null for such a mail.

| Status | Meaning |
|---|---|
| 409 | This address was mailed already; `target`, `at` and `id` say for what |
| 422 | The address, subject, text, a link or the target id breaks a rule; `error` names it |
| 502 | Brevo refused the mail, and it may go again; or Brevo gave no clear answer, and the address stays closed. `error` says which |
| 503 | Mail is not set up; `error` names what is missing |

`GET /metrics?ids=<id>,<id>` returns metrics for up to 100 @doglegdata posts: `public_metrics`, plus `non_public_metrics` and `organic_metrics` (link clicks, profile clicks) for posts under 30 days old. The answer lists the posts, the ids X did not find under `missing`, and other X errors under `x_errors`. A post by another account gets a 403 that names it under `foreign`. The route only reads.

`GET /traffic/visits?start=&end=` and `GET /traffic/report?days=&end=` return the site's traffic for `scripts/org/scoreboard.mjs` and `scripts/tally/report.mjs`. The relay checks the token and passes the address to the `reader` in [`workers/tally/`](../../workers/tally/README.md), which runs fixed questions and cannot write. They do not touch X. A 502 carries the reader's reason.

## Setup (Sunny, once)

Run these from `relay/x-post/`. Type each secret at the prompt, so it stays out of chat, files and shell history.

1. Create the KV namespace and copy its id into `wrangler.jsonc`.

   ```bash
   npx wrangler kv namespace create STATE
   ```

2. Set the four secrets. `X_CLIENT_ID` and `X_CLIENT_SECRET` come from the X app's Keys and tokens page. Make up `RELAY_TOKEN` and `SETUP_TOKEN` as two long random strings, for example with `openssl rand -hex 32`.

   ```bash
   npx wrangler secret put X_CLIENT_ID
   ```

   ```bash
   npx wrangler secret put X_CLIENT_SECRET
   ```

   ```bash
   npx wrangler secret put RELAY_TOKEN
   ```

   ```bash
   npx wrangler secret put SETUP_TOKEN
   ```

3. In the X developer console, open the app's User authentication settings. Set the app type to Web App, the permissions to Read and write, and the callback URL to `https://relay.doglegdata.com/oauth/callback`.

4. Deploy.

   ```bash
   npx wrangler deploy
   ```

5. Sign in to X as @doglegdata in a browser, then open `https://relay.doglegdata.com/oauth/start?setup=<SETUP_TOKEN>` and approve. The page answers `{"authorized":true,"username":"doglegdata"}`. The Worker rejects any other account.

6. On the `dogleg-publisher` environment at claude.ai/code: add the relay's workers.dev host to the allowed domains, and add a network secret for that host with header `Authorization`, prefix `Bearer`, value `RELAY_TOKEN`. `npx wrangler deploy` prints the host, in the form `dogleg-x-relay.<your-subdomain>.workers.dev`.

7. Send a dry-run post from a publisher session and read the reply. Then set `DRY_RUN` to `"false"` in `wrangler.jsonc` and deploy again.

## Setup of the mail (Sunny, once)

Run the commands from `relay/x-post/` and type each secret at the prompt.

1. In [Brevo](https://app.brevo.com), verify the domain doglegdata.com and the sender sunny@doglegdata.com, then create an API key.

2. Set the secrets. `MAIL_ADDRESS` is the postal address that US law wants in the mail, on one line. `MAIL_TOKEN` is optional: a long random string for an agent that may mail and do nothing else.

   ```bash
   npx wrangler secret put BREVO_API_KEY
   ```

   ```bash
   npx wrangler secret put MAIL_ADDRESS
   ```

   ```bash
   npx wrangler secret put MAIL_TOKEN
   ```

3. Deploy. `/health` then says `"mail": true`.

   ```bash
   npx wrangler deploy
   ```

4. In Brevo, open Settings, Security, Authorized IPs. See that unknown addresses are not blocked for API keys. A Worker calls from many addresses, and Brevo [turns the block on by itself](https://help.brevo.com/hc/en-us/articles/5740111683858) after 30 days without a new one. A 502 that says "unrecognised IP address" is this.

5. In Brevo, open Settings, Automations, Transactional emails, Tracking, and choose anonymous tracking. Brevo puts an open pixel in each mail and sends clicks through its own address. The Worker asks for no pixel, and [Brevo's reference](https://developers.brevo.com/reference/send-transac-email) says it grants that to Enterprise accounts alone. The setting keeps the person's name off both.

## Tests

```bash
npm run test:relay
```

The tests run the Worker against a fake X API and a fake Brevo. No test calls either.

The send page has a run of its own in Chromium, with GitHub and X stubbed. It needs Playwright, and a global install will do.

```bash
node relay/x-post/test/send-page.browser.mjs
```

## Not verified

- A live text post reached X on 2026-12-20. The media upload, alt text and metrics calls follow the X API v2 reference and have not reached X. A live reply and its post lookup went through on 2026-12-20.
- No video has gone through the relay to X yet. The calls follow [X's chunked upload guide](https://docs.x.com/x-api/media/quickstart/media-upload-chunked), read on 2027-01-02, and the tests run against a fake of it. The relay's `media` scope covers video by X's scope table.
- X limits API replies to conversations where the account was mentioned or engaged. The engagement check mirrors that rule, but X's exact test has not been seen.
- X's prices for an API post, $0.015 and $0.20 with a link, come from search results for [its pricing page](https://docs.x.com/x-api/getting-started/pricing), read on 2027-01-02. We have not checked them against a bill.
- Nobody has opened a button of the send page on an iPhone yet. Whether X keeps the filled-in words when the link opens its app is unknown, so each card has a Copy button.
- Nothing has been sent through Brevo by this route. The call follows [Brevo's reference](https://developers.brevo.com/reference/send-transac-email), read on 2027-01-02. The steps in Brevo's settings come from search results for its help pages.
- KV can take a minute to show a write everywhere. Two mails to one address sent in the same minute from two places could both go out. `outreach.mjs` reads its log first, and one publisher run at a time keeps the rest away.
- KV has no atomic add, so two sends in the same second can count as one in `/health`. Post log is the full record.
- X's weighted length has rules this Worker skips, such as CJK characters weighing 2. X rejects what the Worker misjudges, and the Worker returns X's error.

## Out of scope

- Newsletters, attachments, and a second email to anyone. A follow-up is Sunny's, by hand.
- Multi-image posts, and captions or alt text on a video.
