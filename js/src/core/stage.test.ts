import { expect, it, vi } from 'vitest';
import { onPerform, perform } from './stage';

it('reaches the Iris on screen and nobody once she leaves', () => {
  const first = vi.fn();
  const second = vi.fn();
  const leaveFirst = onPerform(first);
  const leaveSecond = onPerform(second);
  leaveFirst();
  perform({ steps: [], action: null });
  leaveSecond();
  perform({ steps: [], action: 'sleep' });
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledTimes(1);
});
