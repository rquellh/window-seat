/** The captain's announcements: one recording, with a clip for each. The voice is Kokoro's am_michael. */
import type { Clip, EventName } from './types.ts';

export const VOICE_FILE = 'voice.wav';

export const CLIPS: Partial<Record<EventName, Clip>> = {
  welcome: {
    from: 0,
    dur: 8.776,
    text: "Good evening from the flight deck. Short flight to Savannah tonight, about forty-five minutes. A little rain here, but it's clear on top.",
  },
  level: {
    from: 9.1761,
    dur: 4.521,
    text: "We've reached our cruising altitude. Nice sunset out the right side.",
  },
  descent: {
    from: 14.0978,
    dur: 2.604,
    text: "Folks, we've started down into Savannah.",
  },
  arrive: {
    from: 17.1027,
    dur: 1.424,
    text: 'Welcome to Savannah.',
  },
};
