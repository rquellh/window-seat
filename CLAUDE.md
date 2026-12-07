# Window Seat

Plain browser JavaScript, no build step. `site/` is everything that ships; `README.md` covers running and testing.

## Files
- `site/index.html`: boarding pass, controls, main loop
- `site/flight.js`: the timeline, a pure function of time (preview 180 s, full 2700 s), and its events
- `site/view.js`: the shared camera
- `site/outside.js`: sky, clouds, ground, wing
- `site/cabin.js`: interior, shade, rain on the window
- `site/scene.js`: combines outside and cabin; falls back to `scene2d.js` if WebGL fails
- `site/sound.js`: generative lofi and cabin sound (Web Audio); `site/voice.js` and `voice.wav`: the captain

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
- Must run as a Claude artifact: no outside requests except scripts from cdnjs/jsdelivr/unpkg and Google Fonts; no eval;
  no dialogs. Keep playing in a hidden tab (timing comes from a Worker).
- Aim for under about 12 ms a frame at 1280x800, dpr 2, on an Apple laptop. Reduced motion: no shake, flash or streaks.
- `test/*.mjs` strip the outer `{ }` block of index.html's main script to reach its variables; keep that block's shape.

## Look
Painted, animated-film feel with real depth. The raindrops on the window are a favourite: keep them.

## Publishing
Live, private artifact: slug `a9d36475-4512-46e0-91ad-8e28c1400728`, https://claude.ai/artifact/MyJoFmQi6xXFETvxbA3xET.
Publish the files in `site/` at the artifact's top level (`site/index.html` is served as `index.html`).
