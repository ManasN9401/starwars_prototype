# v1.97 — Optional Saber Focus Combat (enabled by default)

**Settings → Saber Focus (Beta)** toggles between the new Focus rules and original Classic combat, with no new control bindings. On first launch, Saber Focus is **ON**. The host can change it in the Settings menu; the choice is remembered in that browser. Select **CLASSIC COMBAT · ON** to return to v1.96's original hit damage, dodges and defences. Changing modes resets only the new temporary combo/posture/dodge state, not health or arena configuration.

With Saber Focus ON:
- **Hit-confirm combo:** landing a clean saber hit opens a 420 ms follow-up window that briefly prevents dodging and guarding. A new deliberate close-range forward-facing slash during a 760 ms chain window may receive a small melee-range hit-detection assist; no auto-attack occurs, and a target escaping beyond 1.72 units or moving behind the attacker cannot be struck by the assist. The third strike has no assist and is blockable/parryable again. Both fighters share the rules.
- **More viable saber chains:** successive freeform strikes have better damage scaling than Classic, while repetition/stamina penalties still discourage spamming; the existing blade contact, damage, knockdown and limb systems are preserved.
- **Guard posture:** successful defended saber hits and blade clashes build posture to 100. A full meter breaks the guard for a short punish window. Normal blocking reduces health damage more than Classic; perfect parries restore 38 posture. Posture recovers between exchanges, and two unobtrusive bars show each fighter's guard pressure.
- **Dodge fatigue:** dodging repeatedly within 1.65 seconds costs more stamina and increases the cooldown; dodging occasionally costs the original amount. Unsuccessful low-stamina attempts do not build fatigue.
- **LAN compatibility:** Player 1 is authoritative and sends the selected rules, posture and combo state to Player 2 and spectators via settings packets and snapshots. Player 2 cannot change the setting during a LAN match. Rematches keep the selected mode.

**Testing:** `npm test` runs the legacy tests and `tests/smoke-v197.cjs` for the default, settings toggle, Classic restoration, hit-confirm range/facing, posture/parry, dodge fatigue and LAN rules. Browser feel, balance and two-machine frame/latency measurements still require hands-on testing.

---

# v1.96 — Massive Arena & Player 2 Performance

- **New size tier** in Settings: Standard (radius 6.15), Expanded (7.35), Massive (10.6). Click Arena Size to cycle all three. These sizes share the same world geometry: no additional rocks, particles, draw calls, or physics calculations in Massive mode. Volcanic floor fissures now scale with the platform.
- **P2 performance**: cinematic render resolution capped at 1.35x DPR (Performance at 0.95x), expensive SSAO turned off for P2/spectators while retaining bloom, remote-only shadow atlas reduced from 4096² to 2048², remote shadow refresh reduced, and faster adaptive resolution under sustained low FPS. P1 retains its higher graphics settings.
- **LAN settings**: the host synchronizes all three sizes via event and periodic authoritative snapshots, including reconnections, without altering combat physics/input timing. Older boolean expanded settings remain supported when new size field is missing.
- **Diagnostics**: append `?role=p2&profile=1` to the Player 2 URL to see FPS, render scale and CPU submission time. Browser GPU performance still requires testing on the actual Player 2 machine.

---

# v1.95 — smoother Mustafar leap and directional Force Push

- Obi-Wan-vs-Anakin Mustafar finisher: a single continuous cubic airborne path with gently accelerating launch, smooth leg tuck/extension and planted landing. The separate four-keyframe stops were removed, keeping at least 1.5 metres of character-centre clearance through the jump. The previous 2.2-second rollover and full-body burn/walk-away remain.
- Force Push: both Anakin and Obi-Wan now apply knockback **away from the caster at the actual impact time**, including from the side, diagonally or behind. The victim pitches or rolls in their own facing coordinates, rather than always falling on their back. The host remains authoritative in LAN.
- The standard port is 5500. Extract the ZIP and run `START_LAN_GAME.bat` (Windows), or `npm start`. Run `npm test` for regression coverage.

---

# Duel of Mustafar Elite v1.94 — Obi-Wan / Anakin cinematic polish

Updates the custom **Obi-Wan defeats Anakin** ending without changing other matchups, existing LAN seat selection, player controls, or port **5500**.

- **Real separation:** Anakin begins his leap approximately 3.7 world units from Obi-Wan, approaches on a curved lateral path and maintains at least approximately 1.5 units of horizontal centre-to-centre clearance along the jump path (versus the 1.06-unit combined fighter-body radius). Obi-Wan is not walked through. The choreography still retains three timed airborne saber cuts.
- **Back-to-front turn:** Following his back-first collapse, Anakin rolls over his shoulder onto his front for 2.2 seconds, settles on the bank and never rises. The authored quaternion pivot is included in the existing host snapshots so reversed LAN seats and spectators see the same body movement.
- **Full-body burn:** Fire starts at the waist, spreads up the chest and head, and develops 18 distributed flame sprites with gentle smoke, embers and local orange firelight. The flames follow actual character joint positions even as Anakin turns over; the existing burn timer remains host-authoritative and restores correctly after reconnect.
- **Obi-Wan exit:** Obi-Wan looks back, turns, then leaves with leg movement rather than sliding in a fixed stance. The ending lasts approximately 15.5 seconds, allowing the burning and walk-away to overlap in a sustained final wide shot.
- **Regression safety:** Existing finisher activation rules (lethal normal lightsaber hit on last health bar, either LAN seat and previous forms), cuts, rematches, character identities, result screens and non-Mustafar finishers remain unchanged.

**Testing:** `npm test` runs existing regressions plus `tests/smoke-v194.cjs` for jump clearance, anchored back-to-front roll, full-body fire attachment and host-state support. Browser/GPU rendering and a two-machine LAN playtest are still recommended to verify camera framing and visual quality.

---

# Duel of Mustafar Elite v1.93 — LAN Presentation Consistency

- Fixes victory/defeat result text for both LAN seats, reverse selection, and mirror character matches; spectators receive a neutral result.
- Centralizes display names and transformed identities for both fighters rather than inferring a character from a simulation seat.
- Makes local portrait selection depend on chosen character and local transformation, not whether the viewer is P1/P2.
- Aligns transformed HUD tags, the V transformation label and opponent style labels with the selected character; original **slot-specific movesets remain unchanged**.
- Updates LAN diagnostic fighter identity and browser title when selections change, and keeps private resource warnings local.
- Existing combat, visuals, performance settings, v1.92 finishers and port 5500 are preserved.

## Important current limitation
LAN character choices affect appearance and identity, **not** the underlying move engine: P1 uses Form V/Anakin-slot abilities, P2 uses Form III/Obi-Wan-slot abilities even in mirror or reversed appearances. The HUD identifies these as P1/P2 combat where they differ from appearance. No network or ability gameplay refactor is included in this presentation update.

# Duel of Mustafar Elite v1.92 — Mustafar Finale Trigger Fix

**No special finishing input is required.** When Obi-Wan lands a lethal hit on Anakin's **last health bar**, the custom Mustafar-bank cinematic now takes priority over the generic finisher. Ordinary lightsaber attacks and normal X executions are included.

This works when Obi-Wan uses either LAN player slot, including player-selected reversed characters, and even if Obi-Wan previously transformed to his Sith form (the cinematic restores the original-era appearances). Dedicated Ascendant instant-execution moves retain their separate authored finishers. Mirror character selections use their standard endings.

The host synchronises the selected victim's limb cuts, burning and finale results with Player 2, whichever seat Anakin occupies. Existing port **5500** and performance settings remain unchanged. The change has automated regression coverage, but should still be visually checked in a two-PC match.

---

# Duel of Mustafar Elite v1.91 — Obi-Wan's Mustafar finale

On a final-health-bar victory by **non-Sith Obi-Wan** against the **Anakin character**, the normal generic victory animation is replaced by a custom approximately **13-second** finale. This still triggers if Anakin had previously transformed to Vader; the choreography restores his pre-armour appearance for the Mustafar scene. Sith Obi-Wan and alternate character skins retain the original finisher.

The sequence includes a staged lava-bank confrontation, a full airborne leap, three separately timed lightsaber cuts (one arm and both legs if still present), ragdoll collapse near the lava, then a gradually intensifying low-cost flame effect with a final wide shot and victory screen. The scene is stylised and uses existing meshes rather than pre-rendered film footage.

LAN: The host controls the choreography, character poses and camera. Each cut is broadcast as a lightweight event for matching detached limb visuals; authoritative snapshots synchronise missing limbs, execution poses, and elapsed burning time. Rematch/menu clears sustained flames and restores body parts.

Still uses port **5500** and retains v1.90 reconnection and diagnostics. The cinematic has automated timing, host/replica state and regression coverage. Actual quality and camera framing need an on-device visual playtest.

---

# Duel of Mustafar Elite v1.89 — Combo Windows & Counterplay (Port 5500)

## Changes

- **Missed X specials:** a successful dodge or perfect counter ends the X cinematic and exposes the attacker for approximately **1.45 seconds**. The attacker loses cinematic invulnerability, cannot immediately dodge or block, and can be struck by the opponent's X. The same happens when an X ends without a real hit; scripted X strikes now require the target to remain within 2.75 horizontal world units at contact.
- **Force Choke and Sith Drain:** connecting these abilities establishes a *setup* opening. For a short period the victim **cannot dodge or attack**, but can press/hold guard to **block an incoming X/Ascendant special**. This is a normal block, not a perfect parry; it cancels normal X choreography without stunning the attacker.
- **Successful guard breaks and perfect parries:** the *victim* of a guard break or perfect parry is fully exposed for approximately **1.45 seconds**—neither Shift nor Space can avoid the following special. The successful parrier/breaker remains free to counterattack.
- **Ascendant specials:** setup blocks can stop damage during non-lethal scripted specials; dodged/countered specials and Saber Reaper misses generate a punish opening after their animation or flight returns. Committed final-health-bar executions remain unchanged.
- **No input bypasses:** exposed/setup players cannot initiate a different Q/E/X/F ability or retain an earlier mouse-held attack. Both normal and special dodges/guards are checked through the same host-side opening rules.
- **HUD and LAN:** fighter statuses use `BLOCK ONLY` or `PUNISH OPEN` instead of additional popups. Player 1 transmits the remaining opening duration and type to Player 2. Both slots and reversed single-player apply the same rules. No new graphics effects, rendering passes or network update cadence; port **5500** remains in use.

