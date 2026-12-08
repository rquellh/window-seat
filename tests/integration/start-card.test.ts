// The start card, before boarding.
import { describe, expect, it } from 'vitest';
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
});
