# FlightSim gate operations implementation prompt

Build phases 1–4 of the browser airport operations plan in a single release. Deliver a playable Boeing 737 trip at JFK from Gate G12 to Runway 04L, then from a landing on the same runway back to a free stand. Survey the existing stand, taxiway network, hold lines and runway exits before fixing the route. Document any alignment corrections and keep the airport's runway geometry intact.

Add Gate Start and an arrival entry point to the existing scenario controls. Provide Ready and Cold starts, a parking brake, a pushback action and a clear handoff to the player's normal ground controls. Use the game’s pavement and aircraft geometry to validate taxi and pushback clearance. Show the route on the airport chart, show the next named turn and distance in flight view, and require a stop at the departure hold-short line before issuing takeoff clearance. Let the player take off manually. Preserve the arrival phase through flight and assign a reachable exit during landing rollout. Recover when the player misses a taxi turn or a runway exit. Score completion when the 737 is stopped, aligned at its assigned stand and parked.

Test the entire trip through the browser using normal controls, including Cold start, pushback, a premature clearance request, a missed turn, a missed exit and gate parking. Run independent airport, handling and render-distance regressions, bump the visible release and asset versions, publish to the existing GitHub Pages site and verify the served browser build. Keep other-airport operation and traffic for the next phase.

## JFK route survey

| Checkpoint | Alignment |
| --- | --- |
| G12 pushback | Start nose-in between two parked 737s. Push straight onto the apron before turning, then set the parking brake at the handoff. |
| Outbound taxi | Use the E apron connector, A, and the K link to the 04L departure hold line. Move the K connection south of the 13L crossing and use surface portals at the road and taxiway junctions. |
| Runway entry | Stop on the taxiway side of the 04L line and request clearance. Line up on heading 040°. |
| Rollout | Assign the first reachable exit based on speed and available braking distance. K2 and K3 return on the near side of 13L. K4 and K5 require a stop and crossing clearance on K. |
| Arrivals | Follow A and E back to the G12 lead-in. Stop nose-in at the stand and set the parking brake. |

The browser test checks the continuous pavement, uses the flight controls to steer and brake, and checks the clearance and parking conditions. Run `python tests/browser.py gates` from the repository root.
