# FlightSim expansion

Browser airport overhaul v0.14.0 completed. See [AIRPORT_OVERHAUL.md](AIRPORT_OVERHAUL.md) for the implementation, performance comparison and airport-specific verification.

Start 15cb107 • v0.9.2.3 • main. Resume at first unchecked row after reviewing git log and any later expansion-checkpoints branch. Stable releases are on main. Run python tests/browser.py from the root with Playwright and CHROME set to a Chromium executable.

- [x] 0.9.3 Flight director
- [x] 0.9.4 Flight reports
- [x] 0.9.5 Sound
- [x] 0.9.6 Performance
- [x] 0.10.0 Suspension
- [x] 0.10.1 Engines
- [x] 0.10.2 Structures
- [x] 0.10.3 Replay
- [x] 0.11.0 Weather
- [x] 0.12.0 Lighting
- [x] Integration audit

## Baseline
21 classic scripts share a fixed 120 Hz simulation, body axes, Canvas and optional WebGL, runway/deck/water contacts and independent rocket path. Risks: fixed-pitch AP bypasses angular response, aggregate gear/engine state, duplicated engine factors, unbounded per-step geometry work. No existing executable tests. World generation and models stay in place.

Headless Chromium 158, 990×600 Canvas balanced, MTR 737 landing, median of 7 synchronous draws after 3 warmups. Auto / 5 / 10 / 15 / 22 / 30 km in ms: 107.4 / 18 / 58.2 / 102 / 108.9 / 114.8. Median 120 steps including reset and collisions: free 3.6 ms, approach 2.6 ms. Load 1061 ms. Timing varies with host, excludes GPU completion. Tracked files 1,266,447 bytes including textures.

## Checkpoints

Replay core recovery commit d357a81 on expansion-checkpoints. Main supersedes it once 0.10.3 is checked.


**0.9.3** Flight desk inside fullscreen. Z captures current values, direct routing uses existing map selection, runway guidance hands off at 12 m. Tested 25 s hold and override on all five aircraft, 737 direct turn and 30 s glide capture in Chromium. No terrain avoidance or automatic flare.

**0.9.4** Measures pre-impact speed, attitude, alignment and aim error for runways and deck, and separately handles water. Simulation-time log, peak damage and per-plane bests, 12 local reports. Tested soft stop, bounce penalty and journal persistence in Chromium. Grades are game heuristics.

**0.9.5** Shared gesture-unlocked Web Audio, per-vehicle harmonics, filtered wind, rolling and impact noise, configuration cues, cockpit attenuation and alarms. Tested running context, five voices, master preference and cue scheduling. Headless runs cannot assess perceived balance.

**0.9.6** Profiles on MTR showed repeated city mesh rebuilds and path projection dominating. Cached shared tints and visible chunks, direct path clipping, bounded terrain contact cache, cheaper particle and fragment loops. Same test Auto / 5 / 10 / 15 / 22 / 30 km ms: 63.3 / 11.1 / 49.2 / 70.9 / 83.8 / 89. Free / approach 3.5 / 2.5 ms. Load 1099 ms. Larger bounded mesh cache trades memory for CPU. No long-duration leak determination.

**0.10.0** Left, nose and right meshes share per-leg wear, compression and separation with collision geometry. Braking transfers load and limits lateral grip. A missing assembly leads to belly slide on settling. Tested banked single-leg loss, all-leg separation, braking compression, 15 s takeoff roll on all four wheeled aircraft. Reduced spring model, flat runway surface.

**0.10.1** Per-engine health, stress, localized strikes, smoke, audio, directional yaw and remaining thrust. Engine practice controls in Flight desk, no random failures. Chromium partial and total failure checks on each type plus both yaw directions. Shared throttle, simplified moments.

**0.10.2** Tail-plane and fin loss affect controls. Wing cuts bend edges and reduce roll control. Coherent fragments inherit translation and spin. Low-speed dents and glancing contacts, friction, nearest debris strike, wreck HUD fixes. Tested 737 tip and fin loss, glancing contact and 48-piece cap in Chromium. Coarse collision proxies and cosmetic dents remain approximations.

