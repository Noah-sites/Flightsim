## 0.19.40 — Long-range WebGL performance

- Increase the WebGL static buffer count limit to keep visible scenery cached at long render distances. Retain the existing byte limit.

## 0.19.39 — Earth curvature

- Apply Earth-scale curvature to aircraft views in Canvas and WebGL, including terrain, buildings, and the background horizon.

## 0.19.38 — Taxi guide stability

- Discard empty hold connectors and skip empty geometry when updating the ground guide.

## 0.19.37 — JFK taxiways and Terminal 5

- Integrated revised taxiway markings, directional exits, and turn-aware JFK routing.
- Added Terminal 5 service equipment, moving baggage carts, and retracting jet bridges.
- Added a Terminal 5 parking garage, short-stay lot, and public access and curb loops.

## 0.19.36 — Launch menu performance

- Stop scheduling simulator frames while the launch menu is open. Reset simulation timing and mute flight audio when returning to the menu.

## 0.19.35 — Tug steering

- Give the automatic tug its own chassis heading and front-wheel steering while keeping its hitch on the aircraft nose gear.

## 0.19.34 — JFK pushback alignment

- Rank clear pushback paths by the aircraft heading at the first painted segment of its assigned taxi route. Prefer a shorter pushback when alignment is equivalent.

## 0.19.33 — Automated JFK pushback

- Made automatic tug hookup, pushback, and release the default. Kept the blue guide, early disconnect, and manual tug controls behind a code toggle.
- Check aircraft and tug clearance and confirm a taxi route from each planned release point.

## 0.19.32 — JFK 04L hold line

- Replaced the 04L hold spur and apron outline with a continuous taxi centerline that the lineup guide follows after clearance.

## 0.19.31 — JFK taxiway junction

- Replaced the triangular split beside 04L with one shared A/D/K junction for pavement, paint, and taxi guidance.

## 0.19.30 — Pause menu

- Moved renderer, quality, render distance, field of view, performance, and flight setup from above the flight view into the Pause menu.

## 0.19.29 — JFK landing terrain

- Flattened the JFK 04L practice approach corridor while preserving the landing spawn.

## 0.19.28 — JFK apron and AirTrain

- Built a continuous, tapered concrete terminal apron with subtle slab joints and taxi markings above the surface.
- Added a static elevated landside AirTrain guideway with rails and supports.
- Route the blue JFK taxi guide over the same centerline geometry as the yellow markings. The guide joins the paint from the actual pushback position.

## 0.19.27 — JFK runway alignment

- Realigned the four JFK runway thresholds, lengths, and widths using FAA diagram AL-610. The terminal campus remains simplified.
- Rebuilt the runway parallel connections, hold marks and G12 arrival routing to match the shifted runway system.

## 0.19.26 — JFK outer runway repositioned

- Shifted 13R/31L toward the terminals, kept its length, and connected Taxiway N on the apron side.
- Added crossing hold markings where K and N meet the relocated runways and connected the 13R and 31L hold-short points to the painted taxiway network.
- Updated G12 departure and K2 arrival guidance for the 13R crossing.

## 0.19.25 — G12 painted taxi route

- The default G12 departure joins the nearest reachable paint after pushback and follows connected centerlines to the 04L hold point.
- Added a painted connector into the 04L hold area.

## 0.19.24 — JFK ground route repairs

- Cleared the runway intersection and G11 garage conflict. Moved ramp equipment away from Terminal 8 taxi lines.
- Smoothed stand merges, trimmed service roads at the airside boundary, and removed taxiway edge lights from gate leads.
- Explicitly report when no taxi guide is available after pushback.

## 0.19.23 — More forgiving pushback

- Limit sharp tug steering near the coupling limit before stopping movement.
- Allow wing and tail overhang while checking pavement at the wheels and checking the rig against obstacles.
- Increase reverse tug speed slightly.

## 0.19.22 — JFK marking connections

- Aligned gate lead-in endpoints with their painted taxiway centerlines and closed gaps in apron and runway connections.

