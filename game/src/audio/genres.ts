export type GenreId = 'synthwave' | 'phonk' | 'dnb';

export interface GenreDef {
  id: GenreId;
  label: string;
  bpm: number;
  swing: number;
  chords: number[][];
  kick: string;
  snare: string;
  hat: string;
  ohat: string;
  bass: (number | null)[];
  bassKind: 'saw' | 'square' | '808' | 'reese';
  bassDur: number;
  arp: (number | null)[];
  lead: (number | null)[];
  cowbell: (number | null)[];
  pad: boolean;
  cutoffBase: number;
  cutoffOpen: number;
}

const CHORDS = [
  [57, 60, 64],
  [53, 57, 60],
  [60, 64, 67],
  [55, 59, 62],
];

const N = null;

export const GENRES: Record<GenreId, GenreDef> = {
  synthwave: {
    id: 'synthwave',
    label: 'SYNTHWAVE',
    bpm: 112,
    swing: 0,
    chords: CHORDS,
    kick: 'x...x...x...x...',
    snare: '....x.......x...',
    hat: '..x...x...x...x.',
    ohat: '................',
    bass: [0, N, 0, N, 0, N, 0, N, 0, N, 0, N, 12, N, 0, N],
    bassKind: 'saw',
    bassDur: 1.8,
    arp: [0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1],
    lead: [N, N, N, N, N, N, N, N, 2, N, 1, N, 0, N, N, N],
    cowbell: [],
    pad: true,
    cutoffBase: 1200,
    cutoffOpen: 5200,
  },
  phonk: {
    id: 'phonk',
    label: 'PHONK',
    bpm: 138,
    swing: 0,
    chords: CHORDS,
    kick: 'x.....x...x.....',
    snare: '........x.......',
    hat: 'xxxxxxxxxxxxxxxx',
    ohat: '......x.......x.',
    bass: [0, N, N, N, N, N, 0, N, N, N, 0, N, N, N, N, N],
    bassKind: '808',
    bassDur: 5,
    arp: [],
    lead: [N, N, N, N, N, N, N, N, N, N, N, N, 12, N, 10, N],
    cowbell: [0, N, 3, N, 7, N, 3, N, 0, N, 10, N, 7, N, 3, N],
    pad: false,
    cutoffBase: 900,
    cutoffOpen: 4200,
  },
  dnb: {
    id: 'dnb',
    label: 'DRUM&BASS',
    bpm: 172,
    swing: 0.08,
    chords: CHORDS,
    kick: 'x.........x.....',
    snare: '....x.......x...',
    hat: 'xxxxxxxxxxxxxxxx',
    ohat: '..x...x...x...x.',
    bass: [0, N, N, N, N, N, N, N, 0, N, N, N, N, N, N, N],
    bassKind: 'reese',
    bassDur: 7.5,
    arp: [0, N, 2, N, 1, N, 2, N, 0, N, 2, N, 1, N, 2, N],
    lead: [N, N, N, N, 2, N, N, N, N, N, 1, N, N, N, N, N],
    cowbell: [],
    pad: false,
    cutoffBase: 1000,
    cutoffOpen: 6000,
  },
};

export const hit = (pattern: string, step: number): boolean => pattern[step] === 'x';
