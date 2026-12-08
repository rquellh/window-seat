/** The captain's announcements: one recording, with a clip for each. The voice was made with Chatterbox. */
import type { Clip, EventName } from './types.ts';

export const VOICE_FILE = 'voice.wav';

export const CLIPS: Partial<Record<EventName, Clip>> = {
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
};
