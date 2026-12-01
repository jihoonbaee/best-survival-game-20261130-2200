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
