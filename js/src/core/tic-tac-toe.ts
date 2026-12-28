export type Mark = 'x' | 'o';
export type Board = (Mark | null)[];

export const SKILL = 0.75;

const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export const empty = (): Board => Array<Mark | null>(9).fill(null);
export const other = (mark: Mark): Mark => (mark === 'x' ? 'o' : 'x');
const free = (board: Board) => board.flatMap((mark, cell) => (mark ? [] : [cell]));

export function winner(board: Board) {
  for (const line of LINES) {
    const mark = board[line[0]!];
    if (mark && line.every((cell) => board[cell] === mark)) return { mark, line };
  }
  return null;
}

export const over = (board: Board) => !!winner(board) || free(board).length === 0;

export function threats(board: Board, mark: Mark) {
  return free(board).filter((cell) => winner(place(board, cell, mark))?.mark === mark);
}

export function place(board: Board, cell: number, mark: Mark) {
  const next = [...board];
  next[cell] = mark;
  return next;
}

function score(board: Board, me: Mark, turn: Mark, depth: number): number {
  const won = winner(board);
  if (won) return won.mark === me ? 10 - depth : depth - 10;
  const cells = free(board);
  if (!cells.length) return 0;
  const scores = cells.map((cell) => score(place(board, cell, turn), me, other(turn), depth + 1));
  return turn === me ? Math.max(...scores) : Math.min(...scores);
}

export function bestMove(board: Board, me: Mark) {
  const cells = free(board);
  const scores = cells.map((cell) => score(place(board, cell, me), me, other(me), 1));
  const best = Math.max(...scores);
  return cells[scores.indexOf(best)]!;
}

export function irisMove(board: Board, me: Mark, random = Math.random) {
  const cells = free(board);
  if (random() < SKILL) return bestMove(board, me);
  return cells[Math.floor(random() * cells.length)]!;
}
