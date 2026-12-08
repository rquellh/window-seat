// Not a test: takes screenshots of the piece to look at, into tests/out/shots/.
// `npm run shots` takes them all; `node tests/shots.ts 80 143` takes only those moments of the preview,
// and `node tests/shots.ts tromso 80 143` those of the flight to Tromsø. PORT=8040 uses another port.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from '@playwright/test';
import type { Browser, BrowserContextOptions, Page } from '@playwright/test';
import { createServer } from 'vite';
import { createFlight } from '../src/flight.ts';
import { drawPlaylist, slug, songAt, TRACKS } from '../src/music.ts';
import { isRouteId } from '../src/routes.ts';
import type { FlightKind, RouteId } from '../src/types.ts';

const PORT = Number(process.env.PORT ?? 8030);
const SITE = `http://127.0.0.1:${PORT}/`;
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = fileURLToPath(new URL('./out/shots/', import.meta.url));
const MOMENTS = [8, 33, 58, 66, 80, 110, 123, 143, 157];
/** The same songs every time. */
const SONGS = TRACKS.map(slug);
const desktop: BrowserContextOptions = { viewport: { width: 1280, height: 800 } };
const phone: BrowserContextOptions = devices['Pixel 7'];

interface Visit {
  name: string;
  device: BrowserContextOptions;
  address?: string;
}

interface Trip {
  name: string;
  device: BrowserContextOptions;
  t: number;
  kind?: FlightKind;
  route?: RouteId;
}

/** Open an address in a new page, run `look` on it, and print what went wrong on the page. */
async function visit(
  browser: Browser,
  { name, device, address = '' }: Visit,
  look: (page: Page) => Promise<void>,
): Promise<void> {
  const page = await browser.newPage(device);
  page.on('console', (message) => {
    if (message.type() === 'error') {
      print(`  ${name}: console error: ${message.text()}`);
    }
  });
  page.on('pageerror', (error) => {
    print(`  ${name}: uncaught error: ${error.message}`);
  });
  await page.goto(SITE + address);
  await page.waitForFunction(() => typeof window.flightReport === 'function');
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await look(page);
  await page.close();
}

async function snap(page: Page, name: string): Promise<void> {
  await page.screenshot({ path: `${OUT}${name}.jpg`, quality: 85 });
}

/** Frames a second, counted for two seconds. */
function frameRate(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const start = performance.now();
        let frames = 0;
        function count(now: number): void {
          if (now - start > 2000) {
            resolve(frames / 2);
            return;
          }
          frames++;
          requestAnimationFrame(count);
        }
        requestAnimationFrame(count);
      }),
  );
}

const print = (line: string): boolean => process.stdout.write(`${line}\n`);

/** Board a little before t, fly up to it with the controls faded, and take the picture. */
async function fly(browser: Browser, trip: Trip): Promise<void> {
  const { name, device, t, kind = 'preview', route = 'savannah' } = trip;
  const address = `?to=${route}&flight=${kind}&songs=${SONGS.join(',')}&at=${Math.max(0, t - 4)}`;
  await visit(browser, { name, device, address }, async (page) => {
    await page.getByTestId('pass-board').click();
    await page.waitForFunction(() => window.flightReport().mode === 'fly');
    const fps = await frameRate(page);
    await page.evaluate(() => document.body.classList.add('idle'));
    await page.waitForFunction((at) => window.flightReport().t >= at, t);
    await snap(page, name);
    const r = await page.evaluate(() => window.flightReport());
    print(`${name}: ${fps} fps, ${r.phase}, ${r.song ?? 'no song'} (${r.score}), ${r.picture}`);
  });
}

/** The latest moment of the full flight that plays the song with the longest title. */
function longestTitle(): number {
  const flight = createFlight('full', 'savannah');
  const playlist = drawPlaylist({ wanted: SONGS });
  const longest = TRACKS.reduce((a, b) => (b.title.length > a.title.length ? b : a));
  let t = flight.duration - 60;
  while (t > 0 && playlist[songAt(playlist, t, flight.at(t).sky).i] !== longest) {
    t -= 10;
  }
  return t;
}

async function shootAll(browser: Browser): Promise<void> {
  for (const t of MOMENTS) {
    await fly(browser, { name: `flight-${t}`, device: desktop, t });
  }
  await visit(browser, { name: 'gate', device: desktop }, async (page) => {
    await snap(page, 'gate');
  });
  await fly(browser, {
    name: 'dusk-longest-title',
    device: desktop,
    t: longestTitle(),
    kind: 'full',
  });
  await visit(browser, { name: 'landed', device: desktop, address: '?at=178' }, async (page) => {
    await page.getByTestId('pass-board').click();
    await page.getByTestId('pass-arrived').waitFor();
    await page.waitForFunction(() => {
      const pass = document.querySelector('#pass');
      const still = document.getAnimations().every((a) => a.playState === 'finished');
      return pass && getComputedStyle(pass).opacity === '1' && still;
    });
    await snap(page, 'landed');
  });
  await visit(browser, { name: 'phone-gate', device: phone }, (page) => snap(page, 'phone-gate'));
  await fly(browser, { name: 'phone-flight', device: phone, t: 80 });
}

const asked = process.argv.slice(2);
const route = asked.find(isRouteId) ?? 'savannah';
const times = asked.filter((word) => !isRouteId(word)).map(Number);
const only = asked.includes(route) && times.length === 0 ? [0, ...MOMENTS] : times;
if (only.some((t) => !(t >= 0 && t < 180))) {
  throw new Error('Give times in the preview, in seconds (0 to 179).');
}
mkdirSync(OUT, { recursive: true });

const server = await createServer({
  root: ROOT,
  logLevel: 'warn',
  server: { port: PORT, strictPort: true, hmr: false },
});
let browser: Browser | undefined;
try {
  await server.listen();
  browser = await chromium.launch({
    channel: 'chrome',
    args: ['--use-angle=metal', '--enable-gpu', '--mute-audio'],
  });
  for (const t of only) {
    await fly(browser, {
      name: route === 'savannah' ? `flight-${t}` : `${route}-${t}`,
      device: desktop,
      t,
      route,
    });
  }
  if (only.length === 0) {
    await shootAll(browser);
  }
  print(`Pictures are in ${OUT}`);
} finally {
  await browser?.close();
  await server.close();
}
