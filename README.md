# Window Seat

A lofi focus piece. You sit in 14F on a small jet from Atlanta to Savannah at sunset: write what you're working on
on the boarding pass, put on headphones, and land when the session is over. Rain on the window at the gate, a break
through the clouds, dusk over the coast.

- **Preview flight:** 3 minutes. **Full flight:** 45 minutes.
- The music is generated live in the browser. The picture is three.js, with a painted 2D fallback.

## Run it

    python3 -m http.server 8000 -d site

Then open http://localhost:8000. There is no build step.

## Test it

Needs Node 22+, Python 3 and Google Chrome on a Mac. Screenshots go to `test/out/`.

    node test/quick.mjs    # under a minute: jumps through the flight taking screenshots
    node test/flight.mjs   # about 4 minutes: a whole preview flight, controls included

## Voice

The captain's voice (`site/voice.wav`) is a macOS system voice used as a placeholder.
Replace it before releasing this publicly.
