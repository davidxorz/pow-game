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

By default you play against the Penguinis AI. Configure players by editing the
`Game(...)` call in `pow/main.py`: `Game(num_humans=2)` for hot-seat,
`Game(num_humans=1, ai_levels=[2, 3])` for two AI opponents.

Controls: arrow keys fine-tune angle/speed, numpad 4/6/8/5 for coarse adjustment,
TAB switches weapons, ENTER fires, ESC quits.

## Layout

- `pow/` — game source (pygame)
- `data/` — data files from the original Turing version
