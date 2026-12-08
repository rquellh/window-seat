// Changing to another flight, in flight.
import { describe, expect, it } from 'vitest';
import { mountFlying, mountPage, pressBoard, screen, theView } from '../support/mount.ts';
import type { UserEvent } from '../support/mount.ts';

const route = (name: RegExp) => screen.getByRole('radio', { name });
const openBoard = (user: UserEvent) => user.click(screen.getByRole('button', { name: 'Savannah' }));
const board = () => screen.queryByRole('button', { name: 'Board' });

describe('the loading screen', () => {
  it('covers the page until there is a picture', () => {
    const { frames } = mountPage();
    expect(screen.getByRole('status', { hidden: true })).toBeVisible();

    frames.advance(1);

    expect(screen.getByRole('status', { hidden: true })).not.toBeVisible();
  });
});

describe('the departures board in flight', () => {
  it('opens from the cities while the flight goes on, and has this flight chosen', async () => {
    const { user, scene, sound, frames } = await mountFlying();
    frames.advance(20);

    await openBoard(user);
    frames.advance(10);

    expect(route(/Savannah/)).toBeChecked();
    expect(scene.drawn.t).toBeCloseTo(30, 1);
    expect(sound.status).toBe('playing');
  });

  it.each([
    ['a click on the view', (user: UserEvent) => user.click(theView())],
    ['Escape', (user: UserEvent) => user.keyboard('{Escape}')],
    ['Close', (user: UserEvent) => user.click(screen.getByRole('button', { name: 'Close' }))],
  ])('goes away with %s, and you stay on your flight', async (_, leave) => {
    const { user, scene, frames } = await mountFlying();
    await openBoard(user);
    await user.click(route(/Juneau/));

    await leave(user);
    frames.advance(20);

    expect(board()).not.toBeInTheDocument();
    expect(scene.drawn).toMatchObject({ route: 'savannah' });
    expect(scene.drawn.t).toBeCloseTo(20, 1);

    await openBoard(user);
    expect(route(/Savannah/)).toBeChecked();
  });

  it('flies the flight you choose instead, from its gate, behind the loading screen', async () => {
    const { user, scene, sound, frames } = await mountFlying();
    frames.advance(80);
    await openBoard(user);
    await user.click(route(/Juneau/));
    await user.click(screen.getByRole('radio', { name: '25 min flight' }));

    await pressBoard(user);
    frames.advance(0.1);
    expect(screen.getByRole('status', { hidden: true })).toBeVisible();
    expect(scene.drawn.route).toBe('savannah');

    frames.advance(2);
    await new Promise(setImmediate);
    frames.advance(5);

    expect(screen.getByRole('status', { hidden: true })).not.toBeVisible();
    expect(board()).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeVisible();
    expect(scene.drawn).toMatchObject({ route: 'juneau', kind: 'full' });
    expect(scene.drawn.t).toBeGreaterThan(3);
    expect(scene.drawn.t).toBeLessThan(6);
    expect(sound.status).toBe('playing');
  });

  it('waits at the new gate if the sound cannot start', async () => {
    const { user, sound, frames } = await mountFlying();
    await openBoard(user);
    await user.click(route(/Juneau/));
    sound.broken = true;

    await pressBoard(user);
    frames.advance(2);
    await new Promise(setImmediate);
    frames.advance(1);

    expect(screen.getByRole('button', { name: /^Sound could not start/ })).toBeVisible();
    expect(route(/Juneau/)).toBeChecked();
  });

  it('gives way when the plane lands', async () => {
    const { user, frames } = await mountFlying({ address: '?at=170' });
    await openBoard(user);

    frames.advance(15);

    expect(board()).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Fly again' })).toBeVisible();
  });
});
