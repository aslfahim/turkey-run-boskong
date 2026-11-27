[![turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/c/turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/aslfahim/turkey-run-boskong/rank.svg)](https://make.fun/c/turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/aslfahim/turkey-run-boskong/reward.svg)](https://make.fun/c/turkey-run-game-01)

# Oven Breakout — a turkey escape from the farmhouse kitchen

An entry for [Make the best turkey escape game](https://make.fun/c/turkey-run-game-01) on [make.fun](https://make.fun).

Chef Gideon wants you for Thanksgiving dinner. You are the turkey. Run
across the farmhouse kitchen — past the roaring oven, the boiling pots,
the falling carving knives and the rolling pins — and burst out the back
door before the chef catches you or the heat cooks you.

## How to play

- **Move:** WASD / arrow keys, or hold the mouse button and steer toward the pointer.
- **Start / restart:** click or press Space. **P** pauses, **M** mutes.
- **Goal:** grab the **gold key**, then reach the green **BACK DOOR** on the
  right wall. The HUD shows score, distance left in metres, key, lives (3)
  and a heat meter.
- **Oven heat waves:** every few seconds the oven throws a hot band across
  the room. Get out of its lane — or hide.
- **Hiding:** tuck under a counter or behind the fridge to break the chef's
  line of sight. While hidden, the chef loses you and the heat waves can't
  reach you.
- **Pickups:** breadcrumbs (+10), gravy boats (+50, and they cool you down).
- **Hazards:** falling carving knives, rolling pins, boiling-pot splashes
  and the stovetop itself all add heat or cost a life. Fill the heat meter
  and you are cooked.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests: `game/index.html` plus its ES modules
under `game/src/`, all original hand-drawn canvas art and synthesized
Web Audio sounds. Deterministic staged scenes live behind
`?scene=title|play|play2|end&seed=N`.

## Files

- `main.ts` — the entry program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored make.fun
  library (`vendor/makefun-game.ts`).
- `game/index.html` — the game page.
- `game/src/config.js` — tuning and the kitchen floor plan.
- `game/src/random.js` — the seeded random source.
- `game/src/world.js` — the simulation: turkey, farmer-chef AI, oven
  waves, knives, pins, splashes, pickups, heat and lives.
- `game/src/render.js` — the canvas renderer: kitchen, characters, HUD
  and the title, pause and end screens.
- `game/src/input.js` — keyboard and mouse input.
- `game/src/audio.js` — synthesized sound effects and the stove hiss.
- `game/src/shots.js` — the staged screenshot scenes and their autopilot.
- `game/src/main.js` — boot and the fixed-step game loop.
- `screenshots/` — real renders of the game's own code.

## License

MIT — see `LICENSE`.