## Notes and testing

These are initial balance values intended to create meaningful follow-up combos without permanent stun-locks; they may need adjustment following actual two-player testing. Normal X attacks and selected Ascendant abilities are interruptible; a committed instant-win finisher is still cinematic. `npm test` includes `tests/smoke-v189.cjs` as well as the earlier suites. Actual two-PC input latency and animation timing need user-side playtesting.

---

# Duel of Mustafar Elite v1.88 — Smooth Get-Up Height (Port 5500)

## Fixes

- Corrected the primary source of get-up height snapping: the body is reparented beneath a hip-level ragdoll pivot during knockdown, and the previous recovery pose accidentally discarded its **−1.02 world-unit inverse offset**. The new recovery preserves that local offset until the character is fully upright.
- Removed the per-frame bounding-box floor correction that could fight against recovery animations and visibly raise/lower the root unpredictably.
- Recovery root height now follows one continuous, eased path from the actual grounded altitude to exactly zero at the moment the ragdoll pivot is removed. This is time-based rather than dependent on the number of rendered frames.
- Preserved the v1.87 escape-roll movement, queued attacks, ground-combo limits and authoritative LAN snapshots, as well as the v1.86 aura, v1.84 performance optimisations and **port 5500**.

## Verification

The new `tests/smoke-v188.cjs` exercises side and back falls, normal and evasive recovery, and 30/120 FPS timing. It checks that the vertical path does not bounce and that pivot removal cannot create a height discontinuity. Use `npm test` for the full regression suite.

The improved get-up should still be checked visually in your browser for floor contact and limb motion. No additional rendering assets or effects were introduced.

---

# Duel of Mustafar Elite v1.87 — Fluid Combat & Ground Recovery (Port 5500)

## What's new

- **Smoother knockdown recovery:** shorter ground delays and blended get-up choreography (about 760–830 ms for a normal get-up); redundant long stagger/busy locks are released at the end of the get-up.
- **Shift while knocked down:** a 15-stamina evasive rise, with a short protected sideways/backward movement. Shift pressed mid-flight is buffered until landing. Pressing Shift during an ongoing normal get-up queues a dodge on completion.
- **Buffered attacks:** Q, E, X and F pressed while knocked down trigger shortly after returning to a stance instead of being discarded. Held Space can resume guard at the end of recovery.
- **Grounded pressure:** normal saber strokes and timed strikes can connect with a grounded target at short range. Force Push, Force Leap and normal X use short ground-targeted variants. Ascendant Q/E/F/X use restrained ground-targeted variants rather than standing-only cinematics.
- **One ground follow-up per knockdown:** lower follow-up damage, no extra ragdoll launch, and accelerated protected recovery afterward. A dodge rise cannot be hit by a ground follow-up.
- **Standing-only finishers preserved:** grounded strikes will not trigger the existing final-health-bar cinematic execution while the target is lying down. Those executions remain available when the fighter regains their footing.
- **Single-player / LAN:** both fighter slots use the same recovery and anti-combo rules. Player 1 authoritatively calculates the get-up motion and damage; Player 2 receives the authored transform, recovery phase, evasive state and ground-hit count.
- **Performance:** no additional meshes, physics passes, or rendering effects; v1.84 FPS governor, v1.86 aura and port 5500 unchanged.

## How to use

- **Shift** when falling or on the ground: evasive get-up (15 stamina). Holding **A/D** when starting the roll steers to the side; otherwise the fighter rolls away from the opponent.
- **Q/E/X/F** during recovery: queue one move to activate after getting up. A later queued move replaces the earlier one.
- **Normal swings, Force Push, Leap, X or Ascendant abilities** against a grounded opponent: a short, lower-damage ground follow-up is possible once per knockdown when in range; normal melee and X are close-range.
- Normal get-up is automatic; no input is required.

## Notes

The recovery changes are gameplay-level improvements to the existing procedural ragdoll rig, not a replacement with motion-captured animation. Complex cinematic finishers still use their authored animations. End-to-end visual smoothness and hardware FPS must be checked during a local playtest.

## Verification

Run `npm test` for the existing and v1.87 regression suites. The new tests cover buffered escape, resource deductions, ground combo cap, grounded X/Ascendant attacks, and host-authoritative LAN recovery metadata.

---

# Duel of Mustafar Elite v1.86

Changes in this build:
- Added a lightweight animated aura for fighters in Ascended form.
- Aura follows the active fighter in single-player and LAN, and turns off when Ascended state ends.
- Existing port 5500 launcher, v1.84 FPS changes, and v1.85 combat fixes are preserved.

# Duel of Mustafar Elite v1.85 — Complete Decapitation & Normal X Range (Port 5500)

## Fixes in v1.85

- **Saber Reaper's committed finisher** now detaches the complete head rig: skull, facial features, hair, and form-specific Vader helmet or Darth Kenobi hood/eyes. Previously only the skull mesh was hidden, leaving the original face and hair attached. A single detached head model falls; its mesh is hidden from the defeated fighter for the rest of the execution.
- **Multiplayer visual state:** head visibility is included in the host snapshot, while the finisher's remote effect spawns its one detached head exactly once even if packets arrive in a different order. Reset restores the head and the detached-effect guard.
- **Anakin and Vader normal X special (Djem So Assault / Vader Onslaught)** now requires a horizontal starting distance of **3.45 world units or less**. From farther away the move does not start, consume Force or begin its 11-second cooldown. Ascendant X specials are unchanged.
- Head motion now rotates the entire facial/head rig rather than only the skull shell, keeping the facial features and hair together.

The v1.84 quality options, rendering performance safeguards, LAN packet handling and **port 5500** remain unchanged.

## Tests

Run `npm test` to execute the existing regression suite and `tests/smoke-v185.cjs` for the new rig, replicated head visibility, remote effect, idempotent head removal and X-distance protection.

**Scope of testing:** code-level checks and a local server/WebSocket smoke test; actual full GPU-rendered cinematics on two PCs have not been tested in this environment.

# Duel of Mustafar Elite v1.84 — Host FPS Safeguards (port 5500)

**Why this release exists:** A drop from ~180 to 20–35 FPS was reported on the powerful host PC. The port-5500 and port-8080 v1.83 ZIPs have **byte-identical** `public/main.js`, `public/style.css` and `public/index.html`, so the port edit did not change the rendering code. The source did, however, reveal that the adaptive FPS governor was restricted to Player 2 and spectators and never helped the host or offline single-player.

## Changes

- P1/host and offline single-player now get automatic internal render-resolution adaptation when measured FPS stays low. Above ~56 FPS the governor restores image detail gradually; when performance is healthy the original quality remains available. P2 retains its previously tuned governor without change.
- Under severe low FPS the original 4096x4096 shadow-map is still used, but it is redrawn at a lower frequency to avoid regenerating expensive shadows almost every rendered frame.
- The renderer starts with a modest temporary backing resolution during menu initialisation instead of preallocating 2x buffers immediately; the actual selected quality is applied later.
- Add `&profile=1` to the browser URL to see FPS, role, selected graphics quality, native/display resolution, actual internal resolution, draw calls, main-thread update/render-submission time, WebGL renderer identity (if browser exposes it), ping and snapshot rate. Software-renderer detections receive a visible warning. **The profiler does not measure GPU execution time.**
- No changes to gameplay, packets, abilities, character animations, scene geometry, shaders, shadow-map resolution, bloom settings or SSAO settings. This version deliberately avoids changing the P2 performance pipeline already achieving 60 FPS.

## How to test

1. Extract to a new directory; close any previous Node server; start `START_LAN_GAME.bat` (port **5500**).
2. On the host open `http://localhost:5500/?role=p1&profile=1`. For Player 2 use `http://HOST-IP:5500/?role=p2&profile=1`.
3. First compare *the same graphics preset* and *the same browser-window size* across the old and new versions. New installs start in Cinematic mode by default. Watch the internal render resolution fall if FPS remains low; it should gradually recover once performance is stable.
4. If you still see 20–35 FPS, inspect `chrome://gpu` and the profiler's WebGL renderer line. SwiftShader, software rendering, or a fallback GPU would indicate a local browser/driver issue. If FPS is slow while JS update is low, suspect rendering/GPU work; if JS update itself is high, inspect CPU/main-thread work.

## Validation

`npm test` runs the historical regression suites and new v1.84 checks for host/offline scaling, preservation of P2 tuning, shadow redraw cadence and WebGL profiling. Code-level tests and a local LAN smoke test do not establish real FPS on your machine.

---

# Duel of Mustafar Elite v1.83 — Local Ascendant HUD & Cleaner Prompts

This builds on v1.82 without changing physics, graphics, combat damage or LAN packet cadence.

## Port 5500 LAN launcher

This package runs the HTTP game server **and** WebSocket game connection on TCP port **5500**. Use `START_LAN_GAME.bat` (Windows) or `START_LAN_GAME.sh` (macOS/Linux). The host opens `http://localhost:5500/?role=p1`; Player 2 uses `http://HOST-LAN-IP:5500/?role=p2` (the correct IP is printed by the launcher). Allow Node.js or TCP port 5500 on your Private-network firewall if prompted. Both browser clients must use the new port. The old server on port 8080 can be closed independently.

## Fixes

- Ascendant glow on the local ability icons, panel, portrait and edge vignette now depends on the **locally controlled fighter**. If only P1 ascends, P2 sees P1's transformed character in the arena, but P2's personal abilities stay unmodified. This is also checked for reversed solo play and spectators.
- Older `vader-mode` CSS selectors that were recolouring P2's personal weapon, guard, health and portrait while P1 transformed are scoped to the correct local slot.
- Transformation status notices are private to their owning fighter in LAN play. The shared transformation cinematic itself remains visible to both players.
- Combat prompts are now **title-only**. Removed routine move labels, reset announcements and recharging notices that are already communicated by animation or the cooldown HUD. Important alerts such as incoming specials, low resources, guard breaks and health changes remain.
- Major finisher title cards remain title-only; their step-by-step choreography subtitles were already suppressed.

