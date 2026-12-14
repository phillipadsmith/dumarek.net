# dumarek.net

Static Astro site, deployed to GitHub Pages on push to `main`. Audio is hosted on Cloudflare R2, never in this repo (see below).

```sh
npm install
npm run dev      # http://localhost:4321
npm run build
```

## Audio player

The "Recent work" and "Recent instrumentals" sections use a self-hosted
player (`src/components/AudioPlayer.astro`). Track lists live in
`src/data/tracks.ts`.

### Files

Each entry in `src/data/tracks.ts` names its MP3 (`file`) and optional
artwork (`art`). Current files in `public/audio/`:

| Section | Audio (local only; R2 in production) | Artwork (`public/artwork/`, not yet supplied) |
| --- | --- | --- |
| Recent work | `believin.mp3` | `believin.jpg` |
| Recent work | `cant-interrupt-this-party.mp3` | `cant-interrupt-this-party.jpg` |
| Instrumentals | `floating-away.mp3` | `floating-away.jpg` |
| Instrumentals | `vibes-all-day.mp3` | `vibes-all-day.jpg` |
| Instrumentals | `disco-seed.mp3` | `disco-seed.jpg` |
| Instrumentals | `the-seed.mp3` | `the-seed.jpg` |
| Instrumentals | `express-yo-self.mp3` | `express-yo-self.jpg` |
| Instrumentals | `martini-dry.mp3` | `martini-dry.jpg` |

To add artwork, drop the JPG in and add `art: 'believin.jpg'` to that
track's entry. To add a track, add a `track({...})` line; `id` must be
unique across both lists.

- **Audio:** MP3, 128–192 kbps. A 4-minute track at 192 kbps is about
  6 MB, far under GitHub's 100 MB file limit.
- **Artwork:** square JPG, 600×600, under 200 KB. Missing artwork falls
  back to `public/artwork/placeholder.svg`.

Convert a WAV master to a web MP3:

```sh
ffmpeg -i master.wav -codec:a libmp3lame -b:a 192k public/audio/recent-work-01.mp3
```

### Where the audio lives (not in GitHub)

This repo is public, so audio is **never committed**: `.gitignore` blocks
`public/audio/*` and all `.mp3/.wav/.flac/.aiff`. Locally, files in
`public/audio/` are served by `npm run dev` / `npm run preview`. In
production they come from Cloudflare R2 via `PUBLIC_AUDIO_BASE_URL`.
Until that is set up, a deploy will have silent players.

File names carry a content hash (`believin-4333eec9891d.mp3`) so they
can't be guessed. New file: `name-$(shasum -a 256 f.mp3 | cut -c1-12).mp3`.

**One-time setup**

1. Move dumarek.net DNS to Cloudflare (free plan). DNS is currently at
   Fastmail: copy every existing record first, especially the Fastmail
   MX / SPF / DKIM records and the GitHub Pages A records, then switch
   nameservers at the registrar.
2. Create an R2 bucket; under Settings → Custom Domains connect
   `audio.dumarek.net`. Leave the `r2.dev` public URL **disabled**.
3. Upload the MP3s from `public/audio/` with the same names.
4. In Cloudflare for dumarek.net:
   - Security → Bots: turn on **Block AI bots** (and AI Labyrinth).
   - Security → WAF → custom rule on host `audio.dumarek.net`: block when
     `http.referer` does not contain `dumarek.net` (hotlink protection).
   - Rules → Transform → response header `X-Robots-Tag: noindex, noai`
     on `audio.dumarek.net`.
5. GitHub → Settings → Secrets and variables → Actions → **Variables**:
   `PUBLIC_AUDIO_BASE_URL = https://audio.dumarek.net`, and pass it to
   the build in `.github/workflows/deploy.yml`:
   ```yaml
   - uses: withastro/action@v3
     env:
       PUBLIC_AUDIO_BASE_URL: ${{ vars.PUBLIC_AUDIO_BASE_URL }}
   ```
   (Not a secret: it is a public URL. `PUBLIC_ARTWORK_BASE_URL` works the
   same way for artwork, which can stay in the repo.)

**What's already in the code:** audio URLs are encoded in the page
source (no plain `.mp3` links for scrapers to grep), `preload="none"`,
no download button, and `public/robots.txt` opts out of AI training
crawlers (GPTBot, ClaudeBot, Google-Extended, CCBot, etc.).

None of this is DRM: a person can still record what the browser plays.
For extra margin, upload 128 kbps previews rather than full-quality files.

### Analytics

Each track's first play fires a GA4 `play` event with `track_title`,
`track_id` and `playlist`.
