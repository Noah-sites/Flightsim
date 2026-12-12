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
