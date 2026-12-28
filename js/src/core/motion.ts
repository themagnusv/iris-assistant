import {
  ENTRANCES,
  FACES,
  GESTURES,
  REST,
  pickIdle,
  type Face,
  type Gesture,
  type Mood,
  type Pose,
} from './expressions';
import { coverRects } from './registry';
import {
  arrange,
  type Arrangement,
  attach,
  EDGE,
  GAP,
  placeDialogue,
  SPOTLIGHT_PADDING,
} from './dialogue';
import { punctuate, syllable } from './speech';

export type Part =
  | 'head'
  | 'tuft'
  | 'earL'
  | 'earR'
  | 'ballL'
  | 'ballR'
  | 'pupilL'
  | 'pupilR'
  | 'happyL'
  | 'happyR'
  | 'lidL'
  | 'lidR'
  | 'lidFillL'
  | 'lidFillR'
  | 'lidLineL'
  | 'lidLineR'
  | 'mouthCat'
  | 'mouthSmile'
  | 'mouthFrown'
  | 'mouthOpen'
  | 'blushL'
  | 'blushR'
  | 'whiskersL'
  | 'whiskersR'
  | 'particle';

export type Parts = Map<Part, SVGElement>;

export interface Stage {
  root: HTMLElement;
  shadow: HTMLElement;
  bubble: HTMLElement;
  bar: HTMLElement;
  spotlight: HTMLElement;
  home: HTMLElement;
}

interface Hunt {
  x: number;
  y: number;
  catches: number;
  phase: 'rest' | 'stalk' | 'crouch' | 'dash' | 'dazed';
  until: number;
  dash: { x: number; y: number; left: number };
  seen: { x: number; y: number };
  pace: { x: number; y: number };
}

interface Spring {
  value: number;
  velocity: number;
}

const ASLEEP_SCALE = 0.42;
const PEEK_SCALE = 0.6;
const MARGIN = 20;
const FLOAT = 2;
const FALL_ASLEEP_MS = 700;
const LISTEN_SECONDS = 1.2;
const LOOK_SECONDS = 1.4;
const YAWN_AFTER_IDLE_SECONDS = 20;
const DROWSY_AFTER_SECONDS = 25;
const STARTLE_MS = 900;
const PEEK_SECONDS = 1;
const FLYING_PX = 24;
const FLYING_SPEED = 60;
const FLOURISH_CHARS = 12;
const CHASE_REST_SECONDS = 1.4;
const CATCH_REACH = 0.4;
const STALK_SPEED = 150;
const STALK_SPEEDUP = 20;
const STALK_WEAVE = 0.5;
const POUNCE_RANGE = 3.2;
const DASH_SPEED = 1300;
const DASH_SPEEDUP = 120;
const DASH_OVERSHOOT = 0.8;
const LEAD_SECONDS = 0.1;
const LEAD_GROWTH = 0.03;
const MAX_LEAD_SECONDS = 0.35;
const FEINT_CHANCE = 0.2;
const DAZED_SECONDS = 0.8;
const EYES = [
  { side: 'L', cx: -26 },
  { side: 'R', cx: 26 },
] as const;
const MOUTHS = { cat: 'mouthCat', smile: 'mouthSmile', frown: 'mouthFrown' } as const;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const spring = (value = 0) => ({ value, velocity: 0 });
const contains = (rect: DOMRect, x: number, y: number) =>
  x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;

function settle(state: Spring, target: number, stiffness: number, damping: number, dt: number) {
  state.velocity += ((target - state.value) * stiffness - state.velocity * damping) * dt;
  state.value += state.velocity * dt;
}