## 0.19.21 — JFK apron and G12 merge

- Paint taxi guidance directly on the continuous JFK apron and retain dedicated taxiway pavement outside it.
- Replace G12’s angular lead-in with a tangent curve used by the markings and taxi search.

## 0.19.20 — JFK taxiway repairs

- Rerouted B, C, and D clear of terminal footprints and added gate lead-in connections.
- Aligned the clearance boundary with the painted hold line and made gate routes favor marked pavement and crossings.

## 0.19.19 — Curved pushback guides

- Added gate-specific pushback turns and a final nose-heading marker. Stands without a clear turn keep a straight guide.

## 0.19.18 — Pushback guidance

- Added a cyan pushback lane, direction arrows, a gold stop marker, and distance feedback.

## 0.19.17 — Tug brake feedback

- Tug clearance stops no longer silently reapply the parking brake. Show brake and clearance state during pushback.
- Preserve aircraft suspension height while the tug moves.

## 0.19.16 — Wider tug camera

- Raised and offset the pushback camera to frame the entire rig and the apron behind it.

## 0.19.15 — Disconnect tug anytime

- Disconnect immediately during pushback and continue to the departure phase even when a taxi route is unavailable.

## 0.19.14 — Drivable pushback tug

- Added automatic tug dispatch and hookup, a tug driving camera, and manual coupled pushback.
- The tug drives clear after disconnecting, and control returns to the aircraft.

## 0.19.13 — JFK gate picker fix

- Fixed gate availability for the Boeing 737.

## 0.19.12 — JFK gate departures

- Added selectable JFK gates and player-controlled tug pushback.
- Added optional random JFK departure runways and linked taxi and clearance guidance.

## 0.19.11 — Version history and startup

- Added a version history panel to the main menu.
- Show the main menu on first paint and reveal the simulator when you start a flight.

## 0.19.10 — Visual aircraft picker

- Added a dedicated selection screen with square SVG previews for all seven aircraft.

## 0.19.9 — Free Flight menu

- Added the main menu with aircraft, airport and starting position selection.

## 0.19.8 — Guided arrivals

- Added guided rollout, exit reassignment and taxi-in practice at all seven airports.
- Added paved arrival stands and runway crossing clearance along guided taxi routes.

## 0.19.7 — Taxi and runway entry

- Added runway-entry practice at the selected airport, with marked holding areas, runway-specific clearance guidance and a lineup route.
- Enabled the F/A-18E in JFK gate operations and adjusted low-speed steering for short-wheelbase aircraft, including while backing up.

## 0.19.6 — Blackbird cruise guidance

- Start the SR-71 in trimmed level flight inside its indicated-speed and Mach limits.
- Refine altitude capture, approach trim compensation and transonic speed hold, including throttle saturation recovery.

## 0.19.5 — Super Hornet landing configuration

- Shaped the twin nacelles and recessed center belly. Added inset main gear bays with contoured doors and forward-retracting main wheels.
- Added hinge cuffs to the inboard trailing-edge flaps to cover the seam throughout extension.

## 0.19.4 — Super Hornet front profile

- Rebuilt the F/A-18E intake lips and duct openings, blended the wing-root extensions into the inlet shoulders, and refined the radome and canopy transition.

## 0.19.3 — Super Hornet reference rebuild

- Rebuilt the F/A-18E outline from aligned top and side drawings at published dimensions. Used an underside photo to shape the intake lips, belly and twin exhaust surrounds.
- Repositioned the wing fold, control surfaces and landing gear to match the new exterior geometry.

## 0.19.2 — Super Hornet exterior

- Reshaped the intakes and wing roots, aft fuselage, flight surfaces, canopy, and landing gear details.

## 0.19.1 — Aircraft fit and articulation

- Refined F-16 gear mounts, Super Hornet exhaust surrounds, 737 main gear stowage, SR-71 elevon incidence and Concorde elevon articulation.

## 0.19.0 — Fleet exterior rebuild

