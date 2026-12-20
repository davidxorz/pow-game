from dataclasses import dataclass, field


@dataclass
class Tank:
    x: int
    y: int
    name: str = ""
    color_index: int = 0
    xv: int = 0
    yv: int = 20
    health: int = 5
    dead: bool = False
    ai_level: int = 0
    weapon: int = 0
    inventory: list = field(default_factory=lambda: [32767, 0, 0, 0, 0, 0])
    wins: int = 0
    kills: int = 0
    points: int = 0
    money: int = 0
