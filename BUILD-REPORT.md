# Ashlight: Emberfall — build and verification report

Verified on November 30, 2026 at approximately 23:24 UTC (December 1, 2026 at 06:24 WIB).

The first development session was interrupted mid-verification by a VM restart that wiped `/tmp`. The watcher saved the work and restored it to `/tmp/survival-game`. This session resumed that restored work, inspected the existing implementation, replaced the invalid screenshots with fresh browser captures, and completed verification. The existing game source, `main.ts`, `serve.ts`, license, and kit library required no changes.

## What was built

**Ashlight: Emberfall** is a static, original Canvas survival game about gathering supplies and keeping an ember alive in a marsh. A lantern-carrying character gathers wood, flint, reed fiber, and berries; spends materials on an Ember Ward and a Kindle Shelter; and faces a Murkling as daylight turns to dusk and night. Health, hunger, inventory, recipes, resource pickups, ward charges, and the built shelter are visible in the game.

The ward repels attacks and spends a charge. The shelter protects and gradually heals a nearby player. Berries restore hunger and some health. Keyboard and mouse controls support movement, gathering, crafting, building, and eating. The game uses its own Canvas drawing code and local JavaScript modules, without downloaded art, fonts, libraries, or runtime network dependencies.

## File list

| File | Purpose |
| --- | --- |
| `game/index.html` | Static game page and module entry point |
| `game/styles.css` | Full-window canvas and accessible status styling |
| `game/src/config.js` | World size, timing, colors, and day/night phases |
| `game/src/input.js` | Keyboard and pointer input |
| `game/src/inventory.js` | Resource counts and inventory operations |
| `game/src/player.js` | Movement, player state, and shelter healing |
| `game/src/crafting.js` | Ward and shelter recipes and material costs |
| `game/src/enemies.js` | Murkling movement, attacks, and ward repulsion |
| `game/src/world.js` | Resource nodes, simulation, survival actions, and reset |
| `game/src/shots.js` | In-game scene staging for browser screenshots |
| `game/src/render.js` | Canvas world, character, threat, lighting, inventory, and HUD |
| `game/src/main.js` | Game loop, action handling, and screenshot-scene entry |
| `vendor/makefun-game.ts` | Unchanged kit dossier library |
| `main.ts` | Copies game and screenshots, then writes the dossier |
| `serve.ts` | Local static HTTP server for `game/` |
| `shots.json` | Screenshot names and scene query strings |
| `LICENSE` | MIT license |
| `screenshots/1-cover.png` | Cover capture |
| `screenshots/2-night.png` | Night capture |
| `screenshots/3-craft.png` | Crafting capture |
| `screenshots/4-day.png` | Daylight capture |
| `BUILD-REPORT.md` | This report |

Generated output is present under `out/`: copies of the 12 game files and four screenshots, plus `out/dossier.json`.

## How to run

Use Node.js 22.18 or later; this verification used Node.js **24.22.1**. From `/tmp/survival-game`, run:

```sh
node serve.ts --port 8080
```

Open `http://127.0.0.1:8080/` in desktop Chrome/Chromium. The game is already static and needs no installation or build step; another static HTTP server rooted at `game/` also works.

Controls: WASD or arrow keys move; E gathers nearby resources; clicking a resource moves toward it and gathers it; C crafts a ward; B builds a shelter; F eats berries; I toggles the crafting highlight; R restarts after death. The recipe cards and berry inventory slot also accept mouse input.

To produce the hand-in artifact:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Fresh screenshots

All four screenshots were retaken in cached headless Chromium at a **1280 × 800 viewport, device scale factor 1**, using the game's existing `?shot=` scenes. Each is a fresh browser render of the game's own code, saved directly from Chromium as PNG. None was resized, edited, composited, or borrowed. JPEG fallback was unnecessary.

