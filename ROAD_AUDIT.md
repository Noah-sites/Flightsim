# v0.6.11 road connectivity audit

Restored original oversized Gateway Arch geometry and reserved the larger monument park. Road graph joins actual centerline intersections and junctions within road width; both bridge decks count as connections. Removed isolated road components, re-routed airport roads, added airport access connectors and rejected roads intersecting existing scenery buildings or water. This is a geometric connectivity check, not a traffic simulation or browser visual inspection.

```json
{
  "arch": [
    822.7754823735404,
    772.1243556529821,
    55.5
  ],
  "roads": 13511,
  "groups": [
    13513
  ],
  "audit": {
    "initialComponents": 134,
    "removed": 876,
    "bridges": 2
  },
  "wet": 0,
  "cross": 0,
  "buildings": 14682,
  "archBase": 0,
  "bridgeParts": 453
}
```

## v0.6.12 follow-up

Independent full network scan detected 404 generated lots overlapping road edges in v0.6.11. All retained roads now have indexed width-aware lot exclusion. The follow-up scan found zero overlaps. The original oversize arch has a 760 m centerline height and 772.1 m outer height, including the shell.

```json
{
  "overlapCount": 0,
  "buildings": 13614,
  "roads": 13511,
  "components": 1,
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
  "arch": [
    822.7754823735404,
    772.1243556529821,
    55.5
  ],
  "archTriangles": 576
}
```
