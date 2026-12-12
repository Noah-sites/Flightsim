# v0.5.1 cleanup

Static geometry and collisions remain intact. Aircraft models and landmarks are separated from camera/projection helpers. The aircraft mesh registry is shared by rendering and crash handling. Terrain vertices and cells are bounded caches; water uses a spatial index and a 10 Hz ripple-geometry cache. Landmark lighting and scene sorting no longer repeat per frame. Water HUD, throttle and mobile yaw are corrected; wreck ground height uses terrain.

Instrumented warm-frame counts (mock canvas, not real FPS):

```json
{
  "before": {
    "737": {
      "terrainCellVertices": 153,
      "terrainVertexHeight": 612,
      "trans": 32251,
      "poly": 8005,
      "paints": 3650
    },
    "737Physics": {
      "terrainCellVertices": 240,
      "terrainVertexHeight": 960
    },
    "beaver": {
      "terrainCellVertices": 122,
      "terrainVertexHeight": 488,
      "trans": 29363,
      "poly": 6349,
      "waterAt": 1316,
      "insideGround": 25004,
      "paints": 2438
    },
    "beaverPhysics": {
      "waterAt": 120,
      "insideGround": 2280,
      "terrainCellVertices": 120,
      "terrainVertexHeight": 480
    }
  },
  "after": {
    "737": {
      "terrainCellVertices": 1,
      "trans": 25142,
      "poly": 6020,
      "paints": 3002
    },
    "737Physics": {
      "terrainCellVertices": 240
    },
    "beaver": {
      "terrainCellVertices": 1,
      "trans": 22024,
      "poly": 5349,
      "waterAt": 281,
      "insideGround": 281,
      "paints": 2314
    },
    "beaverPhysics": {
      "waterAt": 120,
      "insideGround": 120,
      "terrainCellVertices": 120
    }
  }
}
```

Regression checks: all five vehicles initialize and simulate; Beaver water takeoff; ditch throttle and status; water boundaries; 27,729 unchanged world triangles. Browser/mobile visual and FPS verification remains outstanding.
