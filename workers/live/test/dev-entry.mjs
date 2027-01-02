// The Worker as it ships, with an object that says when Cloudflare builds it. That
// is how serve.test.mjs knows the object left memory. Only the local runtime loads this.
import worker, { Match as Shipped } from "../src/worker.mjs";

export default worker;
export class Match extends Shipped {
  constructor(ctx, env) {
    super(ctx, env);
    console.log(`built with ${ctx.getWebSockets().length} sockets`);
  }
}
