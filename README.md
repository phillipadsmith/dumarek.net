# dumarek.net

Static Astro site, deployed to GitHub Pages on push to `main`.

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

| Section | Audio | Artwork (`public/artwork/`, not yet supplied) |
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

### Moving audio to Cloudflare R2 (keeps MP3s out of GitHub)

Every URL is built by `src/lib/media.ts`. To serve from R2:

1. Create an R2 bucket, connect a custom domain (e.g. `audio.dumarek.net`).
2. Upload the MP3s with the same file names (at the bucket root).
3. Set the build env var `PUBLIC_AUDIO_BASE_URL=https://audio.dumarek.net`:
   - locally in `.env`
   - for deploys, as a repository **variable** (Settings → Secrets and
     variables → Actions → Variables) and pass it to the build step in
     `.github/workflows/deploy.yml`:
     ```yaml
     - uses: withastro/action@v3
       env:
         PUBLIC_AUDIO_BASE_URL: ${{ vars.PUBLIC_AUDIO_BASE_URL }}
     ```
4. Delete the MP3s from `public/audio/` and commit.

Optional: `PUBLIC_ARTWORK_BASE_URL` does the same for artwork.

Neither value is a secret: it is a public URL baked into the page.

Discouraging casual copying (nothing a browser can play is truly hidden):
use unguessable file names (e.g. `recent-work-01-7f3a9c.mp3`), add a
Cloudflare hotlink-protection / WAF rule that only allows a `Referer` of
`dumarek.net`, and upload 128 kbps previews, not masters.

### Analytics

Each track's first play fires a GA4 `play` event with `track_title`,
`track_id` and `playlist`.
