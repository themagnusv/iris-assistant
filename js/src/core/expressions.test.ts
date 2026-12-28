import { expect, it } from 'vitest';
import { GESTURES, IDLE, pickIdle } from './expressions';

it('picks every idle behaviour by weight across the whole random range', () => {
  const picked = new Set([0, 0.25, 0.5, 0.65, 0.8, 0.95, 0.999999].map(pickIdle));
  expect(picked).toEqual(new Set(IDLE.map(([idle]) => idle)));
});

it('starts and ends every gesture at rest so nothing jumps', () => {
  for (const { pose } of Object.values(GESTURES))
    for (const progress of [0, 1])
      for (const [key, value] of Object.entries(pose(progress)))
        expect(value).toBeCloseTo(['sx', 'sy'].includes(key) ? 1 : 0, 5);
});
