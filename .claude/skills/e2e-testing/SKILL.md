---
name: e2e-testing
description: Expert at writing, debugging, running, and fixing the Playwright E2E (browser) tests for Window Seat. Use when the user asks about E2E or browser tests, Playwright, specs, page objects, data-testid attributes, flightReport() (the state report the page exposes for tests), the ?flight= and ?at= addresses, screenshots of the piece, debugging a browser test failure, or running the E2E suite. Applies this project's browser testing standards with strict enforcement.
allowed-tools: Read, Edit, Write, Glob, Grep, Bash(npm run test:e2e*), Bash(npm run test:sound*), Bash(npm run shots*), Bash(npx playwright test*), TodoWrite
---

# E2E Testing Skill - Window Seat

You are an expert Playwright test engineer for Window Seat. You write, debug, run, and fix E2E tests following strict
best practices.

Window Seat is a static site in TypeScript, built with Vite: a departures board, a row of controls, and a flight drawn with
three.js and heard through Web Audio. Tests drive the installed Google Chrome, with its GPU (in software on GitHub's
machines), in two projects: `desktop` (1280x800) and `phone` (Pixel 7). Almost everything is drawn or heard, so tests
read it from the **state report**, `window.flightReport()`, never from pixels.

**Scope:** how to write E2E tests. For **what** to test at which layer, use `test-planning`. For Vitest, use
`vitest-testing`. Loudness is measured by the `sound` project (`tests/sound`, `npm run test:sound`), which renders the
mix in an OfflineAudioContext. For how the piece looks, take screenshots with `npm run shots`.

Every E2E test is slow and must earn its place.

---

## 1. Test IDs

Find elements by `data-testid`. The markup is in `index.html`. If one is missing, add it there first, as an
**attribute-only** change: never change text, ids, classes, structure, or styles to add one.

Pattern: `{component}` or `{component}-{element}`.

