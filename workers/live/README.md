# Live matches for Nine Greens

Not deployed. Run it on your own machine:

```bash
cd workers/live && npx wrangler dev --port 8799 --var EXTRA_ORIGINS:http://127.0.0.1:8080
```

`EXTRA_ORIGINS` is the address your test page is served from, and a list takes commas.
