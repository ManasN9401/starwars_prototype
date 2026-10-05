# Duel of Mustafar Elite v1.43 — Predictive LAN Smoothing

Experimental two-player LAN branch. Player 1 remains the authoritative physics host. v1.43 focuses on making the Player 2 experience feel smooth at render FPS even though authoritative physics state arrives at a lower network rate.

## Major v1.43 changes

- Added **client-side movement prediction for Player 2 / Obi-Wan**. Obi-Wan responds to WASD immediately at the local render rate, then smoothly reconciles toward the authoritative host state.
- Added **local render-rate saber prediction** for Player 2. Mouse-driven blade and guard poses no longer wait for the next network snapshot to look responsive.
- Remote opponents still use authoritative interpolation, but the interpolation delay now adapts to measured snapshot interval and jitter instead of using a fixed 70 ms buffer.
- Snapshot target increased from roughly 25 Hz to roughly **30 Hz** when host rendering/network capacity allows.
- Enabled TCP `NoDelay` on WebSocket connections so small LAN state packets are not unnecessarily batched by the TCP stack.
- The host skips a snapshot if its WebSocket send queue is already backed up, preventing growing latency under transient load.
- LAN diagnostics now report **render FPS separately from state/s**. `state/s` is network state frequency, not frame rate.
- The LAN status panel was moved away from the boss bar.
- The boss bar now explicitly says **OPPONENT · PLAYER 2** for Anakin and **OPPONENT · PLAYER 1** for Obi-Wan, matching whose health it actually shows.
- Authoritative ragdolls, cinematics and major knockbacks automatically disable local movement prediction so both machines still agree on physics outcomes.

## Start on Windows

1. Install a current **Node.js LTS** release.
2. Extract this folder.
3. Double-click `START_LAN_GAME.bat`.
4. Allow Node.js through Windows Firewall on **Private networks** if prompted.
5. Host opens the printed Player 1 URL, normally `http://localhost:8080/?role=p1`.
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
