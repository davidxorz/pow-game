import math
import random

import pygame

from pow import constants as c
from pow.ai import AI_NAMES, asinus_turn, ms_kuz_turn, penguin_turn
from pow.data import load_killed_phrases, load_weapons
from pow.draw import sy
from pow.meta import purchase_phase, show_scoreboard
from pow.terrain import Terrain
from pow.tank import Tank
from pow.ui import round_label


def velocity_from_aim(theta, speed):
    radians = math.radians(theta)
    return speed * math.cos(radians), speed * math.sin(radians)


def should_end_round(alive_count, turn_count, max_turns):
    return alive_count <= 1 or turn_count >= max_turns


class Game:
    def __init__(self, num_humans=1, ai_levels=(1,), wall=c.WALL_NORMAL, trace=False, real_time=True, rng=None, player_names=None, num_rounds=1):
        pygame.init()
        pygame.key.set_repeat(250, 60)
        self.screen = pygame.display.set_mode((c.WIDTH, c.HEIGHT))
        pygame.display.set_caption("The Physics of War")
        self.weapons = load_weapons()
        self.killed_phrases = load_killed_phrases()
        self.terrain = Terrain()
        self.tanks = []
        self.order = []
        self.num_humans = num_humans
        self.ai_levels = list(ai_levels)
        self.player_names = player_names
        self.num_rounds = num_rounds
        self.rounds_played = 0
        self.num_players = num_humans + len(self.ai_levels)
        self.wall = wall
        self.trace = trace
        self.real_time = real_time
        self.rng = rng or random.Random()
        self.font = pygame.font.Font(None, 28)
        self.small_font = pygame.font.Font(None, 24)
        self.quit = False
        self.running = True

    def run(self):
        self.setup_players()
        while self.running and not self.quit:
            self.setup_round()
            self.play_round()
            if self.quit:
                break
            self.finish_round()
            self.rounds_played += 1
            show_scoreboard(self, final=self.rounds_played >= self.num_rounds)
            if self.quit or self.rounds_played >= self.num_rounds:
                break
            purchase_phase(self)

    def setup_players(self):
        self.tanks = []
        for i in range(self.num_players):
            if i < self.num_humans:
                name = self.player_names[i] if self.player_names else f"Player {i + 1}"
                self.tanks.append(Tank(x=0, y=0, color_index=i, name=name))
            else:
                level = self.ai_levels[i - self.num_humans]
                name = f"{AI_NAMES[level]}{i - self.num_humans + 1}"
                self.tanks.append(Tank(x=0, y=0, color_index=i, name=name, ai_level=level))
        self.order = list(range(self.num_players))
        self.rng.shuffle(self.order)
        self.rounds_played = 0

    def setup_round(self):
        self.terrain.generate(self.rng)
        blocks = self.rng.sample(range(1, c.BLOCK_COUNT + 1), self.num_players)
        for i, block in enumerate(blocks):
            tank = self.tanks[i]
            tank.x = block * c.BLOCK_WIDTH - c.BLOCK_WIDTH // 2
            tank.y = self.terrain.height_at(tank.x) + 1
            tank.xv, tank.yv = 0.0, 20.0
            tank.health = 5
            tank.dead = False
            tank.weapon = 0
        self.round_kills = [0] * self.num_players
        self.death_order = []
        self.counted_dead = [False] * self.num_players
        self.turn_count = 0
        self.draw_scene()

    def setup(self):
        self.setup_players()
        self.setup_round()

    def play_round(self):
        while self.running and not self.quit:
            alive_count = len([t for t in self.tanks if not t.dead])
            if should_end_round(alive_count, self.turn_count, c.MAX_TURNS_PER_ROUND):
                break
            for index in self.order:
                tank = self.tanks[index]
                if tank.dead:
                    continue
                self.turn_count += 1
                if tank.ai_level == 0:
                    kills = self.take_turn(tank)
                else:
                    kills = self.ai_take_turn(tank)
                self.round_kills[index] += kills
                self.record_deaths()
                alive_count = len([t for t in self.tanks if not t.dead])
                if self.quit or should_end_round(alive_count, self.turn_count, c.MAX_TURNS_PER_ROUND):
                    break

    def record_deaths(self):
        for i, t in enumerate(self.tanks):
            if t.dead and not self.counted_dead[i]:
                self.counted_dead[i] = True
                self.death_order.append(i)

    def finish_round(self):
        self.record_deaths()
        alive = [i for i, t in enumerate(self.tanks) if not t.dead]
        if len(alive) == 1:
            winner = self.tanks[alive[0]]
            winner.wins += 1
            winner.points += 10
            winner.money += 10
            self.order = self.death_order + alive
        elif len(self.death_order) == self.num_players:
            self.order = list(self.death_order)
        for i, t in enumerate(self.tanks):
            t.kills += self.round_kills[i]
            t.points += self.round_kills[i] * 5
            t.money += self.round_kills[i] * 5

    def take_turn(self, tank):
        if not self.aim(tank):
            return 0
        if tank.weapon != 0:
            tank.inventory[tank.weapon] -= 1
        kills = self.combat_flight(tank)
        self.draw_scene()
        return kills

    def ai_take_turn(self, tank):
        if tank.ai_level == 1:
            penguin_turn(self, tank)
        elif tank.ai_level == 2:
            ms_kuz_turn(self, tank)
        else:
            asinus_turn(self, tank)
        if tank.weapon != 0:
            tank.inventory[tank.weapon] -= 1
        kills = self.combat_flight(tank)
        self.draw_scene()
        return kills

    def initial_aim(self, tank):
        theta = round(math.degrees(math.atan2(tank.yv, tank.xv))) % 360
        speed = min(round(math.hypot(tank.xv, tank.yv)), tank.health * 10)
        return theta, speed

    def next_weapon(self, tank, current):
        choice = current
        while True:
            choice = 0 if choice == len(self.weapons) - 1 else choice + 1
            if tank.inventory[choice] > 0:
                return choice

    def aim(self, tank):
        theta, speed = self.initial_aim(tank)
        weapon = 0
        while not self.quit:
            self.draw_scene(aim=(tank, theta, speed, weapon))
            event = pygame.event.wait()
            if event.type == pygame.QUIT:
                self.quit = True
            elif event.type == pygame.KEYDOWN:
                key = event.key
                if key == pygame.K_ESCAPE:
                    if self.confirm_quit():
                        self.quit = True
                elif key == pygame.K_UP:
                    speed = min(speed + 1, tank.health * 10)
                elif key == pygame.K_DOWN:
                    speed = max(speed - 1, 0)
                elif key == pygame.K_LEFT:
                    theta = 0 if theta >= 180 else theta + 1
                elif key == pygame.K_RIGHT:
                    theta = 180 if theta <= 0 else theta - 1
                elif key in (pygame.K_4, pygame.K_KP4):
                    theta = 0 if theta > 170 else theta + 10
                elif key in (pygame.K_6, pygame.K_KP6):
                    theta = 180 if theta < 10 else theta - 10
                elif key in (pygame.K_8, pygame.K_KP8):
                    speed = min(speed + 5, tank.health * 10)
                elif key in (pygame.K_5, pygame.K_KP5):
                    speed = max(speed - 5, 0)
                elif key == pygame.K_TAB:
                    weapon = self.next_weapon(tank, weapon)
                elif key in (pygame.K_RETURN, pygame.K_SPACE):
                    tank.xv, tank.yv = velocity_from_aim(theta, speed)
                    tank.weapon = weapon
                    return True
        return False

    def combat_flight(self, shooter):
        weapon = self.weapons[shooter.weapon]
        wrap = self.wall == c.WALL_WRAP
        xv, yv = round(shooter.xv), round(shooter.yv)
        if xv == 0:
            x, y = shooter.x, shooter.y + c.GUN_LENGTH
        else:
            length = math.hypot(xv, yv)
            x = round(shooter.x + c.GUN_LENGTH * xv / length)
            y = round(shooter.y + c.GUN_LENGTH * yv / length)
        kills = 0
        end = False
        trail = []
        while not end and not self.quit:
            self.draw_scene(missile=(x, y), trail=trail)
            self.pause(c.FLIGHT_FRAME_MS)
            for t in self.tanks:
                if t.dead:
                    continue
                distance = math.hypot(t.x - x, t.y - y)
                if distance <= c.DIRECT_HIT_DIST and y >= t.y - 2:
                    t.dead = True
                    self.explosion(x, y, weapon)
                    self.terrain.carve(x, y, weapon.radius, wrap)
                    self.tank_explosion(t)
                    self.terrain.carve(t.x, t.y, 40, wrap)
                    self.dead_message(t, shooter)
                    end = True
                    kills = -1 if t is shooter else 1
            if x > c.WIDTH:
                if self.wall == c.WALL_NORMAL:
                    end = True
                elif self.wall == c.WALL_WRAP:
                    x = 1
                else:
                    xv = -xv
                    x = c.WIDTH
            elif x < 1:
                if self.wall == c.WALL_NORMAL:
                    end = True
                elif self.wall == c.WALL_WRAP:
                    x = c.WIDTH
                else:
                    xv = -xv
                    x = 1
            if y > c.HEIGHT and self.wall == c.WALL_RUBBER:
                yv = -yv
            self.handle_flight_events()
            if end or self.quit:
                break
            if 1 <= x <= c.WIDTH and y <= self.terrain.height_at(x):
                break
            if self.trace:
                trail.append((x, y))
            yv -= c.GRAVITY
            x += xv
            y += yv
        if not end and not self.quit and 1 <= x <= c.WIDTH and y <= self.terrain.height_at(x):
            self.explosion(x, y, weapon)
            self.pause(200)
            self.terrain.carve(x, y, weapon.radius, wrap)
            self.draw_scene()
        return kills + self.settle_tanks(shooter)

    def settle_tanks(self, shooter):
        kills = 0
        wrap = self.wall == c.WALL_WRAP
        for t in self.tanks:
            if t.dead:
                continue
            ground_y = self.terrain.height_at(t.x) + 1
            if t.y != ground_y:
                t.health -= (t.y - ground_y) // 20
                t.y = ground_y
                for dx in range(-20, 21):
                    nx = t.x + dx
                    if 0 <= nx <= c.WIDTH + 1 and self.terrain.heights[nx] >= t.y:
                        self.terrain.heights[nx] = t.y - 1
                self.draw_scene()
                self.pause(200)
        for t in self.tanks:
            if t.health <= 0 and not t.dead:
                t.dead = True
                kills += -1 if t is shooter else 1
                self.tank_explosion(t)
                self.terrain.carve(t.x, t.y, 40, wrap)
                self.dead_message(t, shooter)
                self.draw_scene()
        return kills

    def explosion(self, x, y, weapon):
        wrap = self.wall == c.WALL_WRAP
        for ring in range(1, weapon.blast + 1):
            radius = ring * 10
            self.draw_explosion_circle(x, y, radius)
            for t in self.tanks:
                if t.dead:
                    continue
                distance = math.hypot(t.x - x, t.y - y)
                if distance <= radius + 20 or (wrap and abs(distance - c.WIDTH) <= radius + 20):
                    t.health -= 1
            self.pause(50)

    def draw_explosion_circle(self, x, y, radius):
        pygame.draw.circle(self.screen, c.MISSILE_COLOR, (x, sy(y)), radius)
        if self.wall == c.WALL_WRAP:
            if x - radius < 1:
                pygame.draw.circle(self.screen, c.MISSILE_COLOR, (x + c.WIDTH, sy(y)), radius)
            elif x + radius > c.WIDTH:
                pygame.draw.circle(self.screen, c.MISSILE_COLOR, (x - c.WIDTH, sy(y)), radius)
        pygame.display.flip()

    def tank_explosion(self, t):
        radius = c.TANK_RADIUS
        for _ in range(10):
            radius += 2
            pygame.draw.circle(self.screen, c.MISSILE_COLOR, (t.x, sy(t.y)), radius)
            pygame.display.flip()
            self.pause(40)
        self.draw_scene()

    def dead_message(self, victim, shooter, timeout_ms=None):
        phrase = self.rng.choice(self.killed_phrases)
        self.draw_centered(f"{victim.name}{phrase}{shooter.name}!")
        if not self.real_time:
            self.draw_scene()
            return
        timeout = c.DEATH_MESSAGE_TIMEOUT_MS if timeout_ms is None else timeout_ms
        deadline = pygame.time.get_ticks() + timeout
        while pygame.time.get_ticks() < deadline:
            event = pygame.event.poll()
            if event.type == pygame.QUIT:
                self.quit = True
                return
            if event.type == pygame.KEYDOWN:
                if event.key == pygame.K_ESCAPE and self.confirm_quit():
                    self.quit = True
                self.draw_scene()
                return
            pygame.time.wait(50)
        self.draw_scene()

    def handle_flight_events(self):
        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                self.quit = True
            elif event.type == pygame.KEYDOWN and event.key == pygame.K_ESCAPE:
                if self.confirm_quit():
                    self.quit = True

    def confirm_quit(self):
        if not self.real_time:
            return False
        self.draw_centered("Do you really want to quit? (y/n)")
        while True:
            event = pygame.event.wait()
            if event.type == pygame.QUIT:
                return True
            if event.type == pygame.KEYDOWN:
                if event.key == pygame.K_y:
                    return True
                if event.key == pygame.K_n:
                    self.draw_scene()
                    return False

    def pause(self, ms):
        if self.real_time:
            pygame.time.wait(ms)

    def draw_centered(self, text):
        self.draw_scene()
        image = self.font.render(text, True, c.TEXT_COLOR)
        rect = image.get_rect(center=(c.WIDTH // 2, sy(400)))
        self.screen.blit(image, rect)
        pygame.display.flip()

    def draw_scene(self, aim=None, missile=None, trail=()):
        self.screen.fill(c.BACKGROUND_COLOR)
        self.terrain.draw(self.screen)
        for t in self.tanks:
            if not t.dead:
                self.draw_tank(t)
        if self.trace:
            for tx, ty in trail:
                pygame.draw.circle(self.screen, c.MISSILE_COLOR, (tx, sy(ty)), 2)
        if missile:
            pygame.draw.circle(self.screen, c.MISSILE_COLOR, (missile[0], sy(missile[1])), 2)
        if aim:
            tank, theta, speed, weapon = aim
            self.draw_aim(tank, theta, speed, weapon)
        round_image = self.small_font.render(round_label(self.rounds_played + 1, self.num_rounds), True, c.TEXT_COLOR)
        self.screen.blit(round_image, (10, 10))
        pygame.display.flip()

    def draw_tank(self, t):
        color = c.TANK_COLORS[t.color_index % len(c.TANK_COLORS)]
        points = []
        for angle in range(0, 181, 10):
            radians = math.radians(angle)
            points.append(
                (
                    t.x + round(c.TANK_RADIUS * math.cos(radians)),
                    sy(t.y + round(c.TANK_RADIUS * math.sin(radians))),
                )
            )
        pygame.draw.polygon(self.screen, color, points)

    def draw_aim(self, tank, theta, speed, weapon):
        color = c.TANK_COLORS[tank.color_index % len(c.TANK_COLORS)]
        end_x = tank.x + round(c.GUN_LENGTH * math.cos(math.radians(theta)))
        end_y = tank.y + round(c.GUN_LENGTH * math.sin(math.radians(theta)))
        pygame.draw.line(
            self.screen, color, (tank.x, sy(tank.y)), (end_x, sy(end_y)), 2
        )
        display = 180 - theta if theta > 90 else theta
        for text, x, y in [
            (f"Angle:{display}", 600, 400),
            (f"Speed:{speed}", 600, 380),
            (f"Weapon:{self.weapons[weapon].name}", 500, 360),
        ]:
            image = self.small_font.render(text, True, c.TEXT_COLOR)
            self.screen.blit(image, (x, sy(y)))
