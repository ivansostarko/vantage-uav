---
name: drone-models
description: Adding or editing procedural Three.js airframes and their physics/audio identity. Read before changing public/js/drones/models.js, seeds fleet rows, audio voices or physics types.
---

# Airframes

A drone is four coordinated pieces — keep them consistent:
1. **Seed row** (`seeds/0001_content.sql`, table `drones`): id, name, class (civil/industrial/racing/military), category (quadcopter/hexacopter/octocopter/fixed-wing/vtol/helicopter/fpv/racing), `spec_json` physics.
2. **Catalog mirror** (`public/js/drones/catalog.js`) — identical values for offline mode.
3. **Model builder** (`public/js/drones/models.js:BUILDERS[id]`) — returns a THREE.Group with `userData.props` (spinner meshes) and `userData.rotorAxis` (`'y'` lift rotors, `'x'` puller/pusher props). Helpers: `multirotor({arms,span,...})`, `heli()`, `fixedwing()`, `bladeDisc`, `motor`, `gimbalCam`. Scale ~1 unit ≈ 1 m; keep well under ~2.5 units wide.
4. **Audio voice** (`public/js/audio.js:VOICES[id]`) — waveform/base-Hz/detune/filter/LFO. Heavier lifters = lower base; helis use `lfo` (rotor thump ~11–13 Hz); keep `gain ≤ 0.07`.

## spec_json fields
`maxSpeed` m/s · `climb` m/s · `agility` deg/s yaw · `accel` m/s² · `tiltMax` deg · `battery` s endurance · `hp` hull · `windResist` 0–1 · `type` multirotor|heli|fixedwing|vtol · fixed-wing adds `stall` m/s · armed adds `armed:true, dmg, ammo`.

## Physics mapping (`public/js/physics.js`)
- multirotor: tilt-proportional accel, free strafe/hover.
- heli: multirotor with lateral authority ×0.55.
- fixedwing: throttle→airspeed, below `stall` lift fades and it sinks (STALL warning), roll banks to turn, `v` locked to 0.
- vtol: blends multirotor↔wing lift by `u / (maxSpeed·0.45)`.

## Checklist for a new drone
seed row → catalog mirror → builder → voice → `make check` → visual pass in the hangar preview (menu) → flight test its physics type.
