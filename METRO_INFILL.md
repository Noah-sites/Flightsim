# v0.6.10 airport and twin-city infill

Airport-centered density envelope connects the two urban areas around all sides. Architecture blends deterministically at block and lot scale; low-rise buildings fill suitable approach-edge lots. The runway exclusion and approach height clearance remain intact. Ring roads and parallel access streets connect the airport districts. Existing collision and LOD systems are unchanged.

Mocked simulation counts and tests (not actual FPS):
```json
{
  "before": {
    "count": 12182,
    "counts": {
      "south": 43,
      "north": 847,
      "west": 415,
      "east": 471
    },
    "mix": [
      {
        "x": -3000,
        "count": 913,
        "historic": 0
      },
      {
        "x": -2000,
        "count": 779,
        "historic": 0
      },
      {
        "x": -1000,
        "count": 289,
        "historic": 3
      },
      {
        "x": 0,
        "count": 312,
        "historic": 100
      },
      {
        "x": 1000,
        "count": 881,
        "historic": 100
      },
      {
        "x": 2000,
        "count": 1101,
        "historic": 100
      }
    ],
    "polycount": 12844
  },
  "after": {
    "count": 14708,
    "counts": {
      "south": 1056,
      "north": 1041,
      "west": 678,
      "east": 776
    },
    "mix": [
      {
        "x": -3000,
        "count": 1000,
        "historic": 0
      },
      {
        "x": -2000,
        "count": 1219,
        "historic": 6
      },
      {
        "x": -1000,
        "count": 745,
        "historic": 26
      },
      {
        "x": 0,
        "count": 689,
        "historic": 67
      },
      {
        "x": 1000,
        "count": 1453,
        "historic": 94
      },
      {
        "x": 2000,
        "count": 1230,
        "historic": 100
      }
    ],
    "polycount": 14052
  },
  "regression": {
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
    ],
    "approachClear": true,
    "wet": 0,
    "bridge": 453,
    "landmarks": 28,
    "airport": null,
    "lake": 0.29,
    "cache": 54
  }
}
```
