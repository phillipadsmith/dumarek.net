// Track lists for the home page players.
//
// The lists live in tracks.json. Edit them with the script rather than by
// hand (it converts, uploads and fills in durations for you):
//
//   npm run track -- add ~/Music/song.wav --list work --title "Song Title" --art cover.jpg
//   npm run track -- list
//
// See README.md → "Adding a new track".

import data from './tracks.json';
import { audioUrl, artworkUrl } from '../lib/media';

export interface Track {
  /** Unique across the whole site, e.g. 'work-believin'. */
  id: string;
  title: string;
  /** Defaults to "Dumarek". */
  artist: string;
  /** Full URL to the MP3, built with audioUrl(). */
  src: string;
  /** Full URL to square artwork, built with artworkUrl(). */
  artwork?: string;
  /** Length in seconds. Shown before the file loads; corrected once it does. */
  duration: number;
  year?: number;
  notes?: string;
}

/** Shape of each entry in tracks.json. */
export interface TrackInput {
  id: string;
  title: string;
  artist?: string;
  /** File name in the audio bucket (or public/audio/ locally). */
  file: string;
  /** File name in public/artwork/ (or under PUBLIC_ARTWORK_BASE_URL). */
  art?: string;
  duration: number;
  year?: number;
  notes?: string;
}

const DEFAULT_ARTIST = 'Dumarek';

// Audio is never in the repo, so a CI build without the Worker URL would ship
// silent players. Fail the deploy instead.
if (process.env.CI && !import.meta.env.PUBLIC_AUDIO_BASE_URL) {
  throw new Error(
    'PUBLIC_AUDIO_BASE_URL is not set. Add it as a GitHub Actions variable (see README → Audio hosting).',
  );
}

function track({ file, art, artist, ...rest }: TrackInput): Track {
  return {
    ...rest,
    artist: artist ?? DEFAULT_ARTIST,
    src: audioUrl(file),
    artwork: art ? artworkUrl(art) : undefined,
  };
}

export const recentWork: Track[] = (data.recentWork as TrackInput[]).map(track);
export const recentInstrumentals: Track[] = (data.recentInstrumentals as TrackInput[]).map(track);
