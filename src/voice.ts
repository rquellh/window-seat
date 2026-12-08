/** The captain's announcements. The voice was made with Chatterbox. */
import type { RouteId, Voice } from './types.ts';

const SAVANNAH: Voice = {
  file: 'voice.wav',
  clips: {
    welcome: {
      from: 0,
      dur: 9.104,
      text: "Good evening, folks, this is your captain. Short flight tonight, about forty-five minutes down to Savannah. Little bit of rain here, but it's nice and clear up on top.",
    },
    level: {
      from: 9.5041,
      dur: 5.817,
      text: "Alright, folks, we're up at our cruising altitude. If you're on the right side, that's a real nice sunset out there.",
    },
    descent: {
      from: 15.7211,
      dur: 4.514,
      text: "And folks, we've started down into Savannah. We'll have you on the ground shortly.",
    },
    arrive: {
      from: 20.6359,
      dur: 3.335,
      text: 'Well, welcome to Savannah, folks. Enjoy your evening.',
    },
  },
};

const TROMSO: Voice = {
  file: 'voice-tromso.wav',
  clips: {
    welcome: {
      from: 0,
      dur: 8.472,
      text: "Good evening, folks, this is your captain. We're headed up to Tromsø tonight. Little bit of snow here in Oslo, but it's clear and starry up on top.",
    },
    level: {
      from: 8.8721,
      dur: 6.721,
      text: "Alright, folks, we're up at our cruising altitude. If you're on the right side, take a look outside. Those are the northern lights.",
    },
    descent: {
      from: 15.9937,
      dur: 4.268,
      text: "And folks, we've started down into Tromsø. We'll have you on the ground shortly.",
    },
    arrive: {
      from: 20.662,
      dur: 4.63,
      text: 'Well, welcome to Tromsø, folks. Bundle up, and enjoy your night.',
    },
  },
};

const JUNEAU: Voice = {
  file: 'voice-juneau.wav',
  clips: {
    welcome: {
      from: 0,
      dur: 7.881,
      text: "Good morning, folks, this is your captain. Nice easy hop up to Juneau today. Little bit of drizzle here in Seattle, but the sun's out up on top.",
    },
    level: {
      from: 8.281,
      dur: 5.867,
      text: "Alright, folks, we're up at our cruising altitude. If you're on the right side, that's Mount Rainier out there above the clouds.",
    },
    descent: {
      from: 14.5481,
      dur: 4.32,
      text: "And folks, we've started down into Juneau. We'll have you on the ground shortly.",
    },
    arrive: {
      from: 19.269,
      dur: 3.549,
      text: 'Well, welcome to Juneau, folks. Enjoy your morning.',
    },
  },
};

export const VOICES: Record<RouteId, Voice> = {
  savannah: SAVANNAH,
  tromso: TROMSO,
  juneau: JUNEAU,
};
