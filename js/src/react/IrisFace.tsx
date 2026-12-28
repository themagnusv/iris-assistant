import { createContext, memo, useContext, useId } from 'react';
import type { Part } from '../core/motion';

const Ids = createContext('iris');
const useLink = (name: string) => `url(#${useContext(Ids)}-${name})`;

type Register = (part: Part) => (element: SVGElement | null) => void;

const still: Register = () => () => undefined;

const EAR = 'M-52,-8 Q-60,-56 -50,-62 Q-40,-62 -12,-36 Z';
const EAR_INSIDE = 'M-46,-18 Q-51,-48 -46,-52 Q-40,-50 -24,-36 Z';
const WHISKERS = ['M-36,20 L-70,14', 'M-36,25 L-72,26', 'M-36,30 L-68,37'];
const MOUTHS: [Part, string][] = [
  ['mouthCat', 'M-8,27 Q-4,32 0,27 Q4,32 8,27'],
  ['mouthSmile', 'M-9,26 Q-4.5,33 0,28 Q4.5,33 9,26'],
  ['mouthFrown', 'M-6,31 Q0,26 6,31'],
];

function Ear({ part, register }: { part: Part; register: Register }) {
  const fur = useLink('fur');
  const ear = useLink('ear');
  return (
    <g ref={register(part)}>
      <path d={EAR} fill={fur} stroke="#4a4a52" strokeWidth="1" strokeLinejoin="round" />
      <path d={EAR_INSIDE} fill={ear} opacity=".85" />
    </g>
  );
}

function Eye({ side, register }: { side: 'L' | 'R'; register: Register }) {
  return (
    <g transform={`translate(${side === 'L' ? -26 : 26},4)`}>
      <g ref={register(`ball${side}`)}>
        <circle r="17" fill="#f1f1f4" />
        <g ref={register(`pupil${side}`)}>
          <circle r="14.5" fill="#0c0c0f" />
          <circle cx="-5" cy="-5.5" r="4.8" fill="#fff" />
          <circle cx="5" cy="5" r="2.1" fill="#fff" />
        </g>
      </g>
      <path
        ref={register(`happy${side}`)}
        d="M-13,4 Q0,-10 13,4"
        stroke="#0c0c0f"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
        opacity="0"
      />
    </g>
  );
}

function Lid({ side, register }: { side: 'L' | 'R'; register: Register }) {
  const fur = useLink('fur');
  const eye = useLink(`eye-${side}`);
  return (
    <g ref={register(`lid${side}`)} clipPath={eye} visibility="hidden">
      <path ref={register(`lidFill${side}`)} fill={fur} />
      <path
        ref={register(`lidLine${side}`)}
        stroke="#2b2b31"
        strokeWidth="2.4"
        fill="none"
        strokeLinecap="round"
      />
    </g>
  );
}

function Whiskers({ part, register }: { part: Part; register: Register }) {
  return (
    <g ref={register(part)} stroke="rgba(235,235,240,.5)" strokeWidth="1.4" strokeLinecap="round">
      {WHISKERS.map((d) => (
        <path key={d} d={d} />
      ))}
    </g>
  );
}

export const IrisFace = memo(function IrisFace({ register = still }: { register?: Register }) {
  const prefix = `iris${useId().replace(/:/g, '')}`;
  return (
    <Ids.Provider value={prefix}>
      <svg viewBox="-100 -100 200 200" aria-hidden="true">
        <defs>
          <radialGradient id={`${prefix}-orb`} cx="38%" cy="28%" r="80%">
            <stop offset="0" style={{ stopColor: 'var(--iris-orb-center)' }} />
            <stop offset=".6" style={{ stopColor: 'var(--iris-orb-middle)' }} />
            <stop offset="1" style={{ stopColor: 'var(--iris-orb-edge)' }} />
          </radialGradient>
          <radialGradient
            id={`${prefix}-fur`}
            gradientUnits="userSpaceOnUse"
            cx="-13"
            cy="-17"
            r="100"
          >
            <stop offset="0" stopColor="#a3a3ab" />
            <stop offset=".5" stopColor="#6e6e77" />
            <stop offset="1" stopColor="#3a3a41" />
          </radialGradient>
          <radialGradient id={`${prefix}-ear`} cx="50%" cy="85%" r="85%">
            <stop offset="0" stopColor="#c49aa4" />
            <stop offset="1" stopColor="#4f4248" />
          </radialGradient>
          <clipPath id={`${prefix}-eye-L`}>
            <circle cx="-26" cy="4" r="17.5" />
          </clipPath>
          <clipPath id={`${prefix}-eye-R`}>
            <circle cx="26" cy="4" r="17.5" />
          </clipPath>
        </defs>
        <circle r="92" fill={`url(#${prefix}-orb)`} />
        <circle r="91" fill="none" style={{ stroke: 'var(--iris-orb-rim)' }} strokeWidth="1.6" />
        <ellipse
          cx="-30"
          cy="-58"
          rx="30"
          ry="12"
          style={{ fill: 'var(--iris-orb-shine)' }}
          transform="rotate(-25 -30 -58)"
        />
        <g ref={register('head')}>
          <Ear part="earL" register={register} />
          <g transform="scale(-1,1)">
            <Ear part="earR" register={register} />
          </g>
          <path
            d="M0,-44 C40,-44 64,-22 64,8 C64,38 36,54 0,54 C-36,54 -64,38 -64,8 C-64,-22 -40,-44 0,-44 Z"
            fill={`url(#${prefix}-fur)`}
          />
          <path
            ref={register('tuft')}
            d="M-7,-41 Q-9,-52 -3,-56 Q-4,-49 -1,-42 Z M-1,-42 Q2,-54 10,-55 Q4,-49 5,-41 Z"
            fill="#9b9ba3"
          />
          <Eye side="L" register={register} />
          <Eye side="R" register={register} />
          <Lid side="L" register={register} />
          <Lid side="R" register={register} />
          <path
            d="M-4,21 L4,21 L0,25.5 Z"
            fill="#3a3a41"
            stroke="#3a3a41"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <ellipse
            ref={register('blushL')}
            cx="-40"
            cy="20"
            rx="8"
            ry="4.5"
            fill="#e79aab"
            opacity="0"
          />
          <ellipse
            ref={register('blushR')}
            cx="40"
            cy="20"
            rx="8"
            ry="4.5"
            fill="#e79aab"
            opacity="0"
          />
          {MOUTHS.map(([part, d]) => (
            <path
              key={part}
              ref={register(part)}
              d={d}
              stroke="#2b2b31"
              strokeWidth="2"
              fill="none"
              strokeLinecap="round"
              opacity={part === 'mouthCat' ? 1 : 0}
            />
          ))}
          <ellipse ref={register('mouthOpen')} cx="0" cy="30" rx="4.5" ry="0" fill="#3a1f27" />
          <Whiskers part="whiskersL" register={register} />
          <g transform="scale(-1,1)">
            <Whiskers part="whiskersR" register={register} />
          </g>
        </g>
        <text
          ref={register('particle')}
          x="46"
          y="-58"
          fill="#e07a95"
          fontSize="18"
          fontWeight="600"
          opacity="0"
        />
      </svg>
    </Ids.Provider>
  );
});
