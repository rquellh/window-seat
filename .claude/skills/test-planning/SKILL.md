---
name: test-planning
description: Decides which tests to write for a feature or change in Window Seat, at which layer (E2E, integration, unit or sound), without testing the same thing twice. Use when planning test coverage for a new feature, new music, a bug fix or a refactor.
allowed-tools: Read, Glob, Grep
---

# Test planning - Window Seat

Decide **what** to test and **where**. For **how**, use `vitest-testing` (integration and unit tests) or `e2e-testing` (Playwright and sound tests).

Follow the Testing Trophy: [write tests, not too many, mostly integration](https://kentcdodds.com/blog/write-tests).

- The more a test resembles someone using the piece, the more it is worth.
- Replace only the edges (the picture, the sound, the clock), never the site's own modules.
- Test what a person sees, hears or can do. A refactor should not break tests.
- Coverage is not a target.

## The layers

| Layer                    | Where               | Runs                                        | Sees                                                           | Cannot see                        |
| ------------------------ | ------------------- | ------------------------------------------- | -------------------------------------------------------------- | --------------------------------- |
| E2E                      | `tests/e2e`         | Real Chrome with its GPU, desktop and phone | The whole piece, through `window.flightReport()`               | How good it looks or sounds       |
| Integration (most tests) | `tests/integration` | Vitest, jsdom                               | The real page and `src/app.ts`, with a fake scene and sound    | Anything drawn, heard or laid out |
| Sound                    | `tests/sound`       | Chrome, rendering audio offline             | Loudness and silence through the flight                        | Whether the music is any good     |
| Unit                     | `tests/unit`        | Vitest, Node                                | The flight timeline, and rules for every song and announcement | The page                          |

Look and taste are judged by eye and ear, not by tests: take screenshots with `npm run shots`, and ask the owner to listen. Never compare screenshots in a test; drawing differs between machines.

## Who owns what

Test a behavior at the cheapest layer that gives confidence, and nowhere else.

| Behavior                                                                    | Owner               |
| --------------------------------------------------------------------------- | ------------------- |
| A rule every song or announcement must keep (file, length, license, credit) | Unit                |
| When things happen in the flight; altitude, light and weather over time     | Unit                |
| Which song plays at a given moment                                          | Unit                |
| What the start card, controls, captions and landing card show and do        | Integration         |
| What the page asks of the picture or the sound                              | Integration         |
| How loud the music and cabin are; the hush and hit at the breakthrough      | Sound               |
| A whole journey: board, break through, land, fly again                      | E2E                 |
| Songs really load and play; the 3D picture really starts                    | E2E                 |
| Fallbacks: no WebGL, or recordings that will not load                       | E2E                 |
| Layout on a phone; dragging the real window                                 | E2E                 |
| How it looks                                                                | Screenshots, by eye |

Signs of overlap: an E2E test checking every credit or control (integration owns it); a test that waits out a real flight to check its timing (unit owns it; start part way with `?at=`); one test per song (loop over all of them in one rule).

## Planning

1. Read the code the change touches, and the tests that already cover it.
2. Break the change into things a person could notice. Give each one an owner from the table.
3. Write the plan:

```
## Test plan: [change]
E2E:          [test - and why nothing cheaper will do]
Integration:  [test]
Sound:        [test]
Unit:         [test]
Not testing:  [what, and why]
```

4. Remove anything tested twice.

## Common changes

- **New or swapped song:** nothing new; the song rules pick it up, and the E2E playlist test plays it. If track 1 changes, so does the beat timing in `src/music.ts`: the sound tests check the breakthrough.
- **New control or card:** integration tests for what it shows and does. E2E only if it is part of a journey.
- **Change to the picture:** usually no test. Run `npm run shots` and look. If something can be plainly right or wrong (it is drawn, it is in view), add it to `flightReport()` and check it in one E2E test.
- **Change to the mix:** adjust the sound tests' limits only when the owner asked for the change in loudness.
- **New flight or route:** the unit tests run over every plan, so add it there; one E2E journey.
- **Bug:** one test, at the layer where the bug lives, that fails before the fix.
- **Refactor:** no new tests. If old ones break, they were testing the wrong thing.
