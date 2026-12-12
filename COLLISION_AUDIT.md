# v0.5.2 bridge collision audit

Every visible bridge box and hexagonal cable segment remains collidable. Convex swept SAT replaces the individual triangles of each closed part; approach ramps retain exact surface triangles. The debris system expands nearby parts to their original triangles on demand. Collision is independent of visual detail. Earliest contacts are sorted within each rotational subdivision. Rotational approximation remains conservative, not exact rigid-body CCD.

Mocked simulation results:
```json
{
  "oldBridgeTriangles": 7138,
  "represented": 7138,
  "bridgeParts": 453,
  "cables": 432,
  "boxes": 21,
  "retained": 16,
  "worldEntries": 21060,
  "cases": 2304,
  "miss": 0,
  "extra": 0,
  "clear": 856,
  "confirmed": 1448,
  "highSpeed": 362,
  "wing": {
    "cuts": {
      "1": 14.635810337629664,
      "-1": 13.995940481165235
    },
    "crash": false
  },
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
Browser playtesting and real FPS measurements remain outstanding.
