// The song playing: a card in the seat pocket names it, or the page does when that card is out of view.
import { describe, expect, it } from 'vitest';
import { mountFlying, screen } from '../support/mount.js';

const theSong = title => window.WS.music.list.find(song => song.title === title);

describe('the song playing', () => {
  it('is on the card in the picture, and nowhere else', async () => {
    const { scene, sound, frames } = await mountFlying();

    sound.song = theSong('Foggy Window');
    frames.advance(1);

    expect(scene.card()).toEqual({ song: 'Foggy Window', shown: true });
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
});
