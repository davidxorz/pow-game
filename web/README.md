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
- `js/game.js` — pure game logic (tanks, aiming, projectiles, damage)
- `js/ai.js` — AI opponents
- `js/terrain.js` — heightmap generation and explosion carving
- `js/scenes/MenuScene.js` — main menu, setup, options, briefing, intro
- `js/scenes/GameScene.js` — matches: rendering and input
- `js/ui.js` — UI helper functions
- `data/` — game data converted from the original Turing format to JSON

## Status

The web version now includes the main menu (Declare War, Mission Briefing,
View Intro, Options, Declare Ceasefire), player/AI setup with custom names,
options for missile trace and wall behavior, and paged briefing screens.
Matches are single-round; the multi-round meta-game is a future phase.

## Controls

Arrow keys fine-tune angle/speed, number keys 4/6/8/5 for coarse adjustment,
TAB switches weapons, ENTER or SPACE fires. After a win, press any key to
start a new match.

## Tests

    node --test tests/
