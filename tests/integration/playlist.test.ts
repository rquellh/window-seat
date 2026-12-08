// Which songs a flight gets: new ones each time, as far as the page remembers.
import { describe, expect, it, vi } from 'vitest';
import { leavePage, mountFlying, mountPage, screen, slider, slideTo } from '../support/mount.ts';
import type { Mounted } from '../support/mount.ts';

/** Hear the first two songs of the flight. Returns them. */
function listen({ sound, frames }: Mounted) {
  const [gate, breakthrough] = [sound.playlist[0]!, sound.playlist[1]!];
  for (const song of [gate, breakthrough]) {
    sound.song = song;
    frames.advance(1);
  }
  return [gate, breakthrough];
}

async function flyAgain({ user, frames }: Mounted): Promise<void> {
  await slideTo(user, slider('Position along the flight'), 1);
  frames.advance(6);
  await user.click(screen.getByRole('button', { name: 'Fly again' }));
}

function expectOthers({ sound }: Mounted, before: Array<unknown>): void {
  expect(before).not.toContain(sound.playlist[0]);
  expect(before).not.toContain(sound.playlist[1]);
}

const BROKEN_STORAGE: Array<[name: string, breakIt: () => void]> = [
  ['is missing', () => vi.stubGlobal('localStorage', undefined)],
  [
    'refuses',
    () => {
      for (const method of ['getItem', 'setItem'] as const) {
        vi.spyOn(Storage.prototype, method).mockImplementation(() => {
          throw new Error('Not allowed');
        });
      }
    },
  ],
  ['holds rubbish', () => localStorage.setItem('window-seat-heard', '[oops')],
  ['holds something else', () => localStorage.setItem('window-seat-heard', '{"a": 1}')],
];

describe('the songs of a flight', () => {
  it('are new each time you fly again', async () => {
    const mounted = await mountFlying();
    const songs = listen(mounted);

    await flyAgain(mounted);

    expectOthers(mounted, songs);
  });

  it('are new when you come back another day', async () => {
    const mounted = await mountFlying();
    const songs = listen(mounted);
    leavePage();

    expectOthers(mountPage(), songs);
  });

  it('count as heard only if they really played', async () => {
    const { frames } = await mountFlying();

    frames.advance(90);

    expect(localStorage).toHaveLength(0);
  });

  it('start with the ones a link asks for, the first time', async () => {
    const mounted = await mountFlying({ address: '?songs=good-night,glory-hotel' });
    expect(listen(mounted).map((song) => song.title)).toEqual(['Good Night', 'Glory Hotel']);

    await flyAgain(mounted);

    expect(mounted.sound.playlist[0]!.title).not.toBe('Good Night');
  });

  it.each(BROKEN_STORAGE)('are new each time even if the storage %s', async (_, breakIt) => {
    breakIt();
    const mounted = await mountFlying();
    const songs = listen(mounted);

    await flyAgain(mounted);

    expectOthers(mounted, songs);
  });
});