export class IrisMotion {
  speaking = false;
  onDoze = () => {};
  onCatch: (catches: number) => void = () => {};
  private awake = false;
  private focus: HTMLElement | null = null;
  private arrangement: Arrangement | null = null;
  private watched: HTMLElement | null = null;
  private flying = false;
  private chatHidden = false;
  private hunt: Hunt | null = null;
  private voice = 0;
  private flourishIn = FLOURISH_CHARS;
  private mood: Mood = 'sleepy';
  private petting = false;
  private lastInput = 0;
  private away = false;
  private peekUntil = 0;
  private peeking = false;
  private peekSide: 'top' | 'side' | null = null;
  private clipped = '';
  private listenUntil = 0;
  private gesture: { name: Gesture; start: number } | null = null;
  private glance: { x: number; y: number; until: number } | null = null;
  private nextIdle = 6;
  private lastActive = 0;
  private moodTimer = 0;
  private sleepTimer = 0;
  private twitchTimer = 0;
  private frameId = 0;
  private x: number;
  private y: number;
  private vx = 0;
  private vy = 0;
  private moving = false;
  private grow = spring(ASLEEP_SCALE);
  private tilt = spring();
  private tuft = spring();
  private earL = spring();
  private earR = spring();
  private squash = spring();
  private blush = 0;
  private lookX = 0;
  private lookY = 0;
  private mouth = 0;
  private blinkStart = -1;
  private nextBlink = 2;
  private particleGlyph: string | null = null;
  private last = performance.now();
  private readonly started = performance.now();
  private pointer = { x: innerWidth / 2, y: innerHeight / 2 };
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(
    private stage: Stage,
    private parts: Parts,
    private size: number,
  ) {
    const spot = this.spot();
    this.x = spot.x;
    this.y = spot.y;
  }

