import type { ReactNode } from 'react';

export type IconName = 'close' | 'image' | 'send' | 'back' | 'forward';

export type Icons = Record<IconName, ReactNode>;

const icon = (size: number, path: ReactNode) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {path}
  </svg>
);

export const ICONS: Icons = {
  close: icon(13, <path d="M6 6l12 12M18 6L6 18" />),
  image: icon(
    14,
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="9" cy="10" r="2" />
      <path d="M21 16l-5-5-9 9" />
    </>,
  ),
  send: icon(14, <path d="M5 12h14M13 6l6 6-6 6" />),
  back: icon(12, <path d="M15 6l-6 6 6 6" />),
  forward: icon(12, <path d="M9 6l6 6-6 6" />),
};