| Screenshot | Scene | Dimensions | Bytes | Visible content |
| --- | --- | --- | ---: | --- |
| `1-cover.png` | `?shot=cover` | 1280 × 800 | 257,633 | Dusk world, character, health and hunger, inventory, gathered berry feedback, built shelter, charged ward, and visible Murkling |
| `2-night.png` | `?shot=night` | 1280 × 800 | 244,247 | Night lighting, character and shelter glow, nearby threat, one ward charge, health, hunger, and supplies |
| `3-craft.png` | `?shot=craft` | 1280 × 800 | 251,581 | Highlighted ward recipe, material costs, stocked inventory, built shelter, ward-ready feedback, and character |
| `4-day.png` | `?shot=day` | 1280 × 800 | 122,936 | Daylight gathering scene, character beside a glowing wood resource, surrounding resources, inventory, and recipe requirements |

All have a long side of 1280 and a short side of 800, and each is below **262,144 bytes**. PNG signatures, dimensions, chunk CRCs, final IEND chunks, and compressed image-data decoding were checked. Each image was also visually inspected. `shots.json` had stale `.jpg` filenames; those four entries were corrected to the actual `.png` filenames.

These are staged scenes from the game's existing screenshot mode. Actual gameplay was tested separately on the normal page without a screenshot query.

## Build verification

The exact command `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` was run **twice**. Both runs exited with code **0**, taking approximately **299 ms** and **293 ms**. Sorted output manifests compared each path, entry type, file size, and SHA-256: every output file had identical bytes across both runs.

`out/dossier.json` exists, parses as JSON, has schema `makefun/dossier/v1`, names image 0 as the cover, and includes all four screenshots in filename order. Its embedded screenshot bytes and SHA-256 values match the captured files. Rebuilding it with `buildDossier` and the same caps produced exactly the existing dossier bytes. The kit library was compared byte for byte with `starter/vendor/makefun-game.ts` in the supplied kit and is unchanged.

```text
dossier SHA-256:
2cf9d451a58e6197c46c940dc329fbd7593dd5c9fc9eaa8c2cede7588819e77e
```

## Browser play-test

The cached Chromium executable at `/home/hatch/.cache/ms-playwright/chromium-1187/chrome-linux/chrome` ran headlessly. The Playwright JavaScript package was not installed in the restored environment, so the browser was driven directly through its DevTools protocol. Tests used real keyboard and mouse events and observed the running game's state.

All seven test groups passed:

1. **Movement:** each of W, A, S, D and all four arrow keys moved the player in the expected direction, approximately 30–36 world units per tested press.
2. **Gathering:** moved through the world and gathered 15 distinct resource nodes with mouse movement/gathering and keyboard movement/E. Inventory increases and depleted nodes were checked. The resulting supplies were 6 wood, 4 stone, 5 fiber, and 5 berries.
3. **Crafting:** C consumed exactly 2 wood, 2 stone, and 1 fiber, added an ember, and granted three ward charges.
4. **Building:** clicking the shelter card consumed exactly 4 wood, 2 stone, and 3 fiber and created a shelter in the world.
5. **Inventory/crafting interface:** I changed the panel state from field to craft.
6. **Night threat, damage, and food:** the simulation clock was advanced to night to avoid waiting through the full cycle. The player approached the actual enemy with movement keys, exhausted all three ward charges through attacks, then took unblocked damage. F consumed one berry; health rose from approximately 93.34 to 96.34 and hunger rose from approximately 79.84 to 99.99.
7. **Shelter healing:** moved back into shelter range with the keyboard; health rose from approximately 97.10 to 98.78 during the observed interval.

Across screenshot capture and live play-testing: **0 console errors, 0 uncaught exceptions, 0 failed network requests, 0 HTTP error responses, and 0 external requests**. The browser loaded only the local static game and its local modules/styles.

## Local gate checks

