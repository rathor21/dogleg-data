// The site's traffic, for scoreboard.mjs and scripts/tally/report.mjs.
//
// The X relay holds the way in: it checks the publisher's relay token and asks
// workers/tally/, which reads and cannot write. So the publisher needs no
// Cloudflare token.
//
// It goes through curl. The publisher's environment keeps the relay token in
// its proxy, which adds it to calls that pass through. curl uses the proxy and
// node's own fetch does not. Elsewhere, set RELAY_TOKEN.

import { execFile } from "node:child_process";

const RELAY = "https://dogleg-x-relay.sunnyrathor3921.workers.dev";

/** GETs /traffic/<name> with `params` and returns the parsed answer. */
export async function traffic(name, params) {
  const args = ["-sS", "-m", "60", "-w", "\n%{http_code}", "-H", "@-", `${RELAY}/traffic/${name}?${new URLSearchParams(params)}`];
  const stdout = await new Promise((resolve, reject) => {
    const curl = execFile("curl", args, { maxBuffer: 64 * 1024 * 1024 }, (error, stdout, stderr) =>
      error ? reject(new Error(`could not reach the relay: ${stderr.trim() || error.code}`)) : resolve(stdout));
    // The header goes in on stdin, so a real token never shows in the list of processes.
    curl.stdin.on("error", () => {}); // curl never started: the callback above says so
    curl.stdin.end(`authorization: Bearer ${process.env.RELAY_TOKEN || "proxy-attaches-the-token"}\n`);
  });
  const [, text, status] = stdout.match(/^([\s\S]*)\n(\d{3})$/);
  if (status !== "200") throw new Error(`the relay answered ${status}: ${text.slice(0, 300)}`);
  return JSON.parse(text);
}
