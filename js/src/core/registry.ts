import type { Target } from './types';

const registry = new Map<Target, Set<HTMLElement>>();

export function assistantTarget(key: Target) {
  return (element: HTMLElement | null) => {
    if (!element) return;
    const elements = registry.get(key) ?? new Set();
    registry.set(key, elements.add(element));
    return () => {
      elements.delete(element);
    };
  };
}

function visible(element: HTMLElement) {
  const rect = element.getBoundingClientRect();
  return element.isConnected && rect.width > 0 && rect.height > 0;
}

function onScreen(element: HTMLElement) {
  const rect = element.getBoundingClientRect();
  return rect.bottom > 0 && rect.top < window.innerHeight;
}

export function findTarget(key: Target) {
  const shown = [...(registry.get(key) ?? [])].filter(visible);
  return shown.find(onScreen) ?? shown[0] ?? null;
}

type OpenMenu = (open: boolean) => void;
const menus = new Map<Target, OpenMenu>();
const controls = new Map<Target, (open: OpenMenu) => () => void>();

export function assistantMenu(key: Target) {
  let control = controls.get(key);
  if (!control) {
    control = (open: OpenMenu) => {
      menus.set(key, open);
      return () => {
        if (menus.get(key) === open) menus.delete(key);
      };
    };
    controls.set(key, control);
  }
  return control;
}

export function openMenu(key: Target, open: boolean) {
  menus.get(key)?.(open);
}

const covers = new Set<HTMLElement>();

export function assistantCover(element: HTMLElement | null) {
  if (!element) return;
  covers.add(element);
  return () => {
    covers.delete(element);
  };
}

export function coverRects() {
  return [...covers]
    .filter((element) => element.isConnected)
    .map((element) => element.getBoundingClientRect());
}

const screens = new Map<string, string>();

export function describeScreen(key: string, text: string) {
  screens.set(key, text);
  return () => {
    if (screens.get(key) === text) screens.delete(key);
  };
}

export function screenDescription() {
  return [...screens.values()].join('\n') || undefined;
}