  start() {
    const page = document.documentElement;
    const pointer = (event: PointerEvent) => {
      this.pointer = { x: event.clientX, y: event.clientY };
      this.input();
    };
    const key = () => this.input();
    const leave = () => {
      this.away = true;
    };
    const enter = () => {
      if (!this.away) return;
      this.away = false;
      this.startle();
    };
    addEventListener('pointermove', pointer);
    addEventListener('keydown', key);
    page.addEventListener('mouseleave', leave);
    page.addEventListener('mouseenter', enter);
    this.twitch();
    this.frameId = requestAnimationFrame(this.frame);
    return () => {
      removeEventListener('pointermove', pointer);
      removeEventListener('keydown', key);
      page.removeEventListener('mouseleave', leave);
      page.removeEventListener('mouseenter', enter);
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.twitchTimer);
      clearTimeout(this.moodTimer);
      clearTimeout(this.sleepTimer);
    };
  }

  wake() {
    clearTimeout(this.sleepTimer);
    this.awake = true;
    this.setMood('neutral');
    this.play('stretch');
  }

  sleep() {
    this.focus = null;
    this.speaking = false;
    this.setMood('neutral');
    this.play('yawn');
    clearTimeout(this.sleepTimer);
    this.sleepTimer = window.setTimeout(() => {
      this.awake = false;
      this.setMood('sleepy');
    }, FALL_ASLEEP_MS);
  }

  point(element: HTMLElement | null) {
    if (element !== this.focus) {
      this.flying = true;
      this.arrangement = null;
    }
    this.focus = element;
  }

  watch(element: HTMLElement | null) {
    this.watched = element;
  }

  arrived() {
    return !this.flying;
  }

  chase(on: boolean) {
    this.focus = null;
    this.hunt = on
      ? {
          x: this.x,
          y: this.y,
          catches: 0,
          phase: 'rest',
          until: this.seconds() + CHASE_REST_SECONDS,
          dash: { x: 0, y: 0, left: 0 },
          seen: { ...this.pointer },
          pace: { x: 0, y: 0 },
        }
      : null;
    this.setMood('neutral');
  }

  speak(char: string) {
    const { energy } = FACES[this.mood];
    this.voice = syllable(char) * energy;
    const cue = punctuate(char, energy);
    if (cue && !this.gesture) this.play(cue);
    if (--this.flourishIn > 0) return;
    this.flourishIn = FLOURISH_CHARS * (1 + Math.random() * 1.5);
    const t = this.seconds();
    const flourish = Math.random();
    if (flourish < 0.4) (Math.random() < 0.5 ? this.earL : this.earR).velocity -= 350 * energy;
    else if (flourish < 0.7) this.blinkStart = t;
    else
      this.glance = {
        x: this.x + (Math.random() < 0.5 ? -200 : 200),
        y: this.y - 120,
        until: t + 0.6,
      };
  }

  pet(on: boolean) {
    this.petting = on;
    this.input();
    if (on && this.peeking) this.play('hop');
    if (on && !this.awake) this.earR.velocity -= 400;
  }

  listen() {
    this.listenUntil = this.seconds() + LISTEN_SECONDS;
    this.input();
  }

  private input() {
    this.lastInput = this.seconds();
    if (this.awake && this.mood === 'drowsy') this.react('surprised', STARTLE_MS);
  }

  private startle() {
    if (this.awake) {
      if (this.mood === 'neutral' || this.mood === 'drowsy') this.react('surprised', STARTLE_MS);
      return;
    }
    this.earL.velocity -= 500;
    this.peekUntil = this.seconds() + PEEK_SECONDS;
  }

  private drowse(t: number) {
    if (this.speaking || this.focus || this.petting || this.hunt) this.lastInput = t;
    else if (this.mood === 'neutral' && t - this.lastInput > DROWSY_AFTER_SECONDS) {
      this.setMood('drowsy');
      this.onDoze();
    }
  }

  play(name: Gesture) {
    this.gesture = { name, start: this.seconds() };
  }

  setMood(mood: Mood) {
    clearTimeout(this.moodTimer);
    const entrance = ENTRANCES[mood];
    if (mood !== this.mood && entrance && !this.gesture) this.play(entrance);
    this.mood = mood;
    if (mood === 'surprised') {
      this.squash.velocity -= 1.2;
      this.earL.velocity -= 300;
      this.earR.velocity -= 300;
    }
  }

  react(mood: Mood, milliseconds: number) {
    this.setMood(mood);
    this.moodTimer = window.setTimeout(() => this.setMood('neutral'), milliseconds);
  }

  private seconds() {
    return (performance.now() - this.started) / 1000;
  }

  private twitch() {
    const strength = FACES[this.mood].slow ? 260 : 520;
    (Math.random() < 0.5 ? this.earL : this.earR).velocity -= strength;
    this.twitchTimer = window.setTimeout(() => this.twitch(), 2500 + Math.random() * 4500);
  }

  private shownMood(t: number): Mood {
    if (this.peeking) return this.petting ? 'happy' : 'curious';
    if (this.petting && this.awake && !this.hunt) return 'love';
    if (this.hunt && this.mood === 'neutral') return 'hunting';
    if (t < this.listenUntil && this.mood === 'neutral') return 'curious';
    return this.mood;
  }

  private pose(t: number): Pose {
    if (!this.gesture) return REST;
    const { seconds, pose } = GESTURES[this.gesture.name];
    const progress = (t - this.gesture.start) / seconds;
    if (progress >= 1) {
      this.gesture = null;
      return REST;
    }
    return { ...REST, ...pose(progress) };
  }

  private idle(t: number, mood: Mood) {
    const busy = this.speaking || this.focus || this.petting || mood !== 'neutral';
    if (busy || this.gesture) {
      this.lastActive = t;
      this.nextIdle = Math.max(this.nextIdle, t + 3);
      return;
    }
    if (t < this.nextIdle) return;
    this.nextIdle = t + 4 + Math.random() * 5;
    const choice = pickIdle();
    if (choice === 'look')
      this.glance = {
        x: innerWidth * (0.1 + Math.random() * 0.8),
        y: innerHeight * (0.1 + Math.random() * 0.8),
        until: t + LOOK_SECONDS,
      };
    else if (choice === 'blink') {
      this.blinkStart = t;
      this.nextBlink = t + 0.3;
    } else if (choice === 'hop') this.play('hop');
    else this.play(t - this.lastActive > YAWN_AFTER_IDLE_SECONDS ? 'yawn' : 'nod');
  }

  private spot() {
    const half = this.size / 2;
    if (!this.awake) {
      const home = this.stage.home.getBoundingClientRect();
      const x = home.left + home.width / 2;
      const y = home.bottom - EDGE - (this.size * ASLEEP_SCALE) / 2;
      const cover = coverRects().find((rect) => contains(rect, x, y));
      this.peeking = !!cover;
      if (!cover) {
        this.peekSide = null;
        return { x, y };
      }
      this.peekSide ??= Math.random() < 0.5 ? 'top' : 'side';
      const peek = this.size * PEEK_SCALE;
      if (this.peekSide === 'top') return { x, y: cover.top - peek * 0.065 };
      return {
        x: cover.right + peek * 0.08,
        y: clamp(y, cover.top + peek / 2, cover.bottom - peek / 2),
      };
    }
    this.peeking = false;
    if (this.hunt) return this.inside(this.hunt.x, this.hunt.y);
    if (this.focus) {
      const target = this.focus.getBoundingClientRect();
      const { bubble, bar } = this.stage;
      this.arrangement = arrange(
        {
          size: this.size,
          bubble: {
            width: Math.max(bubble.offsetWidth, bar.offsetWidth),
            height: bubble.offsetHeight,
          },
          bar: { width: bar.offsetWidth, height: bar.offsetHeight },
          viewport: { width: innerWidth, height: innerHeight },
          target: {
            left: target.left,
            top: target.top,
            width: target.width,
            height: target.height,
          },
        },
        this.arrangement,
      );
      if (this.arrangement) return { x: this.arrangement.x, y: this.arrangement.y };
      const right = target.right + GAP * 2 + half;
      const x = right + half <= innerWidth - EDGE ? right : target.left - GAP * 2 - half;
      return {
        x: clamp(x, half + EDGE, innerWidth - half - EDGE),
        y: clamp(target.top + target.height / 2, half + EDGE, innerHeight - half - EDGE),
      };
    }
    return { x: innerWidth - MARGIN - half, y: innerHeight - MARGIN - half };
  }

  private inside(x: number, y: number) {
    const half = this.size / 2;
    return {
      x: clamp(x, half + EDGE, innerWidth - half - EDGE),
      y: clamp(y, half + EDGE, innerHeight - half - EDGE),
    };
  }

  private stalk(t: number, dt: number) {
    const hunt = this.hunt;
    if (!hunt || dt <= 0) return;
    this.trackPointer(hunt, dt);
    if (t >= hunt.until) this.advance(hunt);
    if (hunt.phase === 'stalk') this.creep(hunt, t, dt);
    else if (hunt.phase === 'dash') this.lunge(hunt, t, dt);
    else return;
    if (Math.hypot(this.pointer.x - hunt.x, this.pointer.y - hunt.y) <= this.size * CATCH_REACH)
      this.caught(hunt, t);
  }

  private trackPointer(hunt: Hunt, dt: number) {
    const follow = Math.min(dt * 10, 1);
    hunt.pace.x += ((this.pointer.x - hunt.seen.x) / dt - hunt.pace.x) * follow;
    hunt.pace.y += ((this.pointer.y - hunt.seen.y) / dt - hunt.pace.y) * follow;
    hunt.seen = { ...this.pointer };
  }

  private advance(hunt: Hunt) {
    hunt.until = Infinity;
    if (hunt.phase !== 'crouch') {
      hunt.phase = 'stalk';
      return;
    }
    if (Math.random() < FEINT_CHANCE) {
      hunt.phase = 'stalk';
      this.play('perk');
      return;
    }
    const lead = Math.min(LEAD_SECONDS + LEAD_GROWTH * hunt.catches, MAX_LEAD_SECONDS);
    const aim = this.inside(
      this.pointer.x + hunt.pace.x * lead,
      this.pointer.y + hunt.pace.y * lead,
    );
    const dx = aim.x - hunt.x;
    const dy = aim.y - hunt.y;
    const distance = Math.hypot(dx, dy) || 1;
    hunt.phase = 'dash';
    hunt.dash = {
      x: dx / distance,
      y: dy / distance,
      left: distance + this.size * DASH_OVERSHOOT,
    };
    this.play('pounce');
    this.squash.velocity += 1.5;
  }

  private creep(hunt: Hunt, t: number, dt: number) {
    const dx = this.pointer.x - hunt.x;
    const dy = this.pointer.y - hunt.y;
    const distance = Math.hypot(dx, dy);
    if (distance < this.size * POUNCE_RANGE) {
      hunt.phase = 'crouch';
      hunt.until = t + GESTURES.crouch.seconds;
      this.play('crouch');
      return;
    }
    const step = (STALK_SPEED + STALK_SPEEDUP * hunt.catches) * dt;
    const weave = Math.sin(t * 4) * STALK_WEAVE;
    this.place(
      hunt,
      hunt.x + ((dx - dy * weave) / distance) * step,
      hunt.y + ((dy + dx * weave) / distance) * step,
    );
  }

  private lunge(hunt: Hunt, t: number, dt: number) {
    const step = Math.min((DASH_SPEED + DASH_SPEEDUP * hunt.catches) * dt, hunt.dash.left);
    const moved = this.place(hunt, hunt.x + hunt.dash.x * step, hunt.y + hunt.dash.y * step);
    hunt.dash.left = moved < step / 2 ? 0 : hunt.dash.left - step;
    if (hunt.dash.left > 0) return;
    hunt.phase = 'dazed';
    hunt.until = t + DAZED_SECONDS;
    this.play('shake');
    this.react('surprised', DAZED_SECONDS * 1000);
  }

  private place(hunt: Hunt, x: number, y: number) {
    const spot = this.inside(x, y);
    const moved = Math.hypot(spot.x - hunt.x, spot.y - hunt.y);
    hunt.x = spot.x;
    hunt.y = spot.y;
    return moved;
  }

  private caught(hunt: Hunt, t: number) {
    hunt.catches++;
    hunt.phase = 'rest';
    hunt.until = t + CHASE_REST_SECONDS;
    this.play('bounce');
    this.react('excited', CHASE_REST_SECONDS * 1000);
    this.onCatch(hunt.catches);
  }

  private glide(spot: { x: number; y: number }, drift: { x: number; y: number }, dt: number) {
    const ax = (spot.x + drift.x - this.x) * 9 - this.vx * 5.2;
    const ay = (spot.y + drift.y - this.y) * 9 - this.vy * 5.2;
    this.vx += ax * dt;
    this.vy += ay * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    return { ax, ay };
  }

  private pin(spot: { x: number; y: number }, dt: number) {
    if (dt <= 0) return { ax: 0, ay: 0 };
    const vx = (spot.x - this.x) / dt;
    const vy = (spot.y - this.y) / dt;
    const ax = (vx - this.vx) / dt;
    const ay = (vy - this.vy) / dt;
    this.vx = vx;
    this.vy = vy;
    this.x = spot.x;
    this.y = spot.y;
    return { ax, ay };
  }

  private drift(t: number) {
    if (this.still || !this.awake || this.focus || this.hunt) return { x: 0, y: 0 };
    return { x: Math.sin(t * 0.31) * 3, y: Math.sin(t * 0.23 + 1) * 2 };
  }

  private gazeTarget(t: number, face: Face) {
    const looked = this.focus ?? this.watched;
    if (looked) {
      const target = looked.getBoundingClientRect();
      return { x: target.left + target.width / 2, y: target.top + target.height / 2 };
    }
    if (face.gaze) return { x: this.x + face.gaze.x * 160, y: this.y + face.gaze.y * 160 };
    if (t < this.listenUntil) {
      const bar = this.stage.bar.getBoundingClientRect();
      return { x: bar.left + bar.width / 2, y: bar.top + bar.height / 2 };
    }
    if (this.glance && t < this.glance.until) return this.glance;
    return this.pointer;
  }

  private frame = (now: number) => {
    const dt = Math.min((now - this.last) / 1000, 1 / 30);
    this.last = now;
    const t = (now - this.started) / 1000;
    const mood = this.shownMood(t);
    const face = FACES[mood];
    const pose = this.pose(t);
    if (this.awake) {
      this.drowse(t);
      this.idle(t, mood);
      this.stalk(t, dt);
    }
    const slow = face.slow;
    const motion = this.still ? 0 : 1;

    const spot = this.spot();
    const drift = this.drift(t);
    const { ax } = this.hunt ? this.pin(spot, dt) : this.glide(spot, drift, dt);
    const speed = Math.hypot(this.vx, this.vy);
    if (speed > 150) this.moving = true;
    if (this.moving && speed < 30) {
      this.moving = false;
      this.squash.velocity += 0.9;
    }
    this.fly(
      Math.hypot(spot.x + drift.x - this.x, spot.y + drift.y - this.y) > FLYING_PX ||
        speed > FLYING_SPEED,
    );
    settle(this.grow, this.awake ? 1 : this.peeking ? PEEK_SCALE : ASLEEP_SCALE, 70, 11, dt);
    const grow = this.grow.value;

    const float = Math.sin(t * (slow ? 1.1 : 2.1)) * (slow ? FLOAT / 2 : FLOAT) * grow;
    const bob = motion * grow * (float + pose.dy);
    const breath = motion * Math.sin(t * (slow ? 1.1 : 1.7)) * (slow ? 0.008 : 0.005);
    settle(this.squash, 0, 170, 13, dt);
    const stretch = clamp(speed * 0.0001, 0, 0.03);
    const scaleX = (1 + this.squash.value - stretch) * pose.sx * grow;
    const scaleY = (1 - this.squash.value + stretch + breath) * pose.sy * grow;
    const purr = mood === 'love' ? Math.sin(t * 38) * 1.2 : 0;
    this.voice += -this.voice * Math.min(dt * 5, 1);
    const voice = this.speaking ? this.voice : 0;
    const chatter = this.speaking ? Math.sin(t * 5.5) * 1.8 * face.energy : 0;
    const lean =
      clamp(this.vx * 0.025, -14, 14) + (this.peeking && this.peekSide === 'side' ? 14 : 0);
    settle(this.tilt, lean + face.tilt + pose.tilt + motion * (purr + chatter), 60, 9, dt);
    this.tuft.velocity -= ax * 0.03 * dt;
    settle(this.tuft, 0, 110, 6, dt);
    this.tuft.value = clamp(this.tuft.value, -18, 18);
    settle(this.earL, face.ears + pose.ears, 190, 11, dt);
    settle(this.earR, face.ears + pose.ears, 190, 11, dt);
    this.blush += (face.blush - this.blush) * Math.min(dt * 6, 1);

    const gaze = this.gazeTarget(t, face);
    const dx = gaze.x - this.x;
    const dy = gaze.y - this.y;
    const distance = Math.hypot(dx, dy) || 1;
    const reach = Math.min(distance / 220, 1);
    const follow = Math.min(dt * 12, 1);
    this.lookX += ((dx / distance) * reach - this.lookX) * follow;
    this.lookY += ((dy / distance) * reach - this.lookY) * follow;

    if (this.blinkStart < 0 && t > this.nextBlink && !slow) this.blinkStart = t;
    let blink = 0;
    if (this.blinkStart >= 0) {
      const progress = (t - this.blinkStart) / 0.15;
      if (progress >= 1) {
        this.blinkStart = -1;
        this.nextBlink = Math.max(
          this.nextBlink,
          t + (Math.random() < 0.2 ? 0.25 : 2.5 + Math.random() * 3.5),
        );
      } else blink = Math.sin(Math.PI * progress) * 0.95;
    }
    const sway = Math.max(0, Math.sin(t * 0.7)) * face.sag;
    const lid = Math.max(face.lid + sway, pose.lid, blink);
    const squint = face.squint && pose.lid < 0.3;
    const peek = !this.awake && !this.peeking && (this.petting || t < this.peekUntil);

    const open = Math.max(voice, pose.mouth, face.mouth === 'open' ? 0.6 : 0);
    this.mouth += (open - this.mouth) * Math.min(dt * 25, 1);

    const half = this.size / 2;
    this.stage.root.style.transform = `translate(${this.x - half}px, ${this.y - half + bob}px) scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)})`;
    this.clipBehindCovers(scaleX, scaleY, bob);
    const awakeness = clamp((grow - PEEK_SCALE) / (1 - PEEK_SCALE), 0, 1);
    const lift = clamp((bob / grow + FLOAT) / (2 * FLOAT), 0, 1);
    this.stage.shadow.style.transform = `translate(${this.x}px, ${this.y + half * grow + 6}px) translateX(-50%) scale(${((1 - lift * 0.15) * grow).toFixed(3)})`;
    this.stage.shadow.style.opacity = ((0.75 - lift * 0.25) * awakeness).toFixed(3);

    this.attr(
      'head',
      'transform',
      `translate(${(this.lookX * 4).toFixed(2)}, ${(this.lookY * 3 + pose.headY - voice * 1.5).toFixed(2)}) rotate(${this.tilt.value.toFixed(2)})`,
    );
    this.attr('tuft', 'transform', `rotate(${this.tuft.value.toFixed(2)} 0 -41)`);
    this.attr('earL', 'transform', `rotate(${this.earL.value.toFixed(2)} -34 -24)`);
    this.attr('earR', 'transform', `rotate(${this.earR.value.toFixed(2)} -34 -24)`);
    for (const { side, cx } of EYES) {
      const eyeLid = peek && side === 'L' ? 0.3 : lid;
      this.style(`ball${side}`, 'opacity', squint ? '0' : '1');
      this.style(`happy${side}`, 'opacity', squint ? '1' : '0');
      this.attr(`ball${side}`, 'transform', `scale(${face.eye})`);
      this.attr(
        `pupil${side}`,
        'transform',
        `translate(${(this.lookX * 2.6).toFixed(2)}, ${(this.lookY * 2.6).toFixed(2)}) scale(${face.pupil})`,
      );
      this.style(`lid${side}`, 'visibility', squint || eyeLid < 0.02 ? 'hidden' : 'visible');
      const radius = 18;
      const top = 4 - radius;
      const edge = top + eyeLid * 2 * radius;
      const curve = `${cx - radius},${edge.toFixed(2)} Q${cx},${(edge + 6).toFixed(2)} ${cx + radius},${edge.toFixed(2)}`;
      this.attr(
        `lidFill${side}`,
        'd',
        `M${cx + radius},${top - 2} H${cx - radius} V${edge.toFixed(2)} L${curve} Z`,
      );
      this.attr(`lidLine${side}`, 'd', `M${curve}`);
    }

    const mouthOpen = this.mouth > 0.15;
    this.attr('mouthOpen', 'ry', (this.mouth * 5).toFixed(2));
    this.attr('mouthOpen', 'rx', (4.5 + Math.max(0, this.mouth - 1) * 2).toFixed(2));
    const shape = face.mouth === 'open' ? 'cat' : face.mouth;
    for (const [name, part] of Object.entries(MOUTHS))
      this.style(part, 'opacity', !mouthOpen && shape === name ? '1' : '0');
    this.style('blushL', 'opacity', this.blush.toFixed(2));
    this.style('blushR', 'opacity', this.blush.toFixed(2));
    const whiskers = this.speaking ? Math.sin(t * 14) * 2 * face.energy : 0;
    this.attr('whiskersL', 'transform', `rotate(${whiskers.toFixed(2)} -36 25)`);
    this.attr('whiskersR', 'transform', `rotate(${whiskers.toFixed(2)} -36 25)`);
    this.drawParticle(t, face.particle);

    this.placeSpotlight();
    if (this.awake) this.placeDialogue(this.x - drift.x, this.y - drift.y);
    this.frameId = requestAnimationFrame(this.frame);
  };

  private fly(flying: boolean) {
    this.flying = flying;
    const hidden = flying && this.awake;
    if (hidden === this.chatHidden) return;
    this.chatHidden = hidden;
    for (const element of [this.stage.bubble, this.stage.bar])
      element.toggleAttribute('data-flying', hidden);
  }

  private drawParticle(t: number, kind: Face['particle']) {
    const particle = this.parts.get('particle');
    if (!particle) return;
    if (!kind) {
      particle.style.opacity = '0';
      return;
    }
    if (kind.glyph !== this.particleGlyph) {
      this.particleGlyph = kind.glyph;
      particle.textContent = kind.glyph;
      particle.setAttribute('fill', kind.color);
    }
    const sleepy = kind.glyph === 'z';
    const drift = (t * (sleepy ? 0.5 : 0.8)) % 1;
    this.attr('particle', 'y', (-58 - drift * 22).toFixed(1));
    this.attr('particle', 'x', (46 + drift * 10 + (sleepy ? 0 : Math.sin(t * 3) * 4)).toFixed(1));
    particle.style.opacity = (1 - drift).toFixed(2);
  }

  private clipBehindCovers(scaleX: number, scaleY: number, bob: number) {
    const half = this.size / 2;
    const reachX = half * Math.abs(scaleX);
    const reachY = half * Math.abs(scaleY);
    const box = {
      left: this.x - reachX,
      right: this.x + reachX,
      top: this.y + bob - reachY,
      bottom: this.y + bob + reachY,
    };
    const local = (screen: number, center: number, scale: number) =>
      (half + (screen - center) / scale).toFixed(1);
    const holes = coverRects()
      .filter(
        (rect) =>
          rect.left < box.right &&
          rect.right > box.left &&
          rect.top < box.bottom &&
          rect.bottom > box.top,
      )
      .map((rect) => {
        const left = local(rect.left, this.x, scaleX);
        const right = local(rect.right, this.x, scaleX);
        const top = local(rect.top, this.y + bob, scaleY);
        const bottom = local(rect.bottom, this.y + bob, scaleY);
        return `${left}px ${top}px, ${left}px ${bottom}px, ${right}px ${bottom}px, ${right}px ${top}px, ${left}px ${top}px`;
      });
    const far = this.size + 1000;
    const outer = `-1000px -1000px, ${far}px -1000px, ${far}px ${far}px, -1000px ${far}px, -1000px -1000px`;
    const clip = holes.length
      ? `polygon(evenodd, ${outer}, ${holes.join(', ')}, -1000px -1000px)`
      : '';
    if (clip !== this.clipped) {
      this.clipped = clip;
      this.stage.root.style.clipPath = clip;
      this.stage.root.classList.toggle('covered', !!clip);
    }
  }

  private placeSpotlight() {
    const { spotlight } = this.stage;
    if (!this.focus || !this.awake) {
      spotlight.style.opacity = '0';
      return;
    }
    const target = this.focus.getBoundingClientRect();
    spotlight.style.opacity = '1';
    spotlight.style.width = `${target.width + SPOTLIGHT_PADDING * 2}px`;
    spotlight.style.height = `${target.height + SPOTLIGHT_PADDING * 2}px`;
    spotlight.style.transform = `translate(${target.left - SPOTLIGHT_PADDING}px, ${target.top - SPOTLIGHT_PADDING}px)`;
  }

  private placeDialogue(x: number, y: number) {
    const { bubble, bar } = this.stage;
    const target = this.focus?.getBoundingClientRect();
    const stage = {
      x,
      y,
      size: this.size,
      bubble: { width: bubble.offsetWidth, height: bubble.offsetHeight },
      bar: { width: bar.offsetWidth, height: bar.offsetHeight },
      viewport: { width: innerWidth, height: innerHeight },
      target: target && {
        left: target.left,
        top: target.top,
        width: target.width,
        height: target.height,
      },
    };
    const chosen =
      this.focus && this.arrangement ? attach(this.arrangement, stage) : placeDialogue(stage);
    bubble.style.transform = `translate(${Math.round(chosen.bubble.left)}px, ${Math.round(chosen.bubble.top)}px)`;
    bar.style.transform = `translate(${Math.round(chosen.bar.left)}px, ${Math.round(chosen.bar.top)}px)`;
  }

  private attr(part: Part, name: string, value: string) {
    this.parts.get(part)?.setAttribute(name, value);
  }

  private style(part: Part, property: 'opacity' | 'visibility', value: string) {
    const element = this.parts.get(part);
    if (element) element.style[property] = value;
  }
}
