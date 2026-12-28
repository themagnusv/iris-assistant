export type Mood =
  | 'neutral'
  | 'happy'
  | 'excited'
  | 'shy'
  | 'hunting'
  | 'thinking'
  | 'surprised'
  | 'sad'
  | 'curious'
  | 'love'
  | 'drowsy'
  | 'sleepy';

export type Mouth = 'cat' | 'smile' | 'frown' | 'open';

export interface Face {
  lid: number;
  sag: number;
  slow: boolean;
  ears: number;
  tilt: number;
  eye: number;
  pupil: number;
  mouth: Mouth;
  squint: boolean;
  blush: number;
  energy: number;
  particle: { glyph: string; color: string } | null;
  gaze: { x: number; y: number } | null;
}

const face = (overrides: Partial<Face>): Face => ({
  lid: 0,
  sag: 0,
  slow: false,
  ears: 0,
  tilt: 0,
  eye: 1,
  pupil: 1,
  mouth: 'cat',
  squint: false,
  blush: 0,
  energy: 1,
  particle: null,
  gaze: null,
  ...overrides,
});

export const FACES: Record<Mood, Face> = {
  neutral: face({}),
  happy: face({ ears: 4, mouth: 'smile', squint: true, blush: 0.45, energy: 1.15 }),
  excited: face({
    ears: 9,
    eye: 1.08,
    pupil: 1.15,
    mouth: 'smile',
    blush: 0.5,
    energy: 1.4,
    particle: { glyph: '✦', color: '#e8b84a' },
  }),
  shy: face({
    lid: 0.25,
    ears: -10,
    tilt: -10,
    mouth: 'smile',
    blush: 1,
    energy: 0.7,
    gaze: { x: -0.7, y: 0.6 },
  }),
  hunting: face({ ears: 6, eye: 1.06, pupil: 1.05, mouth: 'smile', blush: 0.3, energy: 1.2 }),
  love: face({
    ears: 6,
    tilt: -8,
    mouth: 'smile',
    squint: true,
    blush: 1,
    particle: { glyph: '♥', color: '#e07a95' },
  }),
  thinking: face({ ears: 3, tilt: 12, pupil: 0.92, energy: 0.8, gaze: { x: 0.6, y: -1 } }),
  surprised: face({ ears: 8, eye: 1.12, pupil: 0.72, mouth: 'open', energy: 1.2 }),
  sad: face({
    ears: -24,
    tilt: -9,
    eye: 1.05,
    pupil: 1.2,
    mouth: 'frown',
    energy: 0.6,
    gaze: { x: -0.2, y: 0.5 },
  }),
  curious: face({ ears: 8, tilt: 10, pupil: 1.08 }),
  drowsy: face({
    lid: 0.55,
    sag: 0.15,
    slow: true,
    ears: -12,
    tilt: -7,
    particle: { glyph: 'z', color: '#9a9aa6' },
    gaze: { x: 0, y: 1 },
  }),
  sleepy: face({
    lid: 0.82,
    sag: 0.13,
    slow: true,
    ears: -12,
    tilt: -7,
    particle: { glyph: 'z', color: '#9a9aa6' },
    gaze: { x: 0, y: 1 },
  }),
};

export type Gesture =
  | 'hop'
  | 'nod'
  | 'shake'
  | 'yawn'
  | 'stretch'
  | 'bounce'
  | 'wiggle'
  | 'tilt'
  | 'perk'
  | 'droop'
  | 'flinch'
  | 'shrink'
  | 'crouch'
  | 'pounce';

export interface Pose {
  dy: number;
  headY: number;
  tilt: number;
  sx: number;
  sy: number;
  lid: number;
  mouth: number;
  ears: number;
}

export const isMood = (value: string): value is Mood => Object.hasOwn(FACES, value);

export const REST: Pose = { dy: 0, headY: 0, tilt: 0, sx: 1, sy: 1, lid: 0, mouth: 0, ears: 0 };

const arc = (progress: number) => Math.sin(Math.PI * progress);

export const GESTURES: Record<
  Gesture,
  { seconds: number; pose: (progress: number) => Partial<Pose> }
