import type { Step } from './reply';
import type { Action } from './types';

export interface Performance {
  steps: Step[];
  action: Action | null;
}

type Performer = (performance: Performance) => void;

let performer: Performer | null = null;

export function onPerform(next: Performer) {
  performer = next;
  return () => {
    if (performer === next) performer = null;
  };
}

export function perform(performance: Performance) {
  performer?.(performance);
}