**0.10.3** 901 samples at 15 Hz with interpolated attitude and piece transforms, immutable fragment meshes, bounded sparks, time, controls and damage state. Verified ring wrap over 62 s, all cameras, crash debris and exact live state restoration. Silent aircraft replay. Water spray and wakes are omitted. Rockets retain their existing map.

**0.11.0** Five presets and custom direction, speed, turbulence, coverage, rain and fog. Inertial motion with air-relative lift, drag, slip and IAS, wind compensation for direct and final, altitude attenuation, rain audio, lightning and thunder. Verified drift and preset transitions in Chromium, WebGL shader and Canvas haze. Weather applies to aircraft only.

**0.12.0** Adjustable time, sun-driven shadow, twilight gradients, projected moon and stars, atmospheric lighting and world-space lights for runways, aircraft, roads, windows, bridges and landmarks. Tested four phases, time progression, night approach in Canvas and WebGL. Stylized lighting without real-time reflections or cast city shadows.

## Integration audit • v0.12.0

All ten releases on main. No queued waves. The final integration commit adds a tapered aft collision hull for the 737 and F-16, handles moderate tail scrapes separately from full-speed collisions, updates finalized reports, and corrects fullscreen controls and narrow displays. Use the commit log and this file if resuming.

Run from the repository root with Python Playwright and CHROME pointing at a Chromium executable:

    python tests/browser.py bench tests/integration.js

Tests use a temporary local HTTP server, a fresh profile and manually advanced fixed steps. The full suite requires WebGL 2. The real-time layout tests were separate from this deterministic runner.

| Canvas draw, ms | v0.9.2.3 | v0.12.0 |
|---|---:|---:|
| Auto | 107.4 | 72.7 |
| 5 km | 18.0 | 21.7 |
| 10 km | 58.2 | 72.0 |
| 15 km | 102.0 | 85.9 |
| 22 km | 108.9 | 111.7 |
| 30 km | 114.8 | 94.7 |

One headless benchmark per revision, same setup as above. Host variance is considerable. 120 steps including reset, median of 11: free 3.6 → 2.1 ms, approach 2.6 → 3.2 ms. Load event 1061 → 1244 ms. Draw timing is synchronous CPU cost, not a device FPS prediction. Runtime JS 245,011 → 287,435 bytes. After forced garbage collection, retained JS heap measured 46.29 MB at startup, 50.19 / 50.31 / 50.34 / 50.39 MB after four filled replay cycles, 51.69 MB after a recorded breakup, 48.77 MB after reset. This is a short retention check, not a prolonged leak test.

- Five takeoffs including the water departure. Four runway approaches with scripted pitch taps following AP release. First touchdown sink speeds 2.2 / 2.7 / 1.7 / 2.0 m/s (737, Concorde, F-16, Hornet), no bounces. Separate local contact checks at four airports, failed-engine belly stop and carrier launch. No automatic flare.
- AP command test after 83 simulated seconds: 6,400.7 ft, 32.0°, 230 kt against 6,400 ft, 32°, 230 kt. Individual damage, bounce, reports, audio graph, wing and tail separation, crash, replay wrap and exact flight state restoration checked.
- All five weather presets at dawn, afternoon, sunset and night. Canvas and WebGL 2 smoke tests, all four replay cameras, navigation, minimap, rocket ignition, staging, orbit map and an injected high-altitude render. No full orbital insertion test.
- Chromium real-time desktop and touch layouts at 1440×960, 1024×768 and 390×844. Exercised minimap selection, time controls, fullscreen, replay and input. Physical iPad Safari, native gamepads and audible sound balance remain unverified.

Priorities: profile iPad Safari on hardware, reduce short-range draw and initial load costs, then tune crosswind and high-sink-rate handling with pilot feedback.

