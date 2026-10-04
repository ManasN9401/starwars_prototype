# Duel of Mustafar Elite

## v1.38 — Parry / Force Push rebalance

- Perfect parries no longer ragdoll-launch the opponent. They now trigger a full Guard Break reaction and a short punish opening.
- Player perfect parries break Obi-Wan's guard, disable his attack/guard/parry response during the opening, and display ATTACK NOW.
- Obi-Wan/Sith perfect parries apply the same Guard Break concept to Anakin/Vader instead of launching them.
- Force Push now inherits the former strong perfect-parry knockback: a clean straight-back ragdoll launch with low vertical lift and a backward fall.
- Player Guard Break (F) cooldown increased to 7 seconds, with the HUD cooldown sweep updated to the full 7-second duration.

## v1.36 HUD rebuild

- Obi-Wan now uses a wide top-centre boss-health bar with stamina, Fury and state readouts.
- The previous top-right enemy status panel remains in the HTML as a hidden `team-battle-panel`; it was intentionally preserved for future multi-enemy/team-battle HUD layouts.
- Player portrait/health/stamina/Force/Dark Side are consolidated bottom-left.
- Telemetry is compact and top-left with the old title/subtitle removed.
- Vader transformation is the centred Ultimate tile.
- Q/F/X are grouped immediately left of the weapon readout; Force Leap is a smaller mobility tile above the combat ribbon.
- Bottom-right sizing and spacing were rebuilt to avoid the overlap/cropping seen in v1.35.


## v1.33 — Saber choreography + Force Push recovery

- Reduced Force Push ground recovery from ~2.2 seconds to ~1.1 seconds after the ragdoll settles.
- Rebuilt cinematic saber guidance in world space: execution blades now aim through real high/low/left/right points around the opponent instead of relying only on wrist Euler angles.
- Cinematic diagonal, cross and overhead cuts now keep the blade on a coherent cutting plane even while the torso and shoulder are moving.
- Shoulder/elbow motion remains articulated, but the wrist/blade path is constrained independently so the saber is less likely to be held backwards, sideways, or through the wielder.
- Removed cinematic Euler clamping that could twist an otherwise correctly aimed blade onto the wrong plane.
- Retained body/self-clearance, now applied primarily through shoulder and elbow correction so it does not fight the blade target.

## v1.32 — Cinematic animation overhaul

- Reworked cinematic saber choreography so the shoulder leads, elbow follows, and wrist/saber completes each strike instead of the whole arm rotating as one rigid unit.
- Added automatic off-hand counterbalance and planted foot/weight-shift animation to cinematic attacks.
- Victim reactions now coordinate head, torso, arms, forearms, legs and body compression rather than relying on a single torso snap.
- Cinematic camera moves now use curved, elevated tracking paths with smoother focus and FOV transitions instead of linear point-to-point slides.
- Replaced stiff final whole-body fall animations with an authored impact reaction that hands off into controlled ragdoll physics.
- Retimed Anakin's spinning execution beat into one synchronized turn and removed an excessive Sith full-body rotation that could produce clipping.
- Existing cinematic saber/body self-clearance remains active throughout executions and X fatalities.

## v1.31 — Backward parry falls + recovery rebuild

- Ordinary Force/finisher ragdolls still vary naturally, but perfect-parry knockdowns now use a dedicated straight-back fall: no sideways roll, no lateral launch, and no random bounce redirection.
- Strict straight-back perfect-parry knockback still preserves its clean travel direction while allowing more natural body roll and limb motion.
- Force and combo ragdolls receive subtle non-direction-breaking variation in launch height and body spin.
- Ground impacts can produce different bounce strengths and occasional secondary bounces instead of one fixed impact response.
- Replaced the old three-step get-up with a longer four-stage recovery: brace on one arm, roll onto the hip/elbow, bring the knees under the body, plant a foot, stand, then regain combat stance.
- Arms, forearms, torso, head and both legs now participate in the recovery instead of the whole body simply rotating upright.
- Floor locking remains active throughout the entire get-up to prevent hovering and reduce foot sliding.

## v1.28 — Vader finisher + Force Choke stun rebuild

