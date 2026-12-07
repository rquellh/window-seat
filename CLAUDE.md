# Window Seat

Plain browser JavaScript, no build step. `site/` is everything that ships; `README.md` covers running and testing.

## Files
- `site/index.html`: the page's markup and styles; `site/app.js`: start card, controls, main loop
- `site/flight.js`: the timeline, a pure function of time (preview 180 s, full 2700 s), and its events
- `site/view.js`: the shared camera
- `site/outside.js`: sky, clouds, ground, wing
- `site/cabin.js`: interior, shade, rain on the window, the seat-pocket cards (the music one shows the current song)
- `site/scene.js`: combines outside and cabin; falls back to `scene2d.js` if WebGL fails
- `site/sound.js`: cabin sound and mixing (Web Audio), plus a generated score that plays only if the recordings fail
- `site/music.js` and `site/music/`: the recorded playlist, its timing and credits; `site/voice.js` and `voice.wav`: the captain

## Coordinates
Metres, eye at origin, +X forward (nose), +Y up, +Z right, out of the window. Image left = forward, so scenery slides
left to right. The cabin and camera never move; `s.pitch` and `s.bank` rotate the outside world. Nose up: the horizon's
forward (left) end drops. Positive bank = right wing down, more ground shows.

## Scene APIs
- `WS.createOutside(renderer, view)` -> `{ scene, resize, prerender(s, env), texture(), light(), event, seek }`.
  `texture()` is the outside without the wing (or null), for the rain to refract. `light()` is `{ sky, sun, sunDir, sunAmt }`.
- `WS.createCabin(renderer, view)` -> `{ scene, resize, update(s, env), event, seek }`. The wall has real window holes.
- `s` is the flight state; `env` is `{ time, dt, beat, reduced, light, outside }`.

## Rules
- Scripts are IIFEs on `window.WS`. three.js r160 global, no addons. NoToneMapping and sRGB output; shaders drawn to
  screen end with `#include <colorspace_fragment>`.
- Any moment must look right when jumped to directly, since the flight can be scrubbed.
- Keep playing in a hidden tab (timing comes from a Worker).
- Aim for under about 12 ms a frame at 1280x800, dpr 2, on an Apple laptop. Reduced motion: no shake, flash or streaks.
- `site/app.js` exposes `window.flightReport()` so tests can tell what is drawn and playing.

## Music
Many artists, similar vibe. Only CC0 or CC BY tracks, credited through `music.js`. MP3.
Track 1's beat lands on the breakthrough. `npm run test:sound` checks loudness: cabin about 3 dB or more under the
music once above the clouds.

## Tests
Use the `test-planning` skill to decide what to test, then `vitest-testing` or `e2e-testing` to write it. Commands are in
`README.md`.

## Look
Painted, animated-film feel with real depth. The raindrops on the window are a favourite: keep them.

## Running
Runs locally on the Mac mini at http://localhost:8000 (command in `README.md`). Do not publish to the old Claude artifact.
