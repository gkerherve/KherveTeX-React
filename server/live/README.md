# The live server

Share ▸ Edit together meets here: a Cloudflare Worker with one Durable Object
per session, at `live.khervetools.com`. It passes encrypted updates on and
keeps them until the session ends, or for 30 days without use. It cannot read
a document (`src/live/protocol.ts` says what it sees).

- `room.ts`: the behaviour, also run by the dev server and the tests.
- `worker.ts`: the same in a Durable Object.

Deploy (once `npx wrangler login` has signed in to the Cloudflare account that
holds khervetools.com):

    npx wrangler deploy -c server/live/wrangler.toml

Test against Cloudflare's runtime on this computer: raise `limit` in a copy of
`wrangler.toml`, run `npx wrangler dev -c <copy> --port 8787`, then

    LIVE_TEST_SERVER=http://127.0.0.1:8787 npx vitest run tests/live.test.ts

A change to what the client and the server say to each other must still
understand the copies of kTeX already installed, or raise `PROTOCOL`.
