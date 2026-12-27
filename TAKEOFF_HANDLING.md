# FlightSim implementation brief: taxi to takeoff

Build the six approved follow-ups to JFK gate operations. Give Runway 04L a wider, visible hold-short waiting area and tell the player whether to approach, stop, remain behind the line, or request clearance. Use the same checks for the prompt and the request button.

On land, route Q/E through the nosewheel. Compute taxi arcs around the main gear using wheel angle, wheelbase, and forward travel. Make steering build and unwind progressively, and keep the fuselage stationary when the aircraft is stopped. Limit high-speed steering and account for surface and tire grip.

Require elevator authority before the nosewheel unloads. Keep the main gear on the runway during rotation and transition to free flight only when the wing's modeled vertical lift supports the aircraft. Derive the on-screen ROTATE cue from the same calculation, including flap setting and air density. Hide taxi instructions while airborne and restore taxi-in guidance after touchdown.

Verify the JFK 737 gate-to-takeoff sequence in the browser, including a stop at a different point in the waiting area, correct feedback for a denied request, lift-based rotation, and clean removal of ground prompts. Check airport and taxi regressions before publishing the verified release. Leave the separate HUD rewrite, flap visuals and other animated control surfaces for their own passes.
