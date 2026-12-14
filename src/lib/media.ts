// Every audio and artwork URL on the site goes through these helpers.
//
// Today the files live in public/audio and public/artwork and are served
// from the site itself. To move them to Cloudflare R2 (or any CDN), upload
// them with the same file names and set the base URL at build time:
//
//   PUBLIC_AUDIO_BASE_URL=https://audio.dumarek.net
//   PUBLIC_ARTWORK_BASE_URL=https://audio.dumarek.net/artwork   (optional)
//
// No component needs to change.

const AUDIO_BASE = (import.meta.env.PUBLIC_AUDIO_BASE_URL ?? '').trim();
const ARTWORK_BASE = (import.meta.env.PUBLIC_ARTWORK_BASE_URL ?? '').trim();

function join(base: string, localDir: string, file: string): string {
  const name = file.replace(/^\/+/, '');
  if (/^https?:\/\//.test(name)) return name; // already absolute
  if (base) return `${base.replace(/\/+$/, '')}/${encodeURI(name)}`;
  return `/${localDir}/${encodeURI(name)}`;
}

/** URL for an audio file name, e.g. audioUrl('recent-work-01.mp3'). */
export function audioUrl(file: string): string {
  return join(AUDIO_BASE, 'audio', file);
}

/** URL for an artwork file name, e.g. artworkUrl('recent-work-01.jpg'). */
export function artworkUrl(file: string): string {
  return join(ARTWORK_BASE, 'artwork', file);
}

/** Shown when a track has no artwork, or its file is missing. */
export const ARTWORK_FALLBACK = '/artwork/placeholder.svg';

/** 245 -> "4:05" */
export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
