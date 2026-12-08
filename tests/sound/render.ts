import type { Page } from '@playwright/test';
import type { RenderOptions } from './in-page.ts';

type Options = Pick<RenderOptions, 'seconds' | 'levels'> & Partial<RenderOptions>;

export interface Meter {
  broken: number;
  errors: Array<string>;
  /** In dBFS. */
  peak: number;
  /** Loudness between two moments of the flight, to a hundredth of a second and a tenth of a dB. */
  lufs(from: number, to: number): number;
}

/** A blank page of the site: the app itself would start its own sound. */
export async function openBlank(page: Page, site: string): Promise<void> {
  const blank = `${site}blank`;
  await page.route(blank, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  );
  await page.goto(blank);
  await page.addScriptTag({ type: 'module', url: '/tests/sound/in-page.ts' });
  await page.waitForFunction(() => typeof window.renderFlight === 'function');
}

/** Renders a flight's sound: unless told otherwise, the preview's. The levels are the volumes, .8 being normal. */
export async function render(page: Page, options: Options): Promise<Meter> {
  const settings: RenderOptions = {
    kind: 'preview',
    songs: ['foggy-window', 'blue-skies'],
    from: 0,
    recordings: true,
    captain: false,
    ...options,
  };
  const { power, peak, ...rest } = await page.evaluate((s) => window.renderFlight(s), settings);
  return {
    ...rest,
    peak: 20 * Math.log10(peak),
    lufs(from, to) {
      const start = settings.from;
      const part = power.slice(Math.round((from - start) * 100), Math.round((to - start) * 100));
      const mean = part.reduce((sum, p) => sum + p, 0) / part.length;
      return Number((10 * Math.log10(mean + 1e-12) - 0.7).toFixed(1));
    },
  };
}
