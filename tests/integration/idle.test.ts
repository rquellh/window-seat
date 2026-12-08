// The controls fade away when left alone.
// In a file of their own: jsdom remembers where the keyboard was, even from one test to the next.
import { describe, expect, it } from 'vitest';
import { icon, mountFlying, screen, slider, theView } from '../support/mount.ts';

describe('left alone', () => {
  it('fades the controls after 5 seconds, until the mouse moves', async () => {
    const { user, frames } = await mountFlying();
    const pause = screen.getByRole('button', { name: 'Pause' });
    frames.advance(4.5);
    expect(pause).toBeVisible();

    frames.advance(1);
    expect(pause).not.toBeVisible();

    await user.pointer({ target: theView(), coords: { clientX: 10, clientY: 10 } });
    expect(pause).toBeVisible();
  });

  it('fades the controls after a click on one of them', async () => {
    const { user, frames } = await mountFlying();
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    await user.click(screen.getByRole('button', { name: 'Play' }));

    frames.advance(6);

    expect(screen.getByRole('button', { name: 'Pause' })).not.toBeVisible();
  });

  it('keeps the controls for someone moving through them with the keyboard', async () => {
    const { user, frames } = await mountFlying();
    await user.tab();

    frames.advance(6);

    expect(screen.getByRole('button', { name: 'Pause' })).toBeVisible();
  });

  it('keeps the controls while a slider is open', async () => {
    const { user, frames } = await mountFlying();
    await user.click(icon('Music'));
    frames.advance(6);
    expect(slider('Music')).toBeVisible();

    await user.click(icon('Music'));
    frames.advance(6);
    expect(icon('Music')).not.toBeVisible();
  });

  it('keeps the controls while paused', async () => {
    const { user, frames } = await mountFlying();

    await user.keyboard(' ');
    frames.advance(20);

    expect(screen.getByRole('button', { name: 'Play' })).toBeVisible();
  });
});
