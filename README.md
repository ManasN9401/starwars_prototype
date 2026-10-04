# Duel of Mustafar Elite v1.39 — Active Ragdoll Physics Test

This is an experimental branch that pushes the duel toward loose, force-driven TABS-style combat rather than replacing the normal release line.

## What changed
- Upright fighters now use an always-on active-balance simulation.
- Movement velocity continuously leans and destabilizes the whole body.
- Body-to-body collisions transfer momentum and balance loss.
- Saber hits transfer both linear impulse and rotational torque.
- Saber clashes recoil through both fighters instead of remaining purely animated.
- Low balance, hard impacts, excessive lean, or collisions can naturally topple a fighter into full ragdoll.
- Arms, forearms, legs and head retain small springy secondary motion while upright.
- Full ragdolls recover more quickly so repeated knockdowns remain playable.
- Force Push, Force Choke, Force Leap, transformations, executions, dismemberment, freeform saber control and the existing HUD remain available.

This is deliberately less precise and more chaotic than the main combat branch. It is intended as a physics-gameplay experiment.

## Run
On Windows, run `serve.bat`, then open `http://localhost:8000`.

The game loads Three.js and Anime.js from jsDelivr, so an internet connection is required for those modules.
