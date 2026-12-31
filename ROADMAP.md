# FlightSim development roadmap

## Browser airport overhaul

Completed in v0.14.0. JFK, Heathrow and Dallas/Fort Worth now have distinct architecture, operational taxi surfaces, terminal aprons and airport lighting. See [AIRPORT_OVERHAUL.md](AIRPORT_OVERHAUL.md) for layout adaptations and verification.

## JFK visual backlog

- [ ] Add a static elevated AirTrain guideway between JFK terminal areas. Model tracks, support columns, and the terminal approaches on the landside. Keep the guideway clear of aircraft movement areas. Train vehicles and operating logic are outside this item.

## Airport district development

Completed in v0.15.0. West Coast Regional, Eastfield, Highridge and Metro now use the scenery and circulation developed from the Revision A blueprint. See [AIRPORT_DISTRICTS.md](AIRPORT_DISTRICTS.md) for the brief and verification.

The v0.16.0 aerial review connected Highridge to the regional road network, closed local access gaps and added 45 km and 60 km view settings. See [AIRPORT_AERIAL_UPDATE.md](AIRPORT_AERIAL_UPDATE.md) for the route survey and asset checks.

## Aircraft development

Owner decision (2026-12-11): work on planes first. Defer spaceflight feature expansion until the owner chooses to return to it. The following spaceflight ideas were positively received and are retained for later, not authorized for immediate implementation.

## Deferred spaceflight backlog

### Orbital navigation
- [ ] Functional navball: rotating attitude sphere, prograde/retrograde, radial in/out, normal/antinormal markers; use the actual spacecraft reference frame and preserve current HUD/map controls.
- [ ] Maneuver nodes: place planned burns on orbital map; adjust prograde, radial and normal components; preview resulting trajectory and show delta-v, burn timing and duration.
- [ ] RCS translation controls: independent forward/back, lateral and vertical translation; support precise rendezvous and docking.

### Exploration and recovery
- [ ] Atmospheric re-entry: plasma effects, heating, heat shields, temperature damage, parachute deployment, capsule recovery.
- [ ] Moon: moving lunar body, independent gravitational influence, lunar transfer trajectory prediction, craters and terrain, lunar lander and landing.
- [ ] Space station: persistent orbiting target, rendezvous guidance, relative velocity, docking ports and docking gameplay.

### Long-term sandbox
- [ ] Rocket construction system: interchangeable stages, payloads, boosters and spacecraft; meaningful fuel and mass tradeoffs; preserve Aurora V as a playable preset.

Suggested future dependency order: navball -> maneuver nodes -> RCS -> re-entry/recovery -> Moon and lunar landing -> space station/rendezvous -> rocket builder. This is a proposed sequence, not a fixed version schedule.

## Aircraft ideas to consider next

Not yet approved for implementation:
- Aircraft carrier: moving deck, catapult launch, arresting gear, compatible naval aircraft.
- Dynamic weather: wind, crosswinds, gusts, turbulence, rain, fog and thunderstorms.
- Day/night cycle: sun and lighting, airport/runway illumination and navigation lights.
- Helicopters: independent rotor physics, collective, hovering and autorotation.
- Mechanical failures: engine failure, fuel leaks, hydraulic issues and emergency landing scenarios.
- Related gameplay: flight replay, missions, aircraft customization, procedural cities, AI traffic, condensation effects and flight statistics/records.

## Ground handling backlog

- [x] **Low-speed taxi backup.** Hold H or the backup button near a stop on pavement, at idle with the brakes released. V remains the reverse-thrust command for rollout.

## Aircraft visual backlog

- [x] Visible flap deployment and input-driven control surfaces across the six aircraft. The delta-wing aircraft use elevons, and the Hornet's ailerons follow its folding wingtips. See [CONTROL_SURFACES.md](CONTROL_SURFACES.md).

## Development guardrails

Preserve existing aircraft and spaceflight controls and features. Keep modules separated, avoid unnecessary dependencies and verify each change against the current main branch. Do not implement deferred features simply because they are recorded here.
