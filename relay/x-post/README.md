# X posting relay

Draft. Not deployed. A Cloudflare Worker that posts to @doglegdata for the publisher task.

The publisher cannot hold an X posting credential as a network secret. OAuth 2.0 hands out a refresh token that X replaces on each use, and OAuth 1.0a makes the client sign each request with the keys. Both put a key where the agent can read it. This Worker keeps the X client and the refresh token on Cloudflare. The publisher holds one fixed bearer token for the Worker, saved as a network secret, and no X key.

## Rules the Worker enforces

From [X account identity and posting rules](https://github.com/rathor21/dogleg-data/issues/46). A steered publisher cannot talk past them, because the Worker checks each request before it calls X.

| Rule | Setting | Default |
|---|---|---|
| Posts per UTC day | `DAILY_POST_CAP` | 3 |
| Link posts per UTC day | `DAILY_LINK_CAP` | 1 |
| Hosts a post may link to | `LINK_HOSTS` | doglegdata.com, www.doglegdata.com |
| Mentions per post | `MAX_MENTIONS` | 1 |
| Account the Worker posts from | `ALLOWED_USERNAME` | doglegdata |
| Posting switch | `DRY_RUN` | `true` (validates, posts nothing) |

The Worker also refuses text it posted in the last 7 days, text over 280 weighted characters, and images that are not PNG, JPEG, GIF or WEBP under 5 MB.

A bare domain such as `doglegdata.com` counts as a link, since X turns it into one. A post that names the site without spending the link slot writes "Dogleg Data".

The mention cap is a backstop. The rule "tags only to credit work" stays with the publisher's charter.

## Two addresses

The Worker answers at two addresses with the same code and the same token check.

- `dogleg-x-relay.<your-subdomain>.workers.dev`: the publisher and any script call this one.
- `relay.doglegdata.com`: the browser authorization step uses this one, and X holds it as the callback URL.

Scripts stay off the custom domain. The doglegdata.com zone runs on Cloudflare's Free plan, and its security settings answered curl with a managed challenge on 2026-12-20. A custom rule cannot exempt a host from Bot Fight Mode on that plan. Zone settings do not apply to workers.dev.

## API

Both routes need `Authorization: Bearer <RELAY_TOKEN>`.

`GET /health` returns the authorization state, today's counts and the caps.

`POST /post` takes JSON:

```json
{ "text": "Draws go farther than fades.", "image_base64": "<base64>", "alt_text": "Chart of carry by shot shape" }
```

`image_base64` and `alt_text` are optional. A post returns 201 with `id` and `url`.

| Status | Meaning |
|---|---|
| 401 | Missing or wrong relay token |
| 409 | Same text posted in the last 7 days |
| 422 | Text, image or alt text breaks a rule; `error` names it |
| 429 | Daily cap reached |
| 502 | X refused the call; `error` carries X's status and detail |
| 503 | The Worker holds no valid X authorization; rerun the browser step |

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

## Tests

```bash
npm run test:relay
```

The tests run the Worker against a fake X API. No test calls X.

## Not verified

- No request from this code has reached X. The media upload, alt text and post calls follow the X API v2 reference as read on 2026-12-20.
- KV has no atomic counter. Two posts sent in the same second could both pass the cap check. One publisher run at a time keeps that from happening.
- X's weighted length has rules this Worker skips, such as CJK characters weighing 2. X rejects what the Worker misjudges, and the Worker returns X's error.

## Out of scope for this draft

- Replies. Issue 46 allows one reply per person who engages first. The Worker has no route for it yet.
- Owner metrics for the weekly scoreboard, which also need user context.
- Video and multi-image posts.
