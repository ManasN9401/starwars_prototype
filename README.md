# PET/CT Saber Duel — Mustafar v5

A procedural Three.js fan-made combat experiment built from the PET/CT room demo.

## Run

Windows: double-click `serve.bat`, then open `http://localhost:8000`.

macOS/Linux: run `./serve.sh`, then open `http://localhost:8000`.

The demo loads Three.js and Anime.js from jsDelivr, so internet access is required when the page starts.

## Duel controls

- **WASD** — lock-on movement / circle opponent
- **Mouse** — choose top, left, or right attack/guard direction
- **Left click** — directional saber attack / chained combo
- **Right click** or **Space** — directional guard; match the incoming direction and clash location for a parry
- **Shift** — stamina-based dodge with a brief invulnerability window
- **F** — guard break
- **Q** — Force Push; becomes Force Choke as Vader
- **E** — Force Leap / Sith Leap
- **X** — Djem So Flurry / Vader Rage
- **V** — transform into Darth Vader when the Dark Side meter is full
- **R** — rematch

## Combat changes in v5

- For Honor-inspired lock-on combat with three guard/attack directions: **top / left / right**.
- Saber clashes are still spatial: the actual blade segments must intersect. A guard direction alone cannot magically block a blade that misses the saber.
- Matching the incoming direction during a real blade clash enables a perfect parry.
- Stamina governs attacks, dodges, guard breaks, and prolonged defense.
- Guard breaks open defensive opponents.
- Exact hit zones remain active, including immediate hand severing and automatic weapon transfer to the surviving hand.
- Damaged/severed legs reduce mobility and produce limping.
- Obi-Wan now has his own **Sith Lord power-up**. His Fury meter builds during combat; at full Fury or low health he becomes **Darth Kenobi**, gains health/stamina, a red saber, faster aggression, stronger counters, and Sith Drain.
- Anakin can still transform into Darth Vader.
- A lethal hit on Obi-Wan now triggers a cinematic execution/fatality sequence instead of an immediate generic fall. Sith Obi-Wan can also execute the player if he wins.
- Mustafar-style volcanic environment, lava, embers, rock silhouettes, blood particles, limb detachment, and loose-object physics remain enabled.

## Notes

This is an unofficial technical/fan demo with stylised procedural character models. It does not use scanned actor likenesses or official game assets.