- Rebuilt the F-16C Block 50, F/A-18E, production Concorde, SR-71A and DHC-2 Beaver Mk I to published dimensions, with variant-specific fuselages, wings, intakes, canopies and exterior details.
- Added animated landing gear and wheel motion for the jets, a hinged Super Hornet wing fold and tailhook, Concorde's articulated nose and visor, Blackbird inlet cones and the Beaver's working water rudders and propeller.
- Updated contact geometry and replay to follow the new aircraft. Fixed carrier deck sorting and inset Concorde's cabin windows for the Canvas renderer.
- Checked fleet dimensions, individual airframe animation and damaged parts, runway operations, carrier views and the Beaver afloat.

## 0.18.0 — Boeing 737-800W exterior

- Rebuilt the fuselage, windshield, cabin doors, wings, tail and blended winglets around Boeing's published 737-800W three-view dimensions.
- Added double-slotted flaps with track hardware, leading-edge slats and flaps, flight and ground spoilers, and visible stabilizer trim.
- Rebuilt the CFM56-style nacelles with turning fans and sliding reverser sleeves. Attached the landing gear to the wing-body fairing and added wheel rotation, suspension, steering and folding gear with nose doors.
- Updated the 737 contact geometry and replay interpolation to follow the new airframe and its moving parts.

## 0.17.7 — 737 control surface visuals

- Reshaped the 737 wing and tail skins so the ailerons, elevators and rudder sit flush with narrow seams at neutral.
- Reworked the 737 landing flaps so they slide aft and lower, revealing the slots and underwing flap track fairings.

## 0.17.6 — Moving flight controls

- Animated 737 flap detents, rudder, elevators and ailerons in external views.
- Added moving rudders and aircraft-specific flaps, flaperons, stabilators and elevons across the fleet.
- Kept control surface poses in replay and preserved motion and damage on folding or fractured wings.

## 0.17.5 — Corner HUD layout

- Moved the throttle and engine spool readouts to a vertical gauge in the lower right.
- Placed the optional key guide in the upper left and moved flight mode into the status row below the viewport.

## 0.17.4 — Taxi backup and keyboard shortcuts

- Added a hold-to-back-up control for low-speed taxi corrections. Reverse thrust still decelerates the aircraft during rollout.
- Added an engine spool marker to the throttle bar so the engine response is visible independently of throttle demand.
- Added editable shortcuts for parking brake, idle, airport clearance, carrier systems, maps and rocket systems. The Controls reference shows the current bindings.

## 0.17.3 — Compact key guide and controls reference

- Replaced the top button strip with an optional, context-sensitive keyboard guide that follows custom bindings.
- Put the full controls reference and settings in one window accessible from the flight view and fullscreen.
- Added an on-screen throttle meter with a reverse indicator and kept a single lower panel for touch inputs.

## 0.17.2 — JFK clearance and takeoff handling

- Widened and marked the 04L holding area at JFK. The request now explains when to approach, stop, or move behind the hold line.
- Made taxi turns follow the nosewheel around the main gear, with steering that builds and releases gradually.
- Added a configuration-dependent ROTATE cue. Elevator authority governs when the nose can rise, and wing lift determines when the aircraft leaves the runway.
- Hide ground instructions after liftoff and restore them after landing.

## 0.17.1 — Taxi handling and flight controls HUD

- Expanded the low-power end of the ground throttle, added an Idle shortcut and showed groundspeed during slow rolls.
- Modeled progressive nosewheel steering, with tighter turns at taxi speed and gentler steering during fast runway rolls. Wet pavement and unpaved surfaces reduce available grip.
- Added an optional top-center flight control strip with throttle, gear, flaps, brakes, autopilot and expandable flight inputs. The HUD preference persists between sessions.

## 0.17.0 — JFK gate operations

- Added Gate Start and landing practice for the 737 at JFK. Start Ready or Cold at G12, push back, and taxi to Runway 04L with ground guidance and a hold-short clearance.
- Added exit reassignment during rollout, a separate clearance for late exits that cross 13L, and a taxi-in route back to G12.
- Connected the gate apron to Taxiways E, A and K, added a low-speed tiller response in gate scenarios, and highlighted the route in the flight view and navigation chart.