## v0.12.1 — playtest feedback
Reworked belly landing into a gravity/contact impulse and friction model, using the actual skin height rather than wheel reference; preserves pitch and roll, rebounds, emits contact sparks and accumulates damage. Restored original-mesh wing clipping before cosmetic dents and removed exaggerated fracture bending; detached sections retain angular momentum with centered fragments. Targeted JavaScript harness using real aircraft meshes and attitude functions: 20 belly contact cases (four wheeled aircraft × 0.7/2/5/9/13 m/s), 16 soft-to-hard contacts stopped, all four 13 m/s contacts crashed. 5 m/s initial rebound 2.4 m/s; F-16 retained 3° pitch, rebounded twice, stopped after ~13.4 s and ~437 m. Five aircraft wing fracture/dent checks passed. Shared damaged collision mesh now also used for naval contacts. Browser regression assertions added; full Playwright suite and on-device visuals not independently rerun for this patch. The contact model remains a simplified impulse/friction approximation, not a rigid-body finite-element simulation.

Additional integration harness: actual flight update, world collision geometry, runway contact and debris systems with UI/audio stubs, 12 cases at 2/5/13 m/s across 737, Concorde, F-16, Hornet. All eight 2/5 m/s contacts rebounded and stopped, all four 13 m/s impacts crashed. First rebound at 5 m/s ~2.41–2.42 m/s. This is not a live browser test.

## v0.12.2 — collision momentum
Contact impulses change linear and angular velocity using surface normal, local lever arm, approximate aircraft inertia, relative ship velocity and bounded friction. Wing and tail strikes, gear hits, glancing body collisions and severe impacts now use direction-aware momentum. Existing belly landing solver retained. Ground gear bounces use strut location rather than arbitrary torque. Validation: scripted full flight/collision harness with stubbed DOM/audio. Ten left/right wing impact cases across five aircraft changed heading in the correct direction and remained finite and controllable for 30 steps; two swept F-16 wing contacts with a test solid produced symmetric ~3.08 m cuts and opposite yaw, with forward speed reduced from 120 to 71.51 m/s. Shallow 737 scrape changed velocity [4,0,95] to [-0.32,0,93.92] m/s; centered nose impact changed [0,0,100] to [0,0,-22]. Separating contact ignored. Four wheeled aircraft passed hard gear bounce and 5 m/s belly landing stop checks. Prior severe belly cases checked before final separation tuning. New browser assertions added, but full Playwright and physical browser/gamepad tests not run. Inertia and impulse coupling are gameplay approximations, not aircraft certification models.

## v0.12.3 — progressive structural damage
Per-side wing integrity now accumulates impact and aerodynamic fatigue, deforms the attached mesh, reduces lift/control authority and separates only after progressive failure or a severe strike. Ailerons, elevator and rudder have independent health. Detached sections use geometry-derived radii, inherited rigid-body velocity and bounded spin; collision meshes continue to clip at the original clean fracture line. Existing impulse response remains the source of post-contact linear and angular momentum.

## v0.12.4 — ground physics
Initially each strut owned two independently damageable tires. The integration pass in v0.12.7 matches each strut to the model's wheel count. Tire loss, surface moisture, grass/dirt friction, braking and lateral slip feed directional control and ground-loop behavior. Suspension receives bounded terrain roughness input, runway excursions continue onto deformable surfaces, and banked abnormal touchdowns can scrape a wing or nacelle, damage the local structure and rebound without locking to the runway. Belly landing remains impulse/gravity driven.

## v0.12.5 — advanced flight dynamics
Per-aircraft tuning now controls angular inertia, static stability, rudder authority, critical angle, post-stall lift, wing drop and spin rates. Lift decays after the critical angle instead of remaining clamped; opposite rudder plus forward stick accelerates spin recovery. Wing health/loss produces asymmetric roll, yaw and drag. Engine-out yaw accounts for engine station, airspeed and the different multi-engine layouts. Translational velocity remains inertial while attitude changes, preventing orientation changes from rotating momentum.

## v0.12.6 — effects
Damaged engines emit persistent world-space smoke and localized fire, with burning engines gradually worsening instead of producing a camera-relative decoration. Touchdown smoke, tire fragments, sparks, bounded skid marks and belly/airframe scrape marks originate at the physical wheel or support point. Particle pools are capped, old ground marks are evicted, and render distance culling keeps distant effects cheap. The effects channel now distinguishes rolling, scraping/skidding and engine-fire texture.

