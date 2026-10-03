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

## v1.3 physics / ability overhaul

- Added recoverable full-body ragdoll states for Force Push and stamina-collapse knockdowns.
- Ragdoll launch now has gravity, angular momentum, limb flail, arena-boundary response, floor impact, a short settle phase, and a multi-stage animated get-up back into combat.
- Force Push now uses an articulated off-hand casting gesture, layered Force shockwaves, impact flashes, camera response, and a physical launch rather than a position teleport.
- Guard Break now has an actual shove animation for the attacker and a multi-stage stagger reaction for the victim; an exhausted opponent can be knocked to the floor.
- Force Leap is now target-aware: by default it traverses the arena and lands directly in front of Obi-Wan, followed by a landing strike when appropriate.
- Hold **S while pressing E** to perform a bounded backward evasive Force Leap instead of closing distance.
- Force Leap now has crouch/takeoff, airborne leg tuck, arm balance, landing compression and landing shockwave animation.
- Camera framing widens automatically during ragdoll launches and knockdowns so the airborne/fall motion stays readable.

## v1.4 combat polish

- Corrected the saber mount orientation so the blade extends away from the wrist/forearm rather than back through the fighter.
- Guard Break now drives a full-body stagger: root shove, torso recoil, head snap, arm flail, elbow motion, leg recovery and a short reaction lock so idle stance code cannot overwrite the animation.
- **X: Djem So Assault / Vader Onslaught** is now a dedicated unblockable cinematic state instead of four ordinary attacks fired by timers.
- During the Assault, Obi-Wan cannot attack, guard, parry, sidestep or start AI actions. Normal saber collision is temporarily suspended so the authored sequence remains clean and deterministic.
- The Assault now closes range automatically and performs four distinct synchronized strikes with hit-stop, sparks, camera emphasis and victim reactions, ending in an overhead finisher.

## v1.5 momentum / physics combat pass

- Djem So Assault / Vader Onslaught now ends with a physical finisher launch: the fourth overhead strike transfers momentum into Obi-Wan, throws him backward into the recoverable ragdoll, produces a short tumble/impact/down phase, and then starts the get-up sequence.
- The Assault finisher uses a deliberately short `720 ms` grounded recovery delay, substantially shorter than Force Push (`2200 ms`).
- Normal lock-on locomotion now uses acceleration, horizontal velocity, drag and speed limits instead of directly adding a fixed position delta every frame.
- Fighters have mass, collision radius, momentum and balance state. Vader becomes substantially heavier after transformation, while Sith Obi-Wan receives a smaller mass increase.
- Fighter-vs-fighter overlap now resolves as a mass-aware impulse collision rather than position separation only.
- Arena/pylon boundary contact damps and reflects incoming velocity instead of silently clamping all momentum.
- Normal saber body hits transfer some blade velocity into the victim, with heavier attacks producing stronger physical pushback.
- Saber clashes use relative blade velocity to push the fighters apart and physically deflect the weapon arms.
- Guard Break adds real horizontal momentum on top of its authored stagger reaction; exhausted guard breaks can still transition into full ragdoll knockdown.
- Dodges retain a small amount of exit momentum rather than stopping completely at the end of the animation.

This remains a custom browser physics model rather than a full rigid-body engine. Authored saber animations provide intentional combat choreography, while locomotion, contact, momentum, knockback and ragdoll states are physically integrated around them.


## v1.6 execution cinema pass

- Rebuilt fatalities as four separate multi-shot cinematic sequences rather than a single finishing swing.
- **Anakin — Chosen One Execution:** approach, saber bind, shoulder/off-hand shove, reverse cut, spinning transition and overhead finisher with staged camera coverage.
- **Vader — Dark Lord Execution:** low-angle walk-in, Force suspension/pull, close-range saber sequence and a final Force throw into a non-recovering ragdoll.
- **Obi-Wan — Master Execution:** defensive saber bind, counter/disarm-style wrist attack, reposition and controlled diagonal finisher.
- **Darth Kenobi — Sith Execution:** Force stagger, aggressive two-cut chain, suspended victim beat and final Force slam into ragdoll.
- Fatality cameras now have independently animated camera position and look target, with wide/close/low-angle shot transitions.
- Added dedicated impact flashes, sparks, blood bursts, hit-stop, reaction animation, shockwaves and end-of-sequence hero/fall shots.
- Fatalities now trigger for both normal and transformed versions of each fighter.
- HUD/ability overlays dim automatically during executions and the letterbox bars are deeper for a stronger cinematic presentation.


## v1.7 counter-combo / transformation shockwave / recovery grounding

- Obi-Wan now has a dedicated **Soresu Breaker** special combo, upgraded to **Sith Breaker** after his Dark Side transformation.
- The AI special closes to combat range, performs a compact cross-cut, a physical shoulder/pommel stagger, and an overhead finisher that launches Anakin into a short recoverable ragdoll.
- The combo has its own stamina cost and cooldown, and is used as a neutral-state punish rather than replacing Obi-Wan's ordinary directional attacks.
- Both **Darth Vader** and **Darth Kenobi** transformations now emit a physical Force shockwave that ragdolls the opposing fighter and clears space around the transformation.
- Sith Obi-Wan's transformation can interrupt Anakin's Assault cinematic rather than allowing scheduled Assault hits to continue through the power-up.
- Reworked ragdoll get-up grounding: the root is no longer tweened upward by guessed Y values during recovery. Instead, the torso/skirt/leg/head bounds are sampled every recovery frame and the root is corrected so the recovering body remains in contact with the arena floor.
- Ragdoll camera/facing logic no longer rotates a fighter's root toward the opponent while that fighter is airborne or grounded.


## v1.10 — Anatomical Body Rebuild

This pass focuses on the fighter meshes themselves rather than adding new combat systems. The procedural bodies now use layered anatomical volumes for the ribcage, upper chest, abdomen, pelvis/hips, clavicles, trapezius, deltoids, biceps, elbows, tapered forearms, thighs, knees, calves, ankles, shaped boots and detailed hands/fingers. Faces also have deeper eye sockets, sclera/pupils, nose bridge/tip, cheek volume, jaw, chin, ears and lips. Existing combat joints, hit zones, dismemberment, ragdoll and animation logic remain attached to the same rig hierarchy.


## v1.10 face refinement
Obi-Wan now has a narrower, longer facial silhouette with reduced cheek volume, a more angular jaw/chin, slimmer ear placement, and a segmented beard that follows the jaw instead of adding roundness.
