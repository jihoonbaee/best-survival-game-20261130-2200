# best-survival-game-20261130-2200

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/jihoonbaee/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/jihoonbaee/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Ashlight: Emberfall** is a static, original Canvas survival game about gathering supplies and keeping one ember alive through **seven nights** in a flooded marsh. A lantern-carrying survivor and their dog gather wood, stone, fiber, and berries, then spend them on firelight, shelter, walls, traps, and field gear. Shadow wolves circle the camp; the seventh night brings a 300 HP alpha wolf.

## Run it

```sh
node serve.ts --port 8080
```

Open http://127.0.0.1:8080/ in desktop Chrome/Chromium. The game is plain HTML/CSS/JS under `game/` with no build step and no network requests.

## What is in the run

- **Four survival stats** — health, hunger, stamina, and warmth — plus a seven-night win condition and a scored end screen for victory or death.
- **Three campfire tiers** — campfire, hearth, and lodge — each with a wider light, warmth, and wolf-deterrence radius and distinct art.
- **A camp dog** that follows the survivor and barks a warning, briefly making nearby wolves hesitate.
- **Spike and snare traps** that damage or stun wolves on the path.
- **Seven-plus recipes**: campfire tiers, torches, shelter, walls, storage, cooked meals, stone tools, spikes, and snares.
- **Shadow wolves and a night-seven alpha** with a visible health bar. Walls block and take damage; E repairs the nearest damaged wall for 1 wood.
- **Weather, rain, fire particles, firelight grading, screen shake on damage**, title screen, and matching victory/death overlays with final stats and score.
- **Four staged screenshots** in `shots/` at 880 × 640, mirrored to `screenshots/` with canonical `.png.b64` files for hand-in.

Controls: WASD or arrow keys move; E gathers, feeds the fire, stores supplies, or repairs a wall; click a resource to walk and gather. C crafts the selected recipe, I toggles the craft kit, B builds a shelter, F eats, T lights a torch, R restarts after death or victory. In the craft menu, click a recipe or press C to craft the highlighted one.

---

<sub>Entered on [make.fun](https://make.fun/?ref=&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