## v0.12.7 — Optimization and regression audit

### Starting point and workflow

Verified main at 3dbf749 (v0.12.2). The existing 120 Hz update, clipped airframe, impulse response, separate runway, water and carrier solvers, and shared Canvas/WebGL scene were retained. The main integration risks were counting lost lift twice, leaving contacts on detached components and sharing mutable damage state across replay frames. The original renderer and collision system also repeatedly processed damaged geometry.

The four implementation commits were 0fe2901, c8ba773, 44ff91c and e5f98ce. Those waves received syntax and diff checks before publication. Functional browser coverage for all four came together during v0.12.7. The original flight and integration assertions were retained. Baseline timings below were collected retrospectively from a clean v0.12.2 checkout using the same profiling script as the candidate.

### Integration fixes and tradeoffs

- A small 737 tip strike was treated as destruction of the spar and generated excessive roll. Area lost at the clean clipping plane and integrity of the remaining spar now contribute separately. Removed nacelles stop generating thrust, contacts and new smoke. Water probes respect the cut. Mesh reuse is keyed to geometry and damage state.
- Concorde bounced at 2.92 m/s in the existing flare test. Adjusting pitch inertia from 3.1 to 2.4 brought the sink rate to 2.74 m/s under the unchanged 2.8 m/s threshold.
- Corrected the direction of the braking moment after a blowout, matched single and paired tires to the model, and kept lateral velocity at liftoff. Suspension samples rough ground at the struts. Fire damage feeds the same engine health used for thrust and instrumentation. Idle allows the fire to die out. Replay snapshots preserve tire state and share immutable ground marks.
- Startup work centered on metro generation and collision tree construction. Reduced the building and road candidates, merged bounds in place and skipped narrow collision work where there are no nearby obstacles. Detailed debris support tests run close to the ground. The scene flush remains expensive. At the 5 km setting, low buildings switch to the existing distant silhouette beyond 2.5 km instead of 3.3 km. Their physical collision geometry is unchanged. No new runtime dependencies.

### Paired benchmarks

Milliseconds, lower is better. Three fresh browser runs per version, alternating order within pairs. Reported values are medians of run medians. Chromium 158, headless SwiftShader WebGL 2, local HTTP, 1180 × 940 viewport, balanced 990 × 600 canvas, 737 approach. Three warmups per timed loop, then nine samples for Canvas, damage and breakup, seven for WebGL and fifteen for the other physics loops. Load uses one navigation per run. Step timings include reset, collision checks and replay sampling. Draw time measures synchronous CPU work including compositing. GPU completion and device frame rates require separate measurements.

| Workload | v0.12.2 | v0.12.7 |
|---|---:|---:|
| Navigation to load event | 847 | 734 |
| Canvas draw at 5 km | 14.6 | 13.8 |
| Canvas draw at Auto | 64.8 | 69.0 |
| WebGL draw at 5 km | 33.2 | 35.9 |
| Free flight, 120 steps | 2.2 | 2.6 |
| Approach, 120 steps | 2.7 | 2.9 |
| Ground roll, 120 steps | 6.6 | 1.3 |
| 100 repeated damaged mesh requests | 17.5 | 2.6 |
| Breakup and 120 steps | 16.6 | 8.3 |

Startup fell 13%, ground roll 80%, repeated mesh work 85% and breakup cost 50%. Auto Canvas increased 6.5% and 5 km WebGL increased 8.1%. WebGL run medians overlapped at 24.8–36.3 ms before and 32.6–36.2 ms after. Small differences are sensitive to host load. WebGL submitted 32,984 → 28,374 triangles, 78 draws and one upload in both runs. Runtime JS grew from 301,327 to 318,730 bytes. World counts matched at 27 registered landmarks plus the separately modeled arch, 22,511 static collision triangles, 13,614 metro buildings, 876 disconnected roads removed and four airports.

### Browser results

