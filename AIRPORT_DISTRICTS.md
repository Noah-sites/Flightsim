# FlightSim airport districts

## Implementation prompt

Build and publish the browser FlightSim airport districts from the **FlightSim Airport District Blueprint, Revision A** and its coordinate plan. Use all 21 parcel envelopes and 14 alignments from the plan. Treat the runway threshold, road coordinates, widths, terrain survey, parcel limits and height caps as the implementation inputs. Use world coordinates by adding the local offsets to the surveyed runway 36 threshold. The source blueprint was surveyed on browser v0.14.0 at `a3ee276`.

1. **Stake out the plan.** Verify that current runway origins, dimensions and elevations match the survey. Check route beds and parcel samples against existing terrain, shoreline, roads and landmarks. Keep both approach reserves clear of new obstacles.
2. **Build the network in blueprint order.** Start with West Coast Regional, then Eastfield, Highridge and Metro. Connect the West Coast road to the Golden Gate west approach. Give Eastfield a paved cargo apron and taxi link with separate public and truck access. Follow Highridge's lower bench and check the lookout site on foot. Reuse Metro's existing access drives and ring road.
3. **Populate the parcels.** Build the coastal village, boatyard and marina. Add a freight campus and service village at Eastfield. Use a small lodge and cabin cluster at Highridge. Fit Metro additions within usable parcels and retain existing roads. Treat the landscape parcels as reserves and use low detail as marked.
4. **Integrate the scenery.** Add signage, lights and context-specific details. Share the geometry with rendering, collision, taxi surfaces and the map. Batch ground details and cull small features by distance. Preserve existing airport and aircraft behavior.
5. **Verify and publish.** Probe all routes, boundaries, grades and approach reserves. Check takeoffs and touchdowns, test both runway headings, and compare apron, aerial and dusk frames in Canvas and WebGL. Run the existing airport regressions. Bump the browser version, commit the work, release it to GitHub Pages and verify the published build.

## Implementation record

The runtime plan contains the 21 surveyed parcel envelopes, height caps and flight reserves plus all 14 road, taxi, trail and dock alignments. The stored origins, runway data, polygons, and centerlines were compared directly against the Revision A coordinate file. District meshes are constructed from the existing terrain and water queries.

| District | Built work |
| --- | --- |
| West Coast Regional | Regional terminal frontage, 17 village buildings, two boatyard workshops, shoreline boardwalk and floating docks, and a road connection to the existing bridge approach. The tidal flats and pyramid access remain landscape parcels. |
| Eastfield International | An aircraft-paved freight apron, a taxi spur to the east parallel taxiway, three parked aircraft, three freight sheds, separate public and truck entrances, service buildings and preserved western foothills. |
| Highridge Airstrip | Three airstrip service buildings, a lodge and ten cabins, the lower bench access road, the walking route and a small lookout deck. The deck was narrowed to eight metres to fit the surveyed grade and four-metre height budget. The ridge and approach meadow remain landscape parcels. |
| Metro International | Existing terminal drives and ring route, arrivals parking and shelter, two west service buildings, a small hotel and low ground detail near the runway end. Infill uses vacant space within the original street blocks. |

Roads follow the sampled terrain. Eastfield's cargo apron and taxi spur use the existing asphalt surface query. Solid structures join the usual world collision and camera checks, and road and apron geometry appears on the navigation chart. Props use separate near-distance batches. The stock Highridge ridge still rises into low approaches from the north. Approach 36 remains the practical direction in the game.

## Verification

Run `CHROME=/path/to/chromium python tests/browser.py airports districts` from the repository root. The district suite checks the original runway data, 21 parcels and 14 routes, ground grades and water crossings, collision faces, both renderers, four 737 takeoffs and two touchdown headings per field. The existing airport suite covers the 13 runways at JFK, Heathrow and Dallas/Fort Worth. The full flight suite has a pre-existing SR-71 speed-hold failure documented in [AIRPORT_OVERHAUL.md](AIRPORT_OVERHAUL.md).

Reviewed district, overhead, dusk and both final-approach camera views in Chromium, including WebGL close-ups. Matched Canvas scenes at 10 km render distance returned the following synchronous median frame times in milliseconds. These are timings for one headless environment.

| District | Street / apron before | After | Overhead before | After |
| --- | ---: | ---: | ---: | ---: |
| West Coast | 20.0 | 30.3 | 9.6 | 13.0 |
| Eastfield | 7.2 | 21.2 | 15.6 | 23.5 |
| Highridge | 11.9 | 16.2 | 12.8 | 13.6 |
| Metro | 82.6 | 71.4 | 51.5 | 51.2 |
