# Initial glide assist v0.8.4

Ten-second shallow glide transitions to a 3-degree approach. Explicit gameplay assistance uses bounded vertical acceleration and releases on control or configuration change. No automatic position movement or collision exemption. Scripted tests, not live browser playtesting.

```json
{
  "approaches": [
    {
      "type": "737",
      "samples": [
        {
          "t": 0,
          "drop": 0,
          "sink": 0.84,
          "speed": 74,
          "assist": true
        },
        {
          "t": 5,
          "drop": 6.5,
          "sink": 2.17,
          "speed": 74.1,
          "assist": true
        },
        {
          "t": 10,
          "drop": 22.3,
          "sink": 3.81,
          "speed": 74.4,
          "assist": false
        },
        {
          "t": 15,
          "drop": 40.7,
          "sink": 3.64,
          "speed": 74.3,
          "assist": false
        },
        {
          "t": 20,
          "drop": 58.9,
          "sink": 3.65,
          "speed": 74.1,
          "assist": false
        },
        {
          "t": 25,
          "drop": 77.3,
          "sink": 3.68,
          "speed": 74,
          "assist": false
        },
        {
          "t": 30,
          "drop": 95.7,
          "sink": 3.7,
          "speed": 73.9,
          "assist": false
        }
      ],
      "crash": false
    },
    {
      "type": "concorde",
      "samples": [
        {
          "t": 0,
          "drop": 0,
          "sink": 1.02,
          "speed": 90,
          "assist": true
        },
        {
          "t": 5,
          "drop": 7.9,
          "sink": 2.65,
          "speed": 90.1,
          "assist": true
        },
        {
          "t": 10,
          "drop": 27.1,
          "sink": 4.65,
          "speed": 90.4,
          "assist": false
        },
        {
          "t": 15,
          "drop": 49.8,
          "sink": 4.48,
          "speed": 90.3,
          "assist": false
        },
        {
          "t": 20,
          "drop": 72.2,
          "sink": 4.47,
          "speed": 90.2,
          "assist": false
        },
        {
          "t": 25,
          "drop": 94.6,
          "sink": 4.47,
          "speed": 90.1,
          "assist": false
        },
        {
          "t": 30,
          "drop": 116.9,
          "sink": 4.47,
          "speed": 90,
          "assist": false
        }
      ],
      "crash": false
    },
    {
      "type": "f16",
      "samples": [
        {
          "t": 0,
          "drop": 0,
          "sink": 0.93,
          "speed": 82,
          "assist": true
        },
        {
          "t": 5,
          "drop": 7.2,
          "sink": 2.41,
          "speed": 82.1,
          "assist": true
        },
        {
          "t": 10,
          "drop": 24.7,
          "sink": 4.23,
          "speed": 82.4,
          "assist": false
        },
        {
          "t": 15,
          "drop": 45.3,
          "sink": 4.08,
          "speed": 82.3,
          "assist": false
        },
        {
          "t": 20,
          "drop": 65.7,
          "sink": 4.07,
          "speed": 82.2,
          "assist": false
        },
        {
          "t": 25,
          "drop": 86,
          "sink": 4.08,
          "speed": 82.1,
          "assist": false
        },
        {
          "t": 30,
          "drop": 106.4,
          "sink": 4.08,
          "speed": 82,
          "assist": false
        }
      ],
      "crash": false
    },
    {
      "type": "beaver",
      "samples": [
        {
          "t": 0,
          "drop": 0,
          "sink": 0.36,
          "speed": 32,
          "assist": true
        },
        {
          "t": 5,
          "drop": 2.8,
          "sink": 0.93,
          "speed": 32.1,
          "assist": true
        },
        {
          "t": 10,
          "drop": 9.5,
          "sink": 1.62,
          "speed": 32.3,
          "assist": false
        },
        {
          "t": 15,
          "drop": 17.3,
          "sink": 1.57,
          "speed": 32.1,
          "assist": false
        },
        {
          "t": 20,
          "drop": 25.3,
          "sink": 1.62,
          "speed": 32,
          "assist": false
        },
        {
          "t": 25,
          "drop": 33.5,
          "sink": 1.64,
          "speed": 32,
          "assist": false
        },
        {
          "t": 30,
          "drop": 41.7,
          "sink": 1.65,
          "speed": 32,
          "assist": false
        }
      ],
      "crash": false
    }
  ],
  "carrierTests": [
    {
      "t": 0,
      "stopped": true,
      "crash": false,
      "message": "SUCCESS — arrested landing. Aircraft stopped on carrier."
    },
    {
      "t": 100,
      "stopped": true,
      "crash": false,
      "message": "SUCCESS — arrested landing. Aircraft stopped on carrier."
    },
    {
      "t": 300,
      "stopped": true,
      "crash": false,
      "message": "SUCCESS — arrested landing. Aircraft stopped on carrier."
    }
  ],
  "release": [
    {
      "action": "pitch",
      "released": true
    },
    {
      "action": "roll",
      "released": true
    },
    {
      "action": "yaw",
      "released": true
    },
    {
      "action": "throttle",
      "released": true
    },
    {
      "action": "slider",
      "released": true
    },
    {
      "action": "gear",
      "released": true
    },
    {
      "action": "flaps",
      "released": true
    },
    {
      "action": "brake",
      "released": true
    }
  ],
  "vehicles": [
    {
      "type": "737",
      "ok": true
    },
    {
      "type": "concorde",
      "ok": true
    },
    {
      "type": "f16",
      "ok": true
    },
    {
      "type": "beaver",
      "ok": true
    },
    {
      "type": "rocket",
      "ok": true
    }
  ]
}
```
