// Track lists for the home page players.
//
// To add the real tracks: drop the MP3 into public/audio/ and the artwork
// into public/artwork/ using the file names below (or change the names here),
// then fill in the real title and duration. See README.md → "Audio player".
//
// Artwork is still missing for every track; the player shows a placeholder disc.

import { audioUrl, artworkUrl } from '../lib/media';

export interface Track {
  /** Unique across the whole site, e.g. 'work-01'. */
  id: string;
  title: string;
  /** Defaults to "Dumarek". */
  artist: string;
  /** Full URL to the MP3, built with audioUrl(). */
  src: string;
  /** Full URL to square artwork (JPG/PNG/WebP, ~600px), built with artworkUrl(). */
  artwork?: string;
  /** Length in seconds. Shown before the file loads; corrected once it does. */
  duration: number;
  year?: number;
  notes?: string;
}

interface TrackInput {
  id: string;
  title: string;
  artist?: string;
  /** File name in public/audio/ (or under PUBLIC_AUDIO_BASE_URL). */
  file: string;
  /** File name in public/artwork/ (or under PUBLIC_ARTWORK_BASE_URL). */
  art?: string;
  duration: number;
  year?: number;
  notes?: string;
}

const DEFAULT_ARTIST = 'Dumarek';

function track({ file, art, artist, ...rest }: TrackInput): Track {
  return {
    ...rest,
    artist: artist ?? DEFAULT_ARTIST,
    src: audioUrl(file),
    artwork: art ? artworkUrl(art) : undefined,
  };
}

export const recentWork: Track[] = [
  // TODO: add artwork (art: 'believin.jpg') once exported.
  track({ id: 'work-believin', title: 'Believin', file: 'believin-4333eec9891d.mp3', duration: 215 }),
  track({ id: 'work-cant-interrupt-this-party', title: "Can't interrupt this party", file: 'cant-interrupt-this-party-78302a57bb16.mp3', duration: 210 }),
];

export const recentInstrumentals: Track[] = [
  // TODO: add artwork (art: '<name>.jpg') once exported.
  track({ id: 'inst-floating-away', title: 'Floating Away', file: 'floating-away-8cb3ad479769.mp3', duration: 212, year: 2026, notes: '120 BPM · G minor' }),
  track({ id: 'inst-vibes-all-day', title: 'Vibes All Day', file: 'vibes-all-day-e4139f843aaa.mp3', duration: 149, year: 2025, notes: '100 BPM · A# minor' }),
  track({ id: 'inst-disco-seed', title: 'Disco Seed', file: 'disco-seed-8f123a099400.mp3', duration: 187, year: 2025, notes: '100 BPM · F# minor' }),
  track({ id: 'inst-the-seed', title: 'The Seed', file: 'the-seed-72514d027063.mp3', duration: 184, year: 2025, notes: '130 BPM · D minor' }),
  track({ id: 'inst-express-yo-self', title: 'Express Yo Self', file: 'express-yo-self-0404bc79a67a.mp3', duration: 155, year: 2026, notes: '110 BPM · Bb minor' }),
  track({ id: 'inst-martini-dry', title: 'Martini Dry', file: 'martini-dry-9d7f1260861e.mp3', duration: 265, notes: '117 BPM' }),
];
