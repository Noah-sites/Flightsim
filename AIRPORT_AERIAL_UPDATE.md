# FlightSim v0.16.0 airport aerial review

The browser game follows the Revision A parcel and runway plan from v0.15.0. The survey extends the road beyond the Highridge parcel and closes circulation gaps observed during overhead views.

| Blueprint reference | Built connection | Aerial check |
| --- | --- | --- |
| Highridge H01, H02 and H-R1 | The west bench joins Highridge Pass Road at world metres `(13858, 12330)`. The pass rounds the north end of the river and joins the existing Eastborough arterial at `(4750, 3700)`. | Follow the pavement from the service yard through the village junction, around the switchbacks, and into Eastborough. The navigation chart traces the surveyed route. |
| Eastfield E03 and E-R2 | The public entry turns south from `(295, 490)` into the departure forecourt and short-stay area. | Follow the driveway from the end of the public road into the forecourt. |
| Eastfield E01 and E02 | The apron and freight court connect through a signed service crossing across the grass strip at district northing `1766`. Cargo hangars have doors on the apron-facing walls. | Check the crossing between the parked aircraft stands and the truck court. |
| West Coast W01 and W-R1 | The short-stay lot connects to the frontage road via a signed driveway. | Check the road-to-parking connection on the terminal's east side. |
| West Coast W03 and W-P1 | A pedestrian quay path and shore ramp reach the original floating boardwalk. | Follow the walkway from the boat repair area to the marina. |
| Metro M01 | A signed driveway connects the arrivals lot to the existing city street at district easting `1250`. | Check the driveway and arrivals signs at the west side of the parcel. |

Highridge's new 12 m road runs 17.46 km with a maximum sampled centerline grade of 14.16%. The route has two low-speed switchbacks with widened pavement. Pavement polygons follow the same terrain triangles used by collision, and the road graph joins the original bench and Eastborough arterials. Sampled route points clear water and Highridge's approach reserves.

The 45 km and 60 km settings use the detailed mesh in the nearest 14.5 km ring and under runways and regional roads. The outer rings use 1 km terrain cells out to 31.5 km and 2 km cells beyond it. Boundary vertices match across terrain resolutions. The renderers use simplified airport outlines and keep large terminals, regional roads and the skyline in range.

Run `python tests/browser.py airports districts aerial` for the airport, district and aerial checks. The aerial checks measure the route grade and graph connectivity, sample the access links, confirm terrain past the old view limit in both renderers, and verify that both new settings survive a reload.

## Terminal frontage follow-up, v0.16.1

The airport plans now trace the trip from an existing airport road to signed passenger doors and a curbside drop-off. Highridge's east-side terminal links to H-R1 by going around the north end of runway 36/18. West Coast and Eastfield use the public roads from the original district plan. Metro's main terminal uses the east perimeter street and the existing city access drive.

JFK's five public terminals connect to the western campus roads. Heathrow's Terminals 2, 3, 4 and 5 connect to its perimeter road, with road underpasses represented by portal mouths and dashed chart lines where taxiways cross above them. Terminal 5B and 5C are airside satellites. DFW uses its central spine to reach the arrivals fronts for Terminals A through E.

Run `python tests/browser.py frontage` to check road connectivity, curb and door alignment, taxiway clearance, and Canvas and WebGL rendering at each airport.
