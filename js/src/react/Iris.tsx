import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Mood } from '../core/expressions';
import { imageFiles, screenshot } from '../core/images';
import { IrisMotion, type Part, type Parts } from '../core/motion';
import { pause } from '../core/pause';
import { findTarget, openMenu, screenDescription } from '../core/registry';
import { readReply, Reply, type Step } from '../core/reply';
import { onPerform, type Performance } from '../core/stage';
import type { Game, GameTurn, Target, Transport } from '../core/types';
import { CatchMouse } from './CatchMouse';
import { pick, type Host } from './host';
import { ICONS, type Icons } from './icons';
import { IrisFace } from './IrisFace';
import { en, type Strings } from './strings';
import { TicTacToe } from './TicTacToe';

const TYPE_MS = 34;
const WAKE_MS = 600;
const LAND_MS = 150;
const RECENT_LINES = 5;
const READ_BASE_MS = 1200;
const READ_MS_PER_WORD = 350;
const LOOK_MS = 1000;
const FIND_MS = 2500;

const readingTime = (step: Step) =>
  READ_BASE_MS +
  step.text.trim().split(/\s+/).length * READ_MS_PER_WORD +
  (step.highlight ? LOOK_MS : 0);

type Turn = 'next' | 'back';

export interface IrisProps {
  transport: Transport;
  name?: string;
  strings?: Strings;
  size?: number;
  go?: (target: Target) => Promise<boolean | void> | boolean | void;
  menuOf?: (target: Target) => Target | undefined;
  failure?: ReactNode;
  icons?: Partial<Icons>;
  conversation?: string;
  onReply?: (reply: Reply) => void;
  onOpen?: () => void;
  onClose?: () => void;
}

