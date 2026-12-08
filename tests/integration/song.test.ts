// The song playing: a card in the seat pocket names it, and so does the Music control.
import { describe, expect, it } from 'vitest';
import { TRACKS } from '../../src/music.ts';
import { icon, mountFlying, screen, slider } from '../support/mount.ts';

const theSong = (title: string) => TRACKS.find((song) => song.title === title)!;

describe('the song playing', () => {
  it('is on the card in the picture, and not on the page', async () => {
    const { scene, sound, frames } = await mountFlying();

    sound.song = theSong('Foggy Window');
    frames.advance(1);

    expect(scene.card()).toMatchObject({ song: 'Foggy Window', shown: true });
    expect(screen.getByText('Foggy Window')).not.toBeVisible();
  });

  it.each([true, false])(
    'is beside the Music slider, with the card in view: %s',
    async (inView) => {
      const { user, scene, sound, frames } = await mountFlying();
      scene.cardInView = inView;
      sound.song = theSong('Foggy Window');
      frames.advance(1);

      await user.click(icon('Music'));
      expect(slider('Music')).toBeVisible();
      expect(screen.getByText('Foggy Window')).toBeVisible();
      expect(screen.getByText('Purrple Cat')).toBeVisible();

      sound.song = theSong('Blue Skies');
      frames.advance(1);
      expect(screen.getByText('Blue Skies')).toBeVisible();
    },
  );

  it('opens its own page, in a new tab, from the card', async () => {
    const { sound, frames } = await mountFlying();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();

    const song = theSong('Foggy Window');
    sound.song = song;
    frames.advance(1);

    const link = screen.getByRole('link', { name: 'Foggy Window by Purrple Cat (CC BY 4.0)' });
    expect(link).toHaveAttribute('href', song.url);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveStyle({ left: '40px', top: '262px', width: '174px', height: '80px' });
  });

  it('opens its own page from its name', async () => {
    const { user, scene, sound, frames } = await mountFlying();
    scene.cardInView = false;
    const song = theSong('Foggy Window');
    sound.song = song;
    frames.advance(1);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();

    await user.click(icon('Music'));

    const link = screen.getByRole('link', { name: /Foggy Window\s+Purrple Cat/ });
    expect(link).toHaveAttribute('href', song.url);
    expect(link).toHaveAttribute('target', '_blank');
  });
});
