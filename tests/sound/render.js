/**
 * Renders the preview flight's sound faster than real time, and returns a meter for it.
 * Runs in the browser (page.evaluate), so it can use nothing outside itself. levels are the sound.js volumes, .8 being
 * normal; recordings: false is a browser that could not load the songs; captain: true lets him speak.
 */
async function renderInPage({ seconds, levels, recordings, captain }) {
  const RATE = 48000;
  const WINDOW = RATE / 100;
  const ctx = new OfflineAudioContext(2, RATE * seconds, RATE);
  const load = async (file) => ctx.decodeAudioData(await (await fetch(file)).arrayBuffer());
  const songs = recordings ? await Promise.all([0, 1].map((i) => load(WS.music.list[i].file))) : [];
  const flight = WS.createFlight('preview');
  const engine = WS._SoundEngine(ctx, {
    seed: 7, // the same sound every time
    state: flight.at(0),
    music: { list: WS.music.list, get: (i) => recordings && (songs[i] ?? null) },
  });
  engine.setLevels(levels);
  if (captain) engine.setVoice(await load(WS.voice.file));

  // the app's loop, ten times a second
  const events = [...flight.events];
  const errors = [];
  const step = (t) => {
    while (events.length && events[0].t <= t) engine.event(events.shift().name);
    engine.update(flight.at(t));
    engine.pump(0.25);
  };
  step(0);
  for (let n = 1; n < seconds * 10; n++) {
    ctx.suspend(n / 10).then(() => {
      try { step(n / 10); } catch (e) { errors.push(String(e.stack)); }
      ctx.resume();
    });
  }
  const buffer = await ctx.startRendering();
  const channels = [buffer.getChannelData(0), buffer.getChannelData(1)];

  // K-weighting (ITU-R BS.1770, at 48 kHz): how loud people find each pitch
  const filter = (x, [b0, b1, b2, a1, a2]) => {
    const y = new Float32Array(x.length);
    let p = 0, q = 0;
    for (let i = 0; i < x.length; i++) { const v = x[i], o = b0 * v + p; p = b1 * v - a1 * o + q; q = b2 * v - a2 * o; y[i] = o; }
    return y;
  };
  const SHELF = [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585];
  const HIGHPASS = [1, -2, 1, -1.99004745483398, 0.99007225036621];
  const heard = channels.map((x) => filter(filter(x, SHELF), HIGHPASS));

  let peak = 0, broken = 0;
  const power = new Array(seconds * 100).fill(0); // loudness power in each hundredth of a second
  channels.forEach((x, c) => {
    for (let i = 0; i < x.length; i++) {
      peak = Math.max(peak, Number.isFinite(x[i]) ? Math.abs(x[i]) : 0);
      broken += Number.isFinite(x[i]) ? 0 : 1;
      power[Math.floor(i / WINDOW)] += heard[c][i] ** 2 / WINDOW;
    }
  });
  return { peak, broken, errors, power };
}

/** @returns {{ broken: number, errors: string[], peak: number, lufs: (from: number, to: number) => number }} peak in dBFS */
export async function render(page, options) {
  const { power, peak, ...rest } = await page.evaluate(renderInPage, { recordings: true, captain: false, ...options });
  return {
    ...rest,
    peak: 20 * Math.log10(peak),
    /** Loudness between two moments, to a hundredth of a second and a tenth of a dB. */
    lufs(from, to) {
      const part = power.slice(Math.round(from * 100), Math.round(to * 100));
      const mean = part.reduce((sum, p) => sum + p, 0) / part.length;
      return Number((10 * Math.log10(mean + 1e-12) - 0.7).toFixed(1));
    },
  };
}
