import re
from dataclasses import dataclass
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
WEAPON_LINE = re.compile(r'^"([^"]*)"\s+(\d+)\s+(\d+)\s*$')


@dataclass
class Weapon:
    name: str
    blast: int
    cost: int

    @property
    def radius(self):
        return self.blast * 10


def load_weapons():
    weapons = []
    for line in (DATA_DIR / "weapons.txt").read_text().splitlines():
        match = WEAPON_LINE.match(line.strip())
        if match:
            weapons.append(Weapon(match.group(1), int(match.group(2)), int(match.group(3))))
    return weapons


def load_quoted_lines(filename):
    lines = []
    for line in (DATA_DIR / filename).read_text().splitlines():
        line = line.strip()
        if len(line) >= 2 and line.startswith('"') and line.endswith('"'):
            lines.append(line[1:-1])
    return lines


def load_killed_phrases():
    return load_quoted_lines("killed.txt")
