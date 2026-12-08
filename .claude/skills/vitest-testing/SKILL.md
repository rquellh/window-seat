---
name: vitest-testing
description: Expert at writing, debugging, and fixing Window Seat's Vitest tests - integration tests that open the real page in jsdom (with only the picture, sound and clock replaced), and Node unit tests of the flight timeline, the songs and the captain's announcements. Use when testing the start card, a control, captions or landing, adding a rule for songs or the timeline, or fixing failing Vitest tests.
allowed-tools: Read, Edit, Write, Glob, Grep, Bash(npx vitest*), Bash(npm test*), Bash(npm run test*)
---

# Vitest testing - Window Seat

**How** to write Vitest tests. For **what** to test at which layer, use `test-planning`. For Playwright and sound tests, use `e2e-testing`.

## 1. Principles

1. **Write tests. Not too many. Mostly integration.** Open the real page and use it.
2. **Replace only the edges, never the site's own modules.** The edges are the picture (`createScene`), the sound (`createSound`), the screen and its clock, the worker, `matchMedia` and the address. Everything else in `src/`, and `index.html`, is always the real one. No `vi.mock`.
3. **Find things as a person does**, by role and name.
4. **Test behavior.** Assert what a person sees, or what an edge was asked for. Never private state; `window.flightReport()` is for the E2E tests.
5. **Keep tests readable.** Linear, no if/else, plain words, US English.

## 2. Quick reference

| Item                                              | Where                         |
| ------------------------------------------------- | ----------------------------- |
| Config (two projects)                             | `vitest.config.ts`            |
| Integration tests (project `integration`, jsdom)  | `tests/integration/*.test.ts` |
| Unit tests (project `unit`, Node)                 | `tests/unit/*.test.ts`        |
| Opening the page, and helpers                     | `tests/support/mount.ts`      |
| The fakes                                         | `tests/support/browser.ts`    |
| Setup (matchers; leaves the page after each test) | `tests/support/setup.ts`      |

| To run           | Command                                                            |
| ---------------- | ------------------------------------------------------------------ |
| Everything       | `npm test`                                                         |
| Watch            | `npm run test:watch`                                               |
| One project      | `npx vitest run --project integration` or `--project unit`         |
| One file         | `npx vitest run tests/integration/controls.test.ts`                |
| One test by name | `npx vitest run tests/integration/controls.test.ts -t "space bar"` |

## 3. Opening the page

```ts
import { describe, expect, it } from 'vitest';
import { mountFlying, screen, slider, sliderAt, slideTo } from '../support/mount.ts';
```

Import `screen`, `within` and the type `UserEvent` from `mount.ts`, not from Testing Library. Never import `userEvent`: the mount gives you `user`.

| Helper                                                          | What it does                                                                      |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `mountPage({ address, reducedMotion })`                         | Opens the page at the gate. `address` is a query string, such as `'?flight=full'` |
| `await mountFlying(options)`                                    | The same, then boards                                                             |
| `await pressBoard(user, name?)`                                 | Presses Board and waits for the sound's answer                                    |
| `await slideTo(user, slider('Position along the flight'), 0.6)` | Drags a slider's handle, which user-event cannot do                               |
| `icon(name)`, `await setLevel(user, 'Shade', 0.6)`              | Finds a control's icon; presses it, drags the slider that opens, and closes it    |
| `slider(name)`, `sliderAt(name)`                                | Finds a slider; where its handle is, as a number                                  |

Both mounts return `{ user, scene, sound, frames }`. Mount in each test, not in `beforeEach`. Nothing needs undoing: the setup file does it.

The page has its real styles, so `toBeVisible()` knows about the card being put away, captions, and controls that faded. Nothing is laid out, though: sizes, places and phone layouts belong to the E2E tests.

## 4. The fakes

| Fake     | A test reads                                                                                 | A test sets                                  |
| -------- | -------------------------------------------------------------------------------------------- | -------------------------------------------- |
| `scene`  | `drawn` (the state last drawn: `t`, `p`, `shade`...), `info`, `soughtTo`, `events`, `card()` | `cardInView`, `window`                       |
| `sound`  | `status` (silent, playing, paused, finished), `levels`, `soughtTo`, `events`                 | `song`, `broken`                             |
| `frames` |                                                                                              | `advance(seconds)`, `advanceHidden(seconds)` |

Each fake implements the real interface, `Scene` or `Sound` in `src/types.ts`. If those change, `npm run typecheck` says what the fake lacks.

### Time

Time moves only when a test draws frames, and the page's timeouts move with it:

```ts
it('fades the controls after 5 seconds, until the mouse moves', async () => {
  const { user, frames } = await mountFlying();
  const pause = screen.getByRole('button', { name: 'Pause' });
  frames.advance(4.5);
  expect(pause).toBeVisible();

  frames.advance(1);
  expect(pause).not.toBeVisible();

  await user.pointer({ target: theView(), coords: { clientX: 10, clientY: 10 } });
  expect(pause).toBeVisible();
});
```

