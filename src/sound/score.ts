/** The generated score's musical material. Notes are MIDI numbers; a step is a sixteenth note. */

export const BPM = 74;
/** Seconds. */
export const BEAT_LENGTH = 60 / BPM;
export const STEP_LENGTH = BEAT_LENGTH / 4;
const SWING = 0.58;

/** Seconds from the start to a step; every second one swings late. */
export function stepTime(step: number): number {
  return step * STEP_LENGTH + (step % 2 ? (SWING - 0.5) * 2 * STEP_LENGTH : 0);
}

export interface Chord {
  bass: number;
  voicings: Array<Array<number>>;
  /** Pitch classes the melody steps around. */
  avoid: Array<number>;
}

function chord(bass: number, voicings: Array<Array<number>>, avoid: Array<number> = []): Chord {
  return { bass, voicings, avoid };
}

const D = chord(38, [
  [57, 61, 64, 66],
  [61, 64, 66, 69],
]); // Dmaj9
const Bm11 = chord(35, [
  [57, 62, 64, 66],
  [54, 57, 62, 64],
]);
const Bm9 = chord(35, [
  [57, 61, 62, 66],
  [54, 57, 61, 62],
]);
const G = chord(43, [
  [54, 57, 59, 62],
  [57, 59, 62, 66],
]); // Gmaj9
const A = chord(45, [
  [55, 59, 62, 66],
  [57, 62, 64, 67],
]); // A13sus
const FSharp = chord(42, [
  [52, 57, 59, 64],
  [57, 59, 64, 66],
]); // F#m11
const Em = chord(40, [
  [55, 59, 62, 66],
  [54, 55, 59, 62],
]); // Em9
const DOverF = chord(42, [
  [57, 59, 62, 66],
  [57, 62, 64, 69],
]); // D6/F#
// Gm6/9, the sunset ache
const Gm = chord(
  43,
  [
    [58, 62, 64, 69],
    [57, 58, 62, 64],
  ],
  [6, 11],
);

export type Progression = Array<Chord>;

// Nothing before the breakthrough may rest on D: that chord belongs to the drop.
export const CABIN: Progression = [G, A, FSharp, Bm11];
export const CLOUD: Progression = [A];
export const HOME: Progression = [D, Bm11, G, A];
export const CODA: Progression = [G, DOverF, Em, A];
export const GOLDEN: Array<Progression> = [
  [G, A, FSharp, Bm11],
  [D, FSharp, G, A, Bm9, FSharp, Em, A],
  [Bm9, Em, G, DOverF],
  [G, DOverF, Em, D, G, DOverF, Gm, A],
];
export const DUSK: Array<Progression> = [
  [Em, A, D, Bm11],
  [G, Gm, DOverF, Bm9],
  [G, DOverF, Em, D, G, DOverF, Gm, A],
  [Bm9, G, D, FSharp, Bm9, G, Em, A],
];

/** The chord held inside the cloud: A13sus, bound for D. */
export const HELD_CHORD = [33, 45, 52, 55, 59, 62, 66, 76, 83];

interface MotifNote {
  step: number;
  note: number;
  length: number;
}

/** Four bars. Up a fourth, then up further; it only comes to rest at the gate. */
export const MOTIF: Array<MotifNote> = [
  { step: 0, note: 74, length: 3 },
  { step: 3, note: 76, length: 3 },
  { step: 6, note: 81, length: 6 },
  { step: 12, note: 78, length: 4 },
  { step: 16, note: 76, length: 14 },
  { step: 32, note: 74, length: 3 },
  { step: 35, note: 76, length: 3 },
  { step: 38, note: 83, length: 6 },
  { step: 44, note: 81, length: 4 },
  { step: 48, note: 78, length: 14 },
];

/** D major pentatonic. */
export const SCALE: Array<number> = [];
for (let note = 62; note <= 90; note++) {
  if ([2, 4, 6, 9, 11].includes(note % 12)) {
    SCALE.push(note);
  }
}

/** Made-up melodies: the steps that have notes, and how far along the scale each note moves. */
export const RHYTHMS = [
  [2, 4, 7, 10, 16],
  [6, 8, 11, 14, 18],
  [0, 3, 6, 12, 22],
  [10, 12, 14, 16, 22],
  [4, 7, 12, 20],
  [3, 6, 8, 16, 19],
];
export const WALKS = [
  [1, 1, -1, -2, 1],
  [2, -1, -1, -1, 2],
  [-1, -1, 2, 1, -2],
  [1, 2, -1, -2, -1],
  [-2, 1, 1, 1, -1],
];

