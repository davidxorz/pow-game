# pow-game

A Python + pygame port of **The Physics of War** v1.4 by David Zhang (2002),
a Scorched Earth-style artillery game originally written in Turing.

## Setup

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python -m pow
```

## Playing

Run the game and use the main menu: Declare War (choose human/AI players and
their names), Mission Briefing (controls and rules), View Intro, Options
(missile trace and wall behavior), Declare Ceasefire (quit).

Matches consist of multiple rounds (choose 10, 20, 50, 100, or a custom number
when declaring war). Between rounds the scoreboard updates and players spend
their cash in the weapon shop. Kills earn $5 and 5 points; winning a round
earns $10 and 10 points. Rounds are limited to 100 turns (no winner is
declared on a timeout), and death messages clear automatically after 5
seconds.

Controls in a match: arrow keys fine-tune angle/speed, numpad 4/6/8/5 for coarse
adjustment, TAB switches weapons, ENTER fires, ESC quits.

## Layout

- `pow/` — game source (pygame)
- `web/` — web version (Phaser, early scaffold)
- `data/` — data files from the original Turing version