## 0.16.1 — Terminal road access

- Connected passenger terminals to existing streets and airport approach roads at all seven airports. Added signed entrances, sidewalks, drop-off lanes and crosswalks.
- Routed Highridge's terminal drive around the north end of the runway to the west bench road. Reworked Dallas–Fort Worth's five approach spurs to run along the arrivals buildings and garages.
- Marked road underpasses at JFK, Heathrow and Dallas–Fort Worth on the airport chart and at tunnel mouths.

## 0.16.0 — Airport connections and extended horizons

- Connected Highridge's west bench and village to the Eastborough arterial via Highridge Pass Road. The navigation chart and minimap trace the same route.
- Added Eastfield's passenger driveway and cargo crossing, West Coast Regional's short-stay entrance and marina access, and Metro's signed arrivals driveway.
- Added persistent 45 km and 60 km render distances in Canvas and WebGL, with coarser terrain at the horizon and full terrain resolution beneath runways and regional roads.

## 0.15.0 — Airport districts

- Added harbor, freight, mountain and city districts around West Coast Regional, Eastfield, Highridge and Metro using the surveyed airport blueprint.
- Connected the new roads, built three freight stands and a working taxi connection, and added the West Coast marina and Highridge lookout.
- Added district routes to the navigation chart, integrated structural collision and camera clearance, and verified the original runway geometry and both landing headings.

## 0.14.0 — Browser airport overhaul

- Rebuilt JFK, Heathrow and Dallas/Fort Worth with their own runway groups, curved taxiways, recognizable terminals and landside campuses.
- Added numbered aircraft stands, jet bridges, parked jets, ramp equipment, airport lighting and PAPI indications.
- Shared authored scenery with collision, surface and navigation systems. Added focused Chromium airport regression coverage.

## 0.12.7 — Physics integration and performance

- Separated remaining wing area from spar health. Fixed excessive roll after tip strikes, detached nacelle contacts and Concorde flare response.
- Matched tire counts to wheel geometry, corrected asymmetric braking and preserved sideways motion at rotation.
- Recorded tire damage, smoke and ground marks in replay. Updated engine damage reporting and fire cooldown.
- Cached damaged meshes, streamlined world and collision bounds, and skipped detailed debris support calculations away from the ground.
- Added Chromium regression, performance, memory and responsive layout tests. See DEVELOPMENT_PROGRESS.md for results and timing regressions.

## 0.12.6 — Localized visual and audio effects

- Added bounded world-space engine smoke and fire particles with escalating engine/airframe damage.
- Added persistent bounded skid and scrape marks, touchdown tire smoke and localized tire debris.
- Effects render at contact/component positions with distance culling; scraping, skidding and fire now drive the effects audio channel.

## 0.12.5 — Advanced flight dynamics

- Added aircraft-specific inertia, stability, rudder, critical-angle, wing-drop and spin characteristics.
- Lift now rolls off beyond critical angle of attack; spin recovery responds to opposite rudder, unloading and neutral ailerons.
- Structural asymmetry now creates independent lift/drag roll and yaw, while engine-out yaw scales with engine placement, aircraft type and airflow.

## 0.12.4 — Surface-aware ground physics

- Added independent tire health and blowouts, rough-surface suspension input, surface-dependent lateral grip and braking, skid wear and blowout-induced yaw.
- Runway excursions now continue onto grass or dirt with reduced traction instead of immediately ending the flight; extreme ground loops can still cause a crash.
- Added abnormal-landing wing/nacelle scrape rebounds and localized damage without pinning the airframe to the runway.

## 0.12.3 — Progressive structural damage

- Added per-wing integrity, visible load deformation, fatigue accumulation and aerodynamic overload separation.
- Added independent aileron, elevator and rudder health with physically reduced control authority.
- Improved coherent debris sizing, momentum, spin and collision material properties while preserving clean fracture clipping and impulse responses.

