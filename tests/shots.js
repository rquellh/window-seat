// Not a test: takes screenshots of the piece to look at, into tests/out/shots/.
// `npm run shots` takes them all; `node tests/shots.js 80 143` takes only those moments of the preview.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from '@playwright/test';

const PORT = 8030, SITE = `http://127.0.0.1:${PORT}/`;
const ROOT = fileURLToPath(new URL('..', import.meta.url)), OUT = fileURLToPath(new URL('./out/shots/', import.meta.url));
const MOMENTS = [8, 33, 58, 66, 80, 110, 123, 143, 157];
const desktop = { viewport: { width: 1280, height: 800 } }, phone = devices['Pixel 7'];

const only = process.argv.slice(2).map(Number);
if (only.some((t) => !(t >= 0 && t < 180))) throw new Error('Give times in the preview, in seconds (0 to 179).');
mkdirSync(OUT, { recursive: true });

async function startServer() {
  const server = spawn('python3', ['serve.py', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
  for (let i = 0; i < 100; i++) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    if (server.exitCode !== null) throw new Error(`The server stopped. Is something already using port ${PORT}?`);
    if (await fetch(SITE).then((r) => r.ok, () => false)) return server;
  }
  server.kill();
  throw new Error('The server did not start.');
}

/** Open an address in a new page, run `look` on it, and print what went wrong on the page. */
async function visit(browser, name, device, address, look) {
  const page = await browser.newPage(device);
  page.on('console', (m) => m.type() === 'error' && console.log(`  ${name}: console error: ${m.text()}`));
  page.on('pageerror', (e) => console.log(`  ${name}: uncaught error: ${e.message}`));
  await page.goto(SITE + address);
  await page.waitForFunction(() => window.flightReport);
  await page.evaluate(() => document.fonts.ready);
  await look(page);
  await page.close();
}

const snap = async (page, name) => { await page.screenshot({ path: `${OUT}${name}.jpg`, quality: 85 }); };

/** Board a little before t, fly up to it with the controls faded, and take the picture. */
async function fly(browser, name, device, t, plan = 'preview') {
  await visit(browser, name, device, `?flight=${plan}&at=${Math.max(0, t - 4)}`, async (page) => {
    await page.getByTestId('pass-board').click();
    await page.waitForFunction(() => window.flightReport().mode === 'fly');
    const fps = await page.evaluate(() => new Promise((done) => {
      let frames = 0; const start = performance.now();
      requestAnimationFrame(function count(now) { if (now - start > 2000) done(frames / 2); else { frames++; requestAnimationFrame(count); } });
    }));
    await page.evaluate(() => document.body.classList.add('idle'));
    await page.waitForFunction((at) => window.flightReport().t >= at, t);
    await snap(page, name);
    const r = await page.evaluate(() => window.flightReport());
    console.log(`${name}: ${fps} fps, ${r.phase}, ${r.song ?? 'no song'} (${r.score}), ${r.picture}`);
  });
}

const server = await startServer();
let browser;
try {
  browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--mute-audio'] });
  for (const t of only.length ? only : MOMENTS) await fly(browser, `flight-${t}`, desktop, t);

  if (!only.length) {
    let dusk;
    await visit(browser, 'gate', desktop, '', async (page) => {
      await snap(page, 'gate');
      await page.getByTestId('pass-credits-toggle').click();
      await snap(page, 'credits');
      dusk = await page.evaluate(() => { // the latest moment of the full flight that plays the longest title
        const flight = window.WS.createFlight('full'), { list, where } = window.WS.music;
        const longest = list.reduce((a, b) => (b.title.length > a.title.length ? b : a));
        for (let t = flight.duration - 60; t > 0; t -= 10) if (list[where(t, flight.at(t).sky).i] === longest) return t;
      });
    });
    await fly(browser, 'dusk-longest-title', desktop, dusk, 'full');
    await visit(browser, 'landed', desktop, '?at=178', async (page) => {
      await page.getByTestId('pass-board').click();
      await page.getByTestId('pass-arrived').waitFor();
      await page.waitForFunction(() => getComputedStyle(document.getElementById('pass')).opacity === '1'
        && document.getAnimations().every((a) => a.playState === 'finished'));
      await snap(page, 'landed');
    });
    await visit(browser, 'phone-gate', phone, '', (page) => snap(page, 'phone-gate'));
    await fly(browser, 'phone-flight', phone, 80);
  }
  console.log(`Pictures are in ${OUT}`);
} finally {
  await browser?.close();
  server.kill();
}