| Coverage | Observed result |
|---|---|
| Takeoffs and approaches | All five departures passed, including Beaver on water. First touchdown speeds downward were 2.2, 2.7, 1.7 and 2.0 m/s for the 737, Concorde, F-16 and Hornet. No scripted flare bounced. Four airport contact checks and Hornet catapult launch passed. |
| Damage and control | Each aircraft retained inertial velocity after a rapid attitude change, flew with a deformed wing and damaged controls, then passed isolated spar overload and complete wing loss checks. No residual lift or attached wing contacts at root loss. Mirrored F-16 impact torque, tail separation, gliding and engine-out handling passed. |
| Stalls and recovery | Each aircraft entered a high-angle departure under pro-spin input. Opposite rudder and unloading, followed by neutral controls and power, reduced departure below 0.10 and stall level below 0.18. |
| Ground | 737 at 50 m/s produced 3.32 m/s² dry braking, 1.98 wet and 2.62 with one tire blown. Asymmetric yaw, grass excursion, dirt selection and banked wing scrape passed. An 18° bank scrape rebounded at about 0.48 m/s. Gear bounce, belly stops and severe impact cases passed. |
| Effects and replay | Checked engine fire progression, reduced power, idle cooldown, audio graph, damaged Canvas and WebGL scenes, bounded fragments (64), marks (180) and engine particles (120). Tire and effect snapshots, replay wrap, camera switching, restoration, saved reports and clean reset passed. |
| Navigation and world | Autopilot holds and manual overrides, minimap, five weather presets across four times of day, lighting, rocket launch, staging, orbital map and an injected high-altitude scene passed. |
| Real-time layout | Chromium desktop 1440 × 960 and touch emulation at 1024 × 768, 390 × 844 and 844 × 390 passed camera, minimap, fullscreen entry, controls, canvas bounds and exit checks. Exercised keyboard and reset on desktop and touch button mapping on mobile. |

After forced garbage collection, JS heap was 46.64 MB at startup. Five simulated minutes of autopilot with replay each minute measured 49.62, 50.25, 50.53, 50.56 and 50.72 MB. The replay buffer stayed at 901 samples. After 5, 10 and 15 damage, crash and replay cycles, heap measured 49.60, 49.68 and 49.72 MB. Reset cleared replay and effects and left 48.59 MB. This short run cannot exclude longer-term leaks or measure GPU memory.

From the repository root with Python Playwright installed and CHROME set to the Chromium executable, run

    python tests/browser.py bench tests/realism.js tests/integration.js
    python tests/browser.py profile
    python tests/browser.py soak
    python tests/layout.py

For comparison, run the v0.12.7 browser.py by absolute path with the profile argument from a second checkout at 3dbf749.

### Assessment and v0.13.0 priorities

Damage progression now gives the pilot a chance to unload a weakened wing. Tire loss, wet braking and sideslip make a runway excursion harder to arrest. Scripted landings remain achievable. The model uses tuned aerodynamic and structural approximations, procedural ground types and a separate carrier solver. Replay samples only a subset of transient particles. Hardware gamepads, physical iPad Safari, hardware GPU timings, perceived sound mix, carrier arrest, full orbital insertion and individual flybys of every landmark remain unverified.

1. Profile scene submission and Auto distance on physical iPad and desktop GPUs. Target the measured draw regressions and inspect silhouette transitions.
2. Add repeatable crosswind, asymmetric braking, engine fire and damaged approach scenarios with pilot feedback on recovery difficulty and sound.
3. Calibrate post-stall and surface coefficients against reference performance, automate carrier recovery and orbital insertion, and extend the soak test to hour-long flights.

## v0.13.0-dev — performance and challenge development

Development prompt: audit the v0.12.7 baseline, reduce rendering and fixed-step allocations without reducing visual quality, refine handling, and introduce repeatable flight challenges using the existing flight report and physics systems. Preserve all existing aircraft and modes. Validate before a stable release.

