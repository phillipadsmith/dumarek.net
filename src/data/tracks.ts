// Track lists for the home page players.
//
// To add the real tracks: drop the MP3 into public/audio/ and the artwork
// into public/artwork/ using the file names below (or change the names here),
// then fill in the real title and duration. See README.md → "Audio player".
//
// PLACEHOLDER entries are marked with TODO. Replace them before deploying.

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
  // TODO: replace with the real tracks from the "Recent work" Disco playlist.
  track({ id: 'work-01', title: 'Placeholder: Recent work 1', file: 'recent-work-01.mp3', art: 'recent-work-01.jpg', duration: 210 }),
  track({ id: 'work-02', title: 'Placeholder: Recent work 2', file: 'recent-work-02.mp3', art: 'recent-work-02.jpg', duration: 195 }),
  track({ id: 'work-03', title: 'Placeholder: Recent work 3', file: 'recent-work-03.mp3', art: 'recent-work-03.jpg', duration: 230 }),
  track({ id: 'work-04', title: 'Placeholder: Recent work 4', file: 'recent-work-04.mp3', art: 'recent-work-04.jpg', duration: 184 }),
];

export const recentInstrumentals: Track[] = [
  // TODO: replace with the real tracks from the "Recent instrumentals" Disco playlist.
  track({ id: 'inst-01', title: 'Placeholder: Instrumental 1', file: 'recent-instrumentals-01.mp3', art: 'recent-instrumentals-01.jpg', duration: 176 }),
  track({ id: 'inst-02', title: 'Placeholder: Instrumental 2', file: 'recent-instrumentals-02.mp3', art: 'recent-instrumentals-02.jpg', duration: 202 }),
  track({ id: 'inst-03', title: 'Placeholder: Instrumental 3', file: 'recent-instrumentals-03.mp3', art: 'recent-instrumentals-03.jpg', duration: 188 }),
];
