import assert from "node:assert/strict";
import http from "node:http";
import { it } from "node:test";

import { traffic } from "../traffic.mjs";

it("reaches the relay through the proxy, which holds the token", async (t) => {
  const asked = [];
  const proxy = http.createServer().on("connect", (req, socket) => {
    asked.push(req.url);
    socket.end("HTTP/1.1 502 Bad Gateway\r\n\r\n");
  });
  await new Promise((done) => proxy.listen(0, "127.0.0.1", done));
  const was = { ...process.env };
  t.after(() => { proxy.close(); process.env = was; });
  for (const name of ["HTTPS_PROXY", "https_proxy"]) process.env[name] = `http://127.0.0.1:${proxy.address().port}`;
  for (const name of ["NO_PROXY", "no_proxy", "NODE_USE_ENV_PROXY"]) delete process.env[name];

  await assert.rejects(traffic("visits", {}), /could not reach the relay/);
  assert.deepEqual(asked, ["dogleg-x-relay.sunnyrathor3921.workers.dev:443"]);
});