| Check | Verified result | Limit |
| --- | ---: | ---: |
| Game files | 12 | — |
| Game directories below `game/` | 1 | — |
| Combined game entries | 13 | 993 |
| Game file bytes | 41,765 | 50,331,648 (48 MiB) |
| Longest relative game path | 16 UTF-8 bytes | 1,000 bytes |
| `game/index.html` | 555 bytes, regular file | 1,048,576 bytes |
| Screenshots | 4 regular PNG files | 3–4 images |
| Largest screenshot | 257,633 bytes | 262,144 bytes |
| Screenshot dimensions | All 1280 × 800 | Long side ≤1280; short side ≥480 |
| Dossier | 1,212,636 bytes | 1,572,864 bytes (1.5 MiB) |
| Dossier source text | 42,597 UTF-8 bytes | 163,840 bytes |
| Complete output entries | 20 | 1,000 |
| Complete output file bytes | 2,130,798 | 67,108,864 (64 MiB) |

All game/output entries are plain files or directories, with no symlinks. All ten JavaScript modules pass `node --check`. Static references were inspected using the kit's HTML/import scanners plus CSS and literal dynamic-import checks: 19 file references resolve to regular files under `game/`; the favicon is a `data:` URI. There are no import maps or external asset references. The MIT license is present.

These are completed local build, browser, and artifact checks. No repository creation, commit, push, grading request, or submission was performed; the parent handles those steps. The supplied rules file lists the next judging cutoff as **December 1, 2026 at 11:00 WIB (04:00 UTC)**.

## Text-only screenshot shipping follow-up

This follow-up changed screenshot shipping only; the game was not rebuilt or changed. The original PNGs remain in `screenshots/`, alongside four one-line, canonical ASCII `.png.b64` files for text-only GitHub pushing. `main.ts` decodes each `.png.b64`, verifies that re-encoding the bytes reproduces the exact input, writes the corresponding PNG into the output `screenshots/`, and does so before calling `buildDossier`.

`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` was run twice. Both runs exited 0, and sorted output manifests (paths, sizes, and SHA-256 values) were byte-identical. All output screenshots were 1280 × 800 and byte-identical to their retained originals; each source, decoded base64, and output image had the same SHA-256:

| Screenshot | Bytes | SHA-256 (source = decoded = output) |
| --- | ---: | --- |
| `1-cover.png` | 257,633 | `bcee50b2476006fdde95d3e7f3ff097427017af657a8b62f75611d3620fbd6c0` |
| `2-night.png` | 244,247 | `26efb3067ef4cb1a84301345ec362372157f8e74b5cbb1ea8e61ca8b7d98bcf5` |
| `3-craft.png` | 251,581 | `d5d05908a3b462d36d9279acc5f79d4c60826523d43e79534877d717967fa81b` |
| `4-day.png` | 122,936 | `f50f504d3b6302644b2253fa33e250c74af733ec943d74c71533b37394ba730c` |

`out/dossier.json` parses, contains the same four screenshots in filename order with matching sizes and image hashes, and has SHA-256 `2cf9d451a58e6197c46c940dc329fbd7593dd5c9fc9eaa8c2cede7588819e77e`, matching the earlier dossier. All four repository `.b64` files were confirmed to be ASCII with no line terminators.

## v2 iteration

Verified December 1, 2026 at 11:07 UTC with Node.js **24.22.1** and headless Chromium **140.0.7339.16**. This section records the current v2 artifact; the earlier screenshot and output measurements describe v1.

The v2 changes from v1 are:

- Four survival stats: **health, hunger, stamina, and warmth**. Movement spends stamina; resting restores it. Food and camp conditions affect survival.
- A **seven-night survival goal**, with night progress in the HUD and a victory state after the seventh dawn.
- Alternating **clear weather and rain**, with rain draining warmth faster. The campfire and shelter restore warmth; cold puts health under pressure.
- **Shadow wolves** replace the original Murkling encounter. Lit campfire radius repels wolves, which approach again outside the light as fuel burns down.
- **Seven crafting recipes**: campfire, two torches, shelter, wall segment, cooked food, stone tool, and storage chest. Tools double gathered yields; torches provide temporary portable light.
- **Wall collision, damage, destruction, and repair**: wolves stop at wall segments and attack the barrier; damaged walls can be repaired with E and one wood.
- A **storage chest** that accepts gathered wood, stone, berries, and fiber through E when nearby.
- **Cooking** spends berries and wood on a field meal. F consumes a cooked meal before raw berries and restores hunger, warmth, and some health.

