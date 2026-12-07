# Window Seat

A lofi focus piece. You sit by the window on a small jet from Atlanta to Savannah at sunset. Put on
headphones, and land when the session is over. Rain on the window at the gate, a break
through the clouds, dusk over the coast.

- **Preview flight:** 3 minutes. **Full flight:** 45 minutes.
- The music is recorded lofi by ten artists, credited on the start card. The picture is three.js, with a painted 2D fallback.

## Run it

    python3 serve.py

Then open http://localhost:8000. There is no build step.

## Test it

Needs Node 22+, Python 3 and Google Chrome on a Mac. Run `npm install` once.

    npm test              # unit and integration tests: seconds
    npm run test:e2e      # real Chrome, desktop and phone
    npm run test:sound    # loudness of the music and cabin through the flight
    npm run test:all      # everything
    npm run shots         # screenshots to look at, in tests/out/shots

Add `?at=80` to the address to start a flight 80 seconds in, and `?flight=full` for the long one.

## Voice

The captain's voice (`site/voice.wav`) is a macOS system voice used as a placeholder.
Replace it before releasing this publicly.
