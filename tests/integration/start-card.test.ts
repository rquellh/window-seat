// The start card, before boarding.
import { describe, expect, it } from 'vitest';
import { mountPage, pressBoard, screen, within } from '../support/mount.ts';

const theCard = () => within(screen.getByRole('region', { name: 'Departures' }));
const route = (name: RegExp) => theCard().getByRole('radio', { name });
const lengths = () => within(screen.getByRole('group', { name: 'How long to fly' }));

describe('the start card', () => {
  it('offers two flight lengths, with the preview chosen', () => {
    mountPage();

    expect(lengths().getAllByRole('radio')).toHaveLength(2);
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

describe('choosing where to fly', () => {
  it('lists every flight, with Savannah chosen', () => {
    mountPage();

    const names = within(screen.getByRole('group', { name: 'Where to fly' }))
      .getAllByRole('radio')
      .map((radio) => radio.getAttribute('aria-label'));
    expect(names).toEqual([
      'Atlanta to Savannah, 45 min, Sunset',
      'Oslo to Tromsø, 90 min, Northern lights',
      'Seattle to Juneau, 25 min, Mount Rainier',
    ]);
    expect(route(/Savannah/)).toBeChecked();
  });

  it('shows the view from the gate of the one you choose, and how long its flight is', async () => {
    const { user, scene, frames } = mountPage();

    await user.click(route(/Tromsø/));
    frames.advance(2);

    expect(route(/Tromsø/)).toBeChecked();
    expect(route(/Savannah/)).not.toBeChecked();
    expect(theCard().getByRole('radio', { name: '90 min flight' })).not.toBeChecked();
    expect(theCard().getByRole('radio', { name: '3 min preview' })).toBeChecked();
    expect(scene.drawn).toMatchObject({ route: 'tromso', t: 0 });
  });

  it('keeps the long flight chosen, and flies it', async () => {
    const { user, scene, frames } = mountPage({ address: '?flight=full' });

    await user.click(route(/Tromsø/));
    frames.advance(2);
    await pressBoard(user);
    frames.advance(0.1);

    expect(scene.drawn).toMatchObject({ route: 'tromso', kind: 'full' });
    expect(screen.getByText('Oslo')).toBeVisible();
    expect(screen.getByText('Tromsø')).toBeVisible();
  });

  it('waits for the view of a flight to load, the first time', async () => {
    const { user, frames } = mountPage();

    await user.click(route(/Tromsø/));
    expect(screen.getByRole('button', { name: 'Board' })).toBeDisabled();
    frames.advance(2);
    expect(screen.getByRole('button', { name: 'Board' })).toBeEnabled();

    await user.click(route(/Savannah/));
    expect(screen.getByRole('button', { name: 'Board' })).toBeEnabled();
  });

  it('shows the last one chosen, if you change your mind while it loads', async () => {
    const { user, scene, frames } = mountPage();

    await user.click(route(/Tromsø/));
    await user.click(route(/Juneau/));
    frames.advance(2);

    expect(scene.drawn.route).toBe('juneau');
    expect(screen.getByRole('button', { name: 'Board' })).toBeEnabled();
  });

  it('starts with the flight the link asks for', () => {
    const { scene } = mountPage({ address: '?to=juneau' });

    expect(route(/Juneau/)).toBeChecked();
    expect(theCard().getByRole('radio', { name: '25 min flight' })).toBeInTheDocument();
    expect(scene.drawn.route).toBe('juneau');
  });

  it('starts with Savannah when the link asks for nowhere we fly', () => {
    const { scene } = mountPage({ address: '?to=toString' });

    expect(route(/Savannah/)).toBeChecked();
    expect(scene.drawn.route).toBe('savannah');
  });
});
