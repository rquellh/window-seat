# Window Seat

Strict TypeScript, Vite and three.js. `DEVELOPING.md` covers running and testing, and `README.md` is for visitors.

## Files

- `index.html`: the page's markup and styles; `src/app.ts`: start card, controls, main loop
- `src/types.ts`: the shapes the modules hand each other, such as `FlightState`, `Scene` and `Sound`
- `src/flight.ts`: the timeline, a pure function of time (preview 180 s; a full one is as long as its route says), and its events
- `src/routes.ts`: where you can fly, and how each flight differs
- `src/view.ts`: the shared camera
- `src/outside/`: sky, clouds, ground, wing. `worlds/` has what each route shows: `worlds/types.ts` says how to make one
- `src/cabin/`: interior, shade, rain on the window, the seat-pocket cards (the music one shows the current song)
- `src/scene.ts`: combines outside and cabin; falls back to `src/scene2d/` if WebGL fails
- `src/sound/`: cabin sound and mixing (Web Audio), plus a generated score that plays only if the recordings fail
- `src/music.ts` and `public/music/`: the recorded playlist, its timing and credits; `src/voice.ts` and `public/voice*.wav`: the captain, one
  recording a route

## Coordinates

Metres, eye at origin, +X forward (nose), +Y up, +Z right, out of the window. Image left = forward, so scenery slides
left to right. The cabin and camera never move; `s.pitch` and `s.bank` rotate the outside world. Nose up: the horizon's
forward (left) end drops. Positive bank = right wing down, more ground shows.

## Rules

- Everything is TypeScript: no JavaScript or Python files. `npm run lint` and `npm run format:check` must be clean, without
  suppressions. Every rule in Cloudflare's preset is on. Where a list lookup cannot miss, use `must(list[i])`, not `list[i]!`.
- three.js is pinned to 0.160.0, because a newer one could change the look. No addons. NoToneMapping and sRGB output;
  shaders drawn to screen end with `#include <colorspace_fragment>`.
- Any moment must look right when jumped to directly, since the flight can be scrubbed.
- Keep playing in a hidden tab (timing comes from a Worker).
- Aim for under about 12 ms a frame at 1280x800, dpr 2, on an Apple laptop. Reduced motion: no shake, flash or streaks.
- `src/app.ts` exposes `window.flightReport()` so tests can tell what is drawn and playing.

## Music

Many artists, similar vibe. Only CC0 or CC BY tracks, credited through `music.ts`. MP3.
Each flight shuffles the songs. The second song's beat lands on the breakthrough, so only songs with a measured `beat` can
be second. `npm run test:sound` checks every one of those, and loudness: cabin about 3 dB or more under the music once
above the clouds.

## Tests

Use the `test-planning` skill to decide what to test, then `vitest-testing` or `e2e-testing` to write it. Commands are in
`DEVELOPING.md`.

## Look

Painted, animated-film feel with real depth. The raindrops on the window are a favourite: keep them.

## Running

Runs locally on the Mac mini at http://localhost:8000 (command in `DEVELOPING.md`). Do not publish to the old Claude artifact.
