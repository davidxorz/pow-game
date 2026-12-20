import math

from pow import constants as c

AI_NAMES = {1: "Penguinis", 2: "Ms. Kuz", 3: "Asinus"}


def _cosd(degrees):
    return math.cos(math.radians(degrees))


def _sind(degrees):
    return math.sin(math.radians(degrees))


def _select_weapon(game, tank, speed):
    if speed < 20:
        return 0
    weapon = len(game.weapons) - 1
    while tank.inventory[weapon] <= 0:
        weapon -= 1
    return weapon


def penguin_turn(game, tank):
    ground = game.terrain.heights
    x2, y2 = tank.x, tank.y
    target = None
    distance = 1000
    for t in game.tanks:
        if t is not tank and not t.dead and abs(t.x - x2) < distance:
            distance = abs(t.x - x2)
            target = t
    x1, y1 = target.x, target.y
    if x1 - x2 < 0:
        if ground[x2 - 51] - y2 > ground[x1 + 51] - y1:
            low_theta = round(math.degrees(math.atan((ground[x2 - 51] - y2) / 50)))
        else:
            low_theta = round(math.degrees(math.atan((ground[x1 + 51] - y1) / 50)))
        direction = -1
    else:
        if ground[x2 + 51] - y2 > ground[x1 - 51] - y1:
            low_theta = round(math.degrees(math.atan((ground[x2 + 51] - y2) / 50)))
        else:
            low_theta = round(math.degrees(math.atan((ground[x1 - 51] - y1) / 50)))
        direction = 1
    if low_theta < 30:
        low_theta = 30
    elif low_theta > 50 and game.wall == c.WALL_RUBBER:
        low_theta = 50
    elif low_theta > 70:
        low_theta = 70
    theta = game.rng.randint(low_theta, 75)
    cos_theta = _cosd(theta)
    sin_theta = _sind(theta)
    dx = x1 - x2
    angle_term = (y1 - (y2 + sin_theta * 30)) + (dx + cos_theta * 30) * direction * sin_theta / cos_theta
    denominator = ((2 * cos_theta**2 * angle_term) ** 2) ** 0.25
    if denominator == 0:
        speed = tank.health * 10
    else:
        speed = abs(round(dx / denominator))
    if speed > tank.health * 10:
        speed = tank.health * 10
    tank.weapon = _select_weapon(game, tank, speed)
    tank.xv = round(speed * cos_theta) * direction
    tank.yv = round(speed * sin_theta)


def ms_kuz_turn(game, tank):
    left = 0
    right = 0
    for t in game.tanks:
        if not t.dead:
            if t.x < tank.x:
                left += 1
            elif t.x > tank.x:
                right += 1
    if right > left or (tank.x >= 350 and left == right):
        shoot_left = False
    else:
        shoot_left = True
    max_speed = 10
    min_speed = 25
    for t in game.tanks:
        if t.dead:
            continue
        if (t.x > tank.x and not shoot_left) or (t.x < tank.x and shoot_left):
            root = round(abs(t.x - tank.x) ** 0.5)
            max_speed = max(max_speed, root + 2)
            min_speed = min(min_speed, root - 2)
    if min_speed > max_speed:
        min_speed, max_speed = max_speed, min_speed
    theta = game.rng.randint(30, 60)
    speed = game.rng.randint(min_speed, max_speed)
    if speed > tank.health * 10:
        speed = tank.health * 10
    tank.weapon = _select_weapon(game, tank, speed)
    tank.xv = round(_cosd(theta) * speed)
    tank.yv = round(_sind(theta) * speed)
    if shoot_left:
        tank.xv = -tank.xv


def asinus_turn(game, tank):
    targets = [t for t in game.tanks if t is not tank and not t.dead]
    target = game.rng.choice(targets)
    theta = game.rng.randint(0, 75)
    speed = game.rng.randint(10, 30)
    if speed > tank.health * 10:
        speed = tank.health * 10
    tank.weapon = _select_weapon(game, tank, speed)
    tank.xv = round(_cosd(theta) * speed)
    tank.yv = round(_sind(theta) * speed)
    if target.x - tank.x < 0:
        tank.xv = -tank.xv