- Rendering range lookup no longer constructs a temporary object per call; cloud, scenery and metro traversal reuse invariant settings (2cb5d2a, d0a3991, a81378d).
- Fixed-step weather interpolation and control smoothing avoid redundant calculations and temporary entries (16d3c03, da41b45). Crosswind guidance now permits up to 45 degrees of crab rather than 30 (0ddec76); this is a bounded guidance change, not a validated aerodynamic recalibration.
- Added the Flight desk Challenges tab: crosswind, storm, timed single-engine failure and carrier recovery; reuse landing grade, target site and stopped-state checks, with local best scores. Starting a challenge changes aircraft/weather as needed and starts a fresh flight; no physics bypass. Asset cache versions refreshed. Integration commits 3218a91, 35e4ec3, 17e41fe, 97a9f58.
- Browser regression, comparative benchmark and device validation have not been executed for this development build. Stable release remains blocked pending these tests, challenge playtesting, and broader stall/damage/ground calibration. Existing carrier and orbital coverage gaps remain. No performance percentages claimed.

## v0.13.1-dev — SR-71 Blackbird
Added a separate SR-71 profile, 32.7 m procedural airframe, chines, delta wings, twin nacelles and fins, afterburner effects, gear and collision meshes, structural and engine damage registration, and high-altitude free-flight spawn. Mach 3.2 envelope and simplified high-altitude thrust are gameplay tuning, not validated performance. Browser flight and damage tests remain pending.

## v0.13.2-dev — visual integrity audit
Confirmed Canvas terrain was painted before ground and object passes, allowing hidden geometry to overpaint hills. Added a bounded 6-pixel reciprocal-depth terrain grid using near-clipped visible triangles, with conservative depth margins for decals. Canvas still uses painter ordering between non-terrain objects; approximate mask edges and intersecting objects remain limitations. WebGL already has an opaque depth buffer; smoke, sparks, spray, and daytime runway lights now use world-space sprites rather than bypassing depth. Corrected terrain frustum rejection to use shared clipping planes and enlarged coarse tile bounds. Mountain fine-grid edge heights already match coarse-grid interpolation; no confirmed geometric seam defect. No physics or map scale changes. Browser visual, frame-time and device regression tests remain pending; this is not a validated stable release.

## v0.13.3-dev — visual refinement
Static audit of terrain masks, projection, camera, GPU depth and existing tests. Conservative neighbor-depth mask reduces false clipping at terrain silhouettes; Blackbird cockpit moved toward its canopy; chase camera is lifted out of solid building volumes. Browser baseline blocked in current execution environment (direct GitHub checkout DNS unavailable). Added CI regression workflow and targeted development checks; results pending. No claim of exhaustive visual or scale validation.

## v0.13.4-dev — performance and regression repair
GitHub Actions run 49072850099 passed syntax checks but failed SR-71 autopilot speed hold (altitude error -0.052 m; TAS fell to 794.1 m/s). Baseline runner medians: Canvas 5/10/15/22/30 km 9/50.2/74.6/83.8/91.3 ms; Auto 66.5 ms; load 848.7 ms; 120 free/approach steps 1.5/2.0 ms. Added afterburner-aware throttle feedforward and altitude input bounds for Blackbird. Reduced chase-camera building clearance traversal to nearby existing metro chunks; avoid allocating clip runs for fully visible Canvas faces. Added WebGL comparison to benchmark. Default remains Canvas pending GPU and device validation. Re-run required; no measured improvement claimed yet.

## v0.13.5-dev — airport expansion (user reprioritized)
Added three inspired airports: JFK near the existing New York landmark district, Heathrow near the Big Ben/Tower Bridge district, and DFW on the southern outskirts. Four/two/seven runway layouts respectively; shared multi-runway landing surfaces, reciprocal manual landings, primary-runway spawn/guidance, runway charts and lighting, taxiway markings, asphalt friction, terminal/gate and tower building meshes, upgraded regional airports. World remains fictional and compressed; airport plans are interpretations rather than geographic replicas. DFW region has no full independent Dallas/Fort Worth cities yet. Terminal and runway placement, taxiway connectivity, terrain elevations, collision and frame-rate need live validation. Updated airport tests for rotated headings and expanded inventory. Previous SR-71 speed-hold regression still unresolved; v0.13.4 CI measured Canvas 7.6 ms at 5 km and 53.9 ms Auto, WebGL software 34.9/94.8 ms. Stable release blocked pending independent tests.

