// Opens the real page in jsdom: the real index.html (with its styles) and the real app.
// Only the edges are fake: see browser.ts.
import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import type { UserEvent } from '@testing-library/user-event';
import { vi } from 'vitest';
import html from '../../index.html?raw';
import { startApp } from '../../src/app.ts';
import { FakeFrames, FakeScene, FakeSound } from './browser.ts';

export { screen, within } from '@testing-library/dom';
export type { UserEvent } from '@testing-library/user-event';

export interface MountOptions {
  /** The query string, such as '?flight=full'. */
  address?: string;
  reducedMotion?: boolean;
}

export interface Mounted {
  user: UserEvent;
  scene: FakeScene;
  sound: FakeSound;
  frames: FakeFrames;
}

let listeners: AbortController | null = null;

/** Open the page at the gate. */
export function mountPage({ address = '', reducedMotion = false }: MountOptions = {}): Mounted {
  const page = new DOMParser().parseFromString(html, 'text/html');
  for (const script of page.querySelectorAll('script')) {
    script.remove();
  }
  document.head.replaceChildren(...page.querySelectorAll('style'));
  document.body.innerHTML = page.body.innerHTML;
  history.replaceState(null, '', `/${address}`);

  const scene = new FakeScene();
  const sound = new FakeSound();
  const frames = new FakeFrames();
  frames.install();
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reducedMotion && query.includes('prefers-reduced-motion'),
  }));

  listeners = new AbortController(); // so the listeners the page puts on the window come off again
  const { signal } = listeners;
  const listen = window.addEventListener.bind(window);
  const spy = vi
    .spyOn(window, 'addEventListener')
    .mockImplementation((type, listener) => listen(type, listener, { signal }));
  startApp({
    createScene: () => scene,
    createSound(playlist) {
      sound.renew(playlist);
      return sound;
    },
  });
  spy.mockRestore();
  frames.advance(0.1);

  return { user: userEvent.setup({ delay: null }), scene, sound, frames };
}

/** Undo everything mountPage did, as leaving the page would. The setup file calls it after each test. */
export function leavePage(): void {
  listeners?.abort();
  vi.useRealTimers(); // drops the timeouts still waiting
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.head.replaceChildren();
  document.body.replaceChildren();
  document.body.className = '';
  history.replaceState(null, '', '/');
}

/** Press the start card's button and wait for the sound's answer. */
export async function pressBoard(user: UserEvent, name = 'Board'): Promise<void> {
  await user.click(screen.getByRole('button', { name }));
  await new Promise(setImmediate);
}

/** Open the page and board. */
export async function mountFlying(options?: MountOptions): Promise<Mounted> {
  const mounted = mountPage(options);
  await pressBoard(mounted.user);
  return mounted;
}

/** Drag a slider's handle. user-event cannot move one, so after the press this does what the browser does. */
export async function slideTo(
  user: UserEvent,
  handle: HTMLInputElement,
  value: number,
): Promise<void> {
  await user.click(handle);
  handle.value = String(value);
  handle.dispatchEvent(new Event('input', { bubbles: true }));
}

export function slider(name: string): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>('slider', { name });
}

export function icon(name: string): HTMLElement {
  return screen.getByRole('button', { name });
}

/** Press a control's icon, drag the slider that opens, and close it. */
export async function setLevel(user: UserEvent, name: string, value: number): Promise<void> {
  await user.click(icon(name));
  await slideTo(user, slider(name), value);
  await user.click(icon(name));
}

/** Where a slider's handle is, even while it is put away. */
export function sliderAt(name: string): number {
  const handle = screen.getByRole<HTMLInputElement>('slider', { name, hidden: true });
  return Number(handle.value);
}

export const theView = () => screen.getByRole('img', { name: /airplane window/ });

type Point = [x: number, y: number];

/** Drag on the view with the mouse, through each [x, y], and let go at the last. */
export async function drag(
  user: UserEvent,
  [from, ...path]: [Point, ...Array<Point>],
): Promise<void> {
  const at = ([clientX, clientY]: Point) => ({ target: theView(), coords: { clientX, clientY } });
  await user.pointer([
    { keys: '[MouseLeft>]', ...at(from) },
    ...path.map(at),
    { keys: '[/MouseLeft]', ...at(path.at(-1) ?? from) },
  ]);
}
