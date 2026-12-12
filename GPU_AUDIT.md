# v0.7.3 parallel GPU renderer

Native WebGL 2 was chosen in place of Three.js to avoid external runtime dependencies. Canvas remains default and complete fallback. The world uses cached static batches, GPU depth testing, CPU-generated dynamic models, sorted translucent polygons, and existing Canvas sky, space, map and HUD. True GPU instancing, advanced lighting, a GPU space renderer and actual device FPS remain future work. Local Chromium could not initialize WebGL; mocked rendering tests verify integration, not shader compilation or visual quality. Graphics quality affects visual distance and detail only, not physics or collisions.

```json
{
  "frames": [
    {
      "mode": "canvas",
      "quality": "low",
      "ms": 150,
      "poly": 18812,
      "trans": 84766,
      "draws": 0,
      "uploads": 0,
      "triangles": 0,
      "ok": true
    },
    {
      "mode": "canvas",
      "quality": "balanced",
      "ms": 233,
      "poly": 27160,
      "trans": 118301,
      "draws": 0,
      "uploads": 0,
      "triangles": 0,
      "ok": true
    },
    {
      "mode": "canvas",
      "quality": "high",
      "ms": 269,
      "poly": 32764,
      "trans": 139964,
      "draws": 0,
      "uploads": 0,
      "triangles": 0,
      "ok": true
    },
    {
      "mode": "webgl",
      "quality": "low",
      "ms": 19,
      "poly": 3553,
      "trans": 4866,
      "draws": 151,
      "uploads": 2,
      "triangles": 68427,
      "ok": true
    },
    {
      "mode": "webgl",
      "quality": "balanced",
      "ms": 20,
      "poly": 4550,
      "trans": 5462,
      "draws": 234,
      "uploads": 2,
      "triangles": 97099,
      "ok": true
    },
    {
      "mode": "webgl",
      "quality": "high",
      "ms": 24,
      "poly": 5628,
      "trans": 5804,
      "draws": 304,
      "uploads": 2,
      "triangles": 112383,
      "ok": true
    }
  ],
  "vehicles": [
    {
      "mode": "canvas",
      "type": "737",
      "ok": true
    },
    {
      "mode": "canvas",
      "type": "concorde",
      "ok": true
    },
    {
      "mode": "canvas",
      "type": "f16",
      "ok": true
    },
    {
      "mode": "canvas",
      "type": "beaver",
      "ok": true
    },
    {
      "mode": "canvas",
      "type": "rocket",
      "ok": true
    },
    {
      "mode": "webgl",
      "type": "737",
      "ok": true
    },
    {
      "mode": "webgl",
      "type": "concorde",
      "ok": true
    },
    {
      "mode": "webgl",
      "type": "f16",
      "ok": true
    },
    {
      "mode": "webgl",
      "type": "beaver",
      "ok": true
    },
    {
      "mode": "webgl",
      "type": "rocket",
      "ok": true
    }
  ],
  "lifted": true,
  "landed": true,
  "bridgeHit": true,
  "crashFrame": true,
  "mapFallback": true,
  "fallback": true,
  "cache": 447,
  "bytes": 14706384,
  "buildings": 13614,
  "bridgeParts": 453,
  "roadCount": 13511
}
```
