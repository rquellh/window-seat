# Developing Window Seat

This is how to run, test, and build the site. The [README](README.md) says what the site is.

## Run it

You need Node 24 and npm. Run this once:

```sh
npm install
```

Then:

```sh
npm start
```

and open http://localhost:8000.

## Check it

The browser and sound tests also need Google Chrome.

```sh
npm test              # unit and integration tests: seconds
npm run test:e2e      # real Chrome, desktop and phone
npm run test:sound    # loudness of the music and cabin through the flight
npm run lint          # oxlint, with Cloudflare's anti-slop rules
npm run format        # oxfmt; format:check only checks
npm run build         # type-check and build into dist/
npm run shots         # screenshots to look at, in tests/out/shots (on a Mac)
node tests/shots.ts tromso 80 143   # those seconds of one route's preview
```

## Links that open a moment

Add these to the address, such as `?to=tromso&at=80`:

| Option                          | What it does                                                                                                                                     |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `to=tromso`                     | Picks the flight: `savannah`, `tromso` or `juneau`                                                                                               |
| `flight=full`                   | Picks the long flight, not the preview                                                                                                           |
| `at=80`                         | Starts 80 seconds in, on the first flight                                                                                                        |
| `songs=foggy-window,blue-skies` | Picks the songs that flight starts with, by file name. The second plays at the breakthrough, so it has to be one with a `beat` in `src/music.ts` |

## How a change reaches the site

`main` is protected, so changes go through a pull request. GitHub runs the tests, the linter and the
format check on it, and all of them have to pass before it can be merged.

Merging to `main` builds the site and publishes it to GitHub Pages, at https://windowseat.ryanquellhorst.com/.
