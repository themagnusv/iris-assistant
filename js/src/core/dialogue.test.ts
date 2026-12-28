import { expect, it } from 'vitest';
import { arrange, attach, type Box, placeDialogue, type Setting, type Stage } from './dialogue';

const viewport = { width: 1600, height: 900 };
const size = 88;

const clear = (box: Box, area: Box) =>
  box.left + box.width <= area.left ||
  area.left + area.width <= box.left ||
  box.top + box.height <= area.top ||
  area.top + area.height <= box.top;

function expectClearOf(stage: Stage & { target: Box }) {
  const { bubble, bar } = placeDialogue(stage);
  const iris = { left: stage.x - size / 2, top: stage.y - size / 2, width: size, height: size };
  for (const box of [bubble, bar]) {
    expect(clear(box, stage.target)).toBe(true);
    expect(clear(box, iris)).toBe(true);
    expect(box.left).toBeGreaterThanOrEqual(8);
    expect(box.top).toBeGreaterThanOrEqual(8);
    expect(box.left + box.width).toBeLessThanOrEqual(viewport.width - 8);
    expect(box.top + box.height).toBeLessThanOrEqual(viewport.height - 8);
  }
}

it('keeps the bubble and the question bar off a button she points at near the right edge', () => {
  expectClearOf({
    x: 1375,
    y: 95,
    size,
    viewport,
    bubble: { width: 320, height: 102 },
    bar: { width: 320, height: 42 },
    target: { left: 1209, top: 75, width: 102, height: 32 },
  });
  expectClearOf({
    x: 1516,
    y: 241,
    size,
    viewport,
    bubble: { width: 307, height: 79 },
    bar: { width: 320, height: 42 },
    target: { left: 1370, top: 228, width: 87, height: 32 },
  });
});

it('keeps them off an open menu she points at', () => {
  expectClearOf({
    x: 1368,
    y: 241,
    size,
    viewport,
    bubble: { width: 320, height: 102 },
    bar: { width: 320, height: 42 },
    target: { left: 1004, top: 120, width: 300, height: 242 },
  });
});

it('still talks from beside her, away from the screen centre, when nothing is in focus', () => {
  const { bubble, bar } = placeDialogue({
    x: 1537,
    y: 838,
    size,
    viewport,
    bubble: { width: 189, height: 41 },
    bar: { width: 320, height: 42 },
  });
  expect(bar).toEqual({ left: 1537 - 44 - 10 - 320, top: 840, width: 320, height: 42 });
  expect(bubble).toEqual({
    left: 1537 - 44 - 10 - 189,
    top: 840 - 41 - 10,
    width: 189,
    height: 41,
  });
});

const dialogue = { bubble: { width: 320, height: 102 }, bar: { width: 320, height: 42 } };

function expectArranged(target: Box) {
  const setting: Setting = { size, viewport, target, ...dialogue };
  const arrangement = arrange(setting);
  expect(arrangement).not.toBeNull();
  if (!arrangement) throw new Error('no place');
  const { x, y } = arrangement;
  const { bubble, bar } = attach(arrangement, { x, y, ...setting });
  const iris = { left: x - size / 2, top: y - size / 2, width: size, height: size };
  for (const box of [iris, bubble, bar]) {
    expect(clear(box, target)).toBe(true);
    expect(box.left).toBeGreaterThanOrEqual(8);
    expect(box.top).toBeGreaterThanOrEqual(8);
    expect(box.left + box.width).toBeLessThanOrEqual(viewport.width - 8);
    expect(box.top + box.height).toBeLessThanOrEqual(viewport.height - 8);
  }
  for (const box of [bubble, bar]) expect(clear(box, iris)).toBe(true);
  return { arrangement, bubble, bar };
}

it('sits right of the target with her chat on her right when it fits there', () => {
  const { arrangement, bubble } = expectArranged({ left: 330, top: 332, width: 16, height: 16 });
  expect(arrangement.toLeft).toBe(false);
  expect(arrangement.x - size / 2).toBeGreaterThan(330 + 16);
  expect(bubble.left).toBeGreaterThan(arrangement.x);
});

it('moves left of the target, chat on her left, when the right side does not fit', () => {
  for (const target of [
    { left: 1209, top: 75, width: 102, height: 32 },
    { left: 1004, top: 120, width: 300, height: 242 },
  ]) {
    const { arrangement, bubble } = expectArranged(target);
    expect(arrangement.toLeft).toBe(true);
    expect(arrangement.x + size / 2).toBeLessThan(target.left);
    expect(bubble.left + bubble.width).toBeLessThan(arrangement.x);
  }
});

it('finds a place above or below a target in a corner', () => {
  expectArranged({ left: 1415, top: 862, width: 24, height: 20 });
  expectArranged({ left: 12, top: 12, width: 1576, height: 40 });
});

it('keeps her place while it still fits, so she does not jump while talking', () => {
  const target = { left: 330, top: 332, width: 16, height: 16 };
  const previous = { x: 600, y: 500, toLeft: false, down: true };
  expect(arrange({ size, viewport, target, ...dialogue }, previous)).toBe(previous);
});
