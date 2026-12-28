export const GAP = 10;
export const EDGE = 8;
export const SPOTLIGHT_PADDING = 6;

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface Size {
  width: number;
  height: number;
}

export interface Dialogue {
  bubble: Box;
  bar: Box;
}

export interface Stage {
  x: number;
  y: number;
  size: number;
  bubble: Size;
  bar: Size;
  viewport: Size;
  target?: Box;
}

export type Setting = Omit<Stage, 'x' | 'y' | 'target'> & { target: Box };

export interface Arrangement {
  x: number;
  y: number;
  toLeft: boolean;
  down: boolean;
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

const overlaps = (box: Box, area: Box) =>
  box.left < area.left + area.width &&
  box.left + box.width > area.left &&
  box.top < area.top + area.height &&
  box.top + box.height > area.top;

const onScreen = (box: Box, viewport: Size) =>
  box.left >= EDGE &&
  box.top >= EDGE &&
  box.left + box.width <= viewport.width - EDGE &&
  box.top + box.height <= viewport.height - EDGE;

const lit = (target: Box): Box => ({
  left: target.left - SPOTLIGHT_PADDING,
  top: target.top - SPOTLIGHT_PADDING,
  width: target.width + SPOTLIGHT_PADDING * 2,
  height: target.height + SPOTLIGHT_PADDING * 2,
});

function side(
  x: number,
  y: number,
  size: number,
  bubble: Size,
  bar: Size,
  toLeft: boolean,
  down: boolean,
): Dialogue {
  const half = size / 2;
  const bubbleTop = down ? y - half : y + half - bar.height - GAP - bubble.height;
  const barTop = bubbleTop + bubble.height + GAP;
  const place = (element: Size, top: number): Box => ({
    left: toLeft ? x - half - GAP - element.width : x + half + GAP,
    top,
    ...element,
  });
  return { bubble: place(bubble, bubbleTop), bar: place(bar, barTop) };
}

export function attach(arrangement: Arrangement, stage: Stage): Dialogue {
  const { x, y, size, bubble, bar } = stage;
  return side(x, y, size, bubble, bar, arrangement.toLeft, arrangement.down);
}

export function arrange(setting: Setting, previous?: Arrangement | null): Arrangement | null {
  const { size, bubble, bar, viewport, target } = setting;
  const half = size / 2;
  const area = lit(target);
  const fits = ({ x, y, toLeft, down }: Arrangement) => {
    const dialogue = side(x, y, size, bubble, bar, toLeft, down);
    const iris = { left: x - half, top: y - half, width: size, height: size };
    return [iris, dialogue.bubble, dialogue.bar].every(
      (box) => onScreen(box, viewport) && !overlaps(box, area),
    );
  };
  if (previous && fits(previous)) return previous;
  const reach = SPOTLIGHT_PADDING + GAP + half;
  const across = clamp(target.top + target.height / 2, half + EDGE, viewport.height - half - EDGE);
  const along = clamp(target.left + target.width / 2, half + EDGE, viewport.width - half - EDGE);
  const right = target.left + target.width + reach;
  const left = target.left - reach;
  const below = target.top + target.height + reach;
  const above = target.top - reach;
  const options: Arrangement[] = [
    { x: right, y: across, toLeft: false, down: false },
    { x: right, y: across, toLeft: false, down: true },
    { x: left, y: across, toLeft: true, down: false },
    { x: left, y: across, toLeft: true, down: true },
    { x: along, y: below, toLeft: false, down: true },
    { x: along, y: below, toLeft: true, down: true },
    { x: along, y: above, toLeft: false, down: false },
    { x: along, y: above, toLeft: true, down: false },
  ];
  return options.find(fits) ?? null;
}

function beside({ x, y, size, bubble, bar, viewport, target }: Stage): [Dialogue, Dialogue] {
  const half = size / 2;
  const awayLeft = target ? x < target.left + target.width / 2 : x > viewport.width / 2;
  const barTop = clamp(y + half - bar.height, EDGE, viewport.height - bar.height - EDGE);
  const above = barTop - bubble.height - GAP;
  const bubbleTop = above >= EDGE ? above : barTop + bar.height + GAP;
  const towards = (toLeft: boolean): Dialogue => {
    const place = (element: Size, top: number): Box => ({
      left: toLeft ? x - half - GAP - element.width : x + half + GAP,
      top,
      ...element,
    });
    return { bubble: place(bubble, bubbleTop), bar: place(bar, barTop) };
  };
  return [towards(awayLeft), towards(!awayLeft)];
}

function stacked({ x, y, size, bubble, bar, viewport, target }: Stage): Dialogue[] {
  const half = size / 2;
  const height = bubble.height + GAP + bar.height;
  const starts = [y + half + GAP, y - half - GAP - height];
  if (target)
    starts.push(
      target.top + target.height + SPOTLIGHT_PADDING + GAP,
      target.top - SPOTLIGHT_PADDING - GAP - height,
    );
  const centered = (element: Size, top: number): Box => ({
    left: clamp(x - element.width / 2, EDGE, viewport.width - element.width - EDGE),
    top,
    ...element,
  });
  return starts.map((start) => ({
    bubble: centered(bubble, start),
    bar: centered(bar, start + bubble.height + GAP),
  }));
}

export function placeDialogue(stage: Stage): Dialogue {
  const { x, y, size, viewport, target } = stage;
  const avoid: Box[] = [{ left: x - size / 2, top: y - size / 2, width: size, height: size }];
  if (target) avoid.push(lit(target));
  const sides = beside(stage);
  const options = [...sides, ...stacked(stage)];
  const visible = options.filter(
    (option) => onScreen(option.bubble, viewport) && onScreen(option.bar, viewport),
  );
  const clear = visible.find((option) =>
    avoid.every((area) => !overlaps(option.bubble, area) && !overlaps(option.bar, area)),
  );
  return clear ?? visible[0] ?? sides[0];
}
