#!/usr/bin/env node
// Manage the home page track lists and the audio bucket.
//
//   npm run track -- add <audio file> --list work|instrumentals --title "Title"
//                        [--art cover.jpg] [--artist "Name"] [--year 2026]
//                        [--notes "120 BPM · G minor"] [--end] [--local] [--dry-run]
//   npm run track -- remove <id> [--purge] [--local]
//   npm run track -- list
//   npm run track -- sync [--local]        upload every file in public/audio/ to the bucket
//
// add: converts WAV/AIFF/FLAC (or MP3 over 200 kbps) to a 192 kbps MP3, names it
// <title-slug>-<content hash>.mp3, copies it to public/audio/ for local preview,
// uploads it to the R2 bucket, makes 600×600 artwork, and adds it to the top of
// the list (newest first; --end puts it last). Then commit and push.
//
// --local uses Wrangler's local bucket (for testing with `npm run dev` in
// cloudflare/audio-worker). --dry-run changes nothing in the bucket.
// Needs ffmpeg/ffprobe (brew install ffmpeg) and, for uploads, `npx wrangler login`
// once inside cloudflare/audio-worker.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(ROOT, 'src/data/tracks.json');
const AUDIO_DIR = join(ROOT, 'public/audio');
const ART_DIR = join(ROOT, 'public/artwork');
const WORKER_DIR = join(ROOT, 'cloudflare/audio-worker');
const BUCKET = 'dumarek-audio';
const LISTS = { work: 'recentWork', instrumentals: 'recentInstrumentals' };
const ID_PREFIX = { work: 'work', instrumentals: 'inst' };

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    list: { type: 'string' },
    title: { type: 'string' },
    artist: { type: 'string' },
    art: { type: 'string' },
    year: { type: 'string' },
    notes: { type: 'string' },
    end: { type: 'boolean' },
    local: { type: 'boolean' },
    purge: { type: 'boolean' },
    'dry-run': { type: 'boolean' },
  },
});
const [cmd, arg] = positionals;

const die = (msg) => {
  console.error(`\n✗ ${msg}\n`);
  process.exit(1);
};
const run = (bin, args, cwd = ROOT) => execFileSync(bin, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const readData = () => JSON.parse(readFileSync(DATA, 'utf8'));
const writeData = (d) => writeFileSync(DATA, JSON.stringify(d, null, 2) + '\n');
const slugify = (s) =>
  s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'track';
const hash = (file, n = 12) => createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, n);

function need(bin) {
  try {
    run(bin, ['-version']);
  } catch {
    die(`${bin} not found. Install it with: brew install ffmpeg`);
  }
}

