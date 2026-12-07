import { readFileSync } from 'node:fs';
import { compileFunction } from 'node:vm';

export const SITE = new URL('../../site/', import.meta.url);

/**
 * Runs the named site scripts (loadSite('flight', 'music')) with a bare window of their own, and returns its WS.
 * They compile in this realm, not a new context, so their arrays and objects compare normally with toEqual.
 */
export function loadSite(...names) {
  const window = {};
  for (const name of names) {
    const file = new URL(`${name}.js`, SITE);
    compileFunction(readFileSync(file, 'utf8'), ['window'], { filename: file.pathname })(window);
  }
  return window.WS;
}
