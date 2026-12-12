# FlightSim v0.9.2.2 world and camera audit

## Changes
- Corcovado summit: 260 -> 710 m, statue unchanged at 38 m overall and 28 m span. Summit plaza, detailed Art Deco-inspired statue and 224 trees within 1.5 km (including existing trees). Source: https://www.tremdocorcovado.rio/en/institucional/historia
- Mount Rushmore: 310 -> 690 m base in a stylized Black Hills-inspired ridge, preserving existing sculpture dimensions. This is a fictional world elevation, not the real mountain's altitude.
- Tokyo Tower footprint: 80 x 80 m, height 333 m. Louvre Pyramid: 35 x 35 m, height 21.65 m. Source: https://www.louvre.fr/en/explore/the-palace/a-pyramid-for-a-symbol
- Preserve oversized Gateway Arch and all aircraft mesh dimensions.
- Two localized mountain terrain regions use 100 m cells rather than 500 m; shared render/collision interpolation and matched boundary samples. Other terrain retains the existing coarse grid. Slope shading and quality-aware landmark visibility improve distant appearance; manual render-distance overrides unchanged.
- Aircraft FOV slider 45–90 degrees, default 66, saved locally, reset button. Chase-camera dolly compensation holds apparent aircraft scale in unobstructed air. Rocket camera unchanged.
- Directional aircraft silhouette shadows follow heading, wingspan, folded or damaged wings, sampled terrain and carrier deck. Approximate shadows, not a full shadow-map system.

## Scripted verification
- Corcovado summit mesh and terrain both exactly 710 m; Rushmore both 690 m. Each summit tile contains 800 faces versus 32 coarse faces. All sampled coarse/fine boundary heights agree (0 m difference); collision triangles present at both summits.
- Six vehicles x two mocked rendering modes: 12 passed.
- Aircraft perspective at 45, 66 and 90 degrees: focal lengths 1195.04, 762.23 and 495 px; apparent F-16 scale constant at 23.8733 px/m at aircraft center in tested chase setup.
- Terrain-following shadow vertex heights matched surface + 0.18 m.
- Four airport approach smoke tests passed; Hornet arrested carrier landing passed.
- City registry: 13,614 buildings and 13,511 roads, unchanged; 453 bridge parts unchanged; Gateway Arch height 772.124 m unchanged.
- JS syntax checks passed. Browser visuals, device FPS and slider interaction on real hardware have not been verified. The denser mountains increase local geometry cost; no global grid increase. This is the world/camera refinement patch only, not v0.9.3 or later features.
