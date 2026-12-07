// Captain's announcements: one WAV, times in seconds. Placeholder voice.
(function () {
  var WS = window.WS = window.WS || {};
  WS.voice = { file: 'voice.wav', clips: {
    "welcome": {
      "from": 0,
      "dur": 10.6139,
      "text": "Good evening from the flight deck. Short flight to Savannah tonight, about forty-five minutes. A little rain here, but it's clear on top. Sit back, and get something done."
    },
    "level": {
      "from": 11.1139,
      "dur": 4.089,
      "text": "We've reached our cruising altitude. Nice sunset out the right side."
    },
    "descent": {
      "from": 15.7029,
      "dur": 5.1023,
      "text": "Folks, we've started down into Savannah. Good time to wrap up what you're working on."
    },
    "arrive": {
      "from": 21.3053,
      "dur": 2.5332,
      "text": "Welcome to Savannah. Nice work tonight."
    }
  } };
})();