export function Iris({
  transport,
  name = 'Iris',
  strings = en,
  size = 88,
  go,
  menuOf,
  failure,
  icons,
  conversation,
  onReply,
  onOpen,
  onClose,
}: IrisProps) {
  const icon = { ...ICONS, ...icons };
  const link = useRef(transport);
  link.current = transport;
  const home = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLButtonElement>(null);
  const shadow = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLFormElement>(null);
  const spotlight = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const parts = useRef<Parts>(new Map());
  const motion = useRef<IrisMotion | null>(null);
  const [own] = useState(() => crypto.randomUUID());
  const talk = useRef({ conversation: conversation ?? own, onReply, onOpen, onClose });
  talk.current = { conversation: conversation ?? own, onReply, onOpen, onClose };
  const request = useRef<AbortController | null>(null);
  const generation = useRef(0);
  const holding = useRef(false);
  const gameLines = useRef<string[]>([]);
  const turn = useRef<Turn | null>(null);
  const menu = useRef<Target | null>(null);
  const [awake, setAwake] = useState(false);
  const [dozed, setDozed] = useState(false);
  const [game, setGame] = useState<Game | null>(null);
  const talking = awake && !dozed;
  const chatting = talking && game !== 'catch-mouse';
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState('');
  const [failed, setFailed] = useState(false);
  const [progress, setProgress] = useState<{ index: number; total: number | null } | null>(null);
  const [question, setQuestion] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [host] = useState<Host>(() => ({
    name,
    strings,
    say,
    react: mood,
    motion: () => motion.current,
    turn: gameTurn,
    end: endGame,
  }));

  const register = useCallback(
    (part: Part) => (element: SVGElement | null) => {
      if (element) parts.current.set(part, element);
      else parts.current.delete(part);
    },
    [],
  );

  const opened = useRef(false);
  useEffect(() => {
    if (awake === opened.current) return;
    opened.current = awake;
    if (awake) {
      link.current.open?.().catch(() => undefined);
      talk.current.onOpen?.();
    } else talk.current.onClose?.();
  }, [awake]);

  useEffect(() => {
    if (
      !root.current ||
      !shadow.current ||
      !bubble.current ||
      !bar.current ||
      !spotlight.current ||
      !home.current
    )
      return;
    const character = new IrisMotion(
      {
        root: root.current,
        shadow: shadow.current,
        bubble: bubble.current,
        bar: bar.current,
        spotlight: spotlight.current,
        home: home.current,
      },
      parts.current,
      size,
    );
    motion.current = character;
    character.onDoze = () => setDozed(true);
    const stop = character.start();
    return () => {
      stop();
      request.current?.abort();
      motion.current = null;
    };
  }, [size]);

  useEffect(() => {
    const page = document.documentElement.style;
    page.setProperty('--iris-clearance', awake ? `${size + 24}px` : '0px');
    return () => {
      page.removeProperty('--iris-clearance');
    };
  }, [awake, size]);

  useEffect(() => {
    if (chatting) input.current?.focus();
    else input.current?.blur();
  }, [chatting]);

  useEffect(() => {
    if (bubble.current) bubble.current.scrollTop = bubble.current.scrollHeight;
  }, [text]);

  function mood(next: Mood, milliseconds?: number) {
    if (milliseconds) motion.current?.react(next, milliseconds);
    else motion.current?.setMood(next);
  }

  function speaking(value: boolean) {
    if (motion.current) motion.current.speaking = value;
  }

  async function tell(line: () => string, written: () => boolean, alive: () => boolean) {
    let shown = 0;
    speaking(true);
    while (alive()) {
      const said = line();
      if (shown < said.length) {
        shown++;
        setText(said.slice(0, shown));
        motion.current?.speak(said[shown - 1]!);
      } else if (written()) break;
      await pause(TYPE_MS);
    }
    if (alive()) speaking(false);
  }

  function say(line: string) {
    const mine = ++generation.current;
    setProgress(null);
    void tell(
      () => line,
      () => true,
      () => generation.current === mine,
    );
  }

  function wake() {
    setAwake(true);
    setDozed(false);
    motion.current?.wake();
    const mine = generation.current;
    window.setTimeout(() => {
      if (generation.current !== mine) return;
      mood('happy', 1500);
      say(strings.greeting(name));
    }, WAKE_MS);
  }

  async function gameTurn(turn: GameTurn) {
    try {
      const reply = await link.current.game({
        ...turn,
        said: gameLines.current.slice(-RECENT_LINES),
        conversation: talk.current.conversation,
      });
      if (reply?.say) gameLines.current.push(reply.say);
      return reply;
    } catch {
      return null;
    }
  }

  async function endGame(turn: GameTurn) {
    setGame(null);
    mood('love', 2500);
    const mine = ++generation.current;
    const reply = await gameTurn(turn);
    if (generation.current !== mine) return;
    if (reply) mood(reply.mood, 2500);
    say(reply?.say || pick(strings.thanks));
  }

  function cuddle() {
    motion.current?.play('hop');
    setDozed(false);
    input.current?.focus();
  }

  function hover() {
    motion.current?.pet(true);
    if (awake) setDozed(false);
  }

  function sleep() {
    generation.current++;
    closeMenu();
    request.current?.abort();
    speaking(false);
    setGame(null);
    setAwake(false);
    setBusy(false);
    setText('');
    setFailed(false);
    setProgress(null);
    setImages([]);
    motion.current?.sleep();
  }

  function closeMenu() {
    if (menu.current) openMenu(menu.current, false);
    menu.current = null;
  }

  async function locate(target: Target, alive: () => boolean) {
    const deadline = performance.now() + FIND_MS;
    let element = findTarget(target);
    while (!element && alive() && performance.now() < deadline) {
      await pause(100);
      element = findTarget(target);
    }
    return element;
  }

  async function present(step: Step, alive: () => boolean) {
    const target = step.highlight;
    const within = target ? menuOf?.(target) : undefined;
    if (menu.current && menu.current !== within) closeMenu();
    if (!target || (await go?.(target)) === false) {
      motion.current?.point(null);
      return;
    }
    if (within && menu.current !== within && (await locate(within, alive))) {
      openMenu(within, true);
      menu.current = within;
    }
    const element = await locate(target, alive);
    if (!alive()) return;
    element?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    motion.current?.point(element);
  }

  async function land(alive: () => boolean) {
    while (alive() && !motion.current?.arrived()) await pause(50);
    await pause(LAND_MS);
  }

  async function play(reply: Reply, show: (index: number) => void, alive: () => boolean) {
    let index = 0;
    while (alive()) {
      await reply.until(() => index < reply.steps.length || reply.ended);
      const step = reply.steps[index];
      if (!step || !alive()) return;
      turn.current = null;
      const current = () => alive() && !turn.current;
      mood(step.mood);
      show(index);
      await present(step, current);
      await land(current);
      const started = performance.now();
      await tell(
        () => step.text,
        () => reply.written(index),
        current,
      );
      if (alive()) speaking(false);
      const due = Math.max(started + readingTime(step), performance.now() + READ_BASE_MS);
      while (current() && (performance.now() < due || holding.current)) await pause(100);
      index = turn.current === 'back' ? Math.max(0, index - 1) : index + 1;
    }
  }

  async function attach(files: Blob[]) {
    if (!files.length) return;
    try {
      const read = await Promise.all(files.map(screenshot));
      setImages((current) => [...current, ...read]);
      input.current?.focus();
    } catch {
      mood('sad', 2500);
      say(strings.unreadableImage);
    }
  }

  function begin() {
    request.current?.abort();
    const mine = ++generation.current;
    speaking(false);
    setGame(null);
    setFailed(false);
    setProgress(null);
    closeMenu();
    motion.current?.point(null);
    return () => generation.current === mine;
  }

  function staged(alive: () => boolean) {
    let shown = -1;
    const render = () => {
      if (!alive() || shown < 0) return;
      setProgress(
        reply.steps.length > 1 || !reply.ended
          ? { index: shown, total: reply.ended ? reply.steps.length : null }
          : null,
      );
    };
    const reply = new Reply(render);
    const show = (index: number) => {
      shown = index;
      render();
    };
    return { reply, playing: () => play(reply, show, alive) };
  }

  async function conclude(reply: Reply, playing: Promise<void>, alive: () => boolean) {
    await playing;
    if (!alive()) return;
    setProgress(null);
    closeMenu();
    motion.current?.point(null);
    if (reply.action === 'sleep') return sleep();
    mood('neutral');
    motion.current?.play('nod');
    if (!reply.action) return;
    gameLines.current = [];
    setGame(reply.action);
  }

  async function ask(asked: string, shots: string[]) {
    const alive = begin();
    setBusy(true);
    setText('…');
    mood('thinking');
    const { reply, playing } = staged(alive);
    const controller = new AbortController();
    request.current = controller;
    try {
      const stream = await link.current.chat(
        {
          conversation: talk.current.conversation,
          message: { content: asked, images: shots },
          screen: screenDescription(),
        },
        controller.signal,
      );
      const played = playing();
      await readReply(stream, reply);
      if (!reply.text) throw new Error(strings.noAnswer(name));
      talk.current.onReply?.(reply);
      setBusy(false);
      await conclude(reply, played, alive);
    } catch (error) {
      reply.end();
      if (!alive()) return;
      closeMenu();
      motion.current?.point(null);
      setProgress(null);
      setText(error instanceof Error ? error.message : strings.unavailable(name));
      setFailed(true);
      mood('sad', 2500);
      motion.current?.play('shake');
    } finally {
      if (alive()) {
        speaking(false);
        setBusy(false);
      }
    }
  }

  async function act({ steps, action }: Performance) {
    const alive = begin();
    setBusy(false);
    if (!awake) {
      setAwake(true);
      motion.current?.wake();
      await pause(WAKE_MS);
    }
    setDozed(false);
    if (!alive()) return;
    const { reply, playing } = staged(alive);
    reply.steps = steps.map((step) => ({ ...step }));
    reply.action = action;
    reply.end();
    await conclude(reply, playing(), alive);
  }

  useEffect(() => onPerform((performance) => void act(performance)));

  function submit(event: FormEvent) {
    event.preventDefault();
    const asked = question.trim();
    if ((!asked && !images.length) || busy) return;
    setQuestion('');
    setImages([]);
    void ask(asked, images);
  }

  return (
    <>
      <div ref={home} className="iris-home" aria-hidden="true">
        <span className="iris-pillow" />
      </div>
      {createPortal(
        <>
          <div ref={spotlight} className="iris-spotlight" aria-hidden="true" />
          <div ref={shadow} className="iris-shadow" aria-hidden="true" />
          <div
            ref={bubble}
            className={`iris-bubble${talking && text ? ' shown' : ''}${game === 'tic-tac-toe' ? ' playing' : ''}`}
            onPointerEnter={() => (holding.current = true)}
            onPointerLeave={() => (holding.current = false)}
          >
            {progress && (
              <div className="iris-progress">
                <button
                  type="button"
                  className="iris-step"
                  aria-label={strings.previousStep}
                  disabled={progress.index === 0}
                  onClick={() => (turn.current = 'back')}
                >
                  {icon.back}
                </button>
                {progress.index + 1}/{progress.total ?? '…'}
                <button
                  type="button"
                  className="iris-step"
                  aria-label={strings.nextStep}
                  onClick={() => (turn.current = 'next')}
                >
                  {icon.forward}
                </button>
              </div>
            )}
            <p role="status" aria-live="polite">
              {text}
            </p>
            {failed && failure}
            {game === 'tic-tac-toe' && <TicTacToe host={host} />}
          </div>
          {game === 'catch-mouse' && <CatchMouse host={host} />}
          <form
            ref={bar}
            className={chatting ? 'iris-bar shown' : 'iris-bar'}
            onSubmit={submit}
            onDragOver={(event) =>
              event.dataTransfer.types.includes('Files') && event.preventDefault()
            }
            onDrop={(event) => {
              event.preventDefault();
              void attach(imageFiles(event.dataTransfer));
            }}
            inert={!chatting}
          >
            <button
              type="button"
              className="iris-close"
              aria-label={strings.sleep(name)}
              title={strings.sleep(name)}
              onClick={sleep}
            >
              {icon.close}
            </button>
            {images.map((image, index) => (
              <button
                key={index}
                type="button"
                className="iris-shot"
                aria-label={strings.removeScreenshot}
                title={strings.removeScreenshot}
                onClick={() =>
                  setImages((current) => current.filter((_, other) => other !== index))
                }
              >
                <img src={image} alt="" />
              </button>
            ))}
            <input
              ref={input}
              value={question}
              onChange={(event) => {
                setQuestion(event.target.value);
                motion.current?.listen();
              }}
              onKeyDown={(event) => event.key === 'Escape' && sleep()}
              onPaste={(event) => {
                const files = imageFiles(event.clipboardData);
                if (!files.length) return;
                event.preventDefault();
                void attach(files);
              }}
              placeholder={strings.placeholder(name)}
              aria-label={strings.question(name)}
              maxLength={8000}
              autoComplete="off"
            />
            <input
              ref={picker}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(event) => {
                void attach(imageFiles(event.target));
                event.target.value = '';
              }}
            />
            <button
              type="button"
              className="iris-attach"
              aria-label={strings.addScreenshot}
              title={strings.addScreenshotHint}
              onClick={() => picker.current?.click()}
            >
              {icon.image}
            </button>
            <button
              type="submit"
              className="iris-send"
              aria-label={strings.send}
              disabled={busy || (!question.trim() && !images.length)}
            >
              {icon.send}
            </button>
          </form>
          <button
            ref={root}
            type="button"
            className={awake ? 'iris' : 'iris asleep'}
            style={{ width: size, height: size }}
            aria-label={awake ? name : strings.wake(name)}
            title={awake ? undefined : strings.wake(name)}
            onPointerEnter={hover}
            onPointerLeave={() => motion.current?.pet(false)}
            onClick={() => (awake ? cuddle() : wake())}
          >
            <IrisFace register={register} />
          </button>
        </>,
        document.body,
      )}
    </>
  );
}
