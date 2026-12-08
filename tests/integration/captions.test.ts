// The captain's words, as captions.
import { describe, expect, it } from 'vitest';
import { mountFlying, screen, setLevel, slider, slideTo } from '../support/mount.ts';

const WELCOME = /^Good evening, folks/;
const LAST_WORDS = /^Little bit of rain here/;

describe('captions', () => {
  it('show what the captain says as he says it, then go away', async () => {
    const { frames } = await mountFlying();
    frames.advance(4);
    expect(screen.queryByText(WELCOME)).not.toBeInTheDocument();

    frames.advance(2);
    expect(screen.getByText(WELCOME)).toBeVisible();
    expect(screen.queryByText(LAST_WORDS)).not.toBeInTheDocument();

    frames.advance(6);
    expect(screen.getByText(LAST_WORDS)).toBeVisible();
    expect(screen.queryByText(WELCOME)).not.toBeInTheDocument();

    frames.advance(6);
    expect(screen.getByText(LAST_WORDS)).not.toBeVisible();
  });

  it('wait while paused, as the captain does', async () => {
    const { user, frames } = await mountFlying();
    frames.advance(6);

    await user.keyboard(' ');
    frames.advance(30);
    expect(screen.getByText(WELCOME)).toBeVisible();

    await user.keyboard(' ');
    frames.advance(10);
    expect(screen.getByText(LAST_WORDS)).not.toBeVisible();
  });

  it('go away when you jump somewhere else', async () => {
    const { user, frames } = await mountFlying();
    frames.advance(6);
    expect(screen.getByText(WELCOME)).toBeVisible();

    await slideTo(user, slider('Position along the flight'), 0.5);
    frames.advance(1);

    expect(screen.getByText(WELCOME)).not.toBeVisible();
  });

  it('come again when you jump back to before them', async () => {
    const { user, frames } = await mountFlying();
    frames.advance(20);

    await slideTo(user, slider('Position along the flight'), 0);
    frames.advance(6);

    expect(screen.getByText(WELCOME)).toBeVisible();
  });

  it('go away when the Captain slider is all the way down', async () => {
    const { user, frames } = await mountFlying();
    frames.advance(6);
    expect(screen.getByText(WELCOME)).toBeVisible();

    await setLevel(user, 'Captain', 0);

    frames.advance(1);
    expect(screen.getByText(WELCOME)).not.toBeVisible();
  });

  it('show only while the Captain slider is up', async () => {
    const { user, frames } = await mountFlying();
    await setLevel(user, 'Captain', 0);
    frames.advance(6);
    expect(screen.queryByText(WELCOME)).not.toBeInTheDocument();

    await setLevel(user, 'Captain', 0.1);
    await slideTo(user, slider('Position along the flight'), 0);
    frames.advance(6);
    expect(screen.getByText(WELCOME)).toBeVisible();
  });
});
