import { expect } from '@playwright/test';

/** In flight: the picture, the controls, and the report of what is drawn and heard. */
export class FlightPage {
  constructor(page) {
    this.page = page;
    this.view = page.getByTestId('view');
    this.song = page.getByTestId('song');
    this.caption = page.getByTestId('caption');
    this.controls = page.getByTestId('controls');
    this.play = page.getByTestId('controls-play');
    this.way = page.getByTestId('controls-way');
    this.shade = page.getByTestId('controls-shade');
    this.music = page.getByTestId('controls-music');
    this.cabin = page.getByTestId('controls-cabin');
  }

  /** In the air (or on the runway): boarded, with the controls out. */
  async waitForLoad() {
    await expect(this.controls).toBeVisible();
    await expect(this.view).toBeVisible();
    const { mode } = await this.report();
    expect(mode, 'the mode after boarding').toBe('fly');
  }

  /** What the page says is going on: most of it is drawn or heard, so it is not in the page. */
  report() {
    return this.page.evaluate(() => window.flightReport());
  }

  /** Drag down on the window, from a quarter to three quarters of the way down it: a finger on a phone, else the mouse. */
  async dragWindow({ touch }) {
    const { window: box } = await this.report();
    const x = box.x + box.w / 2;
    const ys = [0.25, 0.35, 0.45, 0.55, 0.65, 0.75].map((part) => box.y + box.h * part);
    if (touch) { // Playwright's touchscreen can only tap
      const cdp = await this.page.context().newCDPSession(this.page);
      const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
      await send('touchStart', [{ x, y: ys[0] }]);
      for (const y of ys.slice(1)) await send('touchMove', [{ x, y }]);
      await send('touchEnd', []);
    } else {
      await this.page.mouse.move(x, ys[0]);
      await this.page.mouse.down();
      for (const y of ys.slice(1)) await this.page.mouse.move(x, y);
      await this.page.mouse.up();
    }
  }

  /** A moment on the full flight, as a place on its slider, inside each song of the playlist. */
  songPlaces() {
    return this.page.evaluate(() => {
      const flight = window.WS.createFlight('full');
      const places = window.WS.music.list.map(({ title }) => ({ title, place: null }));
      for (let t = 20; t < flight.duration - 20; t += 5) {
        // far enough into the song that the slider's steps cannot land before it
        const { i, off } = window.WS.music.where(t, flight.at(t).sky);
        if (places[i].place === null && off > 10) places[i].place = (t / flight.duration).toFixed(3);
      }
      return places;
    });
  }
}
