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
- `js/scenes/GameScene.js` — matches: rendering, input, rounds, scoreboard, shop
- `js/meta.js` — scoring, scoreboard sorting, and AI purchasing
- `js/ui.js` — UI helper functions
- `data/` — game data converted from the original Turing format to JSON

## Status

The web version now has full feature parity with the pygame version: main
menu, player/AI setup with custom names and round count, options for missile
trace and wall behavior, briefing screens, multi-round matches with a
scoreboard, and a weapon shop between rounds. Kills earn $5 and 5 points;
winning a round earns $10 and 10 points. Rounds are limited to 100 turns; if
the limit is reached, no winner is declared for that round. Tank velocities
are tracked as floats internally and rounded only when firing, so the aim's
angle and speed are restored exactly. Death messages clear automatically
after 5 seconds.

## Controls

Arrow keys fine-tune angle/speed, number keys 4/6/8/5 for coarse adjustment,
TAB switches weapons, ENTER or SPACE fires. After a win, press any key to
start a new match.

## Tests

    node --test tests/