- Rebuilt Darth Vader's normal execution with simpler, heavier choreography: controlled Force restraint, two clean one-handed saber cuts, matched victim reactions, and a final straight Force throw.
- Rebuilt Vader's X special fatality to remove walk-through/spin-heavy poses and replace them with a stable choke hold, controlled pull, two deliberate cuts, overhead finisher, and clean Force throw.
- Reduced extreme shoulder/wrist/saber angles during Vader cinematics to work better with the existing self-clearance system.
- Force Choke is now a true stun state: Obi-Wan cannot attack, guard, perfect-parry, counter-read, or start AI actions during the hold or short recovery.
- Force Choke now animates Vader's free hand, keeps the saber arm clear, lifts Obi-Wan, brings both arms toward the throat, bends the legs, then drops him into a brief vulnerable recovery window.
- HUD now reports FORCE CHOKE during the hold and STUNNED during recovery.

## v1.27 — Parry state + Guard Break opening

- Perfect parry knockback now uses a strict straight-back trajectory away from the defender, with no lateral impulse or sideways collision redirection.
- Parry knockback has stronger horizontal travel and less vertical lift so it reads as a clean backward launch.
- Obi-Wan cannot guard or perfect-parry while ragdolled, downed, getting up, staggered, hit-reacting, or during a Guard Break opening.
- Successful Guard Break creates an explicit OPENING state: Obi-Wan cannot attack, guard, dodge, counter-read, or perfect-parry for roughly one second.
- Guard Break has a more pronounced full-body recoil animation and clearer ATTACK NOW / OPENING feedback.
- Enemy Guard Break applies the same defensive lockout to Anakin.

## v1.24 — Hard Soresu repetition counter

- Repeated left-right sawing now has an explicit reversal detector independent of the general gesture classifier.
- Two or more meaningful lateral reversals establish a hard Soresu read.
- Once the read is active, a repeated stroke that would hit Obi-Wan is intercepted before health damage is applied.
- The interception physically poses Obi-Wan's saber into the incoming path, then triggers a perfect parry and short ragdoll knockback.
- The same hard-read path also applies to strongly repeated vertical, diagonal, same-direction and looping patterns through the existing repetition detector.
- A successful counter clears most of the accumulated read, so varied follow-up attacks remain viable.


## v1.22 — Predictive Soresu counter

- Repeated left-right, up-down, diagonal, looped, same-direction, and repeating 2–4 stroke phrases are now detected directly.
- Alternating side-to-side swipes build Obi-Wan's read much faster.
- COUNTER STANCE uses a predictive saber interception corridor rather than relying on a tiny accidental clash.
- Very predictable repeated strokes become deterministic counters at close saber range.
- A successful Soresu counter resets most of the read so varied attacks remain viable.

# Duel of Mustafar Elite v1.21 — Stability & Cinematic Rig Fixes

## v1.21 fixes

- Force Leap is now an explicit non-interruptible movement state until landing. Player attacks, guard, dodge, Guard Break, transformations and other Force abilities cannot cancel the leap mid-air.
- Added a landing fail-safe: if the leap timeline is ever interrupted unexpectedly, Anakin is returned to a valid grounded state instead of remaining suspended.
- Ragdoll impacts can still interrupt a leap naturally and inherit the current airborne position.
- Scripted assault/fatality poses now use joint limits plus live self-clearance checks to reduce arms, forearms and lightsabers clipping through the wielder's torso.
- Lightsaber visibility is now synchronized as one state across blade core, glow, haze, light and motion trail. A hidden/severed saber can no longer leave an orphaned red glow/trail.
- Sith/Vader transformations explicitly resynchronize their saber visuals after the colour/state change.



## v1.16 — camera occlusion fading

