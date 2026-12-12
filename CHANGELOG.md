
## 0.9.3 — Add altitude, heading, speed and waypoint guidance

Flight desk inside fullscreen. Z captures current values, direct routing uses existing map selection, runway guidance hands off at 12 m. Tested 25 s hold and override on all five aircraft, 737 direct turn and 30 s glide capture in Chromium. No terrain avoidance or automatic flare.

## 0.9.4 — Capture landing quality and local flight history

Measures pre-impact speed, attitude, alignment and aim error for runways and deck, and separately handles water. Simulation-time log, peak damage and per-plane bests, 12 local reports. Tested soft stop, bounce penalty and journal persistence in Chromium. Grades are game heuristics.

## 0.9.5 — Add procedural flight sound and category mixer

Shared gesture-unlocked Web Audio, per-vehicle harmonics, filtered wind, rolling and impact noise, configuration cues, cockpit attenuation and alarms. Tested running context, five voices, master preference and cue scheduling. Headless runs cannot assess perceived balance.