> = {
  hop: {
    seconds: 0.5,
    pose: (p) => ({ dy: -14 * arc(p), sy: 1 + 0.04 * arc(p), sx: 1 - 0.02 * arc(p) }),
  },
  nod: {
    seconds: 0.55,
    pose: (p) => ({ headY: 3.5 * Math.sin(2 * Math.PI * p) * (1 - p), tilt: 3 * arc(p) }),
  },
  shake: {
    seconds: 0.7,
    pose: (p) => ({ tilt: 12 * Math.sin(4 * Math.PI * p) * (1 - p) }),
  },
  yawn: {
    seconds: 1.6,
    pose: (p) => ({
      mouth: 1.7 * arc(p),
      lid: 0.85 * arc(p),
      ears: -10 * arc(p),
      sy: 1 + 0.03 * arc(p),
      headY: -2 * arc(p),
    }),
  },
  stretch: {
    seconds: 0.9,
    pose: (p) => ({ sy: 1 + 0.07 * arc(p), sx: 1 - 0.035 * arc(p), ears: 8 * arc(p) }),
  },
  bounce: {
    seconds: 0.7,
    pose: (p) => ({ dy: -10 * Math.abs(Math.sin(2 * Math.PI * p)), ears: 6 * arc(p) }),
  },
  wiggle: {
    seconds: 0.7,
    pose: (p) => ({ tilt: 9 * Math.sin(6 * Math.PI * p) * (1 - p), sx: 1 + 0.02 * arc(p) }),
  },
  tilt: {
    seconds: 0.9,
    pose: (p) => ({ tilt: 13 * arc(p), ears: 6 * arc(p), headY: -1.5 * arc(p) }),
  },
  perk: {
    seconds: 0.5,
    pose: (p) => ({ ears: 12 * arc(p), headY: -2.5 * arc(p), sy: 1 + 0.02 * arc(p) }),
  },
  droop: {
    seconds: 1.3,
    pose: (p) => ({ headY: 5 * arc(p), ears: -16 * arc(p), sy: 1 - 0.03 * arc(p) }),
  },
  flinch: {
    seconds: 0.5,
    pose: (p) => ({ dy: -8 * arc(p), sx: 1 - 0.05 * arc(p), sy: 1 + 0.06 * arc(p) }),
  },
  shrink: {
    seconds: 1.1,
    pose: (p) => ({
      sx: 1 + 0.03 * arc(p),
      sy: 1 - 0.05 * arc(p),
      headY: 3 * arc(p),
      tilt: -6 * arc(p),
    }),
  },
  crouch: {
    seconds: 0.55,
    pose: (p) => {
      const low = Math.min(p * 4, (1 - p) * 10, 1);
      return {
        dy: 6 * low,
        sx: 1 + 0.07 * low,
        sy: 1 - 0.1 * low,
        ears: -10 * low,
        tilt: 5 * Math.sin(12 * Math.PI * p) * low,
      };
    },
  },
  pounce: {
    seconds: 0.6,
    pose: (p) => ({
      dy: -18 * arc(p),
      sx: 1 - 0.05 * arc(p),
      sy: 1 + 0.08 * arc(p),
      ears: 10 * arc(p),
    }),
  },
};

export const ENTRANCES: Partial<Record<Mood, Gesture>> = {
  happy: 'hop',
  excited: 'bounce',
  love: 'wiggle',
  shy: 'shrink',
  curious: 'perk',
  thinking: 'tilt',
  surprised: 'flinch',
  sad: 'droop',
};

export type Idle = 'look' | 'blink' | 'hop' | 'yawn';

export const IDLE: [Idle, number][] = [
  ['look', 50],
  ['blink', 25],
  ['hop', 10],
  ['yawn', 15],
];

export function pickIdle(random = Math.random()) {
  const total = IDLE.reduce((sum, [, weight]) => sum + weight, 0);
  let left = random * total;
  for (const [idle, weight] of IDLE) {
    left -= weight;
    if (left < 0) return idle;
  }
  return IDLE[0]![0];
}
