import { expect, test } from '@playwright/test';
import type { Meter } from './render.ts';
import { openBlank, render } from './render.ts';

const BREAKTHROUGH = 56; // seconds into the preview flight
type Stretch = [name: string, from: number, to: number];
const GROUND: Array<Stretch> = [
  ['at the gate', 0, 18],
  ['while taxiing', 18, 27],
];
const CRUISE: Array<Stretch> = [
  ['cruise', 66, 84],
  ['turbulence', 84, 96],
  ['the second cruise', 96, 120],
];

let mix: Meter;
let music: Meter;
let cabin: Meter;
let fallback: Meter;

test.beforeAll(async ({ browser, baseURL }) => {
  const page = await browser.newPage();
  await openBlank(page, baseURL!);
  // the captain is only in the mix: music and cabin are compared without him
  [mix, music, cabin, fallback] = await Promise.all([
    render(page, { seconds: 196, levels: { music: 0.8, cabin: 0.8 }, captain: true }),
    render(page, { seconds: 120, levels: { music: 0.8, cabin: 0 } }),
    render(page, { seconds: 120, levels: { music: 0, cabin: 0.8 } }),
    render(page, { seconds: 84, levels: { music: 0.8, cabin: 0 }, recordings: false }),
  ]);
  await page.close();
});

test('the sound never breaks or clips', () => {
  for (const [name, sound] of Object.entries({ mix, music, cabin, fallback })) {
    expect(sound.errors, `errors in the ${name}`).toEqual([]);
    expect(sound.broken, `samples of the ${name} that are not numbers`).toBe(0);
    expect(sound.peak, `peak of the ${name}, in dBFS`).toBeLessThan(-0.5); // -1.5 today; clipping starts at 0
  }
});

for (const [name, from, to] of GROUND) {
  test(`the music is easy to hear ${name}`, () => {
    // -25 was too weak; -17.5 and -16.5 today
    expect(music.lufs(from, to), `music ${name}, in LUFS`).toBeGreaterThan(-20);
  });
}

for (const [name, from, to] of CRUISE) {
  test(`above the clouds, in ${name}, the music leads and the cabin is still there`, () => {
    const levels = {
      mix: mix.lufs(from, to),
      music: music.lufs(from, to),
      cabin: cabin.lufs(from, to),
    };
    const shown = `LUFS: ${JSON.stringify(levels)}`;
    // about -14.5 today: as loud as any streamed song
    expect(levels.mix, `mix; ${shown}`).toBeGreaterThan(-16.5);
    expect(levels.mix, `mix; ${shown}`).toBeLessThan(-13);
    // -28 could not be heard; about -19 today
    expect(levels.cabin, `cabin; ${shown}`).toBeGreaterThan(-22);
    // 3 to 4 dB today; any closer and the plane covers the song
    expect(levels.music - levels.cabin, `music over cabin, in dB; ${shown}`).toBeGreaterThan(2);
  });
}

test('the breakthrough goes near silent, then the music hits', () => {
  const lull = mix.lufs(BREAKTHROUGH + 0.5, BREAKTHROUGH + 0.8);
  const hit = mix.lufs(BREAKTHROUGH + 0.9, BREAKTHROUGH + 1.1);
  const shown = `LUFS: ${JSON.stringify({ before: mix.lufs(BREAKTHROUGH - 1, BREAKTHROUGH), lull, hit })}`;
  expect(lull, `the lull; ${shown}`).toBeLessThan(-45); // about -53 today: only the record's crackle
  expect(hit, `the hit; ${shown}`).toBeGreaterThan(-17); // about -13 today: full volume within a tenth of a second
});

test('the sound plays on after landing, then fades to nothing', () => {
  const ending = [180, 184, 188, 191, 194].map((t) => mix.lufs(t, t + 2));
  const shown = `LUFS from 180, 184, 188, 191 and 194 s: ${ending.join(', ')}`;
  expect(ending[0], shown).toBeGreaterThan(-20); // the last chord, about -15 today
  expect(ending[3], shown).toBeLessThan(ending[0]! - 15); // well into the fade
  expect(ending[4], shown).toBeLessThan(-80); // silence
});

test('if the recordings cannot load, generated music plays above the clouds', () => {
  expect(fallback.lufs(66, 84), 'generated music in the cruise, in LUFS').toBeGreaterThan(-18); // -14.5 today
});
