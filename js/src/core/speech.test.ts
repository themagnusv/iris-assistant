import { expect, it } from 'vitest';
import { punctuate, syllable } from './speech';

it('opens the mouth widest on vowels and closes it between words', () => {
  expect(syllable('а', 0)).toBeGreaterThan(syllable('р', 0));
  expect(syllable('ї', 0)).toBeGreaterThan(syllable('7', 0));
  expect(syllable(' ')).toBe(0);
  expect(syllable(',')).toBe(0);
});

it('tilts at questions and matches exclamations to her energy', () => {
  expect(punctuate('?', 1)).toBe('tilt');
  expect(punctuate('!', 1.4)).toBe('bounce');
  expect(punctuate('!', 0.6)).toBeNull();
  expect(punctuate('!', 1, 0.2)).toBe('perk');
  expect(punctuate('.', 1, 0.1)).toBe('nod');
  expect(punctuate('.', 1, 0.9)).toBeNull();
  expect(punctuate('a', 1)).toBeNull();
});