## Tests

Run `npm test` for the complete existing regression suite and new v1.83 checks. The optional browser-CSS fixture can be tested separately with `RUN_CHROMIUM_CSS_TEST=1 node tests/smoke-v183.cjs` on a machine with a working Chromium installation; the headless browser here is not suitable for a reliable visual verdict. Test actual HUD glow in a LAN match before judging animation/visual quality.

## Start

Extract to a new folder, close the old server, run `START_LAN_GAME.bat`, and hard-refresh both browsers (Ctrl+F5).

---

## Previous v1.82 release notes

# v1.82 — Telekinetic Saber: Controlled Orbit, Economy and Recovery

This release builds on v1.81. It preserves the performance-optimised arena and real Saber Reaper projectile.

- **Force economy:** Active manual/ordinary attacks drain **18 Force per second**, timed parrying drains **12 Force per second**, and holding ordinary guard or parking the hilt drains **0 Force per second**. Normal Force regeneration still applies. The saber no longer abruptly closes when the short perfect-parry window ends while the guard button remains held.
- **Protected special moves:** X combos, Ascendant special choreography, Ascension and final finishers keep the Force-wielded blade available during their entire scripted animation even if the ability's activation cost empties Force. They do not add an extra Force-saber upkeep drain. If the saber was dropped before a committed special, it still becomes available for the move. Once the sequence ends, normal cutoff and recovery rules apply. **Normal attacks remain subject to depletion:** blade switches off at 10 Force and resumes at 38.
- **Continuous docking:** When attack/guard stops, the lit saber continues rotating while its circular orbit shrinks and its hilt travels smoothly toward the fighter's belt. Only after it reaches the resting position does the blade switch off. On genuine Force depletion, the blade extinguishes but the hilt remains visible and rotates toward the ground instead of vanishing.
- **Mouse-steered spin:** The orbit remains continuous, but blade direction and position respond to mouse aiming. The blade stays upward/forward rather than flipping downward. The implementation reuses its existing geometry, light and material rather than adding render passes. For Player 2, the host computes the orbit from the received P2 mouse coordinates and sends its weapon transform; the client does not generate a competing second orbit.
- **Validation:** Run `npm test` for historical regression checks and `node tests/smoke-v182.cjs` for held-guard, drain, depletion, cinematic protection, spinning return, mouse response and P2 replication checks. Syntax and server/packaging smoke checks are useful but do not establish real hardware FPS or cinematic visual quality.

# v1.81 — Saber Reaper as a real projectile

Vader's non-lethal Ascendant **Q · Saber Reaper** has been changed from a time-delayed guaranteed hit into a moving, dodgeable/parryable projectile.

- **Live collision:** The thrown lightsaber moves along a fixed world-space trajectory with time-based flight speed (11.8 world units/s). Each frame tests the full segment between the previous and current position against the defender's *current* chest position, preventing skipped collisions at low FPS. Moving out of the path can make it miss completely.
- **Dodge / parry on approach:** Shift dodges and Space perfect-parries work when the blade is close, rather than only during the casting telegraph. A successful dodge avoids **both health damage and ragdoll**; a perfect parry visibly redirects the projectile and briefly staggers Vader, with an actionable opening for the defender. Ordinary combat stamina costs still apply.
- **LAN authority:** The host resolves impact, dodge, parry and miss once. Player 2 renders a matching cosmetic projectile from host-provided launch geometry and receives the authoritative outcome. A bounded 115-ms host contact grace accepts late LAN defense inputs, without duplicating damage or granting unlimited invulnerability.
- **Animation / quality:** Vader performs a readable wind-up before the weapon leaves his hand. It returns after a hit, miss, dodge or deflection and becomes visible in his hand only on catch. One small projectile model is used; no new particles per frame, post-processing or draw-heavy effects. Renderer presets and the v1.76+ optimisations are unchanged.
- **Scope:** The *final-health-bar* fatality variant retains its committed cinematic execution once triggered, consistent with previous finisher rules. This change affects the regular, counterable Saber Reaper throw.
- **Cleanup:** Flight animations and replication are stopped on reset/rematch, character weapon visibility is restored, and old throw callbacks cannot interrupt a newer Ascendant move.

Verification: Run `npm test` (including `tests/smoke-v181.cjs`). It tests swept collisions, a moving-target miss, contact-window dodge/parry, no stray knockdown, one-hit resolution, host/client separation, replicated LAN results and cleanup. As before, on-device two-PC camera/latency feel needs playtesting; no measured GPU FPS gain is claimed.

---

# v1.80 — Force-Saber Special Activation and Readable Blade Pose

Based on v1.79, without changes to the render pipeline, LAN tick rate, textures or shaders.

- **CPU and both player slots:** Scripted X and Ascendant specials explicitly request the Force-controlled saber during the opening attack beats. Previously these cinematics cleared ordinary move state, so the CPU could execute a special with no ignited weapon even when no hands remained.
- **Clear Force-wielding:** During attacks/parries, the hilt moves outside normal hand reach, orbiting visibly in front of the chest. The blade now points upward and forward. This corrects the inverted visual orientation caused by its local -Y blade axis. The ordinary arm/idle pose solver no longer drives a telekinetically wielded blade.
- **Economy unchanged:** Idle hilt parks unlit with zero Force drain; active weapon usage consumes 68 Force/sec, shuts down at <=10, and becomes available at >=38. A fighter with insufficient Force cannot sustain a long telekinetic strike or special.
- **Scope of special effects:** This changes the fighter's existing lightsaber during opening strike/activation, not any independently spawned saber projectiles or additional blades used by cinematic finishers. It doesn't add glow meshes or extra GPU passes.
- **LAN:** Host drives the weapon pose and already transmits saber parent/mode and pivot transforms. No new network packet fields are required.

`npm test` includes `tests/smoke-v180.cjs` to check CPU specials, both actor slots, blade direction, recovery and special-function hookups. Browser GPU framing and two-PC timing remain unverified.

---

# v1.79 — Force Saber Economy and LAN Character Selection

**What is new in this build:**

- **Two missing hands / no usable grip:** The saber is no longer held in a missing hand. It remains parked, unlit, beside the fighter's belt when not needed. When actively striking or executing a timed parry, the blade rises into a short, visible circular orbit in front of the fighter. No passive Force cost; **68 Force per second while engaged**. At 10 Force or less, it drops/shuts off; at 38 or more it is available for the next attack/parry. The host replicates this state to the LAN client. Holding ordinary guard does not itself activate the floating blade.
- **LAN fighter selection:** Each player has an independent Anakin / Obi-Wan character selector in the multiplayer lobby. The host confirms the roster over WebSocket, and **both players may select the same character**. The selected fighter's 3D model and basic identity/portrait are applied to the appropriate LAN slot. Changes are disabled during active rounds.
- **Single-player feedback:** When playing Obi-Wan against AI Anakin, the counter warning, resource-exhaustion cues and Force-saber prompts are routed to the human-controlled fighter instead of appearing for the computer.
- **Rendering:** v1.78 graphics optimisations are preserved. No new particle emitters or post-processing passes were added.

**Important limitation — LAN move sets:** The underlying move/choreography engine still assigns Anakin's kit to host/P1 and Obi-Wan's kit to remote/P2. The new multiplayer selection changes fighter model and visual identity, but **does not yet fully interchange the special-ability movesets**. An Anakin-v-Anakin mirror therefore shows two Anakins but still uses P1 and P2's original combat kits. Correctly sharing the full abilities independently of P1/P2 requires a further refactor. This build intentionally does not claim full move-set parity.

**Tests:** `npm test` runs the existing suites and targeted Force/visual tests, plus a real two-client WebSocket character-roster relay test. Full GPU/LAN gameplay feel still requires on-device verification.

---

# v1.78 — Player 2 Dodge Ownership and Force Saber Recovery

This patch builds on v1.77 without changing the Performance/Cinematic rendering pipelines.

## Fixes

- **Ordinary Player 2 dodges:** A 370-ms host-authored, full-body dodge with footwork, torso lean, weapon clearance and landing. P2 now suspends local movement prediction for the duration of the move; the host's locomotion and active-balance layers also leave that motion alone. Successful special-counter dodges retain their existing distinct choreography.
- **Force saber with missing hands or arms:** The floating lightsaber now activates when no *usable arm-and-hand pair* remains. This includes both hands lost (even if both arms remain), both arms lost, or one missing arm plus the opposite missing hand. A surviving usable hand still takes over normally.
- **LAN limb synchronisation:** Host snapshots carry left/right hand and arm availability, include the right-hand visibility field (previously omitted), and synchronise Force-saber parent/visibility with Player 2.
- **Force management:** Existing Force drain (24/s), blade shutdown at 10 Force and automatic reignition at 38 are retained. The hilt stays visible while the blade is off.

## Verification

Run `npm test`, including `tests/smoke-v178.cjs`, for deterministic hand/arm combinations, regeneration, full-body dodge ownership and P2 snapshot reproduction. Tests do not measure live GPU FPS or replace a real two-PC playtest.

---

# v1.77 — Player 2 Force Leap and cooldown HUD fixes

Based directly on v1.76. No graphics-quality, combat-balance, LAN port, or scene-content changes.

## Fixed

1. **Player 2 Force Leap has real vertical movement again.** The host authors a two-stage elevated arc. The general balance/active-ragdoll update was setting Obi-Wan's root `position.y` close to zero every frame after Anime.js moved him upwards. The leap now exclusively owns root height and articulated limb pose until landing; normal locomotion cannot move Obi-Wan away from his jump path. Old root/joint tweens and horizontal velocity are cleared when the leap begins. The client continues displaying host-authoritative snapshots during the leap and resumes local movement prediction after the landing.

