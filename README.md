# PET/CT Saber Duel — Anakin vs Obi-Wan

An unofficial fan-made Three.js / Anime.js experiment built on the PET/CT immersive room demo.
The duel is fully procedural: no downloaded character meshes or paid 3D assets are used.

## Run on Windows
1. Extract the ZIP.
2. Double-click `serve.bat`.
3. Open `http://localhost:8000` if it does not open automatically.
4. Internet access is required because Three.js and Anime.js are loaded from jsDelivr.

If port 8000 is already occupied, close the older local server first.

## Explore mode
- Left drag: orbit
- Wheel: zoom
- Right drag: pan
- Click equipment: cinematic focus
- Guided tour / PET-CT scan sequence / dollhouse room controls remain available

## Duel mode
Choose **Duel Obi-Wan**, then **Begin the Duel**.

### Controls
- `W A S D` — move / circle Obi-Wan
- `Shift` — dash
- Mouse — aim resting saber pose
- Left click — chained Form V attack (3-stage combo)
- `Space` or right mouse — guard / timed parry
- `Q` — Force Push
- `E` — Force Leap + overhead strike
- `X` — Djem So Flurry
- `V` — transform into Darth Vader when Dark Side reaches 100%
- `R` — rematch/reset duel

### Vader mode
Once the Dark Side meter reaches 100%, press `V`:
- Anakin visually transforms into a stylised Darth Vader
- blue saber becomes red
- max health increases
- Force regeneration improves
- `Q` changes from Force Push to Force Choke
- `E` becomes Sith Leap
- Djem So Flurry receives a shorter cooldown

## Combat model
The game uses a lightweight custom realtime model rather than a canned hit animation system:
- continuous blade segment collision
- blade-vs-blade clash detection
- velocity-influenced saber damage
- body-zone proximity collision
- timed parry window
- recoil/stagger state
- Obi-Wan Soresu guard/counter AI
- combo multiplier / score
- Force resource and cooldown system
- loose room props receive Force-push impulses
- procedural spark and Force-wave effects
- synthesized WebAudio hum / clash / Force effects

## Notes
- The characters are stylised procedural approximations and do not use scanned actor likenesses.
- This is a fictional fan-made technical demo and is not affiliated with Lucasfilm, Disney, or any official Star Wars product.
- The PET/CT room is stylised and is not intended as a clinical or engineering representation.


### Hand dismemberment update
- Hands are now separate hit zones. A direct saber hit to a hand severs it immediately.
- If the saber hand is lost, the fighter automatically transfers the lightsaber to the surviving hand.
- If both hands are lost, saber attacks and guarding are disabled.
