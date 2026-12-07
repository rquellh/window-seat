import type { Page } from '@playwright/test';
import type { RenderOptions, renderInPage } from './in-page.ts';

type Options = Pick<RenderOptions, 'seconds' | 'levels'> & Partial<RenderOptions>;

export interface Meter {
  broken: number;
  errors: string[];
  /** In dBFS. */
  peak: number;
  /** Loudness between two moments, to a hundredth of a second and a tenth of a dB. */
  lufs(from: number, to: number): number;
}

/** A blank page of the site: the app itself would start its own sound. */
export async function openBlank(page: Page, site: string): Promise<void> {
  const blank = `${site}blank`;
  await page.route(blank, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  );
  await page.goto(blank);
}

/** Renders the preview flight's sound. The levels are the volumes, .8 being normal. */
export async function render(page: Page, options: Options): Promise<Meter> {
  const { power, peak, ...rest } = await page.evaluate(
    async ({ file, settings }) => {
      const inPage = (await import(file)) as { renderInPage: typeof renderInPage };
      return inPage.renderInPage(settings);
    },
    {
      file: '/tests/sound/in-page.ts',
      settings: { recordings: true, captain: false, ...options },
    },
  );
  return {
    ...rest,
    peak: 20 * Math.log10(peak),
    lufs(from, to) {
      const part = power.slice(Math.round(from * 100), Math.round(to * 100));
      const mean = part.reduce((sum, p) => sum + p, 0) / part.length;
      return Number((10 * Math.log10(mean + 1e-12) - 0.7).toFixed(1));
    },
  };
}
