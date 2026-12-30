export type GenreId = 'synthwave' | 'phonk' | 'dnb' | 'techno';

type Steps = (number | null)[];

export interface GenreDef {
  id: GenreId;
  label: string;
  bpm: number;
  swing: number;
  progressions: number[][][];
  kicks: string[];
  snares: string[];
  hats: string[];
  ohats: string[];
  basses: Steps[];
  bassKind: 'saw' | 'square' | '808' | 'reese';
  bassDur: number;
  arps: Steps[];
  leads: Steps[];
  cowbells: Steps[];
  pad: boolean;
  cutoffBase: number;
  cutoffOpen: number;
}

const N = null;

const PROG_A = [
  [57, 60, 64],
  [53, 57, 60],
  [60, 64, 67],
  [55, 59, 62],
];
const PROG_B = [
  [57, 60, 64],
  [55, 59, 62],
  [53, 57, 60],
  [52, 55, 59],
];
const PROG_C = [
  [57, 60, 64],
  [53, 57, 60],
  [52, 55, 59],
  [55, 59, 62],
];

export const GENRES: Record<GenreId, GenreDef> = {
  synthwave: {
    id: 'synthwave',
    label: 'SYNTHWAVE',
    bpm: 112,
    swing: 0,
    progressions: [PROG_A, PROG_B, PROG_C],
    kicks: ['x...x...x...x...', 'x...x...x...x.x.', 'x...x...x...x...', 'x...x...x..x.x..'],
    snares: ['....x.......x...', '....x.......x..x', '....x.......x...', '....x.......x.x.'],
    hats: ['..x...x...x...x.', 'x.x.x.x.x.x.x.x.', '..x...x...x.x.x.', '..x.x...x.x...x.'],
    ohats: ['................', '......x.......x.', '............x...', '......x.........'],
    basses: [
      [0, N, 0, N, 0, N, 0, N, 0, N, 0, N, 12, N, 0, N],
      [0, N, 0, N, 7, N, 0, N, 0, N, 0, N, 12, N, 10, N],
      [0, N, 12, N, 0, N, 7, N, 0, N, 12, N, 0, N, 7, N],
      [0, N, 0, N, 0, N, 12, N, 0, N, 0, N, 7, N, 10, N],
    ],
    bassKind: 'saw',
    bassDur: 1.8,
    arps: [
      [0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1],
      [0, 2, 1, 2, 0, 2, 1, 2, 0, 2, 1, 2, 0, 2, 1, 2],
      [2, 1, 0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1, 0, 1],
      [2, 1, 0, 2, 1, 0, 2, 1, 0, 2, 1, 0, 2, 1, 0, 1],
    ],
    leads: [
      [N, N, N, N, N, N, N, N, 2, N, 1, N, 0, N, N, N],
      [N, N, 2, N, N, N, 1, N, N, N, 2, N, 0, N, N, N],
      [0, N, N, N, 1, N, N, N, 2, N, N, N, 1, N, 0, N],
      [N, N, 0, N, N, N, 2, N, N, N, 1, N, N, N, 2, N],
    ],
    cowbells: [],
    pad: true,
    cutoffBase: 1200,
    cutoffOpen: 5200,
  },
  phonk: {
    id: 'phonk',
    label: 'PHONK',
    bpm: 138,
    swing: 0,
    progressions: [PROG_A, PROG_B, PROG_C],
    kicks: ['x.....x...x.....', 'x.....x...x..x..', 'x..x..x...x.....', 'x.....x...x...x.'],
    snares: ['........x.......', '........x.......', '........x.....x.', '........x.....x.'],
    hats: ['xxxxxxxxxxxxxxxx', 'xxxxxxxxxxxxxxxx', 'xx.xxx.xxx.xxx.x', 'xxx.xxx.xxx.xxx.'],
    ohats: ['......x.......x.', '......x.......x.', '............x...', '......x.........'],
    basses: [
      [0, N, N, N, N, N, 0, N, N, N, 0, N, N, N, N, N],
      [0, N, N, N, N, N, 0, N, N, N, 3, N, N, N, N, N],
      [0, N, N, N, 7, N, N, N, 0, N, N, N, 5, N, N, N],
      [0, N, N, N, N, N, 0, N, N, N, 0, N, N, N, 3, N],
    ],
    bassKind: '808',
    bassDur: 5,
    arps: [],
    leads: [
      [N, N, N, N, N, N, N, N, N, N, N, N, 12, N, 10, N],
      [N, N, N, N, N, N, N, N, 12, N, N, N, 10, N, 7, N],
      [12, N, N, N, N, N, N, N, N, N, N, N, 10, N, N, N],
      [N, N, N, N, 12, N, N, N, N, N, N, N, 10, N, 7, N],
    ],
    cowbells: [
      [0, N, 3, N, 7, N, 3, N, 0, N, 10, N, 7, N, 3, N],
      [0, N, 7, N, 3, N, 10, N, 0, N, 7, N, 3, N, 12, N],
      [7, N, 3, N, 0, N, 3, N, 7, N, 10, N, 12, N, 7, N],
      [0, N, 3, N, 7, N, 10, N, 12, N, 10, N, 7, N, 3, N],
    ],
    pad: false,
    cutoffBase: 900,
    cutoffOpen: 4200,
  },
  dnb: {
    id: 'dnb',
    label: 'DRUM&BASS',
    bpm: 172,
    swing: 0.08,
    progressions: [PROG_A, PROG_B, PROG_C],
    kicks: ['x.........x.....', 'x.........x.....', 'x.....x...x.....', 'x.........x..x..'],
    snares: ['....x.......x...', '....x.......x...', '....x.......x..x', '....x.......x.x.'],
    hats: ['xxxxxxxxxxxxxxxx', 'x.xxx.xxx.xxx.xx', 'xxxxxxxxxxxxxxxx', 'xx.xx.xx.xx.xx.x'],
    ohats: ['..x...x...x...x.', '..x...x...x...x.', '......x.......x.', '..x...x...x.....'],
    basses: [
      [0, N, N, N, N, N, N, N, 0, N, N, N, N, N, N, N],
      [0, N, N, N, N, N, N, N, 3, N, N, N, N, N, N, N],
      [0, N, N, N, 7, N, N, N, 0, N, N, N, 5, N, N, N],
      [0, N, N, N, N, N, N, N, 0, N, N, N, 3, N, N, N],
    ],
    bassKind: 'reese',
    bassDur: 7.5,
    arps: [
      [0, N, 2, N, 1, N, 2, N, 0, N, 2, N, 1, N, 2, N],
      [2, N, 1, N, 0, N, 1, N, 2, N, 1, N, 0, N, 1, N],
      [0, N, 0, N, 2, N, 2, N, 1, N, 1, N, 2, N, 2, N],
      [0, N, 1, N, 2, N, 1, N, 0, N, 1, N, 2, N, 1, N],
    ],
    leads: [
      [N, N, N, N, 2, N, N, N, N, N, 1, N, N, N, N, N],
      [N, N, N, N, N, N, N, N, 2, N, N, N, 1, N, N, N],
      [0, N, N, N, N, N, N, N, 1, N, N, N, 2, N, N, N],
      [N, N, N, N, 1, N, N, N, N, N, N, N, 2, N, N, N],
    ],
    cowbells: [],
    pad: false,
    cutoffBase: 1000,
    cutoffOpen: 6000,
  },
  techno: {
    id: 'techno',
    label: 'TECHNO',
    bpm: 130,
    swing: 0,
    progressions: [PROG_A, PROG_B, PROG_C],
    kicks: ['x...x...x...x...', 'x...x...x...x...', 'x...x...x..x.x..', 'x...x...x...x.x.'],
    snares: ['....x.......x...', '....x.......x...', '....x.......x..x', '....x...x...x...'],
    hats: ['..x...x...x...x.', '..x...x...x...x.', 'x.x.x.x.x.x.x.x.', '..x.x.x.x.x.x.x.'],
    ohats: ['..x...x...x...x.', '......x.......x.', '..x...x...x...x.', '............x...'],
    basses: [
      [0, N, 0, 12, 0, N, 0, N, 0, N, 0, 12, 0, N, 3, N],
      [0, 0, 12, N, 0, N, 3, N, 0, 0, 12, N, 0, N, 7, N],
      [0, N, 12, N, 0, N, 0, 12, 3, N, 0, N, 12, N, 0, N],
      [0, N, 0, N, 12, N, 0, N, 3, N, 3, N, 12, N, 10, N],
    ],
    bassKind: 'saw',
    bassDur: 0.9,
    arps: [
      [0, 0, 1, 0, 2, 0, 1, 0, 0, 0, 1, 0, 2, 1, 0, 1],
      [0, N, 0, N, 1, N, 0, N, 0, N, 2, N, 1, N, 0, N],
      [2, 0, 2, 1, 2, 0, 2, 1, 0, 0, 1, 0, 2, 0, 1, 0],
      [0, 1, 0, 2, 0, 1, 0, 2, 1, 1, 2, 1, 0, 1, 0, 2],
    ],
    leads: [
      [N, N, N, N, 0, N, N, N, N, N, N, N, 1, N, N, N],
      [N, N, N, N, N, N, N, N, 2, N, N, N, N, N, N, N],
      [0, N, N, N, N, N, N, N, N, N, 1, N, N, N, N, N],
      [N, N, 2, N, N, N, N, N, N, N, N, N, 0, N, N, N],
    ],
    cowbells: [],
    pad: false,
    cutoffBase: 1100,
    cutoffOpen: 6000,
  },
};

export const hit = (pattern: string, step: number): boolean => pattern[step] === 'x';
