# Window Seat

A lofi focus piece. You sit by the window on a small jet, from Atlanta to Savannah at sunset, Oslo to Tromsø, or
Seattle to Juneau. Put on
headphones, and land when the session is over. Rain on the window at the gate, a break
through the clouds, dusk over the coast.

- **Preview flight:** 3 minutes. **Full flight:** 45 minutes to Savannah, 90 to Tromsø, 25 to Juneau.
- The music is recorded lofi by thirteen artists, each linked from the Now Playing card in the seat pocket. The picture is three.js, with a painted 2D fallback.

## Run it

Needs Node 24. Run `npm install` once, then:

    npm start

and open http://localhost:8000.

## Check it

The browser and sound tests also need Google Chrome. GitHub runs these on every pull request, and publishes the site on every merge to main.

    npm test              # unit and integration tests: seconds
    npm run test:e2e      # real Chrome, desktop and phone
    npm run test:sound    # loudness of the music and cabin through the flight
    npm run lint          # oxlint, with Cloudflare's anti-slop rules
    npm run format        # oxfmt; format:check only checks
    npm run build         # type-check and build into dist/
    npm run shots         # screenshots to look at, in tests/out/shots (on a Mac)
    node tests/shots.ts tromso 80 143   # those seconds of one route's preview

Add `?at=80` to the address to start a flight 80 seconds in, `?flight=full` for the long one, `?to=tromso` for another route
(`savannah`, `tromso` or `juneau`), and
`?songs=foggy-window,blue-skies` to choose the songs it starts with, by file name. The second plays at the breakthrough.

## License

The code is under the [Apache License 2.0](LICENSE). The songs in `public/music` are not: each keeps its artist's license,
listed in `src/music.ts`. They are trimmed and re-encoded. The cabin recordings in `public/cabin` are CC0: [the airplane](https://freesound.org/s/447825/), by
courter, and [the passengers](https://freesound.org/s/453710/), by kyles. The captain's voice was made with [Chatterbox](https://huggingface.co/ResembleAI/chatterbox) and
[Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), open-source speech models.
