import { expect, it } from 'vitest';
import { readReply, Reply } from './reply';

const lines = (...events: object[]) =>
  new ReadableStream<Uint8Array>({
    start(controller) {
      const text = events.map((event) => JSON.stringify(event) + '\n').join('');
      const bytes = new TextEncoder().encode(text);
      controller.enqueue(bytes.slice(0, 17));
      controller.enqueue(bytes.slice(17));
      controller.close();
    },
  });

it('rebuilds steps from events split across chunks', async () => {
  const reply = new Reply();
  await readReply(
    lines(
      { kind: 'action', action: 'sleep' },
      { kind: 'step', index: 0, highlight: 'menu', mood: 'happy' },
      { kind: 'text', index: 0, text: 'Here ' },
      { kind: 'text', index: 0, text: 'it is.' },
      { kind: 'step', index: 1, mood: 'sad' },
      { kind: 'text', index: 1, text: 'Bye.' },
    ),
    reply,
  );
  expect(reply.action).toBe('sleep');
  expect(reply.steps).toEqual([
    { highlight: 'menu', mood: 'happy', text: 'Here it is.' },
    { highlight: null, mood: 'sad', text: 'Bye.' },
  ]);
  expect(reply.text).toBe('Here it is. Bye.');
  expect(reply.ended && reply.written(0) && reply.written(1)).toBe(true);
});

it('a step is written once the next one starts', () => {
  const reply = new Reply();
  reply.apply({ kind: 'step', index: 0 });
  expect(reply.written(0)).toBe(false);
  reply.apply({ kind: 'step', index: 1 });
  expect(reply.written(0)).toBe(true);
});