2. **Player 2 cooldown tiles reflect the host.** The HUD previously read `net.remoteCooldowns` and `game.enemySpecialCooldown`, which are host-side fields and not updated on the P2 client. The client already receives the correct remaining Q/E/X/F times in network snapshots; those are now reconstructed into local countdown deadlines, adjusted for time elapsed since the latest snapshot. All four ability tiles use those deadlines. Consequently, if Soresu Breaker / Sith Breaker (X) is countered, the icon still darkens and shows the remaining 11-second cooldown rather than appearing ready when the host is rejecting attempts. The countdown expires even if a snapshot is briefly delayed.

## Testing

- `npm test` runs all prior regression tests, the two-client WebSocket action relay test, and `tests/smoke-v177.cjs`.
- New tests exercise the real host Force Leap function (mid-air Y elevation and beyond-opponent landing), prove the balance and locomotion layers cannot overwrite the airborne pose, and apply a remote snapshot to the production HUD to check Q/E/X/F cooldown timers and the X tile's greyscale state during a blocked/countered attack. They also check timer expiry if the same snapshot ages without new packets.
- JavaScript syntax checks and HTTP/ZIP package smoke checks were run.

**Limitations:** Tests are host-code simulation and LAN relay checks, not a two-PC GPU visual playtest. To test: launch `START_LAN_GAME.bat` on the host, hard-refresh both browsers, join as P2, use Force Leap at close range, and then use Soresu Breaker against an opponent who dodges or parries. The icon should count down visibly even after the special is interrupted.
# v1.76 — Rendering and LAN responsiveness audit

This build is based on v1.75 and preserves the graphics, fighters, visual effects,
Cinematic/post-processing pipeline, LAN roles, and existing abilities.

## Confirmed optimisations

- **Static scenery batching:** merges suitable non-animated environment geometry that uses
  identical materials, reducing draw calls while preserving mesh geometry, original material
  properties, lighting and shadow behaviour. Dynamic platforms, interactive pylons, lava,
  and effects are excluded.
- **Shadow update scheduling:** keeps the original 4096×4096 PCFSoft shadow map but
  refreshes it at up to ~24 Hz in Cinematic and ~18 Hz in Performance. Character animation
  and image rendering are NOT capped to these rates. Moving shadows may update a frame later.
- **Cinematic adaptive pixel scaling:** after sustained low FPS on a remote laptop, internal
  resolution gradually reduces to avoid stalls, then restores after sustained high FPS.
  The original preset resolution is used while performance has sufficient headroom. This
  is the one fidelity tradeoff; it activates only when necessary, unlike a blanket reduction.
- **No redundant SSAO resize:** avoid allocating the SSAO pass twice during a scale change.
- **LAN input reliability:** priority actions (including X, dodge, Force Leap) now have
  IDs, host acknowledgements, deduplication and limited retransmission. Movement/aim
  packets are coalesced to <=30 Hz; release events remain immediate. P2 receives a
  95-millisecond LAN-only reaction grace to compensate for timing jitter.
- **Diagnostics:** open the P2 URL with `&profile=1` to see on-screen frame rate, internal
  render scale, draw calls, main-thread CPU update and render-submission time, snapshot rate,
  ping and input acknowledgements. Submission time is NOT equivalent to GPU execution time.

## Play and verify

Start `START_LAN_GAME.bat` on the host and use the printed P2 URL on the laptop.
Add `&profile=1` to that URL (for example, `http://HOST:5500/?role=p2&profile=1`).
Run one full-screen match in each preset and note FPS, draw calls, render scale, update
and submission time, ping, and snapshot rate. Test a dodge during X, then a Force Leap.

The existing test suite plus v1.76 smoke and genuine two-socket action/ACK relay tests
are available with `npm test` on a computer with Node.js installed.

**Limitations:** Neither sustained FPS improvement nor exact 3D animation quality can
be certified without testing on the actual Iris Xe GPU. This update is intended to
reduce real work and expose measurable bottlenecks instead of assuming the GPU is at fault.

---

# Duel of Mustafar Elite v1.75 — Special Defense Choreography

This build extends v1.74 without changing special damage, health stocks, counter reaction windows, ability costs, character selection, or X cooldowns.

## New special-reaction animations

- **Dodge (Shift):** a visible crouch/weight shift, sideways clearance step, full-body rotation and balanced recovery over approximately 475 ms. The movement tests both directions at the arena edge rather than stepping through the boundary.
- **Perfect parry (Space):** a planted guard, actual saber redirection, brief blade-contact sparks and recoil, then a ready stance over approximately 480 ms. A successful X parry also makes the attacker visibly overcommit and recoil rather than abruptly snapping to idle. The attacker remains staggered as before.
- **Non-finishing Ascendant counters:** the defender performs the same fully animated response, while the attacking Ascendant choreography continues. Existing damage, knockdown and guard-penalty protections remain in force.
- **Camera:** no new cuts or perspective flips. Interrupted X attacks release the cinematic camera using the existing recovery path while the new recovery poses finish.
- **LAN:** all defender/attacker transforms are animated by the host and already travel as snapshots. A short networked pose-ownership timer prevents local Player 2 mouse/idle prediction from overwriting the reaction immediately after the X cinematic ends. The single-player reversed matchup also now displays the reaction prompt to human Obi-Wan instead of automatically reacting for him; AI Anakin can counter an incoming X.
- **Performance:** existing rig joints only, no extra scene objects or post-processing. A parry generates eight sparks once, and a dodge creates none. Animations are event-driven rather than additional per-frame simulations.

## Verification

Run `npm test` for historical regressions and `tests/smoke-v175.cjs`, which covers both fighters, parry/evade paths, Ascendant avoidance, arena-side dodge choice, Force-saber compatibility, P2 pose ownership, and reversed single-player AI routing. Automated tests check code behaviour; they do **not** establish GPU frame rate or visual quality on two PCs. Test X and Ascendant counters in a live LAN match before treating the visual experience as verified.

To launch: extract the archive to a clean directory, start `START_LAN_GAME.bat` and hard-refresh the browsers with Ctrl+F5.

---

# v1.74 — Single-player character selection

In **Play → Single Player**, select your own fighter and the computer opponent independently from Anakin Skywalker and Obi-Wan Kenobi. The menu keeps the two distinct: choosing the same fighter on both sides switches the other selection. Mirror matches are not supported in this edition.

- **Anakin (player) vs Obi-Wan (AI):** the original single-player duel, including Obi-Wan’s Soresu AI, Darth Kenobi transformation and Ascendant attacks.
- **Obi-Wan (player) vs Anakin (AI):** Obi-Wan uses the same Force Push, Force Leap, Soresu Breaker, Darth Kenobi and Ascendant code already used by LAN Player 2. The computer now controls Anakin’s movement and Djem So attacks; it can transform to Vader and use existing specials.
- The game camera, HUD portrait, health meters and cooldowns follow the locally selected fighter. Rematches preserve the matchup; returning to the menu lets you choose again.
- **LAN mode is unchanged:** host/Player 1 is Anakin and Player 2 is Obi-Wan. LAN character swapping and same-character mirror matches are not implemented in this release.

This version adds no new network protocol or rendering effects. All existing tests and the new selection/routing tests can be run with `npm test`. Real GPU two-PC gameplay and long-match balancing still require testing on player hardware.

---

# Duel of Mustafar Elite v1.73 — Darth Kenobi Ascendant Choreography

## What changed

- **Fallen Mirror (Q)** is a measured reposition-and-cross-cut with a wind-up, follow-through, two readable impacts and recovery. Its fatal variation receives a longer staged duel finish instead of a single sudden strike.
- **Abyssal Singularity (E)** now has a rooted Force-casting pose, sustained airborne suspension, tightening energy rings and a distinct final ground-slam. Its execution version has an extended build and collapse.
- **Perfect Ruin (F)** now has a planted Soresu catch, guarded weapon redirection and a two-part retaliatory cut. Guard/stamina penalties are applied **after** the defender's special-counter window, not before it; a successful dodge/parry avoids both damage and guard break.
- **Eclipse Judgment (X)** retains its **final-bar ≤45% HP execution restriction**. Its ten sabers materialise as opposing crescents, rotate into an aimed ring, hold around the suspended target, then converge together on Obi-Wan's two-arm Force gesture. The aftermath is staged for visibility rather than being a sudden cut. This uses the existing 10 saber objects and fewer impact sparks than before.
- **LAN and resource consistency:** Host-authored character motion still travels through state snapshots. Player 2's supplemental VFX now follow the changed move beats; temporary saber-array projectiles are tracked and disposed on rematch/menu reset.

## Combat compatibility

Damage totals, the 3-stock health gates, costs, cooldowns, special-counter timing, the 20-second Ascendant duration and 40-second reuse cooldown are preserved. Vader's Ascendant Arsenal and the Performance-mode green Death Star beam are unchanged. The existing limited secondary instant-finisher conditions for Mirror/Singularity/Ruin also remain.

## Verification and limitation

Run `npm test` for the complete historical regression suite and the new v1.73 move-level tests, including normal and avoided damage, guard-penalty protection, Eclipse's 45% execution gate, projectile orientation and FX count, finale pacing, multiplayer effect parity, and cleanup. These are code-level checks, **not a live GPU/LAN visual benchmark**. Inspect the choreography on both PCs, especially Player 2 camera behaviour and FPS during Eclipse Judgment.

**Installation:** Extract into a fresh folder and use `START_LAN_GAME.bat` (or the provided shell launcher). Hard-refresh both browsers with Ctrl+F5. Avoid mixing files with earlier versions.

---

# Duel of Mustafar Elite v1.72 — Performance Death Star Beam

## What changed

**Performance Quality beam:** The Death Star's green laser now has an animated plasma sheath with moving vertical energy filaments, a brighter pale-green central core, and a soft green-white glow around the impact. The effects work in Player 2's direct WebGL renderer, which deliberately does not run the expensive bloom/SSAO post-processing passes. The longer Death Star evacuation and strike choreography are unchanged.

**Performance safeguards:** The beam uses two low-poly cylinders (16 and 12 radial segments) and a single camera-facing glow sprite. The 64×64 glow texture is generated once and reused for later shots; there are no extra spark emitters, real lights, new shadows or full-screen shader passes. Its animated plasma changes a uniform in the existing `requestAnimationFrame` loop. Existing resolution scaling remains in place. The regular Cinematic Quality beam has not been modified.

