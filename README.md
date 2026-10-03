# Duel of Mustafar — Anakin vs Obi-Wan

Standalone fan-made WebGL combat experiment built with procedural Three.js geometry and Anime.js choreography.

This is a fresh game build rather than the PET/CT-room prototype. It contains no clinical-room scene.

## Run on Windows

1. Extract the ZIP.
2. Double-click `serve.bat`.
3. Open `http://localhost:8000` in Chrome or Edge.
4. Click **BEGIN DUEL**.

If `python` is not available from the command line, install Python 3 or run any other static HTTP server in the game folder.

The build imports Three.js and Anime.js from jsDelivr, so an internet connection is needed when the page first loads.

## Controls

- **WASD** — move / circle while locked on
- **Mouse position** — select top, left, or right attack/guard direction
- **Left mouse** — attack / continue an authored combo chain
- **Right mouse** or **Space** — directional guard; a well-timed matching guard + real blade intersection produces a parry
- **Shift** — dodge with a brief invulnerability window
- **F** — guard break
- **Q** — Force Push; becomes Force Choke as Vader
- **E** — Force Leap / Sith Leap
- **X** — Djem So Assault / Vader Onslaught
- **V** — transform into Darth Vader at full Dark Side
- **R** — restart duel
- **Esc** — pause

## Combat systems in this build

- Directional top/left/right guard and attack system.
- Twelve Anakin/Vader authored saber moves with different wind-ups, contact windows, recoveries, reach, root motion, body rotation and damage profiles.
- Five Obi-Wan/Sith authored attack families plus AI combo chaining.
- Combo routing changes moves according to direction sequence instead of repeating one swing.
- Queued attack input near recovery frames for smoother chains.
- Exact saber segment-to-segment collision: a clash only occurs where the blades actually intersect.
- Blade/body hit zones for hands, arms, legs, torso and head.
- Immediate hand severing with automatic saber transfer to the surviving hand.
- Arm/leg damage, severing and limping.
- Entity collision: fighters repel each other and cannot walk through arena pylons or outside the fighting platform.
- Stamina, guard exhaustion, guard breaks, dodges, hit stop, camera impact and spatial pushback.
- Force abilities and Dark Side meter.
- Darth Vader transformation.
- Obi-Wan Fury system and Darth Kenobi / Sith Lord power-up.
- Cinematic player and enemy executions.

## Rendering / environment

- Animated GLSL lava shader.
- Shader sky dome and lava falls.
- Procedural basalt platform with emissive fissures.
- Industrial pylons, rails and pipes.
- High-resolution soft shadows.
- Screen-space ambient occlusion (SSAO).
- Bloom for lightsabers, lava and sparks.
- Animated ash, smoke and instanced embers.
- Dynamic lava lighting and saber point lights.
- Saber motion ribbons.
- Cinematic lock-on camera and impact shake.
- Cinematic/performance quality toggle on the title screen.

## Notes

This is an unofficial fan-made technical demo. The characters are stylised procedural models and do not use scanned actor likenesses, proprietary meshes, official animations, or game assets.

Because all 3D character and environment geometry is generated at runtime, the visual ceiling is lower than a production game using professionally sculpted/rigged characters, motion-capture animation, authored PBR textures and a dedicated engine. The purpose of this build is to push a browser-only procedural pipeline as far as practical in a single package.

## v1.1 controller/rig fixes

- Corrected player A/D lock-on strafing direction and dodge direction.
- Corrected anatomical left/right rig placement so the default saber is visibly in Anakin's right hand.
- Saber-hand transfer, hit zones and authored weapon-arm animation now use the same anatomical side convention.
- Added strong opponent-facing lock during attack wind-up and active frames.
- Spin flourishes now complete during wind-up and return to opponent-facing orientation before hit frames become active, preventing visually disconnected strikes while facing away.

## v1.2 combat/rig fixes

- Replaced one-frame body hit tests with swept saber collision across the previous-to-current blade path.
- Enlarged collision skins to match the visible blade glow and articulated body volume.
- Saber-vs-saber clashes are also swept through the same time interval, preserving physical-contact-only clashes at high swing speeds.
- Rebuilt both fighter arms as shoulder -> forearm -> hand rigs.
- Attack animation now drives shoulder and elbow/forearm joints as well as the saber wrist pivot.
- Guard and idle stances now keep the weapon arm visibly raised and animate the off hand instead of leaving both arms pinned to the sides.
- Saber-hand transfer and limb reset logic updated for the articulated forearm hierarchy.
