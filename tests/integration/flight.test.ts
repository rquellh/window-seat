// The flight going by: what the picture and the sound are told, and landing.
import { describe, expect, it } from 'vitest';
import {
  mountFlying,
  mountPage,
  pressBoard,
  screen,
  setLevel,
  slider,
  sliderAt,
  slideTo,
  within,
} from '../support/mount.ts';
import type { Mounted } from '../support/mount.ts';

/** Jump to the last 3 seconds, land, and wait for the card to come back. */
async function land({ user, frames }: Pick<Mounted, 'user' | 'frames'>): Promise<void> {
  await slideTo(user, slider('Position along the flight'), 1);
  frames.advance(6);
}

describe('on the way', () => {
  it('tells the picture and the sound of each moment as it comes', async () => {
    const { scene, sound, frames } = await mountFlying();

    frames.advance(28);

    expect(scene.events).toEqual(['welcome', 'chime', 'takeoff']);
    expect(sound.events).toEqual(['welcome', 'chime', 'takeoff']);
  });

  it('keeps flying in a hidden tab', async () => {
    const { sound, frames } = await mountFlying();

    frames.advanceHidden(28);

    expect(sound.events).toEqual(['welcome', 'chime', 'takeoff']);
    expect(sliderAt('Position along the flight')).toBeCloseTo(28 / 180, 2);
  });

  it('asks for a calm picture when the visitor wants less motion', async () => {
    const { scene } = await mountFlying({ reducedMotion: true });

    expect(scene.info.reduced).toBe(true);
  });
});

describe('landing', () => {
  it('stamps the card Arrived, offers another flight and puts the controls away', async () => {
    const mounted = await mountFlying();

    await land(mounted);

    expect(screen.getByText('Arrived')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Fly again' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Board' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pause' })).not.toBeInTheDocument();
    expect(mounted.sound.status).toBe('finished');
  });

  it('flies again from the start', async () => {
    const mounted = await mountFlying();
    const { user, scene, sound, frames } = mounted;
    await setLevel(user, 'Shade', 1);
    await land(mounted);

    await user.click(screen.getByRole('button', { name: 'Fly again' }));

    expect(screen.getByText('Arrived')).not.toBeVisible();

    await pressBoard(user);
    frames.advance(6);

    expect(scene.drawn.t).toBeCloseTo(6, 1);
    expect(scene.drawn.shade).toBe(0);
    expect(sliderAt('Position along the flight')).toBeCloseTo(6 / 180, 2);
    expect(sliderAt('Shade')).toBe(0);
    expect(sound.status).toBe('playing');
    expect(sound.events).toEqual(['welcome']);
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
  });

  it('shows the flight flown, then goes back to its gate, where you can choose another flight', async () => {
    const mounted = await mountFlying({ address: '?to=tromso' });
    const { user, scene, frames } = mounted;
    await land(mounted);
    const notOnTheBoard = { ignore: 'label *' };
    const card = within(screen.getByRole('region', { name: 'Flight from Oslo to Tromsø' }));
    expect(card.getByText('OSL', notOnTheBoard)).toBeVisible();
    expect(card.getByText('TOS', notOnTheBoard)).toBeVisible();
    expect(card.getByText('Oslo to Tromsø', notOnTheBoard)).toBeVisible();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(screen.getByText('Departures')).not.toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Fly again' }));
    frames.advance(0.1);

    expect(scene.drawn).toMatchObject({ route: 'tromso', t: 0 });
    expect(screen.getByRole('radio', { name: /^Oslo to Tromsø/ })).toBeChecked();

    await user.click(screen.getByRole('radio', { name: /^Seattle to Juneau/ }));
    frames.advance(2);
    await pressBoard(user);
    frames.advance(1);

    expect(scene.drawn.route).toBe('juneau');
    expect(scene.drawn.t).toBeCloseTo(1, 1);
  });

  it('flies again from the start even if the link began part way along', async () => {
    const mounted = await mountFlying({ address: '?at=90' });
    await land(mounted);

    await mounted.user.click(screen.getByRole('button', { name: 'Fly again' }));
    await pressBoard(mounted.user);
    mounted.frames.advance(6);

    expect(mounted.scene.drawn.t).toBeCloseTo(6, 1);
  });

  it('asks you to Board again, even if the sound had trouble the first time', async () => {
    const { user, sound, frames } = mountPage();
    sound.broken = true;
    await pressBoard(user);
    sound.broken = false;
    await pressBoard(user, 'Sound could not start. Try again');
    await land({ user, frames });

    await user.click(screen.getByRole('button', { name: 'Fly again' }));

    expect(screen.getByRole('button', { name: 'Board' })).toBeVisible();
  });
});