**Resource cleanup:** If the player restarts or returns to the menu while a beam is active, temporary beam materials, geometry and glow sprites are now released immediately. This avoids lingering effects from cancelled timers.

## Verification and limits

Run `npm test` for the existing game regression tests plus the new v1.72 effect tests, which verify Performance/Cinematic beam selection, animation uniform updates, limited mesh counts, texture reuse, and normal/rematch resource cleanup. JavaScript syntax and package checks should also pass. **These tests do not constitute a measured GPU FPS benchmark.** Verify the actual Death Star scene on both machines and watch the in-game FPS meter; browser/GPU differences can still affect performance.

**Installation:** Extract v1.72 into a new folder, run `START_LAN_GAME.bat`, and hard-refresh both players' pages with Ctrl+F5. Use Performance Quality for reduced post-processing cost.

---

# Duel of Mustafar Elite v1.71 — Special Counters and Force-Wielded Lightsabers

## New combat mechanic: react to X and non-finishing Ascendant attacks

- **When the incoming special flashes its telegraph**, press **Shift** to dodge or tap **Space** to perfect-parry. This applies to Anakin and Obi-Wan, including LAN Player 2. The host determines which reaction succeeds; the remote client does not award itself immunity.
- The normal **X special** has a short reaction window (~0.395 s, extended by the time needed for a long-range opening lunge). A successful dodge interrupts the entire combo. A successful perfect parry interrupts it and staggers the attacking fighter, leaving a chance to retaliate. The camera lock is released on either interruption.
- **Non-finishing Ascendant specials** have a tighter initial reaction window (~0.285 s). A successful reaction avoids their scripted damage and knockdown. Guard-break penalties applied at the start of some moves are restored, minus the reaction cost. Their visual attack sequence finishes rather than cutting away abruptly.
- **Costs:** dodge 12 stamina; perfect parry 18 stamina, subject to its normal parry cooldown. The attacker still spends the move's resource/cooldown, so these reactions reward good timing.
- **Final-bar instant-win executions** (including Death Star Protocol and Eclipse Judgment) remain irreversible *once the fatal cinematic starts*. Keep outside the activation range or stop the opponent before their execution conditions are met. Fully interruptible supers would require redesigning their opening and execution commitment, which this patch deliberately does not attempt.
- In single-player, Obi-Wan occasionally reacts to Anakin's ordinary X opener rather than invariably eating all four hits. On LAN, both players use the same authoritative counter rules.

## New arm-loss mode: telekinetic saber

- Losing both arms no longer permanently disables the lightsaber. The hilt detaches from the missing arm bones and floats in front of the fighter, allowing ordinary freeform saber combat while Force remains sufficient.
- Maintaining the blade costs **24 Force per second**, offset by the character's usual regeneration. At **10 Force or lower**, the blade extinguishes, attacks/guards are disabled, and the hilt lowers towards the floor.
- Once Force recovers to **38**, the hilt rises and the blade automatically reignites. Separate drop/recovery thresholds prevent rapid flickering around a single value.
- The saber's attachment mode and depleted state are included in host snapshots. Player 2 respects the server-authored floating hilt position and does not overwrite it with ordinary hand-control poses.
- Normal attacks, sword throws, regular health bars, the 20-second Ascendant state and its 40-second reuse cooldown remain in place.

## Testing

Run `npm test` to execute the full regression suite, including new tests for P1/P2 special reactions, reaction stamina/cooldown and camera cleanup, Ascendant counter penalties, Force drain, falling hilt, reignition, correct limb detachment and LAN state replication. These are code-level tests; a real two-PC rendered playtest is still necessary for final animation and network feel.

**Installation:** Extract v1.71 into a new directory. Run `START_LAN_GAME.bat` and hard-refresh both browsers using Ctrl+F5.

---

# Duel of Mustafar Elite v1.70 — Obi-Wan Choreography, LAN Leap Parity and Frame-Time Fixes

## What changed since v1.69

### 1. Obi-Wan's attacks have more legible movement
- **Ordinary strikes** now include visibly stronger Soresu weight transfer, arm extension, off-hand balancing and footwork. Their hitboxes, timing and player-side controls remain unchanged.
- **Soresu Breaker (X)** has a clearer stepping opener and upper-body/head follow-through, preserving its four existing attack beats and 11-second cooldown.
- **Eclipse Judgment (final-bar KO)** now has an opening advance, distinct weapon-arm ward, open-hand Force casting, torso rotation, the victim suspended above the ground, blades rotating around the target before convergence, a deliberate two-arm execution command and a final retraction. These are timed keyframes, not an extra particle-heavy animation loop.
- Host character/limb transforms are replicated to Player 2. The client mirrors the ring-of-blades VFX motion without replaying host-authored character movement.

### 2. Correct multiplayer Force Leap behaviour
- **Root cause:** v1.69 let the host animate Obi-Wan's leap with Anime.js while Player 2 simultaneously predicted ordinary movement over the same root position and applied local idle animation over its limbs. The multiplayer character could therefore appear to move differently from the actual, host-authoritative leap.
- While the host reports a P2 leap, Player 2 now interpolates the **authoritative root and limb transforms** and disables ordinary position prediction/idle overrides. Once the leap finishes, local prediction automatically resumes. Both players continue to use the same landing calculation: at close range the leap crosses over the opponent and targets a landing approximately 2.75 world units beyond them (subject to arena boundaries).
- A second guard prevents a new P2 leap from beginning while a cinematic/X attack is already in progress.

### 3. Reduced Player 2 stutter on LAN
- **Host hit-stop:** the v1.69 early-return path omitted network snapshots during sword hit-stop, leaving P2 with stale animation data. Snapshots now continue at the normal capped send cadence even while hit-stop is active.
- **Performance Quality on P2:** uses direct WebGL rendering without the costly full-screen composer passes, with a reduced initial pixel ratio. If measured local FPS remains below 43 for two seconds, the adaptive pixel ratio steps down (floor 65% of its base) and only restores resolution after sustained FPS above 57. This deliberately prioritises smoothness over bloom/SSAO in P2 Performance mode.
- Composer/SSAO render targets are **not reallocated** when P2 is using direct rendering. They are restored on switching back to Cinematic Quality.
- P2 occlusion raycasts run at 20 Hz rather than every animation frame; occluder mesh lists and ambient ember temporary objects are reused rather than reallocated every frame. Camera and character animation still update every `requestAnimationFrame`.
- P2 facing is computed only once in the normal local-control frame, preventing multiple potentially conflicting orientation passes per frame.

## Validation and limitations
Run `npm test` in the extracted directory. It includes all previous tests, plus isolated state-transition tests that execute the production snapshot/interpolation function, simulated FPS governor and renderer pipeline tests, a hit-stop snapshot test, and a **real two-client WebSocket relay** test for the P2 leap action and host snapshot payload.

The development environment cannot load the game’s external Three.js/Anime.js CDN modules, so this is **not** a two-PC GPU gameplay benchmark. Actual FPS, camera quality and interpolation under real latency still need on-device verification. The HUD shows rendered FPS, snapshot rate and ping to help distinguish a rendering bottleneck from network jitter.

**Installation:** Extract v1.70 into a fresh folder on the host, run `START_LAN_GAME.bat`, connect both clients to the new server, and hard-refresh both browsers (Ctrl+F5). Select Performance Quality on Player 2 if that machine continues to struggle.

---

# Duel of Mustafar Elite v1.69 — Single-player AI strikes and correct portraits

Updates since v1.68:

- **AI ordinary attacks:** Obi-Wan closes to an effective saber distance before beginning strikes, advances into contact during wind-up instead of after the hit window, and favours the reaching thrust at longer distances. He attacks more consistently instead of circling outside reach.
- **Collision accuracy:** A deliberately narrow and single-player-only allowance helps an authored normal strike connect when the physical saber barely misses a hit collider at close range. It requires the opponent to be directly in front during the middle of a valid strike, and does not apply outside reach, behind Obi-Wan, during an invalid window, or to human/LAN attacks. Guard/invulnerability and three-stock damage gates remain in effect.
- **Correct portrait:** The later shared `.portrait-photo` CSS rule had overridden Vader's initial hidden state, causing the Vader image to cover Anakin. Portrait visibility is now explicit and exclusive for Anakin, Vader, Obi-Wan and Darth Kenobi, including after transformation and rematch.

**Preserved:** The v1.68 TIE evacuation, Death Star cinematic, cinematic camera fixes, saber throw visibility, ragdoll facing, X cooldowns, Ascendant windows, health stocks, and LAN mechanics.

**Validation:** Run `npm test` for the previous regressions plus the new AI timing/contact test. A Chromium CSS computed-style test verified exactly one correct portrait for each form. These checks do not constitute a real GPU-rendered single-player playtest.

**Install:** Extract v1.69 to its own directory, close the previous server, run `START_LAN_GAME.bat`, and hard-refresh your browser using Ctrl+F5.

---

# Duel of Mustafar Elite v1.68 — Animation and X-camera fixes

Changes since v1.67:

- **No more doubled saber during Saber Reaper:** a dedicated in-flight weapon state hides the hilt, blade, glow and saber trail in the fighter’s hand while the projectile is out, and restores them after the return. The state is included in LAN snapshots and remote special effects.
- **Vader TIE evacuation:** the craft now uses angular/octagonal solar panels, panel framing, pylons, engines and a more readable cockpit. It waits outside the arena boundary. Vader Force-leaps across to it and disappears only upon boarding. Both boarding and flight are filmed from a three-quarter angle, with the camera following the leap and escaping craft; the green Death Star beam and starfield aftermath remain unchanged.
- **Facing while ragdolled:** the upright fighter continues tracking the downed opponent instead of looking away. Settled/getting-up fighters turn subtly toward the opponent; airborne physics remain unrestricted.
- **X camera cancellation:** both players’ X-special delayed attack beats are tied to a specific attack instance, so interruption cancels pending choreography. Knockdown or transformation of the attacker now releases the cinematic camera. A per-frame watchdog releases any stale camera lock, and the normal camera recentres quickly but smoothly.

