// The start card, before boarding.
import { describe, expect, it } from 'vitest';
import { TRACKS } from '../../src/music.ts';
import type { License } from '../../src/types.ts';
import { mountPage, screen, within } from '../support/mount.ts';

const theCard = () =>
  within(screen.getByRole('region', { name: 'Flight from Atlanta to Savannah' }));

describe('the start card', () => {
  it('offers two flight lengths, with the preview chosen', () => {
    mountPage();

    expect(theCard().getAllByRole('radio')).toHaveLength(2);
    expect(theCard().getByRole('radio', { name: '3 min preview' })).toBeChecked();
    expect(theCard().getByRole('radio', { name: '45 min flight' })).not.toBeChecked();
  });

  it('has the long flight chosen when the link asks for it', () => {
    mountPage({ address: '?flight=full' });

    expect(theCard().getByRole('radio', { name: '45 min flight' })).toBeChecked();
  });

  it('does not ask what you are working on', () => {
    mountPage();

    expect(theCard().queryByRole('textbox')).not.toBeInTheDocument();
    expect(theCard().queryByText(/working on/i)).not.toBeInTheDocument();
  });

  it('credits every song, with links to the song and its license, once opened', async () => {
    const { user } = mountPage();
    expect(theCard().getByText('Foggy Window')).not.toBeVisible();

    await user.click(theCard().getByText('Music credits'));

    expect(theCard().getByText('Foggy Window')).toBeVisible();
    const lines = theCard()
      .getAllByRole('listitem')
      .map((line) => ({
        text: line.textContent,
        links: within(line)
          .getAllByRole<HTMLAnchorElement>('link')
          .map((link) => link.href),
      }));
    const licensePage: Record<License, string> = {
      CC0: 'https://creativecommons.org/publicdomain/zero/1.0/',
      'CC BY 3.0': 'https://creativecommons.org/licenses/by/3.0/',
      'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
    };
    expect(lines).toEqual(
      TRACKS.map((song) => ({
        text: `${song.title} by ${song.artist}, ${song.license}`,
        links: [song.url, licensePage[song.license]],
      })),
    );
  });
});