/** A chord played on the electric piano. */
export interface Strum {
  step: number;
  length: number;
  velocity: number;
  /** Only the top two notes. */
  top?: true;
  /** Seconds between the notes. */
  roll?: number;
}

export const STRUMS: Array<Array<Strum>> = [
  [
    { step: 0, length: 9, velocity: 0.8 },
    { step: 10, length: 5, velocity: 0.55 },
  ],
  [
    { step: 0, length: 6, velocity: 0.8 },
    { step: 7, length: 8, velocity: 0.6 },
  ],
  [
    { step: 0, length: 5, velocity: 0.78 },
    { step: 6, length: 2, velocity: 0.4, top: true },
    { step: 11, length: 5, velocity: 0.55 },
  ],
  [
    { step: 2, length: 7, velocity: 0.7 },
    { step: 10, length: 6, velocity: 0.5, top: true },
  ],
  [{ step: 0, length: 15, velocity: 0.75 }],
];
export const SOFT_STRUMS: Array<Array<Strum>> = [
  [{ step: 0, length: 15, velocity: 0.62 }],
  [
    { step: 0, length: 9, velocity: 0.62 },
    { step: 11, length: 4, velocity: 0.32, top: true },
  ],
  [{ step: 2, length: 13, velocity: 0.56 }],
  [
    { step: 0, length: 7, velocity: 0.6 },
    { step: 8, length: 8, velocity: 0.4, top: true },
  ],
];
export const DROP_STRUM: Array<Strum> = [{ step: 0, length: 15, velocity: 0.9, roll: 0.02 }];
export const CODA_STRUM: Array<Strum> = [{ step: 0, length: 15, velocity: 0.5, roll: 0.06 }];

export interface BassNote {
  step: number;
  /** The chord's bass note, its fifth or octave, or a step toward the next chord. */
  kind: 'root' | 'fifth' | 'octave' | 'approach';
  length: number;
  velocity: number;
}

export const LONG_BASS: Array<BassNote> = [
  { step: 0, kind: 'root', length: 11, velocity: 0.9 },
  { step: 14, kind: 'approach', length: 2, velocity: 0.5 },
];
const EASY_BASS: Array<BassNote> = [
  { step: 0, kind: 'root', length: 6, velocity: 0.9 },
  { step: 7, kind: 'root', length: 2, velocity: 0.45 },
  { step: 10, kind: 'fifth', length: 4, velocity: 0.65 },
];
export const BASS_LINES: Array<Array<BassNote>> = [
  EASY_BASS,
  [
    { step: 0, kind: 'root', length: 8, velocity: 0.9 },
    { step: 10, kind: 'octave', length: 3, velocity: 0.55 },
    { step: 14, kind: 'approach', length: 2, velocity: 0.55 },
  ],
  [
    { step: 0, kind: 'root', length: 5, velocity: 0.9 },
    { step: 6, kind: 'root', length: 3, velocity: 0.55 },
    { step: 11, kind: 'fifth', length: 3, velocity: 0.6 },
    { step: 15, kind: 'approach', length: 1, velocity: 0.5 },
  ],
  LONG_BASS,
];
export const SOFT_BASS_LINES: Array<Array<BassNote>> = [EASY_BASS, LONG_BASS];
export const QUIET_BASS: Array<BassNote> = [{ step: 0, kind: 'root', length: 12, velocity: 0.75 }];
export const CODA_BASS: Array<BassNote> = [{ step: 0, kind: 'root', length: 14, velocity: 0.55 }];

interface KickNote {
  step: number;
  velocity: number;
}

export type KickPattern = Array<KickNote>;

export const PLAIN_KICKS: KickPattern = [
  { step: 0, velocity: 1 },
  { step: 10, velocity: 0.75 },
];
export const DROP_KICKS: KickPattern = [
  { step: 0, velocity: 1 },
  { step: 7, velocity: 0.45 },
  { step: 10, velocity: 0.8 },
];
export const KICKS: Array<KickPattern> = [
  PLAIN_KICKS,
  DROP_KICKS,
  [
    { step: 0, velocity: 1 },
    { step: 3, velocity: 0.4 },
    { step: 10, velocity: 0.75 },
  ],
  [
    { step: 0, velocity: 1 },
    { step: 6, velocity: 0.55 },
    { step: 11, velocity: 0.6 },
  ],
];