**Preserved:** 3 health stocks with combo damage gates, 11-second X cooldown, first-stock Ascendant unlocking, reusable 20-second Ascendant with 40-second cooldown, final-bar 45% instant-win unlock, fast ragdoll recovery and conditional dash tumbles, Force Leap crossing, Death Star’s green superlaser and full planet destruction.

**Validation:** Run `npm test` to execute prior gameplay regressions plus five new tests for saber state, LAN replication, downed-target facing, X cancellation and TIE storyboard. JavaScript syntax, LAN server and ZIP integrity are checked in packaging. This does not substitute for GPU-rendered / two-player visual playtesting.

**Install:** Extract v1.68 to a new directory and launch `START_LAN_GAME.bat`. Open the displayed URL, rather than opening `index.html` directly, and refresh both clients using Ctrl+F5.

---

# Duel of Mustafar Elite v1.67 — Death Star Void, TIE Scale & Force Leap

Improvements over v1.66:
- Enlarged Vader's TIE Advanced-like evacuation craft 2.45x and repositioned boarding to account for human-scale proportions.
- Death Star final blast removes the entire arena and volcanic atmosphere, revealing a black starfield and soft green nebula aftermath. Rematches restore the environment. The same effect is triggered for the remote LAN client.
- Cut redundant choreography captions and dash-stumble popups; critical warnings and ability feedback remain.
- Close-range Force Leap crosses over the opponent and lands approximately 2.75 world units beyond them when arena space allows; both Anakin and Obi-Wan use the shared calculation.
- Leap camera holds its side and pans with the midpoint rather than suddenly swinging when fighters cross.

## v1.66 — Moving Cinematic Camera, Vader TIE Escape and Combat Flow

**Camera (all X attacks and special cinematics):** Camera positions and targets are now relative to the *live midpoint* between the fighters, rather than the midpoint at the moment the move started. During a dash, lunge, knockback or ragdoll, the camera follows the choreography on every rendered frame. The aim stays close to the two fighters' centre, with additional framing distance and a wider FOV when they separate. The camera keeps the previously established 180° axis until the cinematic ends, after which control returns to the gameplay camera. X attacks use a wider initial shot for legibility.

**Djem So/Vader X:** Approach time now accounts for actual distance; damage beats do not occur while Anakin is still closing the gap. Removed the confusing full-body mid-combo spin and replaced it with a compact, legible pivot. Distinct RANGE CLOSE, CROSS-CUT and FINAL CLEAVE cues communicate the attack sequence. Shorter hit-stop and recovery allow faster chaining of ordinary moves.

**Obi-Wan's X:** Reduced excessive mid-combo victim knockback so the riposte and final overhead swing remain near the defender rather than striking empty space. Added clear SORESU COUNTER and FINAL RIPOSTE cues.

**Death Star Protocol:** Before the strike, Vader runs to and boards a low-polygon TIE fighter. The camera follows its launch and the sequence confirms that Vader has cleared the planet before the green Death Star superlaser activates. The green beam and flash are also present on the LAN client; the host remains authoritative for camera choreography. The previously introduced batched FX and adaptive cinematic rendering are retained. The finale remains long and dramatic. The opponent's final-bar ≤45% HP restriction remains unchanged.

**Player-specific failure messages:** Failed Eclipse Judgment input is delivered only to Obi-Wan's (P2) client in LAN. An AI-controlled Obi-Wan's failed input no longer appears on Anakin's single-player HUD. Anakin's failed Death Star input remains local to P1. Global cinematic cues continue to be displayed to both players.

**Preserved:** Three health bars and per-combo damage gates, 11-second normal X cooldown, fast ragdoll recovery and chance of physics-conditioned dash ragdoll, 20-second reusable Ascendant with 40-second cooldown and disabled super tiles.

**Tests:** Run `npm test` for the 14 HUD, five prior combat/camera and seven new camera-follow/privacy/Death Star/flow checks. These are isolated and source-based tests; visually validate the movement, GPU FPS and LAN sync on two gaming PCs before treating the release as fully playtested.

**Install:** Extract v1.66 into a new directory, launch `START_LAN_GAME.bat`, and hard-refresh both game browsers (Ctrl+F5). Don't mix code from old versions. Three.js and anime.js are loaded from internet CDNs.

---

## v1.65 — Stable X cameras, combat pacing and reusable Ascendant

- **Camera director:** fixed the cinematic 180-degree action axis at attack start rather than recalculating it while fighters spin/cross. X specials enter with a stable side-on cut instead of a disorienting tracking sweep. All remaining camera tweens are cancelled when a cinematic ends. Existing authored attack choreography and long superweapon finishers are preserved.
- **11-second X cooldown** for Anakin/Darth Vader and Obi-Wan/Darth Kenobi's regular X special combos, for LAN host and AI. The in-game local cooldown HUD uses the same duration.
- **Faster ragdoll recovery:** ordinary knockdowns recover after ~68% of the previous floor delay, with a 1.02–1.10-second get-up pose instead of 1.58–1.68 seconds. Lava deaths and execution ragdolls remain unrecoverable.
- **Dash stumbles:** both human players can rarely tumble on a dodge/dash when off-balance, dodging sideways or bumping into a boundary. The chance increases with instability/blocked distance and has an anti-repeat timer. The ragdoll uses the normal physics and quick recovery, not arbitrary mid-air teleportation.
- **Locked superweapons:** Death Star Protocol and Eclipse Judgment now visibly grey out with a stronger CSS rule whenever unusable (before final stock at 45%, insufficient Force, range, cooldown, or active cinematic). The rules preventing premature execution remain authoritative server-side.
- **Reusable Ascendant:** lasts 20 seconds once the awakening cinematic completes; after it ends, the fighter waits 40 seconds before another use. During that wait the meter refills and is primed when the cooldown ends. The first-health-stock and transformed-form prerequisites remain. Timers replicate to LAN player 2. Expiry waits for an ongoing attack cinematic/finisher to finish to avoid interrupting choreography.

Run `npm test` for HUD, timed-ascension, camera-lock, and dash-fall regression checks. This is not a replacement for a two-PC WebGL playtest of the new camera framing.

**Installation:** Extract into a fresh directory, launch `START_LAN_GAME.bat`, and refresh both browsers (Ctrl+F5). Do not mix files with v1.64.

---

## v1.64 — Critical game boot fix

Fixed the `Cannot access 'ascActive' before initialization` error that prevented v1.63 from starting combat even when launched correctly using `START_LAN_GAME.bat`.

- `updateHUD()` now declares the Ascendant status before checking whether its final-stock X ability is locked. This avoids the JavaScript temporal dead zone during the initial `resetDuel()` call.
- Both fighters retain their three health bars, first-bar Ascendant unlocking, and the final-bar ≤45% instant-win finisher gate.
- Added `npm test` with ten isolated regression cases covering player 1 and player 2 at initial boot, Ascendant locking/unlocking, and health-bar transitions.
- Corrected startup version labels in the launcher and server.

**Installation:** Extract v1.64 to a *new folder*, then launch `START_LAN_GAME.bat` in that folder. Don't run the old v1.63 launcher from an older directory. A browser refresh is recommended.

**Verification note:** The JavaScript syntax and extracted production `updateHUD()` function have been tested. Live GPU rendering and CDN imports require verification in an internet-enabled browser.

---

# v1.63 — Menu startup reliability fix

**Fixes v1.62's unresponsive main menu:** The menu's navigation logic loads as ordinary JavaScript before the 3D engine's module imports. It no longer depends on Three.js, WebGL, the compositor, or CDN availability. We also removed the forced compositor resize from `resetDuel()`, added guarded composer/render-fallback logic, and added a visible message if game code fails to load.

Launch with `START_LAN_GAME.bat` and open the URL shown in the command window (do not open `public/index.html` directly). Allow the Three.js and anime.js CDN URLs when online.

All v1.62 health bars, Ascendant unlock rules, ultimate ≤45% final-bar gating, camera choreography, and FX optimisations are preserved.

# Duel of Mustafar Elite v1.62 — High-FPS Superweapons + Ascendant Timing

- Reworked high-density cinematic FX for performance. Spark showers are now rendered as **one batched GPU point cloud per burst** instead of creating a separate mesh, geometry and material for every spark. This dramatically reduces draw calls and garbage collection during Death Star, Eclipse and large Force detonations.
- Force shockwave rings now reuse a shared geometry instead of allocating/discarding a new torus geometry for every ring.
- Added a temporary **superweapon render boost** during large orbital beams and heavy detonations. Animation/camera updates continue at full `requestAnimationFrame` frequency; only the expensive render-target pixel ratio is temporarily reduced and SSAO is paused during the peak FX window. Bloom remains active. Full selected quality is restored automatically as soon as the heavy effect ends.
- Fixed the quality toggle so the `EffectComposer` render targets now actually follow the selected pixel ratio. Previously the renderer DPR changed but the post-processing composer could remain at its original high internal resolution, limiting the real performance benefit of Performance Quality.
- Ascendant can now unlock once a fighter has **lost their first health bar**. If the fighter is already transformed when the first stock switches, the Ascendant meter is primed to 100; if they transform after that stock is already gone, the post-transform meter is primed immediately. Force, stamina, recovery and once-per-round checks still apply.
- Removed the old `≤45% total health` Ascendant requirement and the mandatory 18-second transformed wait.
- **Death Star Protocol** and **Eclipse Judgment** are now true execution superweapons: they are locked until the opponent is on the **final health bar at 45% HP or lower**. Using them earlier no longer spends Force/cooldown. Their HUD tiles explicitly show the final-45% requirement.
- The long v1.61 choreography and camera direction are unchanged; the goal of this build is smoother playback rather than shortening the cinematics.

---

# Duel of Mustafar Elite v1.61 — Locked Cinematic Camera + Extended Finishers

