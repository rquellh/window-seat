/** The captain's announcements. The voice was made with Chatterbox. */
import type { RouteId, Voice } from './types.ts';

/** How long the speaker crackles before he talks, in seconds. */
export const CRACKLE = 0.26;

const SAVANNAH: Voice = {
  file: 'voice.wav',
  clips: {
    welcome: {
      from: 0,
      dur: 9.104,
      lines: [
        [0, 'Good evening, folks, this is your captain.'],
        [2.18, 'Short flight tonight, about forty-five minutes down to Savannah.'],
        [5.56, "Little bit of rain here, but it's nice and clear up on top."],
      ],
    },
    level: {
      from: 9.5041,
      dur: 5.817,
      lines: [
        [0, "Alright, folks, we're up at our cruising altitude."],
        [2.44, "If you're on the right side, that's a real nice sunset out there."],
      ],
    },
    descent: {
      from: 15.7211,
      dur: 4.514,
      lines: [
        [0, "And folks, we've started down into Savannah."],
        [2.9, "We'll have you on the ground shortly."],
      ],
    },
    arrive: {
      from: 20.6359,
      dur: 3.335,
      lines: [
        [0, 'Well, welcome to Savannah, folks.'],
        [2.14, 'Enjoy your evening.'],
      ],
    },
  },
};

const TROMSO: Voice = {
  file: 'voice-tromso.wav',
  clips: {
    welcome: {
      from: 0,
      dur: 8.472,
      lines: [
        [0, 'Good evening, folks, this is your captain.'],
        [1.98, "We're headed up to Tromsø tonight."],
        [4.3, "Little bit of snow here in Oslo, but it's clear and starry up on top."],
      ],
    },
    level: {
      from: 8.8721,
      dur: 6.721,
      lines: [
        [0, "Alright, folks, we're up at our cruising altitude."],
        [2.6, "If you're on the right side, take a look outside."],
        [5.18, 'Those are the northern lights.'],
      ],
    },
    descent: {
      from: 15.9937,
      dur: 4.268,
      lines: [
        [0, "And folks, we've started down into Tromsø."],
        [2.66, "We'll have you on the ground shortly."],
      ],
    },
    arrive: {
      from: 20.662,
      dur: 4.63,
      lines: [
        [0, 'Well, welcome to Tromsø, folks.'],
        [2.4, 'Bundle up, and enjoy your night.'],
      ],
    },
  },
};

const JUNEAU: Voice = {
  file: 'voice-juneau.wav',
  clips: {
    welcome: {
      from: 0,
      dur: 7.881,
      lines: [
        [0, 'Good morning, folks, this is your captain.'],
        [2.16, 'Nice easy hop up to Juneau today.'],
        [4.34, "Little bit of drizzle here in Seattle, but the sun's out up on top."],
      ],
    },
    level: {
      from: 8.281,
      dur: 5.867,
      lines: [
        [0, "Alright, folks, we're up at our cruising altitude."],
        [2.4, "If you're on the right side, that's Mount Rainier out there above the clouds."],
      ],
    },
    descent: {
      from: 14.5481,
      dur: 4.32,
      lines: [
        [0, "And folks, we've started down into Juneau."],
        [2.45, "We'll have you on the ground shortly."],
      ],
    },
    arrive: {
      from: 19.269,
      dur: 3.549,
      lines: [
        [0, 'Well, welcome to Juneau, folks.'],
        [2.3, 'Enjoy your morning.'],
      ],
    },
  },
};

export const VOICES: Record<RouteId, Voice> = {
  savannah: SAVANNAH,
  tromso: TROMSO,
  juneau: JUNEAU,
};
