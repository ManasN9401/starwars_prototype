# Duel of Mustafar Elite v1.40 — LAN WebSocket Test

Experimental two-player LAN branch built from the v1.39 active-ragdoll/TABS-style physics test.

## What this build does

- No public game hosting is required.
- One PC runs a tiny local Node.js HTTP + WebSocket server.
- The **first browser** connected becomes **Player 1 — Anakin** and owns the authoritative combat/physics simulation.
- The **second browser** becomes **Player 2 — Obi-Wan** and sends controls to Player 1 over the LAN.
- Additional browsers join as spectators.
- The host broadcasts fighter pose/physics snapshots about 25 times per second; remote clients interpolate them for display.
- Rag-dolls are therefore solved only by the host instead of two browsers independently producing different falls.

## Start on Windows

1. Install a current **Node.js LTS** release if Node is not already installed.
2. Extract this folder.
3. Double-click `START_LAN_GAME.bat`.
4. If Windows Firewall asks, allow Node.js on **Private networks**.
5. On the host PC, open the printed `http://localhost:8080` address.
6. On the second PC, open the printed LAN address, for example `http://192.168.1.42:8080`.
7. The first browser will show **P1 · ANAKIN** and the second **P2 · OBI-WAN**.
8. Once both players are connected, Player 1 presses **START LAN DUEL**.

Do not open `public/index.html` directly. The multiplayer build must be opened through the LAN server.

## Start on macOS / Linux

Run:

```bash
./START_LAN_GAME.sh
```

Then use the URLs printed in the terminal.

## Player 1 — Anakin

- `WASD` — move/circle
- `LMB + drag` — freeform lightsaber control
- `RMB` — guard / timed perfect parry
- `Shift` — dodge
- `F` — guard break
- `Q` — Force Push / Force Choke as Vader
- `E` — Force Leap (`S + E` backleap)
- `X` — Djem So Assault / Vader Onslaught
- `V` — transform into Vader when Dark Side is full

## Player 2 — Obi-Wan

For this first networking test, Obi-Wan uses the existing authored Soresu strikes instead of the full freeform saber controller. This keeps the initial test focused on latency, host-authoritative physics and rag-doll synchronization.

- `WASD` — move/circle
- `Mouse` — select attack line
- `LMB` — execute the selected Soresu strike
- `RMB` — guard; a fresh press opens the timed perfect-parry window
- `Shift` — dodge
- `F` — guard break
- `Q` — Force Push
- `E` — Force Leap (`S + E` retreats)
- `X` — Soresu Breaker knockback combo
- `V` — become Darth Kenobi when Fury is full

## Network model

```text
Player 1 browser (Anakin)
        │
        │ authoritative simulation
        │ movement / saber collision / damage / rag-dolls
        ▼
Local Node WebSocket server
        ▲
        │ Player 2 inputs
        │
Player 2 browser (Obi-Wan)
```

The Node server does not calculate the game physics itself. It owns the LAN session and relays messages. Player 1's browser is the simulation authority. This is intentional for the prototype because the existing Three.js combat/rag-doll implementation is already browser-side.

## Current test limitations

This is a networking prototype rather than the new main branch.

- Obi-Wan does not yet have the same continuous freeform saber controller as Anakin.
- Core body transforms, health/state, limb visibility and cinematic camera state are synchronized; some short-lived local FX such as sparks, detached debris and audio events are not independently network-replayed yet.
- There is no internet matchmaking, NAT traversal, account system or anti-cheat layer.
- The current Three.js/Anime.js imports and the Anakin HUD portrait still use web URLs, so the game itself is LAN-hosted but those assets currently expect an internet connection. They can be vendored locally later for a completely offline LAN package.
- If Player 1 closes the host browser, the current match ends. Refresh/reconnect to establish a new host.

## Port

The default port is `8080`. If it is already in use, start the server from a terminal with another port.

Windows example:

```bat
set PORT=8090
node server.js
```

macOS/Linux example:

```bash
PORT=8090 node server.js
```

## Security

This test server intentionally binds to the local network (`0.0.0.0`) and has no authentication. Use it on a trusted private LAN. Do **not** port-forward it directly to the public internet.
