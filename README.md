# Duel of Mustafar Elite v1.42 — Full Two-Player Saber Control

Experimental two-player LAN branch. Player 1 remains the authoritative physics host, but Player 2 / Obi-Wan now uses the same continuous freeform saber-control model as Anakin rather than simplified authored left/right attacks.

## Major v1.42 changes

- Fixed Player 2's normal saber-hit path. Obi-Wan's lateral cuts now use swept blade collision against Anakin instead of the older authored directional-hit window.
- Player 2 now has true **LMB + mouse freeform saber control**, including one-cut/one-hit reset logic, blade-speed damage, gesture energy, stamina drain and limb-cut quality.
- Player 2 uses **RMB or Space** for physical mouse-positioned guard and timed perfect parries.
- Obi-Wan has his own Form III / Soresu body language while using the same control scheme: tighter elbow, guarded centreline and compact off-hand movement.
- Player 2 now has a real Force resource separate from stamina.
- Player 2 HUD is local-player aware: Obi-Wan/Darth Kenobi appears in the bottom-left card, while Anakin/Vader becomes the boss bar at the top.
- Player 2 cooldowns now display Obi-Wan's actual remote cooldowns rather than Anakin's cooldown state.
- Darth Kenobi transformation is manual on `V` at full Fury in multiplayer; it is no longer automatically triggered merely because Fury reached 100.
- Obi-Wan / Darth Kenobi ability labels and animations are unique to him.

## Start on Windows

1. Install a current **Node.js LTS** release.
2. Extract this folder.
3. Double-click `START_LAN_GAME.bat`.
4. Allow Node.js through Windows Firewall on **Private networks** if prompted.
5. Host opens the printed Player 1 URL, normally `http://localhost:8080/?role=p1`.
6. The second computer opens the printed **PLAYER 2 (preferred)** URL ending in `?role=p2`.
7. Avoid `192.168.56.x` unless it genuinely is your physical LAN; this range is commonly a VirtualBox Host-Only adapter.
8. Player 1 presses **START LAN DUEL** once both players are connected.
9. Player 2 should normally see about **20–30 snap/s** in the LAN indicator.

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

Player 1's browser is still authoritative for movement, saber collision, damage, dismemberment and ragdoll physics. Player 2 sends raw controls (mouse, LMB/RMB, keyboard and abilities) over the WebSocket. The host applies those controls to Obi-Wan and broadcasts sequenced body snapshots back at roughly 25 Hz. Remote browsers interpolate the snapshots for smooth display.

This avoids trying to run two independent ragdoll simulations that would diverge.

## Current limitations

- Short-lived effects such as every spark, detached debris particle and audio cue are not yet independently event-replayed on Player 2; the fighter bodies and game state are authoritative.
- There is no internet matchmaking, NAT traversal or anti-cheat layer.
- Three.js / Anime.js and the Anakin portrait still use online URLs, so the LAN server is local but those assets currently expect internet access.
- The host browser must remain open because it owns the authoritative simulation.

## Security

The server binds to the local network and has no authentication. Use it only on a trusted private LAN. Do not port-forward it directly to the public internet.
