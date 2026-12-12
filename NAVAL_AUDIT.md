# FlightSim v0.8.2 — naval and cockpit audit

Four aircraft-specific cockpit layouts and live instruments. Three moving harbor ships. F-16 carrier scenarios are fictional gameplay adaptations, not authentic naval F-16 operations. Simplified straight deck, arresting wires, catapult and ship-relative physics. Approach spawn predicts moving deck; landing test starts on short final, not a full player-flown approach. Rendering tests use mocked graphics contexts; live browser visuals, real FPS and hands-on handling remain unverified.

```json
{
  "results": [
    {
      "m": "canvas",
      "type": "737",
      "ok": true
    },
    {
      "m": "canvas",
      "type": "concorde",
      "ok": true
    },
    {
      "m": "canvas",
      "type": "f16",
      "ok": true
    },
    {
      "m": "canvas",
      "type": "beaver",
      "ok": true
    },
    {
      "m": "canvas",
      "type": "rocket",
      "ok": true
    },
    {
      "m": "webgl",
      "type": "737",
      "ok": true
    },
    {
      "m": "webgl",
      "type": "concorde",
      "ok": true
    },
    {
      "m": "webgl",
      "type": "f16",
      "ok": true
    },
    {
      "m": "webgl",
      "type": "beaver",
      "ok": true
    },
    {
      "m": "webgl",
      "type": "rocket",
      "ok": true
    }
  ],
  "parked": {
    "speed": 0,
    "engine": 0.953899112471654,
    "local": -112
  },
  "launch": {
    "armed": true,
    "ok": true,
    "y": 27.914576894896488,
    "v": 91.8089656622665
  },
  "contact": {
    "deck": true,
    "crash": false,
    "y": 19
  },
  "landing": {
    "stopped": true,
    "crash": false,
    "wire": true
  },
  "rocketControlsHidden": true,
  "shipImpact": true,
  "dry": 0,
  "bridgeParts": 453,
  "buildings": 13614
}
```
