// The controls during a flight: pausing, the sliders and the window shade.
import { describe, expect, it } from 'vitest';
import {
  drag,
  icon,
  mountFlying,
  screen,
  setLevel,
  slider,
  sliderAt,
  slideTo,
  theView,
} from '../support/mount.ts';

describe('pausing', () => {
  it('stops the flight and the sound with Pause, and goes on from there with Play', async () => {
    const { user, scene, sound, frames } = await mountFlying();
    frames.advance(10);

    await user.click(screen.getByRole('button', { name: 'Pause' }));
    frames.advance(10);

    expect(scene.drawn.t).toBeCloseTo(10, 1);
    expect(sound.status).toBe('paused');

    await user.click(screen.getByRole('button', { name: 'Play' }));
    frames.advance(3);

    expect(scene.drawn.t).toBeCloseTo(13, 1);
    expect(sound.status).toBe('playing');
    expect(screen.getByRole('button', { name: 'Pause' })).toBeVisible();
  });

  it('does the same with the space bar', async () => {
    const { user, scene, sound, frames } = await mountFlying();
    frames.advance(10);

    await user.keyboard(' ');
    frames.advance(10);

    expect(scene.drawn.t).toBeCloseTo(10, 1);
    expect(sound.status).toBe('paused');

    await user.keyboard(' ');
    frames.advance(5);

    expect(scene.drawn.t).toBeCloseTo(15, 1);
    expect(sound.status).toBe('playing');
  });

  it('pauses only once when the space bar presses the Pause button', async () => {
    const { user, sound } = await mountFlying();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Pause' })).toHaveFocus();

    await user.keyboard(' ');

    expect(screen.getByRole('button', { name: 'Play' })).toBeVisible();
    expect(sound.status).toBe('paused');
  });
});

describe('the space bar', () => {
  it.each([
    ['Pause and Play', 'Pause', 'Play'],
    ['an icon, to open and close its slider', 'Music', 'Music'],
  ])('still pauses after clicks on %s', async (_name, first, second) => {
    const { user, sound } = await mountFlying();
    await user.click(icon(first));
    await user.click(icon(second));

    await user.keyboard(' ');

    expect(sound.status).toBe('paused');
  });

  it('pauses while a slider is open', async () => {
    const { user, sound } = await mountFlying();
    await user.click(icon('Music'));

    await user.keyboard(' ');

    expect(sound.status).toBe('paused');
    expect(slider('Music')).toBeVisible();
  });
});

describe('the Atlanta to Savannah slider', () => {
  it('jumps the picture and the sound, and flies on from there', async () => {
    const { user, scene, sound, frames } = await mountFlying();

    await slideTo(user, slider('Position along the flight'), 0.5);

    expect(scene.soughtTo).toBe(90);
    expect(sound.soughtTo).toBe(90);

    frames.advance(5);

    expect(scene.drawn.t).toBeCloseTo(95, 1);
  });

  it('jumps while paused, and stays paused', async () => {
    const { user, scene, sound, frames } = await mountFlying();
    await user.click(screen.getByRole('button', { name: 'Pause' }));

    await slideTo(user, slider('Position along the flight'), 0.5);
    frames.advance(5);

    expect(scene.drawn.t).toBe(90);
    expect(sound.soughtTo).toBe(90);
    expect(sound.status).toBe('paused');
  });
});

describe('the shade', () => {
  it('moves with the Shade slider', async () => {
    const { user, scene, frames } = await mountFlying();

    await setLevel(user, 'Shade', 0.6);
    frames.advance(0.1);

    expect(scene.drawn.shade).toBe(0.6);
  });

  // the fake window is at 400, 100 and is 200 wide and 400 tall
  it('follows a drag on the window, and the slider follows too', async () => {
    const { user, scene, frames } = await mountFlying();

    await drag(user, [
      [500, 200],
      [500, 300],
    ]);
    frames.advance(0.1);

    expect(scene.drawn.shade).toBe(0.25);
    expect(sliderAt('Shade')).toBe(0.25);

    await drag(user, [
      [500, 200],
      [500, 300],
    ]);
    frames.advance(0.1);

    expect(scene.drawn.shade).toBe(0.5);
  });

  it.each([
    ['closed', 900, 1],
    ['open', -500, 0],
  ])('stops when it is fully %s', async (_name, y, shade) => {
    const { user, scene, frames } = await mountFlying();
    await setLevel(user, 'Shade', 0.5);

    await drag(user, [
      [500, 300],
      [500, y],
    ]);
    frames.advance(0.1);

    expect(scene.drawn.shade).toBe(shade);
    expect(sliderAt('Shade')).toBe(shade);
  });

  it('stays put when the drag starts outside the window', async () => {
    const { user, scene, frames } = await mountFlying();

    await drag(user, [
      [100, 200],
      [500, 200],
      [500, 400],
    ]);
    frames.advance(0.1);

    expect(scene.drawn.shade).toBe(0);
  });

  it('stays put once you let go', async () => {
    const { user, scene, frames } = await mountFlying();
    await drag(user, [
      [500, 200],
      [500, 300],
    ]);

    await user.pointer({ target: theView(), coords: { clientX: 500, clientY: 450 } });
    frames.advance(0.1);

    expect(scene.drawn.shade).toBe(0.25);
  });
});

describe('the sound levels', () => {
  it('follow the Music, Plane, People and Captain sliders', async () => {
    const { user, sound } = await mountFlying();

    await setLevel(user, 'Music', 0.3);
    expect(sound.levels).toEqual({ music: 0.3, plane: 0.8, people: 0.8, captain: 0.3 });

    await setLevel(user, 'Plane', 0);
    expect(sound.levels).toEqual({ music: 0.3, plane: 0, people: 0.8, captain: 0.3 });

    await setLevel(user, 'People', 0.5);
    expect(sound.levels).toEqual({ music: 0.3, plane: 0, people: 0.5, captain: 0.3 });

    await setLevel(user, 'Captain', 0.2);
    expect(sound.levels).toEqual({ music: 0.3, plane: 0, people: 0.5, captain: 0.2 });
  });
});