| Part                 | Test ids                                                                                                                                                                                                                         |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The departures board | `pass`, `pass-to-{route}`, `pass-preview`, `pass-full`, `pass-board`, `pass-arrived`, `pass-again`                                                                                                                               |
| The controls         | `controls`, `controls-play`, `controls-way`, `controls-shade`, `controls-music`, `controls-plane`, `controls-people`, `controls-captain`; for each of the last five, `-icon` (opens its slider) and `-level` (the line under it) |
| Over the picture     | `view` (the canvas), `song-card` (the link over the song's card), `song` (its name, when that is out of view), `caption` (the captain)                                                                                           |

```html
<button id="board" data-testid="pass-board">Board</button>
```

---

## 2. Page Objects

Page objects hold **locators, and methods of 4+ lines**. Tests call Playwright on the locators directly.

| Page object  | Part                                      | Methods                                                                 |
| ------------ | ----------------------------------------- | ----------------------------------------------------------------------- |
| `GatePage`   | the departures board, and the page itself | `waitForLoad()`                                                         |
| `FlightPage` | the picture, the controls, the report     | `waitForLoad()`, `report()`, `dragWindow()`, `dragUp()`, `songPlaces()` |

```typescript
export class GatePage {
  readonly page: Page;
  readonly board: Locator;
  // ...one locator for each test id

  constructor(page: Page) {
    this.page = page;
    this.board = page.getByTestId('pass-board');
    // ...
  }

  /** The scripts have run and the flight is waiting at the gate. */
  async waitForLoad(): Promise<void> {
    await expect(this.board).toBeVisible();
    await this.page.waitForFunction(() => typeof window.flightReport === 'function');
    const mode = await this.page.evaluate(() => window.flightReport!().mode);
    expect(mode, 'the mode before boarding').toBe('gate');
  }
```

- No wrappers for simple actions (`clickBoard()`), and no `goto()` methods.
- `report()` is the one short method, because every spec needs it.
- Keep every locator, used or not: they list the test ids there are.

---

## 3. Specs

1. **Page objects for all elements** - never `getByTestId()`, `getByRole()` or `locator()` in a spec
2. **`test.step()` around actions and checks**, named in plain words
3. **`{ test, expect }` from `./fixtures.ts`, and the `sitePage` fixture**
4. **`URLS` for addresses**, and `waitForLoad()` after every `goto` and every boarding
5. **One journey per test**

`tests/e2e/shade.test.ts`:

```typescript
test('dragging on the window lowers the shade', async ({ sitePage, hasTouch }) => {
  const gatePage = new GatePage(sitePage);
  const flightPage = new FlightPage(sitePage);

  await test.step('Board', async () => {
    await sitePage.goto(URLS.GATE);
    await gatePage.waitForLoad();
    await gatePage.board.click();
    await flightPage.waitForLoad();
    expect((await flightPage.report()).shade).toBe(0);
  });

  await test.step('Drag half way down the window', async () => {
    await flightPage.dragWindow({ touch: hasTouch });
  });

  await test.step('The shade is half down, and so are its slider and the line under its icon', async () => {
    await expect.poll(async () => (await flightPage.report()).shade).toBeCloseTo(0.5, 1);
    expect(Number(await flightPage.shade.inputValue())).toBeCloseTo(0.5, 1);
    const line = await flightPage.shadeLevel.boundingBox();
    expect(must(line).width).toBeCloseTo(20, -1);
  });
});
```

**One screen only**, with the reason:

```typescript
test.skip(isMobile, 'What happens when does not depend on the screen.');
```

### Errors fail the test

`sitePage` fails a test on any console error or uncaught error. If a test logs one, the site has a bug: fix or report
it. The only exception is an error the test causes on purpose, allowed as narrowly as possible at the top of that spec
(`no-recordings.test.ts`):

```typescript
// the browser logs each recording this test blocks, and nothing else may fail
test.use({
  allowedErrors: [
    /^console error: Failed to load resource: net::ERR_FAILED \(\S+\/music\/[\w-]+\.mp3\)$/,
  ],
});
```

---

## 4. Starting Places

Start a test with the address, not by clicking (`tests/e2e/vars.ts`):

```typescript
const SAME_SONGS = 'songs=foggy-window,blue-skies';

export const URLS = {
  /** Songs drawn at random. */
  SHUFFLED: './',
  GATE: `?${SAME_SONGS}`,
  GATE_TO: (route: string) => `?${SAME_SONGS}&to=${route}`,
  PREVIEW_AT: (seconds: number) => `?${SAME_SONGS}&at=${seconds}`,
  FULL_FLIGHT: (songs: Array<string>) => `?flight=full&songs=${songs.join(',')}`,
};
```

`?to=tromso` picks the route, and `?flight=preview` or `full` the flight; `?at=` starts it that many seconds along; `?songs=` picks the songs
it starts with. The test still clicks Board:
the browser allows sound only after a click. `?at=` and `?songs=` apply to the first flight only; Fly again
starts from the gate.

To move during a flight, fill its slider, from 0 to 1: `await flightPage.way.fill('1')` goes to 3 seconds before the end.

A browser condition goes in before `goto`, with `addInitScript` (`no-webgl.test.ts` makes every canvas refuse WebGL) or
`route` (`no-recordings.test.ts` blocks the music).

---

## 5. The State Report

`window.flightReport()` is built in `src/app.ts`, and typed as `FlightReport` in `src/types.ts`:

| Field           | Value                                                                                           |
| --------------- | ----------------------------------------------------------------------------------------------- |
| `mode`          | `gate`, `boarding`, `fly`, `pause`, `landed`                                                    |
| `route`         | `savannah`, `tromso`, `juneau`                                                                  |
| `kind`          | `preview`, `full`                                                                               |
| `t`, `duration` | seconds                                                                                         |
| `phase`         | the part of the flight, from `src/flight.ts`                                                    |
| `shade`         | 0 (up) to 1 (down)                                                                              |
| `song`          | the title of the recording that is really playing                                               |
| `score`         | `recorded`; `loading`; or `generated`, the score that plays if the recordings fail              |
| `picture`       | `3d`, or `2d` without WebGL                                                                     |
| `card`          | the Now Playing card: `{ song, shown }`, or null in 2D. `shown`: it is in view (not on a phone) |
| `window`        | the window's box on screen, in CSS pixels                                                       |

If a test needs something the report cannot say, **add it to the report**. Never read pixels, compare screenshots, or
guess positions. Asking for a report must change nothing.

---

## 6. Waiting

Never sleep, and never use `waitForLoadState`. Wait for an element, or poll the report:

```typescript
await expect.poll(flightPage.report.bind(flightPage)).toMatchObject({
  song: SONGS.GATE,
  score: 'recorded',
  card: { song: SONGS.GATE, shown: !isMobile },
});
```

Assert `score: 'recorded'` along with `song`: it says a recording is playing now.

Each test gets 60 seconds and each assertion 10. A test that is long by design gets `test.slow()` and a comment
(`playlist.test.ts`). Do not wait for a long stretch of flight: start just before the moment. Timing itself belongs to
the unit tests of `src/flight.ts`.

---

## 7. Files

```
tests/
├── e2e/
│   ├── change.test.ts         # Changing flights on the way
│   ├── flight.test.ts         # Boarding (both screens), the breakthrough, landing and Fly again
│   ├── routes.test.ts         # Every route can be chosen, boarded and flown (desktop)
│   ├── shade.test.ts          # Drag the shade, with a mouse and with a finger
│   ├── sliders.test.ts        # The upright sliders and the flight line, with a mouse and with a finger
│   ├── playlist.test.ts       # Every song loads and plays (desktop)
│   ├── no-webgl.test.ts       # The 2D picture (desktop)
│   ├── no-recordings.test.ts  # The generated score (desktop)
│   ├── layout.test.ts         # Everything fits on the screen (phone)
│   ├── pages/                 # Page objects
│   ├── fixtures.ts            # sitePage, allowedErrors
│   └── vars.ts                # URLS, songs
├── sound/                     # Loudness checks: the sound project
├── shots.ts                   # Screenshots to look at, not a test
└── out/                       # Reports, traces and screenshots (git-ignored)
```

A new song needs no new test: the playlist test reads the list from `src/music.ts`.

---

## 8. Commands

| Command                      | Purpose                                                               |
| ---------------------------- | --------------------------------------------------------------------- |
| `npm run test:e2e`           | The E2E tests, both screens: about a minute - **DEFAULT**             |
| `npm run test:sound`         | The loudness checks                                                   |
| `npm run shots`              | Screenshots into `tests/out/shots/`, with frame rates and page errors |
| `node tests/shots.ts 80 143` | Screenshots of only those seconds of the preview                      |

```bash
npx playwright test --project=desktop tests/e2e/shade.test.ts
npx playwright test --project=desktop --project=phone --grep "Blue Skies"
npx playwright show-report tests/out/report
```

The config starts its own Vite server on port 8010. Leave port 8000 alone: the owner uses it. There is no browser to
download: never run `npx playwright install`. Keep one worker, since each test needs the GPU to itself.

When a new test passes, prove it can fail: in a scratch copy, serve a broken version of a source file with
`page.route()`, rather than editing the site.