The repair work adds swept wall collision in `game/src/enemies.js`, using the segment bounds expanded by the wolf radius. Sweeping the full movement path prevents tunneling during larger time steps. A blocked wolf drains **12 wall health per second** and cannot attack the player through the barrier. Firelight repulsion also respects walls. `game/src/world.js` removes segments at zero health after wolves update.

Standing within **96 world units** of a damaged wall and pressing **E** repairs the nearest segment to **100 health** for exactly **1 carried wood**. Repair takes priority over adding firewood, storing supplies, and gathering. With no wood, repair reports the missing material and leaves the wall unchanged. Intact, destroyed, and distant walls cannot consume repair wood. The contextual prompt reads `E REPAIR WALL · 1 WOOD` when this action is available; fire and storage prompts follow the same priority as their real interactions. Damaged walls display their remaining health.

The dawn/rain scene now places a damaged wall beside the player and calls the same `world.tryGather()` action that E uses in live play. That action changes the wall from **52 to 100 health** and the pack from **5 to 4 wood**, and supplies the actual `WALL REPAIRED 100/100 · -1 WOOD` feedback and field note shown in the capture.

Only `screenshots/4-day.png` and its `.png.b64` were recaptured during this repair session. The dawn, rain, cooking supplies, cold player, fire, shelter, and chest staging are retained. The adjacent repaired segment replaces the previously distant segment. Chromium captured the game directly at a **1100 × 800 CSS viewport with device scale 0.8**, producing the same **880 × 640** PNG dimensions as the other v2 images. The PNG was visually inspected.

| Screenshot | Dimensions | PNG bytes | SHA-256 |
| --- | --- | ---: | --- |
| `1-cover.png` | 880 × 640 | 174,157 | `8fee14ff6957f3616ca3907828e54856c29718be7d14d3b3491139b2cf9e5b7f` |
| `2-night.png` | 880 × 640 | 199,849 | `254154dbc2a4de12a623acddf9c421a0d8985784f3b9f18454cf647be2fa0cc4` |
| `3-craft.png` | 880 × 640 | 183,571 | `e61cc010bfc65fb3ec3b89db0a61ba3f2529e2125eee9f19ad8154479a7c5ef6` |
| `4-day.png` | 880 × 640 | 180,255 | `e2d056b3509969d9af09479417feca048a3fa00f0d5165a9440bcadc620ccf91` |

**Screenshot checks: PASS.** Every PNG is below **262,144 bytes**. PNG signatures, dimensions, chunk bounds and CRCs, final IEND chunks, and inflated image-data lengths pass validation. All four `.png.b64` files are canonical single-line ASCII with no line terminators and decode byte for byte to their PNGs. The first three PNGs and their base64 files have the same sizes and SHA-256 values as the incoming finish-session manifest.

The repeatable simulation regression check is:

```sh
node tests/wall-repair.mjs
```

**Wall repair test: PASS.** At night, a wolf adjacent to a wall remained blocked at **y = 786** while the wall fell from **100 to 76 health over 120 steps / 2 seconds**. Player health stayed at **100**. Repair restored the wall to **100** and spent exactly **1 wood**. Further checks pass for zero-health removal, wolf movement through the cleared space, missing wood, repair range, intact walls, repair priority beside fire/storage, unchanged fire fueling and storage actions, wall crafting costs, collision from six directions with a large time step, nearest-wall selection, firelight repulsion, and the dawn scene's real repair.

A separate headless Chromium test loaded the **normal game page**, staged the same night encounter, and observed wall health **100 → 76**, wolf position **y = 786**, and player health **100**. Sending actual DevTools **KeyE keydown/keyup** events through the game's input handler restored wall health **76 → 100** and changed carried wood **2 → 1**. It then confirmed zero-health removal and the wolf advancing past the destroyed wall to approximately **y = 730.08**. The normal page and all four screenshot scenes loaded with **0 console errors, 0 uncaught exceptions, 0 failed requests, 0 HTTP errors, and 0 external requests**. Changed JavaScript modules and the regression script pass syntax checks.

