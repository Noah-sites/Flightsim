# FlightSim expansion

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
- [ ] Integration audit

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