## v0.13.5.1-dev — airport redesign
Reworked campus layouts after user visual critique. Heathrow central terminal placement, JFK concourse piers, segmented DFW concourses, linked paved taxiway routes, gate stand markings, larger apron areas, airport chart terminal/taxiway detail, runway exclusion checks for all campus structures, and two suburban districts outside DFW. Revised JFK position and DFW runway geometry to reduce conflicts. Existing terrain water exclusions now cover airport reservations. Airports remain procedural interpretations, not surveyed replicas; full gate connectivity, shoreline mesh overlap, appearance and collision testing pending. No screenshots or live visual validation performed in this turn.

## v0.13.6-dev — Boeing 737-800 manual handling

The old speed multiplier reached 1.35 at 171 KIAS, raising the 737's manual roll and pitch targets to 101.25 and 32.4 deg/s at default sensitivity. A held roll completed a full revolution in 4.33 s at starting speeds of 180, 205, 250 and 300 KIAS.

- Manual roll now tops out at a target of 24 deg/s at default sensitivity. Pitch commands taper with true airspeed from a maximum nose-up target of 8.5 deg/s. The model still integrates angular acceleration and keeps pilot inputs separate from impact, stall and damage effects.
- Faster damping reduces rotation after release or reversal. Ground pitch authority builds with speed and the nose keeps rotating smoothly through liftoff. With flaps extended, a progressive input curve preserves small flare corrections and fades out between 150 and 180 KIAS.
- These rates are gameplay choices. [Boeing's discussion of manual turns](https://data.ntsb.gov/Docket/Document/docBLOB?FileExtension=pdf&FileName=Systems+9X-I++737+Directional+Control+System+Reprinted+from+Airliner+Oct-Dec+1995+++A+quarterly+publication+of+th-Master-Rel.pdf&ID=8072778) and [the AAIB's summary of 737 rotation guidance](https://assets.publishing.service.gov.uk/media/66b23fc5a3c2a28abb50dddc/AAIB_Bulletin_8-2024.pdf#page=83) provide context for ordinary maneuvers. This simplified model has no validated 737-800 flight-test envelope.

Measured in headless Chromium at 120 physics steps/s, Metro free flight, clear weather, default sensitivity, starting at 205 KIAS. Each row uses one axis from a fresh reset. Angles show total change three seconds after release.

| Input | 0.13.5.1-dev | 0.13.6-dev |
| --- | ---: | ---: |
| Right roll, 0.2 s | 16.1° | 2.8° |
| Nose up, 0.2 s | 5.1° | 0.9° |
| Right roll, 1 s | 93.9° | 18.0° |
| Nose up, 1 s | 22.9° | 5.5° |

Run `python tests/browser.py handling` with CHROME set to Chromium. The new checks also run before the full flight suite. They passed at default sensitivity, including roll reversals, both pitch directions, an airspeed sweep, partial stick inputs, takeoff and flare. Synthetic touch and keyboard results matched. Physical controllers and iPad Safari remain untested.

All seven airport starts cleared the first five seconds of climb. Six assisted approaches with manual flare touched down without bouncing. The Metro touchdown sink rate changed from 2.25 to 2.52 m/s. On both builds the DFW approach spawned below terrain, and extended straight-ahead Highridge departures intersected rising terrain. Highridge has very little runway margin with the new rotation timing.

The full suite stops at the same SR-71 speed-hold failure on both builds. A separate local run excluding SR-71 cases from the aircraft loops in flight.js passed the remaining flight, realism, integration and development checks. The committed suite retains all existing checks.

## v0.13.7-dev — Default third-person camera

Initialize Chase camera state and select it at startup; synchronize the camera button and bump asset cache versions. Existing camera switching and reset behavior retained. JavaScript syntax and repository contents verified; live browser deployment not tested.
