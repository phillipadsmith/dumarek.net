# dumarek.net

Static Astro site, deployed to GitHub Pages on push to `main`. Audio is served from Cloudflare R2 by a Worker, never from this repo (see below).

```sh
npm install
npm run dev      # http://localhost:4321
npm run build
```

## Audio player

The "Recent work" and "Recent instrumentals" sections use a self-hosted
player (`src/components/AudioPlayer.astro`). The track lists are in
`src/data/tracks.json`.

### Adding a new track

```sh
npm run track -- add ~/Music/new-demo.wav --list work --title "New Demo" \
  --art ~/Pictures/cover.jpg --notes "120 BPM · G minor" --year 2026
git add src/data/tracks.json public/artwork && git commit -m "Add New Demo"
git push
```

`add` takes WAV, AIFF, FLAC or MP3 and:
- converts it to a 192 kbps MP3 (MP3s at 200 kbps or less are used as is),
- names it `new-demo-<content hash>.mp3` so the URL can't be guessed,
- uploads it to the R2 bucket and keeps a copy in `public/audio/` for local preview,
- crops the artwork to 600×600 into `public/artwork/` (artwork is committed),
- adds it to the top of the list (`--end` for the bottom).

Other commands:

```sh
npm run track -- list                    # ids, durations, missing artwork
npm run track -- remove work-new-demo    # take it off the site (--purge also deletes the MP3 from R2)
npm run track -- sync                    # upload everything in public/audio/ to R2
```

`--list` is `work` or `instrumentals`. `--artist` overrides "Dumarek".
`--dry-run` skips uploads; `--local` uses the Worker's local test bucket.
You can also edit `src/data/tracks.json` by hand (titles, order, notes).

Needs `ffmpeg` (`brew install ffmpeg`).

### Audio hosting (Cloudflare R2 + Worker, no DNS changes)

This repo is public, so audio is **never committed**: `.gitignore` blocks
`public/audio/*` and all `.mp3/.wav/.flac/.aiff`.

The MP3s live in an R2 bucket, `dumarek-audio`. The Worker in
`cloudflare/audio-worker/` serves them at
`https://dumarek-audio.<your-subdomain>.workers.dev` and only to the
site's players:

- requests must come from dumarek.net (`Referer`/`Origin`); other sites
  and URLs opened directly in a browser tab get 403,
- known AI crawlers and scraping tools (GPTBot, ClaudeBot, CCBot,
  Bytespider, curl, python-requests, headless browsers, …) get 403,
- every response carries `X-Robots-Tag: noindex, noai, noimageai`,
  and the Worker's `robots.txt` disallows everything,
- seeking works (HTTP range requests); files are cached for a year
  (their names change whenever the audio does).

The page source doesn't contain plain `.mp3` URLs, and the site's own
`public/robots.txt` opts out of AI training crawlers.

None of this is DRM. Someone who fakes the headers by hand, or records
their speakers, can still get audio. It does stop bulk scraping, which
is how training sets are collected.

**One-time setup**

```sh
cd cloudflare/audio-worker
npm install
npx wrangler login                       # opens the browser
npx wrangler r2 bucket create dumarek-audio
npx wrangler deploy                      # prints the workers.dev URL
cd ../..
npm run track -- sync                    # uploads public/audio/*.mp3
```

Then in GitHub → Settings → Secrets and variables → Actions →
**Variables**, add `PUBLIC_AUDIO_BASE_URL` = the workers.dev URL (no
trailing slash). The deploy workflow passes it to the build, and the
build fails if it's missing, so the live site never ships silent players.

To preview locally against the real Worker, put the same line in a
`.env` file (gitignored). Without it, `npm run dev` plays from `public/audio/`.

**Testing the Worker locally**

```sh
cd cloudflare/audio-worker && npm run dev          # http://localhost:8787
npm run track -- sync --local                      # in another terminal
PUBLIC_AUDIO_BASE_URL=http://localhost:8787 npm run build && npm run preview
```

**Costs:** R2 includes 10 GB of storage and has no bandwidth fees;
Workers include 100,000 requests a day. A site like this stays free.

### Analytics

Each track's first play fires a GA4 `play` event with `track_title`,
`track_id` and `playlist`.
