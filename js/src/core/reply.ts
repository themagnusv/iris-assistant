import type { Mood } from './expressions';
import type { Action, Event, Target } from './types';

export interface Step {
  highlight: Target | null;
  mood: Mood;
  text: string;
}

export class Reply {
  steps: Step[] = [];
  action: Action | null = null;
  ended = false;
  private waiting = new Set<() => void>();

  constructor(private onChange: () => void = () => {}) {}

  apply(event: Event) {
    if (event.kind === 'action') this.action = event.action;
    else if (event.kind === 'step')
      this.steps[event.index] = {
        highlight: event.highlight ?? null,
        mood: event.mood ?? 'neutral',
        text: '',
      };
    else {
      const step = this.steps[event.index];
      if (step) step.text += event.text;
    }
    this.changed();
  }

  end() {
    this.ended = true;
    this.changed();
  }

  written(index: number) {
    return this.ended || index < this.steps.length - 1;
  }

  get text() {
    return this.steps
      .map((step) => step.text)
      .join(' ')
      .trim();
  }

  async until(condition: () => boolean) {
    while (!condition()) await new Promise<void>((resolve) => this.waiting.add(resolve));
  }

  private changed() {
    const waiting = [...this.waiting];
    this.waiting.clear();
    waiting.forEach((resolve) => resolve());
    this.onChange();
  }
}

export async function readLines<T>(stream: ReadableStream<Uint8Array>, apply: (event: T) => void) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) if (line.trim()) apply(JSON.parse(line));
  }
}

export async function readReply(stream: ReadableStream<Uint8Array>, reply: Reply) {
  await readLines<Event>(stream, (event) => reply.apply(event));
  reply.end();
}