**Determinism: PASS.** `main.ts` ran twice with separate fresh `MAKEFUN_OUTPUT_DIR` directories. Both exited **0**, in approximately **385 ms** and **315 ms**. Sorted manifests compare relative paths, entry types, file sizes, and SHA-256: all **17 output files** are byte-identical, covering **12 game files, 4 PNGs, and the dossier**. The output also has three directories. The verified output was copied to `out/` and its manifest matches the fresh builds.

**Vendor dossier rebuild: PASS.** Calling `buildDossier` from `vendor/makefun-game.ts` with the caps from `main.ts` reproduced the dossier bytes exactly for both output directories. The dossier parses as `makefun/dossier/v1`, includes all four images in filename order with matching hashes and decoded bytes, and uses cover index 0. Its source text is **66,699 UTF-8 bytes**.

| Artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| `out/dossier.json` | **1,052,343** | `c39031ae6f53126bd4cdf3c1b181938eaacac8b6a41b1ee4c369d354fa04a258` |

The dossier remains below **1,572,864 bytes**. Complete output file bytes total **1,856,039**. The build entry and vendor library retain their incoming hashes. Verification manifests and browser results are saved under `/tmp/opencode/`, with the two fresh build manifests and dossier result in `/tmp/opencode/survival-v2-LLc1Fr/`.

## v3 iteration (final)

Verified December 1, 2026 at approximately 20:00 UTC with Node.js **24.22.1** and headless Chromium **140.0.7339.16**. This section describes the current v3 artifact. Earlier v1/v2 measurements remain above as historical records.

### What changed in v3

- **Campfire tiers are now playable and visually distinct.** `campfire → hearth → lodge` widen light, warmth, and wolf deterrence. The renderer draws larger stone rings, extra flame tongues, log structures, tier lamps at the lodge, and a tier name on the fuel label.
- **The camp dog is drawn and functional.** It follows the survivor, wags its tail, and shows a bouncing `! WOOF` warning bubble while `dog.warning` is active. A bark makes nearby wolves hesitate.
- **Spike and snare traps are drawn.** Spikes show remaining uses and a warning-red tint; snares show a rope loop and cool-blue pulse. Both appear in the staged scenes.
- **The alpha wolf has a dedicated health bar.** At night seven a larger, red-aura alpha with 300 HP spawns. Its name, current/max health, and health fill stay visible above the wolf. Normal wolves show a small bar only after taking damage.
- **Title, victory, and death screens were completed.** The title screen shows *Ashlight: Emberfall*, “Survive 7 nights”, the full control list, and “Click or press Enter to begin”. Victory and death overlays now show nights survived, day reached, final fire tier, supplies carried, shelter/walls, and a final score, with R/click restart from either end state.
- **Damage shakes the screen.** Taking a wolf hit sets `state.shake`; the renderer offsets the world layer with a decaying oscillation while the HUD stays readable.
- **The crafting menu lists all 11 recipes**, including hearth, lodge, spike, and snare. Rows compact automatically so the full list fits at 880 × 640.
- **Staged scenes now showcase the new systems.** Cover/night/craft/day include the dog, a hearth, and two traps; the night scene adds a damaged alpha with its health bar. The dawn scene still performs the real wall-repair action and preserves the v2 regression assertions.

### Files touched or added

| File | v3 role |
| --- | --- |
| `game/src/render.js` | Dog, traps, alpha health bar, tiered campfires, title/overlay/score, screen shake |
| `game/src/world.js` | `shake` state, damage trigger, decay, reset |
| `game/src/shots.js` | Dog/trap/hearth/alpha staging while keeping wall-repair assertions |
| `game/src/main.js` | Restart from victory as well as death; click/Enter title start remains |
| `tests/v3-features.mjs` | Campfire tiers, dog bark, spike/snare, alpha spawn, seventh-dawn victory |
| `shots/1-cover.png` … `4-day.png` | Final 880 × 640 captures |
| `screenshots/*.png` + `.png.b64` | Hand-in copies decoded by `main.ts` |
| `README.md` | v3 feature/controls description with the three required badges |

