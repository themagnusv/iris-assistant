import type { Mood } from './expressions';
import type { Mark } from './tic-tac-toe';

export interface Register {}

export type Target = Register extends { target: infer T extends string } ? T : string;

export type Game = 'tic-tac-toe' | 'catch-mouse';

export type Action = 'sleep' | Game;

export type Question = {
  content: string;
  images?: string[];
};

export type Event =
  | { kind: 'step'; index: number; highlight?: Target | null; mood?: Mood }
  | { kind: 'text'; index: number; text: string }
  | { kind: 'action'; action: Action };

export type ChatRequest = {
  conversation: string;
  message: Question;
  screen?: string;
};

export type GameTurn = {
  game: Game;
  event: 'start' | 'turn' | 'user-won' | 'draw' | 'caught' | 'end';
  board?: (Mark | null)[] | null;
  last?: number | null;
  win?: number[];
  block?: number[];
  catches?: number;
  userWins?: number;
  irisWins?: number;
};

export type GameRequest = GameTurn & {
  said: string[];
  conversation?: string;
};

export type GameReply = {
  cell: number | null;
  mood: Mood;
  say: string;
};

export interface Transport {
  warmUp: () => Promise<unknown>;
  chat: (request: ChatRequest, signal: AbortSignal) => Promise<ReadableStream<Uint8Array>>;
  game: (request: GameRequest) => Promise<GameReply | null>;
}
