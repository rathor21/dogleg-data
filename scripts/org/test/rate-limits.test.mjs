// Cloudflare counts calls by namespace_id across every Worker of the account, so two limits with one id use up each other's calls.
// https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const root = new URL("../../../", import.meta.url);

test("every rate limit of every Worker has an id of its own", () => {
  const configs = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "*wrangler.jsonc"], { cwd: root, encoding: "utf8" }).trim().split("\n");
  const limits = configs.flatMap((file) => [...readFileSync(new URL(file, root), "utf8").matchAll(/"namespace_id":\s*"(\d+)"/g)].map(([, id]) => ({ file, id })));
  assert.ok(limits.length >= 3, "the scores service has two limits and the counter one");
  for (const { file, id } of limits) assert.deepEqual(limits.filter((l) => l.id === id).map((l) => l.file), [file], `rate limit ${id} is used twice`);
});