### Tests

```sh
node tests/wall-repair.mjs
node tests/v3-features.mjs
for f in game/src/*.js; do node --check "$f"; done
```

**Both test files exit 0.** The wall-repair regression retains its v2 result (2-second night damage 100 → 76, player health 100, repair 76 → 100 for 1 wood, destruction, range/priority, six-direction swept collision, firelight, wall crafting, and dawn real repair). The new v3 test passes campfire tier progression, dog bark warning, spike damage/use, snare 3-second stun/removal, night-seven alpha spawn at 300 HP, and seventh-dawn victory. All ten game modules pass `node --check`.

### Screenshots (880 × 640)

Captured from the game's own `?shot=` scenes through Chromium DevTools at a 1257 × 914 CSS viewport with device scale **0.7**, producing **880 × 640** PNGs (the same browser-downscale approach used for v2). Each capture waited for `window.__shotReady`, then took two animation frames before `Page.captureScreenshot`. No image was resized or composited after capture.

| File | Scene | Dimensions | Bytes | SHA-256 |
| --- | --- | --- | ---: | --- |
| `shots/1-cover.png` | `?shot=cover` | 880 × 640 | 209,028 | `f76204fe464b50c3bcfbe2c5b1098f74970a341de4bab238b757bcb27cd7c443` |
| `shots/2-night.png` | `?shot=night` | 880 × 640 | 238,806 | `2d596ee4586fedfc1022843ea4d8dfa6fc989a9025741a447ec175341eb7f53e` |
| `shots/3-craft.png` | `?shot=craft` | 880 × 640 | 244,241 | `2e03e07e9c9142bd015699ba80b3cf61506d77041660b444ad32aef5bd6de66f` |
| `shots/4-day.png` | `?shot=day` | 880 × 640 | 233,482 | `5ef27ba2d33353fe49b6ec25db3112d615e35eb28c3fefa82715785dd9af4a36` |

**Screenshot checks: PASS.** Every image is greater than 10 KB and below the 262,144-byte dossier cap. PNG signatures, dimensions, chunk bounds and CRCs, a final IEND, and inflated IDAT lengths all pass. The four `screenshots/*.png.b64` files are canonical single-line ASCII with no line terminators and decode byte for byte to the PNGs. Pixel sampling confirms non-blank captures (**25,741–29,697 unique RGB colors**). The scene state at capture time was: cover DAYLIGHT with dog/traps/hearth, night NIGHT with 4 wolves including alpha and 2 traps, craft with panel `craft`, day DAWN with the real repaired wall.

### Browser verification

The normal page (no query) loads with `started = false`, so the title screen path is live. The same running renderer was then driven into victory and death states and captured: both overlays and the shake path render without exceptions. Across the four shot scenes, the title page, and both overlays: **0 console errors, 0 uncaught exceptions, 0 failed requests, 0 HTTP errors, and 0 external requests**. Only the local static game, modules, and styles were requested.

### Build and artifact

`MAKEFUN_OUTPUT_DIR=/tmp/opencode/out-v3 node main.ts` exited **0** and wrote **17 files** (12 game files, 4 PNGs, 1 dossier) plus 3 directories. Running the same build into a second fresh directory produced byte-identical files.

| Artifact | Value |
| --- | --- |
| `out/dossier.json` | **1,334,840 bytes** (limit 1,572,864) |
| Dossier schema | `makefun/dossier/v1`, cover index **0** |
| Dossier images | all four PNGs in filename order with matching SHA-256 |
| Dossier source text | **98,299 UTF-8 bytes** (limit 163,840) |
| Complete output bytes | **2,357,860** (limit 67,108,864) |
| Game files | **12** / **97,463 bytes**; longest path 16 bytes |
| Dossier SHA-256 | `70cfff353975ae865ce63b339d33b5386555bd0362a4ecbd754d635c525a44a8` |

Determinism: the two fresh builds compare identical on relative path, entry type, file size, and SHA-256 for all 17 output files. The vendored `makefun-game.ts` was not modified.
