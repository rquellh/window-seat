// The song playing: a card in the seat pocket names it, or the page does when that card is out of view.
import { describe, expect, it } from 'vitest';
import { TRACKS } from '../../src/music.ts';
import { mountFlying, screen } from '../support/mount.ts';

const theSong = (title: string) => TRACKS.find((song) => song.title === title)!;

describe('the song playing', () => {
  it('is on the card in the picture, and nowhere else', async () => {
    const { scene, sound, frames } = await mountFlying();

    sound.song = theSong('Foggy Window');
    frames.advance(1);

    expect(scene.card()).toMatchObject({ song: 'Foggy Window', shown: true });
    expect(screen.queryByText('Foggy Window by Purrple Cat')).not.toBeInTheDocument();
  });

  it('is named on the page for a while when the card is out of view', async () => {
    const { scene, sound, frames } = await mountFlying();
    scene.cardInView = false;

    sound.song = theSong('Foggy Window');
    frames.advance(1);
    expect(screen.getByText('Foggy Window by Purrple Cat')).toBeVisible();

    frames.advance(8);
    expect(screen.getByText('Foggy Window by Purrple Cat')).not.toBeVisible();

    sound.song = theSong('Blue Skies');
    frames.advance(1);
    expect(screen.getByText('Blue Skies by HoliznaCC0')).toBeVisible();
  });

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

  it('opens its own page from its name when the card is out of view', async () => {
    const { user, scene, sound, frames } = await mountFlying();
    scene.cardInView = false;
    const song = theSong('Foggy Window');
    sound.song = song;
    frames.advance(9);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();

    await user.pointer({ target: document.body, coords: { clientX: 10, clientY: 10 } });

    const link = screen.getByRole('link', { name: 'Foggy Window by Purrple Cat' });
    expect(link).toHaveAttribute('href', song.url);
  });
});
