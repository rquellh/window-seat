// Opens the real page in jsdom: the real index.html (with its styles), flight.js, voice.js, music.js and app.js.
// Only the edges are fake: see browser.js.
import { readFileSync } from 'node:fs';
import { runInThisContext } from 'node:vm';
import { resolve } from 'node:path';
import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { FakeFrames, FakeScene, FakeSound } from './browser.js';

export { screen, within } from '@testing-library/dom';

const SITE = resolve(import.meta.dirname, '../../site');
const read = file => readFileSync(resolve(SITE, file), 'utf8');

let listeners = null;

/**
 * Open the page at the gate. `address` is the query string, such as '?flight=full'.
 * Returns { user, scene, sound, frames }.
 */
export function mountPage({ address = '', reducedMotion = false } = {}) {
  const page = new DOMParser().parseFromString(read('index.html'), 'text/html');
  page.querySelectorAll('script').forEach(script => script.remove());
  document.head.replaceChildren(...page.querySelectorAll('style'));
  document.body.innerHTML = page.body.innerHTML;
  history.replaceState(null, '', '/' + address);

  const scene = new FakeScene(), sound = new FakeSound(), frames = new FakeFrames();
  frames.install();
  vi.stubGlobal('matchMedia', query => ({ matches: reducedMotion && query.includes('prefers-reduced-motion') }));
  for (const file of ['flight.js', 'voice.js', 'music.js', 'app.js']) runInThisContext(read(file), { filename: resolve(SITE, file) });
  window.WS.createScene = () => scene;
  window.WS.createSound = () => { sound.renew(); return sound; };

  listeners = new AbortController(); // so the listeners the page puts on the window come off again
  const { signal } = listeners, listen = globalThis.addEventListener;
  const spy = vi.spyOn(globalThis, 'addEventListener').mockImplementation((type, fn) => listen.call(globalThis, type, fn, { signal }));
  window.WS.startApp();
  spy.mockRestore();
  frames.advance(.1);

  return { user: userEvent.setup({ delay: null }), scene, sound, frames };
}

/** Undo everything mountPage did, as leaving the page would. The setup file calls it after each test. */
export function leavePage() {
  listeners?.abort();
  vi.useRealTimers(); // drops the timeouts still waiting
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete window.WS;
  delete window.flightReport;
  document.head.replaceChildren();
  document.body.replaceChildren();
  document.body.className = '';
  history.replaceState(null, '', '/');
}

/** Press the start card's button and wait for the sound's answer. */
export async function pressBoard(user, name = 'Board') {
  await user.click(screen.getByRole('button', { name }));
  await new Promise(setImmediate);
}

/** Open the page and board. */
export async function mountFlying(options) {
  const mounted = mountPage(options);
  await pressBoard(mounted.user);
  return mounted;
}

/** Drag a slider's handle. user-event cannot move one, so after the press this does what the browser does. */
export async function slideTo(user, slider, value) {
  await user.click(slider);
  slider.value = value;
  slider.dispatchEvent(new Event('input', { bubbles: true }));
}

export const slider = name => screen.getByRole('slider', { name });
/** Where a slider's handle is. */
export const sliderAt = name => Number(slider(name).value);