- Industrial combat pylons now detect when they sit between the camera and Anakin/Obi-Wan.
- Any blocking pylon smoothly fades to approximately 14% opacity instead of hiding the duel.
- Three camera rays track Anakin, Obi-Wan and the midpoint of the fight, so partial obstructions are handled more reliably.
- Pylons fade back to solid when the camera clears them.
- The same system remains active during executions/cinematics.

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
- **Mouse position** — continuously positions the saber / guard controller
- **Hold Left Mouse + drag** — assisted freeform saber control; short mouse swipes are amplified into useful saber arcs while preserving the gesture direction and curve
- **Hold Right Mouse + move the mouse** — physically position the blade for guarding; a timed real blade intersection produces a parry
- **Shift** — dodge with a brief invulnerability window
- **F** — guard break
- **Q** — Force Push; becomes Force Choke as Vader
- **E** — Force Leap / Sith Leap
- **X** — Djem So Assault / Vader Onslaught
- **V** — transform into Darth Vader at full Dark Side
- **R** — restart duel
- **Esc** — pause

## Combat systems in this build

- Player normal attacks use continuous freeform mouse-driven saber control rather than three attack sectors.
- Pointer position maps continuously into the saber pose; the full pointer trajectory is preserved instead of selecting a canned direction.
- Player saber damage scales with actual world-space blade velocity plus mouse gesture speed.
- Player guard is physical blade positioning: there is no left/right/top guard requirement for the player.
- Obi-Wan/Sith retains authored AI attack families and combo chaining.
- Anakin/Vader authored moves remain for cinematic special abilities such as Force Leap follow-ups and X assaults.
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


## v1.11 freeform mouse saber overhaul

- Removed the normal player top/left/right attack selector.
- Hold **LMB** and draw a path with the pointer: the saber now follows that path continuously through a virtual screen-aligned control plane.
- Cursor X/Y drives the blade pose every frame rather than choosing one of three animations.
- Shoulder, elbow, torso, head and off-hand motion react to the current freeform saber position and swing energy.
- Player hit activation is velocity based: simply resting the blade against Obi-Wan does not repeatedly deal attack damage.
- Faster mouse sweeps create greater world-space blade speed and therefore stronger hits.
- Swept blade collision remains active, so fast diagonal, curved and reversing strokes still test the entire path between frames.
- Hold **RMB** (or Space) to use the same continuous mouse positioning for physical defense. Player parries now depend on timed physical blade intersection rather than matching one of three guard arrows.
- The HUD compass has been replaced by a freeform pointer indicator.
- Obi-Wan's authored AI remains intact, while normal Anakin attacks no longer invoke the old authored move selector.


## v1.12 assisted freeform controls / HUD

- Reworked freeform attack input to be easier without returning to canned directional attacks.
- LMB attacks now use a virtual control point with approximately 1.85× base movement amplification, increasing slightly for faster gestures. Small wrist motions can therefore create a full saber sweep.
- The virtual path still follows the actual mouse gesture direction, including diagonals, curves, reversals and vertical cuts.
- During LMB attacks, the saber control plane is centred near Obi-Wan's body so ordinary swipes naturally pass through useful attack space rather than requiring pixel-perfect positioning.
- Added an 85 ms attack-preparation window and reduced activation thresholds so controlled swipes register reliably without accidental stationary contact becoming an attack.
- Damage continues to scale with real world-space blade speed, mouse gesture energy and stroke travel.
- Moved the circular freeform position indicator from the centre of the screen to the bottom-left.
- Added a faint centre crosshair with neutral, attack-prep/slash and guard state symbols.
- The crosshair changes state instead of placing the large circular controller over the duel.

## v1.13 anti-spam freeform balance

- A freeform swipe can now deal damage only once until the blade has physically reset away from the contact line.
- Re-arming a strike requires a meaningful reverse/pull-away gesture, or a longer reset movement after a short recovery window.
- Rapid click-release input cannot instantly bypass the reset gate.
- Consecutive hits build swing fatigue and receive diminishing damage multipliers; deliberate pauses restore full damage.
- Freeform damage scaling has been reduced slightly while keeping well-prepared high-speed cuts impactful.
- Each successful manual hit now consumes additional stamina, making sustained spam progressively inefficient.
- Blade clashes remain active during the reset phase, so the saber still physically interacts even when another damage event is not armed.

## v1.17 – Perfect parry / anti-spin counter

