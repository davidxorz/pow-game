# pow-game web version

Browser port of The Physics of War, built with Phaser 3 (loaded from CDN, no build step).

## Run

From this directory:

    py -m http.server 8000        # Windows
    python3 -m http.server 8000   # macOS/Linux

Then open http://localhost:8000 in a browser.

## Layout

- `index.html` — entry point, loads Phaser from CDN
- `js/main.js` — Phaser game config (700x450, matching the original)
- `js/terrain.js` — heightmap terrain generation (same algorithm as the pygame port)
- `js/scenes/TerrainScene.js` — renders terrain and tanks
- `data/` — game data converted from the original Turing format to JSON

## Status

Scaffold only: terrain and tank rendering. Gameplay (aiming, projectiles,
AI, menus) will be ported from the pygame version in `pow/`.
