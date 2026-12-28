import { expect, it } from 'vitest';
import { bestMove, empty, irisMove, over, place, threats, winner, type Board } from './tic-tac-toe';

const board = (cells: string): Board =>
  [...cells].map((cell) => (cell === 'x' || cell === 'o' ? cell : null));

it('finds the winning line and a full board', () => {
  expect(winner(board('xxxoo....'))).toEqual({ mark: 'x', line: [0, 1, 2] });
  expect(winner(board('o...o...o'))?.mark).toBe('o');
  expect(winner(board('xo.......'))).toBeNull();
  expect(over(board('xoxxoooxx'))).toBe(true);
  expect(over(empty())).toBe(false);
});

it('wins when it can and blocks the other side otherwise', () => {
  expect(bestMove(board('oo.xx....'), 'o')).toBe(2);
  expect(bestMove(board('xx..o....'), 'o')).toBe(2);
  expect(threats(board('xx..o....'), 'x')).toEqual([2]);
  expect(threats(board('xx.x.....'), 'x')).toEqual([2, 6]);
  expect(threats(board('x...o....'), 'x')).toEqual([]);
});

it('plays a random free cell when she lets the user have a chance', () => {
  const rolls = [0.99, 0.99];
  expect(irisMove(board('xx..o....'), 'o', () => rolls.shift()!)).toBe(8);
  expect(place(empty(), 4, 'x')[4]).toBe('x');
});
