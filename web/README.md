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

Core gameplay and AI opponents ported. The default match is you against all
three AIs (Penguinis, Ms. Kuz, Asinus) — edit the `setupPlayers(...)` call in
`GameScene.startMatch()` to change the lineup. Menus and the multi-round
meta-game are future phases.

## Controls

Arrow keys fine-tune angle/speed, number keys 4/6/8/5 for coarse adjustment,
TAB switches weapons, ENTER or SPACE fires. After a win, press any key to
start a new match.

## Tests

    node --test tests/
