# FlightSim implementation brief — visible control surfaces

Implement working external control surfaces in the browser simulator. Start with the 737 and verify it in chase view from JFK taxi through takeoff. Show each selectable flap detent, smooth extension and retraction, and visible deflection from the current pitch, roll, and rudder controls. Keep the 737's nosewheel tied to the existing ground steering.

Extend the same approach to the other aircraft. Use elevators or stabilators on conventional tails and elevons on tailless deltas. Animate only flap systems supported by the simulator. Build moving geometry into the wing and tail shapes so the fixed mesh leaves room for the surfaces to move. Keep folded wings, damaged and lost parts, gear animation, and replay consistent with the live model. Preserve the existing flight physics and controls.

Check rendered positions and actual key input in browser tests, including Canvas and WebGL, flap detents and return-to-neutral, and the aircraft types with combined pitch and roll surfaces. Run the existing flight and airport regressions, publish the numbered browser release, and verify the deployed assets.