## 0.9.3 — Add altitude, heading, speed and waypoint guidance

Flight desk inside fullscreen. Z captures current values, direct routing uses existing map selection, runway guidance hands off at 12 m. Tested 25 s hold and override on all five aircraft, 737 direct turn and 30 s glide capture in Chromium. No terrain avoidance or automatic flare.

## 0.9.4 — Capture landing quality and local flight history

Measures pre-impact speed, attitude, alignment and aim error for runways and deck, and separately handles water. Simulation-time log, peak damage and per-plane bests, 12 local reports. Tested soft stop, bounce penalty and journal persistence in Chromium. Grades are game heuristics.

## 0.9.5 — Add procedural flight sound and category mixer

Shared gesture-unlocked Web Audio, per-vehicle harmonics, filtered wind, rolling and impact noise, configuration cues, cockpit attenuation and alarms. Tested running context, five voices, master preference and cue scheduling. Headless runs cannot assess perceived balance.

## 0.9.6 — Reduce Canvas draw and collision overhead

Profiles on MTR showed repeated city mesh rebuilds and path projection dominating. Cached shared tints and visible chunks, direct path clipping, bounded terrain contact cache, cheaper particle and fragment loops. Same test Auto / 5 / 10 / 15 / 22 / 30 km ms: 63.3 / 11.1 / 49.2 / 70.9 / 83.8 / 89. Free / approach 3.5 / 2.5 ms. Load 1099 ms. Larger bounded mesh cache trades memory for CPU. No long-duration leak determination.

## 0.10.0 — Split wheel contacts and model damped suspension

Left, nose and right meshes share per-leg wear, compression and separation with collision geometry. Braking transfers load and limits lateral grip. A missing assembly leads to belly slide on settling. Tested banked single-leg loss, all-leg separation, braking compression, 15 s takeoff roll on all four wheeled aircraft. Reduced spring model, flat runway surface.

## 0.10.1 — Model individual engine health and asymmetric power

Per-engine health, stress, localized strikes, smoke, audio, directional yaw and remaining thrust. Engine practice controls in Flight desk, no random failures. Chromium partial and total failure checks on each type plus both yaw directions. Shared throttle, simplified moments.

## 0.10.2 — Model local deformation and fragment momentum

Tail-plane and fin loss affect controls. Wing cuts bend edges and reduce roll control. Coherent fragments inherit translation and spin. Low-speed dents and glancing contacts, friction, nearest debris strike, wreck HUD fixes. Tested 737 tip and fin loss, glancing contact and 48-piece cap in Chromium. Coarse collision proxies and cosmetic dents remain approximations.

## 0.10.3 — Add 60-second flight replay with four cameras

901 samples at 15 Hz with interpolated attitude and piece transforms, immutable fragment meshes, bounded sparks, time, controls and damage state. Verified ring wrap over 62 s, all cameras, crash debris and exact live state restoration. Silent aircraft replay. Water spray and wakes are omitted. Rockets retain their existing map.

## 0.11.0 — Introduce wind-relative flight and layered weather

Five presets and custom direction, speed, turbulence, coverage, rain and fog. Inertial motion with air-relative lift, drag, slip and IAS, wind compensation for direct and final, altitude attenuation, rain audio, lightning and thunder. Verified drift and preset transitions in Chromium, WebGL shader and Canvas haze. Weather applies to aircraft only.

## 0.12.0 — Light the city and runways from dawn through night

Adjustable time, sun-driven shadow, twilight gradients, projected moon and stars, atmospheric lighting and world-space lights for runways, aircraft, roads, windows, bridges and landmarks. Tested four phases, time progression, night approach in Canvas and WebGL. Stylized lighting without real-time reflections or cast city shadows.

### v0.12.0 integration fixes

Resolve moderate runway tail scrapes before generic crash response, taper rear collision hulls, save end-of-rollout reports, keep renderer controls out of fullscreen, and keep pause accessible on narrow screens. See DEVELOPMENT_PROGRESS.md for benchmark results and coverage.