- Added a dedicated **cinematic camera director** for assaults, Ascendant abilities, transformations and executions. Gameplay camera updates are now suspended while an authored cinematic shot is active, so the normal duel camera can no longer fight the scripted camera on the same frame.
- Cinematic shots now obey a consistent **180-degree rule**. Once a sequence starts, the camera stays on one side of the Anakin/Obi-Wan action axis, preventing accidental side swaps, camera-through-body moves and disorienting angle reversals.
- Replaced the old curved camera travel with deterministic eased interpolation, upright camera orientation, safe minimum framing distance and aspect-aware spacing. Cinematic look targets are also constrained around the active pair so an off-axis marker cannot suddenly pull the view away from the action.
- Removed the remaining direct assault camera tween and routed Djem So/Vader Onslaught through the same camera director. Enemy Soresu/Sith breaker combos now use the same lock/release behaviour.
- Extended all execution/finisher sequences with cinematic pacing while preserving their authored choreography. Standard executions run roughly **35% longer**; Ascendant final-health-bar fatalities run roughly **65% longer** with matching slowed camera and body animation timing rather than frame skipping.
- **Death Star Protocol — Zero Hour** is now a substantially longer multi-beat finisher: target lock → orbital designator → superlaser charge → full strike → held impact → aftermath. The final sequence is now approximately 12 seconds before the victory screen rather than ending almost immediately after the beam appears.
- **Eclipse Judgment — No Dawn** now visibly deploys and holds the full ten-saber ring before a single coordinated convergence, impact and aftermath shot. This makes the choreography much easier to read than the previous near-immediate individual blade convergence.
- Reduced visual ambiguity in the Death Star strike by using deterministic impact locations instead of random blast placement during the final sequence.
- Added an adaptive spark budget under heavy effects. The browser still renders through `requestAnimationFrame` at the display's available refresh rate, but very dense ultimate effects now reduce short-lived spark counts when the FX queue is already saturated, avoiding avoidable frame-time spikes without lowering character/camera animation update frequency.
- Finisher camera shake is suppressed while the camera director owns the shot and is damped when control returns to gameplay, preventing a large stored shake value from causing a sudden post-cinematic camera jump.

---

# Duel of Mustafar Elite v1.60 — Health Stocks + Cinematic Readability

- Both fighters now have **three sequential health bars**, inspired by multi-stock fighting-game HUDs such as Dragon Ball: Sparking! ZERO. The active bar is emphasized while later bars remain visibly banked.
- Health bars are **hard combo gates**. If a fighter has 1 HP left on the current bar and is caught by a multi-hit combo or ultimate, that combo can only exhaust the current bar. The next bar cannot take damage until the combo/cinematic has fully ended.
- When the next health bar becomes active, the fighter receives a short protection window and a **small separation pushback** so the new stock begins cleanly instead of being immediately trapped in the previous combo.
- Ascendant fatalities now require the opponent to be on their **final health bar**. Death Star Protocol and Eclipse Judgment still use their full super cinematics on earlier bars, but they break only the current bar and respect the health gate.
- Second-form low-health requirements now use **total remaining health across all three bars**, preventing Ascendant activation simply because the current stock is low while two full stocks remain.
- Reworked recent Ascendant animations for readability: clearer anticipation, target telegraphs, stable side-on framing, explicit cinematic beats, Force-hand gestures, visible lift/slam phases, dash-path telegraphs, and clearer Saber Array/Convergence staging.
- Added replicated cinematic beat cues so Player 2 can follow the important action during LAN ultimates as well as the host.

---

# Duel of Mustafar Elite v1.59 — Shared Freeform Saber Parity

- Replaced Obi-Wan's separate Soresu freeform saber maths with the **same canonical freeform saber pose driver used by Anakin**.
- Attack/guard target-plane scale, quaternion follow speed, arm/forearm motion, torso response and head tracking now use the same coefficients for both players.
- Player 2 now transmits its local camera quaternion with input so the authoritative host reconstructs Obi-Wan's mouse-to-saber movement in the same camera-relative basis that Player 2 actually sees.
- While Player 2 is actively attacking or guarding, stale replicated arm/torso/saber-pivot transforms are no longer applied over the locally predicted freeform pose. This removes the frame-by-frame "host pose vs local pose" tug-of-war that caused visible wobble and delayed-looking saber motion.
- P2 visual swing-energy scaling now matches Anakin's input path.
- Obi-Wan still keeps his unique idle stance, Soresu abilities, Darth Kenobi/Ascendant animations, HUD and transformation behaviour; only the underlying freeform saber-control path is shared.
- Parry-window state is replicated to P2 so local guard presentation stays aligned with the host-authoritative parry pose.

---

# Duel of Mustafar Elite v1.58 — Obi-Wan Saber + LAN Sync

- Fixed Obi-Wan's saber grip presentation. Freeform quaternion aiming could leave residual **Y-axis twist** in the saber pivot because idle/authored poses only recovered X/Z; the pivot now recovers all three axes and authored attacks begin from a clean saber basis.
- Corrected the hilt emitter detailing so the visually heavier emitter collar is on the same end the blade actually emerges from.
- Resetting/restarting a fighter now resets the saber pivot orientation instead of preserving a previous swing's twist.
- P2 movement prediction now mirrors the host's movement rules: merely holding attack or guard no longer applies client-only slowdown; the movement penalty only appears during a genuinely high-energy swing.
- P2 prediction now includes Darth Kenobi Ascendant movement speed and host-authoritative busy/stun/recovery locks.
- Authoritative P2 positions are projected a short distance using host velocity before reconciliation, preventing normal prediction lead being misread as desync.
- Reduced healthy-LAN render buffering from the old ~82–150 ms range to an adaptive **58–110 ms** range.
- Added a stable P2 facing state with close-range flip protection, plus fast neutralisation of stale body-local yaw that could make Obi-Wan appear to face backwards despite a correct root lock-on.
- Severe position divergence now converges over multiple frames instead of using the old abrupt correction behavior.

---

# Duel of Mustafar Elite v1.57 — Passive Ultimate Charge

- Both first-form transformation meters now gain a slow passive charge: about **0.70 meter/sec**.
- After Vader/Darth Kenobi transformation resets the meter, the Ascendant meter passively rebuilds at about **1.00 meter/sec**.
- Combat-based meter gain is unchanged and remains substantially faster.
- Passive gain stops once that fighter has spent their once-per-round Ascendant form.

---

# Duel of Mustafar Elite v1.56 — Ascendant Arsenal

This build replaces the normal Q/E/F/X kit during the 16-second Ascendant phase with character-specific boss-tier abilities and custom finishers.

**Vader Ascendant**
- Q — Saber Reaper: cinematic lightsaber throw; low-health targets receive a decapitation finisher.
- E — Force Cataclysm: levitation, repeated Force compression and a violent slam; low-health targets receive a Final Crush finisher.
- F — Tyrant Rupture: massive guard/stamina destruction and Force detonation; low-health targets receive Broken World.
- X — Death Star Protocol: one Ascendant use and orbital superlaser cinematic; it breaks the current stock unless the opponent is on the final health bar.

**Darth Kenobi Ascendant**
- Q — Fallen Mirror: near-teleport precision cross-cut; low-health targets receive Last Reflection.
- E — Abyssal Singularity: levitation and Force implosion; low-health targets receive Event Horizon.
- F — Perfect Ruin: extreme Soresu guard destruction and punish window; low-health targets receive Absolute Form.
- X — Eclipse Judgment: converging spectral saber barrage followed by a Force implosion; it breaks the current stock unless the opponent is on the final health bar.

LAN clients receive replicated signature Ascendant visual events in addition to the host-authoritative cinematic camera/state.

---

# Duel of Mustafar Elite v1.55 — Ascendant Second Forms

## New in v1.55
- Added a rare **second-stage ultimate** for both transformed fighters.
  - Vader: **Wrath of Mustafar → Vader Ascendant**
  - Darth Kenobi: **Abyssal Soresu → Fallen Master Ascendant**
- Activation requires all conditions simultaneously: transformed for 18 seconds, post-transform meter at 100, **total remaining health ≤45% across the three health bars**, Force ≥85, Stamina ≥55, opponent within 5 m, both fighters recovered, and the second form must not have been used already.
- First transformation now resets Dark Side/Fury to 0 so the second form must be earned separately.
- Ascendant activation has a dedicated cinematic with multiple camera cuts, environment/lava surges, repeated Force shockwaves, screen exposure/bloom pulses, sparks, impact flash, knockback and a heavy opening hit.
- Ascendant state lasts 12 seconds, restores resources, gives a small heal, greatly increases damage, movement, resource regeneration and guard efficiency, and refreshes abilities.
- Added StarWars.com photographic HUD portraits for **Darth Vader** and **Obi-Wan Kenobi**.
- **Darth Kenobi** uses the Obi-Wan photograph with an intentionally non-canon dark-side HUD treatment.
- Keyboard `V` / Xbox `D-pad Up` now activates the second form after the first transformation when all requirements are met.

Portrait image URLs remain remote, matching the existing Anakin portrait approach; no third-party image files are bundled.

---

# Duel of Mustafar Elite v1.54 — Optional Arena Rules

- Added **Arena Size** setting: Standard or Expanded (~20% larger playable platform).
- Added **Lethal Lava** setting: Off keeps edge protection; On removes the invisible edge wall and falling/being knocked off causes immediate defeat.
- Lethal falls use an authored ragdoll drop into the lava before the result screen.
- Player 1 controls arena rules in LAN matches; settings replicate to Player 2 and spectators.
- Both options are independent, so any combination can be used.

---

# Duel of Mustafar Elite v1.53 — Menu Polish + Return to Menu

- Removed the accidental legacy orange button/card backgrounds from the v1.52 front end.
- Reworked menu buttons/cards into a dark metallic game UI with restrained warm accents.
- Added RETURN TO MAIN MENU to the pause screen.
- Returning to menu fully exits the active duel state; in LAN play the host also returns Player 2 to the menu.

---

# Duel of Mustafar Elite v1.52 — Front-End Menu Rebuild

This build replaces the oversized pre-match card with a full game-style menu shell:
- Play landing screen with Single Player and Multiplayer choices
- functional Single Player launch using the existing adaptive Obi-Wan AI
- dedicated LAN Multiplayer lobby
- separate Controls page for keyboard/mouse, Xbox bindings and controller diagnostics
- separate Settings page for render quality
- fixed-height viewport shell with internal panel scrolling for short displays, preventing bottom overflow
- LAN mode isolation so a connected Player 2 cannot take over Obi-Wan during a Single Player match

