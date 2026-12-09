<h1 align="center">Window Seat</h1>
<h3 align="center">Put on headphones, and land when you're done</h3>
<p align="center">
  A lofi flight to work, read, or rest to, in your browser, on a phone or a desktop.
  <br />
  <a href="https://windowseat.ryanquellhorst.com/">Take your seat</a>
  ·
  <a href="#about">About</a>
  ·
  <a href="#the-flights">The flights</a>
  ·
  <a href="#from-your-seat">From your seat</a>
  ·
  <a href="#the-music">The music</a>
  ·
  <a href="DEVELOPING.md">Developing</a>
</p>

<p align="center">
  <img src="docs/images/sunset.jpg" alt="The view from a window seat above the clouds at sunset, over the wing. On the tray are an open notebook and a drink, and a Now Playing card sticks out of the seat pocket.">
</p>

## About

You're in the window seat, with a drink, a notebook, and nowhere else to be. It's gray at the
gate. The plane taxis out, climbs into the cloud, and for a while there's nothing to see. Then it
breaks through the top, and the music opens up with it.

After that it's just you, the clouds, and some lofi, until the captain comes on to say you've
started down. Pick a flight about as long as what you have to do, and stop when you land.

Every flight also comes as a 3-minute preview.

## The flights

- **Atlanta to Savannah** (45 minutes): rain at the gate, a golden sunset above the clouds, and dusk over the marsh.
- **Oslo to Tromsø** (90 minutes): a snowy night, then stars and the northern lights, and a town lit up beside a fjord.
- **Seattle to Juneau** (25 minutes): morning drizzle, then Mount Rainier standing above the clouds, and green mountains by the water.

<p align="center">
  <img src="docs/images/savannah-landing.jpg" alt="Coming in to Savannah at dusk: a tall white bridge and the city's lights, across a dark marsh." width="32%">
  <img src="docs/images/northern-lights.jpg" alt="On the way to Tromsø: green and violet northern lights and the moon, above moonlit clouds." width="32%">
  <img src="docs/images/mount-rainier.jpg" alt="On the way to Juneau: Mount Rainier, pink in the morning light, above a sea of cloud." width="32%">
</p>

Some good places to start. Each link opens at the gate, and once you board the preview, skips ahead:

- [Out of the clouds, into the sunset](https://windowseat.ryanquellhorst.com/?to=savannah&at=50), on the way to Savannah
- [Out of the clouds, under the northern lights](https://windowseat.ryanquellhorst.com/?to=tromso&at=50), on the way to Tromsø
- [Mount Rainier](https://windowseat.ryanquellhorst.com/?to=juneau&at=50), on the way to Juneau

## From your seat

There isn't much to do, which is the idea. But you can:

- **Pull down the shade.** Drag on the window, as you would on a plane.
- **Set the sound.** Tap an icon at the bottom for the music, the plane, the people, or the captain. With the captain all the way down, there are no announcements, and no captions either.
- **See what's playing.** Tap **Music**, or look at the card in the seat pocket on a wide screen. Click the song to visit its page.
- **Skip ahead.** Drag the little plane along its line.
- **Change flights.** Tap either city beside the little plane, pick another flight, and tap **Board**. Until you do, yours keeps going.
- **Take a break.** The space bar pauses the flight.

Leave it in another tab and it keeps flying. The controls fade away when you leave them alone.

<p align="center">
  <img src="docs/images/departures.jpg" alt="The departures board at the gate, with the flights to Savannah, Tromsø and Juneau, beside a rainy window." width="32%">
  <img src="docs/images/controls.jpg" alt="The controls in flight: a pause button, a little plane on its way from Oslo to Tromsø, and five icons, with the music's slider open beside the name of the song." width="32%">
  <img src="docs/images/shade.jpg" alt="The window's shade pulled halfway down, with sunlit clouds below it." width="32%">
</p>

## The music

Forty-two calm lofi songs by seventeen artists, shuffled for every flight. The second one is timed so
its beat lands as you come out of the clouds.

## What is recorded and what is drawn

The music is real recordings, and so are the hum of the plane and the murmur of the cabin. The
captain is a synthetic voice.

Everything you see is drawn by code as you fly, from the raindrops to the mountains. The places
are painted from imagination, and the trip is shortened, so don't navigate by it.

## Developing

The site is TypeScript and three.js. [DEVELOPING.md](DEVELOPING.md) covers running it on your own
machine, the tests, and the links that open a moment.

## License

The code is under the [Apache License 2.0](LICENSE). The songs in `public/music` are not: each
keeps its artist's license, listed in [`src/music.ts`](src/music.ts). They are trimmed and re-encoded.

The cabin recordings in `public/cabin` are CC0: [the airplane](https://freesound.org/s/447825/) by courter, and
[the passengers](https://freesound.org/s/453710/) by kyles. The captain's voice was made with
[Chatterbox](https://huggingface.co/ResembleAI/chatterbox) and [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), open-source speech models.