- The mount fakes only `setTimeout` and `clearTimeout`. Do not call `vi.useFakeTimers()` yourself.
- Do not use `findBy*` or `waitFor`: they wait on the timers the mount has stopped. Everything answers at once, except boarding, which `pressBoard` waits for.
- The page updates its sliders, and asks which song is playing, about every 0.2 s. Draw at least that much before checking.
- Compare times with `toBeCloseTo`. Long waits are slow: jump with the slider instead of drawing half an hour of frames.

### The sound on its own

```ts
it('says so when the sound cannot start, and lets you try again', async () => {
  const { user, sound } = mountPage();
  sound.broken = true;

  await pressBoard(user);

  const tryAgain = 'Sound could not start. Try again';
  expect(screen.getByRole('button', { name: tryAgain })).toBeVisible();
  // ...
```

A song is a real one from `TRACKS`:

```ts
const theSong = (title: string) => TRACKS.find((song) => song.title === title)!;

sound.song = theSong('Foggy Window');
frames.advance(1);
```

## 5. Finding and using things

```ts
screen.getByRole('region', { name: 'Departures' }); // the start card
screen.getByRole('radio', { name: '45 min flight' });
screen.getByRole('img', { name: /airplane window/ }); // the picture
screen.getByRole('button', { name: 'Pause' }); // or Play
slider('Position along the flight');
screen.getByRole('button', { name: 'Music' }); // or Plane, People, Captain, Shade: it opens slider('Music')
screen.getByRole('radio', { name: /^Oslo to Tromsø/ });
screen.getByText(/^Good evening, folks/); // a caption
```

Always act through `user`, never `fireEvent`:

```ts
await user.click(screen.getByRole('button', { name: 'Fly again' }));
await user.keyboard(' ');
```

A drag on the window is a pointer held down and moved. `drag` in `mount.ts` does it; the fake window is at 400, 100 and is 200 wide and 400 tall:

```ts
await drag(user, [
  [500, 200],
  [500, 300],
]);
frames.advance(0.1);

expect(scene.drawn.shade).toBe(0.25);
expect(sliderAt('Shade')).toBe(0.25);
```

### Gone, or only hidden

Role queries leave out what is hidden; text queries do not. Captions, the song's name and the Arrived stamp stay in the page:

```ts
// not on the screen, by role
expect(screen.queryByRole('button', { name: 'Board' })).not.toBeInTheDocument();
// still in the page, but hidden
expect(screen.getByText('Arrived')).not.toBeVisible();
```

Faded controls (opacity 0) are still found by role. Check them with `toBeVisible()`.

## 6. The shape of a test

A line on what the file covers, imports, small helpers, then `describe` blocks named for what a person knows ("the shade", "landing"). Test names say what a person sees or can do. Each test mounts, acts, then asserts, with blank lines between:

```ts
it('jumps while paused, and stays paused', async () => {
  const { user, scene, sound, frames } = await mountFlying();
  await user.click(screen.getByRole('button', { name: 'Pause' }));

  await slideTo(user, slider('Position along the flight'), 0.5);
  frames.advance(5);

  expect(scene.drawn.t).toBe(90);
  expect(sound.soughtTo).toBe(90);
  expect(sound.status).toBe('paused');
});
```

Check that a new test can fail: break a **copy** of the source file and run against that.

## 7. Unit tests (Node)

For rules every song and announcement must keep, and for the flight timeline. There is no page: import the real modules. The songs and the captain's recording are in `public/`.

```ts
import { createFlight } from '../../src/flight.ts';
import { drawPlaylist, LULL, slug, songAt, TRACKS } from '../../src/music.ts';
```

A rule goes in once, for every entry (`describe.each(TRACKS)` in `music.test.ts`), never one test per song:

```ts
it('can be credited', () => {
  expect(track.title).toMatch(/\S/);
  expect(track.artist).toMatch(/\S/);
  expect(track.url).toMatch(/^https:\/\/\S+$/);
  expect(['CC0', 'CC BY 3.0', 'CC BY 4.0']).toContain(track.license); // the ones app.ts can link
});
```

The timeline is tested for every flight at once, with `describe.each` over preview and full of each route (`flight.test.ts`):

```ts
it('breaks through the cloud when sky is 0', () => {
  const { t } = flight.events.find((e) => e.name === 'breakthrough')!;
  expect(flight.at(t)).toMatchObject({ sky: 0, phase: 'climb', cloud: 1 });
});
```

## 8. Never

- Build a page by hand, or replace one of the site's own modules
- Use `fireEvent`, test ids, `findBy*`, `waitFor`, real waiting or your own fake timers
- Use `getBy*` to check that something is absent (it throws): use `queryBy*`
- Repeat an integration test for every song
- Bend an assertion to get past a site bug: report the bug
- Silence a jsdom "not implemented" error: fill the gap in `tests/support/browser.ts`
