import type { Gesture } from './expressions';

const VOWELS = /[аеєиіїоуюяaeiouy]/i;
const SOUNDING = /[\p{L}\p{N}]/u;

export function syllable(char: string, random = Math.random()) {
  if (VOWELS.test(char)) return 0.7 + 0.4 * random;
  return SOUNDING.test(char) ? 0.3 : 0;
}

export function punctuate(char: string, energy: number, random = Math.random()): Gesture | null {
  if (char === '?') return 'tilt';
  if (char === '!') {
    if (energy > 1.3) return 'bounce';
    if (energy < 0.8) return null;
    return random < 0.5 ? 'perk' : 'hop';
  }
  if (char === '.' || char === '…') return random < 0.4 ? 'nod' : null;
  return null;
}
