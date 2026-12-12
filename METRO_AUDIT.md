# FlightSim v0.6.9 metropolitan overhaul

Ten waves completed (0.6.0–0.6.9). Two distinct downtowns, connected metro corridor, harbor with Liberty Island, eastern river, preserved airport and floatplane lake, district-based development, relocated landmarks, roads and ports. Building collision geometry is exact for the modeled stepped boxes; distant visual block aggregation is independent of collisions. City collision BVHs are built lazily and bounded to 32 chunks; visual mesh cache is bounded to 80 chunks. The historic city is grid-based with diagonal boulevards and varied lots rather than an exact London street map. Geographic and architectural models are stylized. Mocked rendering and deterministic simulated inputs were used, not actual browser screenshots or mobile FPS.

## Warm-frame processing counts (0.6.8 vs 0.6.9)
```json
{
  "before": {
    "airport": {
      "trans": 120248,
      "poly": 28665,
      "paints": 22922
    },
    "westport": {
      "trans": 218137,
      "poly": 51952,
      "paints": 44769
    },
    "eastborough": {
      "trans": 103534,
      "poly": 24107,
      "paints": 16607
    },
    "lake": {
      "trans": 25050,
      "poly": 5918,
      "paints": 2751
    }
  },
  "after": {
    "airport": {
      "trans": 55936,
      "poly": 13018,
      "paints": 9513
    },
    "westport": {
      "trans": 112226,
      "poly": 25897,
      "paints": 21406
    },
    "eastborough": {
      "trans": 65504,
      "poly": 14827,
      "paints": 9607
    },
    "lake": {
      "trans": 24550,
      "poly": 5780,
      "paints": 2751
    }
  }
}
```

## Final regression
```json
{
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
  "lifted": true,
  "landed": true,
  "cityHit": true,
  "hiddenWall": false,
  "highSpeedBridge": true,
  "buildings": 12182,
  "chunks": 151,
  "roads": 12382,
  "arterials": 266,
  "parks": 370,
  "landmarks": 28,
  "bridgeParts": 453,
  "water": [
    0.29,
    null,
    0.29,
    null
  ],
  "wetLots": 0,
  "approachClear": true,
  "renderCache": 80,
  "collisionCache": 1
}
```
