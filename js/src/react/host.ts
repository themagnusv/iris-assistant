import type { Mood } from '../core/expressions';
import type { IrisMotion } from '../core/motion';
import type { GameReply, GameTurn } from '../core/types';
import type { Strings } from './strings';

export interface Host {
  name: string;
  strings: Strings;
  say: (line: string) => void;
  react: (mood: Mood, milliseconds?: number) => void;
  motion: () => IrisMotion | null;
  turn: (turn: GameTurn) => Promise<GameReply | null>;
  end: (turn: GameTurn) => void;
}

export const pick = (lines: readonly string[]) => lines[Math.floor(Math.random() * lines.length)]!;
