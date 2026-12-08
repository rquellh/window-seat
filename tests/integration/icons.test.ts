// The icons in the controls, and the slider each one opens.
import { describe, expect, it } from 'vitest';
import { drag, icon, mountFlying, screen, slider } from '../support/mount.ts';

describe('an icon', () => {
  it('opens its slider, and closes it again', async () => {
    const { user } = await mountFlying();
    expect(screen.queryByRole('slider', { name: 'Music' })).not.toBeInTheDocument();

    await user.click(icon('Music'));
    expect(slider('Music')).toBeVisible();
    expect(icon('Music')).toHaveAttribute('aria-expanded', 'true');

    await user.click(icon('Music'));
    expect(screen.queryByRole('slider', { name: 'Music' })).not.toBeInTheDocument();
    expect(icon('Music')).toHaveAttribute('aria-expanded', 'false');
  });

  it("closes the other icon's slider", async () => {
    const { user } = await mountFlying();
    await user.click(icon('Music'));

    await user.click(icon('Shade'));

    expect(slider('Shade')).toBeVisible();
    expect(screen.queryByRole('slider', { name: 'Music' })).not.toBeInTheDocument();
  });

  it('closes on Escape, which goes back to the icon', async () => {
    const { user } = await mountFlying();
    while (document.activeElement !== icon('Music')) {
      await user.tab();
    }
    await user.keyboard('{Enter}');
    expect(slider('Music')).toHaveFocus();

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('slider', { name: 'Music' })).not.toBeInTheDocument();
    expect(icon('Music')).toHaveFocus();
  });

  it('closes when the keyboard moves on', async () => {
    const { user } = await mountFlying();
    await user.click(icon('Music'));

    await user.tab();

    expect(icon('Plane')).toHaveFocus();
    expect(screen.queryByRole('slider', { name: 'Music' })).not.toBeInTheDocument();
  });

  it('closes on a drag on the window, which still moves the shade', async () => {
    const { user, scene, frames } = await mountFlying();
    await user.click(icon('Music'));

    await drag(user, [
      [500, 200],
      [500, 300],
    ]);
    frames.advance(0.1);

    expect(screen.queryByRole('slider', { name: 'Music' })).not.toBeInTheDocument();
    expect(scene.drawn.shade).toBe(0.25);
  });

  it('has a slider where the up key is louder, but the down key lowers the shade', async () => {
    const { user, scene, sound, frames } = await mountFlying();

    await user.click(icon('Music'));
    await user.keyboard('{ArrowUp}');
    expect(sound.levels).toMatchObject({ music: 0.85 });

    await user.click(icon('Shade'));
    await user.keyboard('{ArrowDown}{ArrowDown}');
    frames.advance(0.1);
    expect(scene.drawn.shade).toBe(0.1);
  });
});
