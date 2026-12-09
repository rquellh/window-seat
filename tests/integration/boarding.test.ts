// Pressing Board: from the start card into the air.
import { describe, expect, it } from 'vitest';
import { mountFlying, mountPage, pressBoard, screen, sliderAt } from '../support/mount.ts';

describe('boarding', () => {
  it('puts the start card away, brings the controls and starts the sound', async () => {
    const { user, sound } = mountPage();

    await pressBoard(user);

    expect(screen.queryByRole('button', { name: 'Board' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeVisible();
    expect(sound.status).toBe('playing');
    expect(sound.levels).toEqual({ music: 0.8, plane: 0.8, people: 0.8, captain: 0.3 });
  });

  it('starts the preview, a tenth of the way along after 18 seconds', async () => {
    const { user, scene, frames } = mountPage();

    await pressBoard(user);
    frames.advance(18);

    expect(sliderAt('Position along the flight')).toBeCloseTo(0.1, 2);
    expect(scene.drawn.p).toBeCloseTo(0.1, 2);
  });

  it('starts the long flight when it is chosen, a tenth of the way along after 270 seconds', async () => {
    const { user, scene, frames } = mountPage();

    await user.click(screen.getByRole('radio', { name: '45 min flight' }));
    await pressBoard(user);
    frames.advance(270);

    expect(sliderAt('Position along the flight')).toBeCloseTo(0.1, 2);
    expect(scene.drawn.p).toBeCloseTo(0.1, 2);
  });

  it('starts part way along when the link says so', async () => {
    const { scene, sound, frames } = await mountFlying({ address: '?at=90' });

    frames.advance(1);

    expect(scene.soughtTo).toBe(90);
    expect(sound.soughtTo).toBe(90);
    expect(scene.drawn.t).toBeCloseTo(91, 1);
    expect(sliderAt('Position along the flight')).toBeCloseTo(0.5, 1);
  });

  it('says so when the sound cannot start, and lets you try again', async () => {
    const { user, sound } = mountPage();
    sound.broken = true;

    await pressBoard(user);

    const tryAgain = 'Sound could not start. Try again';
    expect(screen.getByRole('button', { name: tryAgain })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Pause' })).not.toBeInTheDocument();

    sound.broken = false;
    await pressBoard(user, tryAgain);

    expect(screen.getByRole('button', { name: 'Pause' })).toBeVisible();
    expect(sound.status).toBe('playing');
  });
});