function probe(file) {
  const out = JSON.parse(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration,bit_rate:stream=codec_name,codec_type', '-of', 'json', file]));
  const audio = out.streams.find((s) => s.codec_type === 'audio');
  if (!audio) die(`${file} has no audio stream.`);
  return { codec: audio.codec_name, bitrate: Number(out.format.bit_rate) || 0, duration: Number(out.format.duration) || 0 };
}

function wrangler(args) {
  const where = opt.local ? '--local' : '--remote';
  if (opt['dry-run']) return console.log(`  (dry run) wrangler ${args.join(' ')} ${where}`);
  try {
    run('npx', ['wrangler', ...args, where], WORKER_DIR);
  } catch (e) {
    die(`Upload failed:\n${e.stderr || e.message}\nIf you're not logged in: cd cloudflare/audio-worker && npx wrangler login`);
  }
}

const upload = (file, key) => wrangler(['r2', 'object', 'put', `${BUCKET}/${key}`, '--file', file, '--content-type', 'audio/mpeg']);

function add() {
  if (!arg) die('Give the audio file: npm run track -- add <file> --list work --title "Title"');
  const src = resolve(arg);
  if (!existsSync(src)) die(`File not found: ${src}`);
  if (!LISTS[opt.list]) die('--list must be "work" or "instrumentals".');
  if (!opt.title) die('--title is required.');
  need('ffmpeg');
  need('ffprobe');

  const data = readData();
  const slug = slugify(opt.title);
  const id = `${ID_PREFIX[opt.list]}-${slug}`;
  if (Object.values(data).flat().some((t) => t.id === id)) die(`A track with id "${id}" already exists. Remove it first or use a different title.`);

  const tmp = mkdtempSync(join(tmpdir(), 'dumarek-track-'));
  try {
    // 1. Web MP3
    const info = probe(src);
    let mp3 = join(tmp, 'out.mp3');
    if (info.codec === 'mp3' && info.bitrate <= 200_000) {
      copyFileSync(src, mp3);
      console.log(`• Using MP3 as is (${Math.round(info.bitrate / 1000)} kbps)`);
    } else {
      console.log(`• Converting ${extname(src).slice(1).toUpperCase()} to 192 kbps MP3…`);
      run('ffmpeg', ['-nostdin', '-loglevel', 'error', '-i', src, '-map', '0:a', '-map_metadata', '-1', '-codec:a', 'libmp3lame', '-b:a', '192k', '-ar', '44100', mp3]);
    }
    const duration = Math.round(probe(mp3).duration);
    const file = `${slug}-${hash(mp3)}.mp3`;
    copyFileSync(mp3, join(AUDIO_DIR, file));
    console.log(`• public/audio/${file}  (${duration}s, for local preview; not committed)`);

    // 2. Upload
    console.log(`• Uploading to R2 bucket "${BUCKET}"${opt.local ? ' (local)' : ''}…`);
    upload(mp3, file);

    // 3. Artwork
    let art;
    if (opt.art) {
      const artSrc = resolve(opt.art);
      if (!existsSync(artSrc)) die(`Artwork not found: ${artSrc}`);
      const jpg = join(tmp, 'art.jpg');
      run('ffmpeg', ['-nostdin', '-loglevel', 'error', '-i', artSrc, '-vf', 'scale=600:600:force_original_aspect_ratio=increase,crop=600:600', '-q:v', '3', jpg]);
      art = `${slug}-${hash(jpg, 8)}.jpg`;
      copyFileSync(jpg, join(ART_DIR, art));
      console.log(`• public/artwork/${art}  (600×600, commit this)`);
    }

    // 4. Track list
    const entry = { id, title: opt.title, file, duration };
    if (opt.artist) entry.artist = opt.artist;
    if (art) entry.art = art;
    if (opt.year) entry.year = Number(opt.year);
    if (opt.notes) entry.notes = opt.notes;
    const list = data[LISTS[opt.list]];
    if (opt.end) list.push(entry);
    else list.unshift(entry);
    writeData(data);
    console.log(`• Added "${opt.title}" to ${LISTS[opt.list]} in src/data/tracks.json`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }

  console.log(`
Next:
  npm run dev                                   # check it locally
  git add src/data/tracks.json public/artwork && git commit -m "Add ${opt.title}"
  git push                                      # deploys the site
`);
}

function remove() {
  if (!arg) die('Give the track id: npm run track -- remove <id>   (see: npm run track -- list)');
  const data = readData();
  for (const key of Object.values(LISTS)) {
    const i = data[key].findIndex((t) => t.id === arg);
    if (i === -1) continue;
    const [t] = data[key].splice(i, 1);
    writeData(data);
    console.log(`• Removed "${t.title}" from ${key}`);
    const localAudio = join(AUDIO_DIR, t.file);
    if (existsSync(localAudio)) rmSync(localAudio);
    if (t.art && existsSync(join(ART_DIR, t.art))) {
      rmSync(join(ART_DIR, t.art));
      console.log(`• Deleted public/artwork/${t.art} (commit the deletion)`);
    }
    if (opt.purge) {
      wrangler(['r2', 'object', 'delete', `${BUCKET}/${t.file}`]);
      console.log(`• Deleted ${t.file} from the bucket`);
    } else {
      console.log(`  ${t.file} is still in the bucket (add --purge to delete it).`);
    }
    return;
  }
  die(`No track with id "${arg}".`);
}

function list() {
  const data = readData();
  for (const [name, key] of Object.entries(LISTS)) {
    console.log(`\n${key}  (--list ${name})`);
    for (const t of data[key]) {
      const m = Math.floor(t.duration / 60), s = String(t.duration % 60).padStart(2, '0');
      console.log(`  ${t.id.padEnd(36)} ${`${m}:${s}`.padStart(5)}  ${t.title}${t.art ? '' : '  [no artwork]'}`);
    }
  }
  console.log();
}

function sync() {
  const files = readdirSync(AUDIO_DIR).filter((f) => f.endsWith('.mp3'));
  if (!files.length) die('No MP3s in public/audio/.');
  for (const f of files) {
    console.log(`• ${f}`);
    upload(join(AUDIO_DIR, f), f);
  }
  console.log(`\nUploaded ${files.length} file(s) to "${BUCKET}"${opt.local ? ' (local)' : ''}.`);
}

const commands = { add, remove, list, sync };
if (!commands[cmd]) die('Usage: npm run track -- add|remove|list|sync   (see the top of scripts/tracks.mjs)');
commands[cmd]();
