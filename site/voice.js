// Captain's announcements: one WAV, times in seconds. Placeholder voice.
(function () {
  var WS = window.WS = window.WS || {};
  WS.voice = { file: 'voice.wav', clips: {
    "welcome": {
      "from": 0,
      "dur": 8.2,
      "text": "Good evening from the flight deck. Short flight to Savannah tonight, about forty-five minutes. A little rain here, but it's clear on top."
    },
    "level": {
      "from": 11.1139,
      "dur": 4.089,
      "text": "We've reached our cruising altitude. Nice sunset out the right side."
    },
    "descent": {
      "from": 15.7029,
      "dur": 2.68,
      "text": "Folks, we've started down into Savannah."
    },
    "arrive": {
      "from": 21.3053,
      "dur": 1.2,
      "text": "Welcome to Savannah."
    }
  } };
})();