- Tap RMB or Space to open a ~185 ms perfect-parry window.
- Perfect parries still require the two lightsaber blades to physically intersect while the opponent's attack is active.
- A parry attempt has a ~690 ms re-arm delay; holding guard after the perfect window remains a normal physical block.
- A successful perfect parry causes a short ragdoll knockback and recovery instead of only a stagger.
- Obi-Wan now reads sustained circular freeform mouse motion. Spinning the control continuously builds a Soresu read score and makes him deliberately prepare counter-parries.
- Obi-Wan's counter still requires real blade contact, so ordinary varied attacks are not automatically punished.
- Enemy perfect parries also cause a short ragdoll knockback to punish reckless saber spam.

## v1.18 Anakin hair + combat terminology

- Rebuilt Anakin's hair with a much fuller crown, back volume, side layers and swept front locks while keeping the forehead visible.
- Cleaned combat HUD/toast language so player-facing messages use game terms only (for example PARRY, COUNTER STANCE, KNOCKDOWN, GUARD, SLASH and RECOVER) rather than implementation/balancing terminology.


## v1.19 — Predictive Soresu / parry reliability

- Player perfect-parry window increased to 245 ms, with an 820 ms re-arm delay.
- During the perfect-parry window, the player guard receives a subtle physical intercept assist toward the incoming enemy blade.
- Perfect parries still require the blades to come into close contact and only occur during the enemy's active strike.
- Obi-Wan now reads general motion predictability rather than only circular motion. Repeated horizontal, vertical, diagonal, same-direction, looping and alternating gestures build a counter-read.
- A high counter-read makes Obi-Wan enter Counter Stance and gives his next Soresu interception a larger physical catch radius.
- Successful counters largely clear the accumulated read so varied play remains viable.

## v1.20 reticle update
- Replaced the three-symbol centre HUD with one Minecraft-inspired combat crosshair.
- Neutral, wind-up, slash, recovery, guard and perfect-parry states now change the same reticle's spacing, thickness, brightness and scale.
- Attack/recovery readiness is represented by the reticle itself rather than separate icons or labels.
- The circular freeform saber-position display remains in the bottom-left corner.


## v1.25
Perfect-parry knockback now launches the victim directly backward away from the defender with zero lateral impulse.

## v1.26 — X special-kill fatalities

If **Djem So Assault / Vader Onslaught (X)** delivers the killing blow, the duel now branches into a dedicated special execution instead of the ordinary fatality.

- **Anakin — Djem So: Final Judgement**: saber bind, Force break, low cross-cut, kneeling setup, repositioning camera move, rising reversal, overhead finisher, short terminal ragdoll and high crane-out shot.
- **Vader — Onslaught: Dark Verdict**: Force suspension, pull into a heavy cut, backhand turn, second Force hold, one-handed overhead finisher, straight Force throw and wide final hero shot.
- The X-kill branch cancels the remaining normal assault timers immediately, so the execution begins cleanly from the lethal hit rather than overlapping the normal combo.
- Existing self-clearance, saber-state synchronization, cinematic camera framing and execution ragdoll safeguards remain active throughout these sequences.


## v1.31 changes
- Perfect-parry ragdolls travel farther straight backward with slightly less vertical lift.
- Get-up recovery now uses a strong per-frame floor-contact constraint to prevent hovering above the arena.


## v1.34 HUD redesign
- In-game ability controls moved from the bottom-center strip to a compact bottom-right tile cluster.
- Grey icon squares use radial cooldown sweeps and numeric cooldown readouts.
- Q/E/X/F/V each have a dedicated symbol, key badge, ready/cooling/locked state, and Vader transformation charge display.
- Existing center combat reticle and bottom-left freeform saber indicator are unchanged.

## v1.37 changes
- Obi-Wan remains kneeling through the final beats of Anakin's X execution until the ragdoll handoff.
- Corrected both fighters' leg/boot vertical alignment so their soles sit on the Mustafar platform instead of clipping into it.
- Recovery floor-lock now targets the actual platform top.
- Anakin's HUD portrait now uses an online image served from StarWars.com's image CDN. Internet access is required for that portrait; the game itself already requires internet for the external JS modules.
- Force Leap (E) moved into the bottom-left player status card next to Anakin's health information.
- Bottom-right HUD no longer duplicates the Force Leap tile.