---

# Duel of Mustafar Elite v1.51 — Player 2 Sync + Feedback

# Duel of Mustafar Elite v1.50 — Attack Clashes + Guard Mitigation

## New in v1.50
- Added explicit attack-vs-attack lightsaber clashes when both fighters make meaningful swings and the swept blades collide. These are neutral clashes, not parries.
- Attack clashes produce sparks, hit-stop, saber recoil, separation impulse, stamina loss and a short contact reset so the same collision cannot immediately become body damage.
- Holding guard now moderately reduces saber damage even when the physical blade fails to intercept the incoming strike.
- Obi-Wan receives a slightly stronger passive guard reduction to reinforce Form III/Soresu identity; true physical blocks and perfect parries remain much stronger.
- Failed guarded hits consume extra stamina; an exhausted guard can collapse into a short stagger.

---

# Duel of Mustafar Elite v1.49 — Soresu Balance + Cinematic Expansion

## Highlights
- Rebalanced Player 2 / Obi-Wan around Soresu: stronger defensive economy, wider parry timing, improved dodge, stronger guard-break payoff, cheaper Force Push, counter-ready Force Leap landings, and a more meaningful Darth Kenobi Sith Drain.
- Soresu Breaker now costs less, recovers sooner, includes an additional riposte beat, applies more useful resource pressure, and has richer cinematic camera coverage.
- Added additional close, low-angle, reaction and overhead camera inserts across Anakin, Vader, Obi-Wan and Darth Kenobi fatalities.
- Fatality HUD clearance now reaches true zero opacity on both LAN clients, including the LAN status badge.

# Duel of Mustafar Elite v1.47 — Keybinds + Controller Activation

This update adds a full pre-match keybinds reference for keyboard/mouse and Xbox-style controllers. The controller panel now reports the detected gamepad, mapping type, button/axis counts, and requires an explicit controller input before the pad becomes active. This makes wired Xbox controller detection much easier to diagnose while keeping keyboard/mouse available in parallel.

## Xbox-style controller mapping

- Left stick: movement / circling
- Right stick: freeform saber / guard angle
- RT: attack
- LT: guard / perfect parry
- LB: dodge
- X: guard break
- RB or B: Force ability
- A: Force Leap
- Y: signature special
- D-pad Up: transformation ultimate
- R3: recenter saber
- Menu/Start: start / pause / rematch

---

# Duel of Mustafar Elite v1.46 — Controller + Smoothness Pass

This build adds full browser Gamepad API support for both LAN players while preserving keyboard/mouse controls.

## Controller mapping (standard/Xbox layout)

- Left stick — movement / circling
- Right stick — freeform saber / guard aiming
- RT — attack
- LT — guard / perfect parry
- LB — dodge
- RB or B — Force Push / character Q ability
- A — Force Leap
- X — Guard Break
- Y — signature X ability (Djem So Assault / Soresu Breaker)
- D-pad Up — transformation Ultimate (Vader / Darth Kenobi)
- R3 — recenter saber
- Menu/Start — host start / pause / rematch

The gamepad is detected automatically. Keyboard and mouse remain active at the same time.

## Smoothness changes

- Player 2 input heartbeat is now frame-driven instead of a background timer.
- Analog movement is predicted locally for Player 2 and replicated to the host.
- HUD DOM updates are throttled to 30 Hz so rendering and combat stay at full frame rate.
- Controller polling reuses state buffers to avoid per-frame input allocations.
- Existing adaptive snapshot interpolation, local Player 2 prediction, TCP NoDelay and authoritative ragdoll replication are preserved.

---

# Duel of Mustafar Elite v1.45 — Menu / Post-Match Refresh

This build adds:
- a fully redesigned pre-match LAN menu UI
- a redesigned victory / defeat screen
- delayed remote victory/defeat presentation so Player 2 sees the fatality first and the result screen afterwards
- host-only rematch CTA messaging on the end screen

---

# Duel of Mustafar Elite v1.44 — Replication Consistency Fix

Experimental two-player LAN branch. Player 1 remains the authoritative physics host. v1.44 fixes three inconsistencies that were visible only on Player 2: intermittent facing lock, missing combat prompts, and incorrect remote ragdoll rendering.

## Major v1.44 changes

- **Player 2 lock-on facing is now render-frame driven.** Obi-Wan continuously rotates toward Anakin whenever he is upright and not in a cinematic/ragdoll, even if movement prediction temporarily pauses or reconciles.
- Added a lightweight **replicated combat-event channel**. Host-side combat announcements/toasts are now forwarded to Player 2 and spectators. Obi-Wan-specific Force Push, Force Leap, dodge, Guard Break, Soresu/Sith Breaker and transformation announcements therefore appear on Player 2 as well.
- Fixed the remote ragdoll hierarchy. The host creates a temporary ragdoll pivot and reparents the fighter body under it; v1.43 did not replicate that pivot. v1.44 transmits the ragdoll pivot transform and recreates the same temporary hierarchy on remote clients.
- Remote clients no longer interpolate local transforms across the exact upright↔ragdoll hierarchy transition, preventing one-frame pose corruption.
- Ragdoll fall, settle and get-up remain host-authoritative, but Player 2 now renders the same articulated pivot/body/limb pose instead of applying ragdoll-local coordinates to the upright hierarchy.
- Existing Player 2 movement prediction, local freeform saber rendering, adaptive opponent interpolation, TCP `NoDelay`, ~30 Hz state target, and FPS/state diagnostics are preserved.

## Start on Windows

1. Install a current **Node.js LTS** release.
2. Extract this folder.
3. Double-click `START_LAN_GAME.bat`.
4. Allow Node.js through Windows Firewall on **Private networks** if prompted.
5. Host opens the printed Player 1 URL, normally `http://localhost:5500/?role=p1`.
6. The second computer opens the printed **PLAYER 2 (preferred)** URL ending in `?role=p2`.
7. Avoid `192.168.56.x` unless it genuinely is your physical LAN; this range is commonly a VirtualBox Host-Only adapter.
8. Player 1 presses **START LAN DUEL** once both players are connected.
9. Player 2 should normally see about **25–30 state/s** on a healthy LAN. The adjacent **fps** number is the actual browser render rate.

## Player 1 — Anakin / Vader

- `WASD` — move / circle
- `LMB + mouse` — continuous freeform lightsaber
- `RMB` or `Space` — physical guard / timed perfect parry
- `Shift` — dodge
- `F` — Guard Break
- `Q` — Force Push / Force Choke as Vader
- `E` — Force Leap (`S + E` backleap)
- `X` — Djem So Assault / Vader Onslaught
- `V` — become Vader at full Dark Side

## Player 2 — Obi-Wan / Darth Kenobi

The basic controls are now deliberately symmetrical with Player 1.

- `WASD` — move / circle
- `LMB + mouse` — continuous freeform Form III lightsaber control
- `RMB` or `Space` — physical guard / timed perfect parry
- `Shift` — dodge
- `F` — Guard Break — 7 second cooldown
- `Q` — Force Push
- `E` — Force Leap (`S + E` backleap)
- `X` — Soresu Breaker
- `V` — become Darth Kenobi at full Fury

After becoming Darth Kenobi:

- `Q` — Sith Drain
- `E` — Sith Leap
- `X` — Sith Breaker
- `F` — Guard Break

Obi-Wan's freeform blade uses the same swept collision principle as Anakin's, but his body animation remains Soresu-specific rather than copying Anakin's Djem So posture.

## Network model

Player 1's browser remains authoritative for movement, saber collision, damage, dismemberment and ragdoll physics. Player 2 sends raw controls over WebSocket. The host applies those controls and broadcasts sequenced state snapshots at a target of roughly 30 Hz.

For ordinary movement, Player 2 predicts Obi-Wan locally and reconciles gradually to the host. Obi-Wan's local saber/guard pose is also rendered immediately from local mouse input. Anakin is rendered from a buffered, adaptive interpolation stream. Ragdolls, cinematics and large physics events fall back to host-authoritative rendering. This avoids trying to run two independent ragdoll simulations that would diverge while keeping normal controls responsive.

## Current limitations

- Short-lived effects such as every spark, detached debris particle and audio cue are not yet independently event-replayed on Player 2; the fighter bodies and game state are authoritative.
- There is no internet matchmaking, NAT traversal or anti-cheat layer.
- Three.js / Anime.js and the Anakin portrait still use online URLs, so the LAN server is local but those assets currently expect internet access.
- The host browser must remain open because it owns the authoritative simulation.

## Security

The server binds to the local network and has no authentication. Use it only on a trusted private LAN. Do not port-forward it directly to the public internet.

## Reading the LAN diagnostics

The top-left LAN strip now separates rendering from networking:

- `fps` — the browser's actual render frame rate. Aim for roughly 50–60+ for a very smooth view.
- `state/s` — authoritative host snapshots received per second. This is **not** FPS. Roughly 25–30 is ideal; the adaptive interpolation/prediction layer is designed to remain smooth even if this occasionally falls into the low 20s.
- `ms` — round-trip WebSocket ping.

If `fps` is low but `state/s` is healthy, use **Performance Quality** because the bottleneck is rendering. If `fps` is high but `state/s` repeatedly falls below about 15, the bottleneck is the host simulation/network path.


## v1.48 balance pass
- Added a Keybinds section to the main menu (from the prior patch).
- Added stamina-based anti-saber-spam balancing: sustained freeform attacks drain stamina heavily, low stamina sharply reduces saber damage, and overextending at zero stamina triggers a guard-break-like punish window.
- Added local low-stamina / overextended HUD cues on the player side.
- Fixed Player 2 fatality HUD visibility by mirroring the execution HUD-hide state from the host snapshot.


## v1.51 — Player 2 sync + feedback
- Reworked Player 2 reconciliation so small authoritative position lag no longer fights held WASD input.
- Raised the emergency correction threshold and capped moving correction speed to prevent gradual slowdown followed by teleporting.
- Player 2's upright facing is now enforced after replicated pose application each render frame.
- Added Player 2-only negative feedback for failed/out-of-range/recharging/low-resource specials.
- Added a low-stamina bar that fades in directly beneath the local player's crosshair.
