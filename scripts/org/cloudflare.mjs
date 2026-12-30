// One call to Cloudflare's API, for scoreboard.mjs and scripts/tally/report.mjs.
//
// It goes through curl. The publisher's environment keeps the Cloudflare token
// in its proxy, which adds it to calls that pass through. curl uses the proxy
// and node's own fetch does not, so a fetch arrives without a token.
//
// Elsewhere, set CLOUDFLARE_API_TOKEN.

import { execFile } from "node:child_process";

/** POSTs `body` to `path` under the API's root and returns the parsed answer. */
export async function cloudflare(path, body) {
  const url = `https://api.cloudflare.com/client/v4/${path}`;
  const { stdout } = await new Promise((resolve, reject) => {
    const args = ["-sS", "-m", "60", "-w", "\n%{http_code}", "-H", "@-", "--data-raw", JSON.stringify(body), url];
    const curl = execFile("curl", args, { maxBuffer: 64 * 1024 * 1024 }, (error, stdout, stderr) =>
      error ? reject(new Error(`could not reach Cloudflare: ${stderr.trim() || error.code}`)) : resolve({ stdout }));
    // The headers go in on stdin, so a real token never shows in the list of processes.
    curl.stdin.on("error", () => {}); // curl never started: the callback above says so
    curl.stdin.end(`authorization: Bearer ${process.env.CLOUDFLARE_API_TOKEN || "proxy-attaches-the-token"}\ncontent-type: application/json\n`);
  });
  const [, text, status] = stdout.match(/^([\s\S]*)\n(\d{3})$/);
  if (!status.startsWith("2")) throw new Error(`Cloudflare answered ${status}: ${text.slice(0, 300)}`);
  return JSON.parse(text);
}
