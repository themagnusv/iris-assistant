import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { pick, type Host } from './host';

export function CatchMouse({ host }: { host: Host }) {
  const lines = host.strings.catchMouse;
  const [catches, setCatches] = useState(0);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const motion = host.motion();
    if (!motion) return;
    let live = true;
    let caught = 0;
    const lineFor = (count: number) =>
      host
        .turn({ game: 'catch-mouse', event: 'caught', catches: count })
        .then((reply) => reply?.say || pick(host.strings.catchMouse.caught));
    let ready = lineFor(1);
    motion.onCatch = (count) => {
      caught = count;
      setCatches(count);
      const line = ready;
      ready = lineFor(count + 1);
      void line.then((said) => live && host.say(said));
    };
    motion.chase(true);
    const key = (event: KeyboardEvent) =>
      event.key === 'Escape' && host.end({ game: 'catch-mouse', event: 'end', catches: caught });
    addEventListener('keydown', key);
    return () => {
      live = false;
      removeEventListener('keydown', key);
      motion.onCatch = () => {};
      motion.chase(false);
    };
  }, [host]);

  return createPortal(
    <div
      className="iris-chase"
      onPointerMove={(event) => setPointer({ x: event.clientX, y: event.clientY })}
      onClick={() => host.end({ game: 'catch-mouse', event: 'end', catches })}
    >
      <div className="iris-chase-hint">
        {lines.hint(host.name)} {catches ? lines.count(catches) : ''}
        <small>{lines.stop}</small>
      </div>
      {pointer && (
        <svg
          className="iris-mouse"
          viewBox="0 0 40 24"
          style={{ transform: `translate(${pointer.x - 20}px, ${pointer.y - 12}px)` }}
          aria-hidden="true"
        >
          <path d="M4,16 Q-2,22 2,8" stroke="#8a8a93" strokeWidth="1.6" fill="none" />
          <ellipse cx="18" cy="14" rx="14" ry="8" fill="#a3a3ab" />
          <circle cx="27" cy="7" r="4.5" fill="#a3a3ab" />
          <circle cx="27" cy="7" r="2.5" fill="#e7a9b6" />
          <circle cx="30" cy="12" r="1.3" fill="#1d1d22" />
          <circle cx="33" cy="15" r="1.4" fill="#e07a95" />
        </svg>
      )}
    </div>,
    document.body,
  );
}
