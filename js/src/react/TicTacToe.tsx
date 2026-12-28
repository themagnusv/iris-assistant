import { useEffect, useRef, useState } from 'react';
import { pause } from '../core/pause';
import { pick, type Host } from './host';
import {
  empty,
  irisMove,
  other,
  over,
  place,
  threats,
  winner,
  type Board,
  type Mark,
} from '../core/tic-tac-toe';

const THINK_MS = 700;
const CHEER_MS = 2500;
const SULK_MS = 1200;
const GLYPHS: Record<Mark, string> = { x: '✕', o: '◯' };

export function TicTacToe({ host }: { host: Host }) {
  const lines = host.strings.ticTacToe;
  const [board, setBoard] = useState<Board>(empty);
  const [first, setFirst] = useState<Mark>('x');
  const [thinking, setThinking] = useState(false);
  const [score, setScore] = useState({ userWins: 0, irisWins: 0 });
  const grid = useRef<HTMLDivElement>(null);
  const live = useRef(true);
  const won = winner(board);
  const done = over(board);

  useEffect(() => {
    live.current = true;
    const motion = host.motion;
    return () => {
      live.current = false;
      motion()?.watch(null);
    };
  }, [host]);

  async function answer(current: Board, event: 'start' | 'turn', last: number | null) {
    setThinking(true);
    host.motion()?.watch(grid.current);
    const started = performance.now();
    const reply = await host.turn({
      game: 'tic-tac-toe',
      event,
      board: current,
      last,
      win: threats(current, 'o'),
      block: threats(current, 'x'),
      ...score,
    });
    await pause(Math.max(0, started + THINK_MS - performance.now()));
    if (!live.current) return;
    const chosen = reply?.cell;
    const cell = chosen != null && !current[chosen] ? chosen : irisMove(current, 'o');
    const next = place(current, cell, 'o');
    setBoard(next);
    setThinking(false);
    host.motion()?.watch(null);
    if (winner(next)) {
      setScore((tally) => ({ ...tally, irisWins: tally.irisWins + 1 }));
      host.react('excited', CHEER_MS);
      host.say(reply?.say || pick(lines.irisWon));
    } else {
      host.react(reply?.mood ?? 'neutral', CHEER_MS);
      host.say(reply?.say || pick(over(next) ? lines.draw : lines.moved));
    }
  }

  async function concede(next: Board) {
    const userWon = !!winner(next);
    const tally = userWon ? { ...score, userWins: score.userWins + 1 } : score;
    setScore(tally);
    host.react(userWon ? 'sad' : 'curious', SULK_MS);
    const reply = await host.turn({
      game: 'tic-tac-toe',
      event: userWon ? 'user-won' : 'draw',
      board: next,
      ...tally,
    });
    if (!live.current) return;
    host.react(userWon ? 'love' : (reply?.mood ?? 'curious'), CHEER_MS);
    host.say(reply?.say || pick(userWon ? lines.userWon : lines.draw));
  }

  function move(cell: number) {
    const next = place(board, cell, 'x');
    setBoard(next);
    if (over(next)) return void concede(next);
    if (threats(board, 'o').includes(cell)) host.react('surprised', SULK_MS);
    else host.react('thinking');
    void answer(next, 'turn', cell);
  }

  function again() {
    const starts = other(first);
    setFirst(starts);
    setBoard(empty());
    host.react('happy', SULK_MS);
    if (starts === 'o') void answer(empty(), 'start', null);
    else host.say(pick(lines.yourTurn));
  }

  return (
    <div className="iris-game">
      <div ref={grid} className="iris-board">
        {board.map((mark, cell) => (
          <button
            key={cell}
            type="button"
            className={won?.line.includes(cell) ? `won ${mark}` : (mark ?? undefined)}
            disabled={!!mark || thinking || done}
            aria-label={mark ? GLYPHS[mark] : lines.cell(cell + 1)}
            onClick={() => move(cell)}
          >
            {mark && GLYPHS[mark]}
          </button>
        ))}
      </div>
      <div className="iris-game-bar">
        <span>{lines.score(score.userWins, score.irisWins, host.name)}</span>
        <button type="button" className="iris-secondary" disabled={!done} onClick={again}>
          {lines.again}
        </button>
        <button
          type="button"
          className="iris-secondary"
          onClick={() => host.end({ game: 'tic-tac-toe', event: 'end', board, ...score })}
        >
          {lines.enough}
        </button>
      </div>
    </div>
  );
}
