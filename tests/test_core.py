import os

os.environ.setdefault("SDL_VIDEODRIVER", "dummy")
os.environ.setdefault("SDL_AUDIODRIVER", "dummy")

import random
import unittest

import pygame

from pow.data import load_killed_phrases, load_weapons
from pow.game import Game, should_end_round, velocity_from_aim
from pow.terrain import Terrain
from pow.tank import Tank
from pow.ui import round_label, rounds_remaining_label


class DataTests(unittest.TestCase):
    def test_weapons(self):
        weapons = load_weapons()
        self.assertEqual(len(weapons), 6)
        self.assertEqual(weapons[0].name, "RPG-7")
        self.assertEqual(weapons[0].radius, 10)
        self.assertEqual(weapons[-1].name, "Hydrogen Bomb")
        self.assertEqual(weapons[-1].radius, 160)
        self.assertEqual(weapons[-1].cost, 45)

    def test_killed_phrases(self):
        self.assertEqual(len(load_killed_phrases()), 13)


class TerrainTests(unittest.TestCase):
    def test_generate(self):
        terrain = Terrain()
        terrain.generate(random.Random(42))
        for x in range(1, 701):
            self.assertGreaterEqual(terrain.heights[x], 1)
            self.assertLessEqual(terrain.heights[x], 300)
        for block in range(1, 7):
            previous = terrain.heights[block * 100]
            current = terrain.heights[block * 100 + 1]
            self.assertLessEqual(abs(current - previous), 150)

    def test_carve_reduces_and_floors(self):
        terrain = Terrain()
        terrain.heights = [100] * 702
        terrain.carve(350, 100, 50)
        self.assertEqual(terrain.heights[350], 50)
        terrain.carve(350, 1, 50)
        self.assertGreaterEqual(min(terrain.heights), 1)

    def test_carve_wrap(self):
        terrain = Terrain()
        terrain.heights = [100] * 702
        terrain.carve(1, 100, 50)
        self.assertEqual(terrain.heights[700], 100)
        terrain.carve(1, 100, 50, wrap=True)
        self.assertLess(terrain.heights[700], 100)


class GameTests(unittest.TestCase):
    def make_game(self):
        return Game(num_humans=2, ai_levels=(), real_time=False, rng=random.Random(7))

    def test_setup(self):
        game = self.make_game()
        game.setup()
        self.assertEqual(len(game.tanks), 2)
        for tank in game.tanks:
            self.assertEqual(tank.y, game.terrain.height_at(tank.x) + 1)
            self.assertEqual(tank.health, 5)

    def test_explosion_damages_tank(self):
        game = self.make_game()
        game.setup()
        target = game.tanks[1]
        game.explosion(target.x, target.y, game.weapons[-1])
        self.assertLess(target.health, 5)

    def test_combat_flight_lands_and_carves(self):
        game = self.make_game()
        game.setup()
        shooter, other = game.tanks
        shooter.x, shooter.y = 100, game.terrain.height_at(100) + 1
        other.x, other.y = 600, game.terrain.height_at(600) + 1
        shooter.xv, shooter.yv = 5, 30
        before = list(game.terrain.heights)
        kills = game.combat_flight(shooter)
        self.assertNotEqual(before, game.terrain.heights)
        self.assertEqual(kills, 0)
        self.assertFalse(other.dead)

    def test_direct_hit_kills(self):
        game = self.make_game()
        game.setup()
        game.terrain.heights = [100] * 702
        shooter, other = game.tanks
        shooter.x, shooter.y = 100, 101
        other.x, other.y = 160, 101
        shooter.xv, shooter.yv = 10, 0
        kills = game.combat_flight(shooter)
        self.assertTrue(other.dead)
        self.assertEqual(kills, 1)

    def test_falling_damage_and_death(self):
        game = self.make_game()
        game.setup()
        game.terrain.heights = [100] * 702
        shooter, other = game.tanks
        shooter.x, shooter.y = 100, 101
        other.x, other.y = 400, 200
        kills = game.settle_tanks(shooter)
        self.assertEqual(other.y, 101)
        self.assertEqual(other.health, 1)
        self.assertFalse(other.dead)
        self.assertEqual(kills, 0)
        other.y = 200
        other.health = 1
        kills = game.settle_tanks(shooter)
        self.assertTrue(other.dead)
        self.assertEqual(kills, 1)


class GameplayTweakTests(unittest.TestCase):
    def make_game(self):
        return Game(num_humans=2, ai_levels=(), real_time=False, rng=random.Random(7))

    def test_aim_restored_exactly_from_float_velocities(self):
        game = self.make_game()
        tank = Tank(x=100, y=101)
        for theta in (15, 30, 45, 60, 75, 120, 135):
            for speed in (10, 15, 20, 33):
                tank.xv, tank.yv = velocity_from_aim(theta, speed)
                restored_theta, restored_speed = game.initial_aim(tank)
                self.assertEqual(restored_theta, theta)
                self.assertEqual(restored_speed, speed)

    def test_should_end_round(self):
        self.assertTrue(should_end_round(1, 10, 100))
        self.assertFalse(should_end_round(2, 99, 100))
        self.assertTrue(should_end_round(2, 100, 100))

    def test_round_labels(self):
        self.assertEqual(round_label(1, 10), "round 1 of 10")
        self.assertEqual(rounds_remaining_label(9), "9 rounds remaining")

    def test_combat_flight_with_float_velocities(self):
        game = self.make_game()
        game.setup()
        shooter, other = game.tanks
        shooter.x, shooter.y = 100, game.terrain.height_at(100) + 1
        other.x, other.y = 600, game.terrain.height_at(600) + 1
        shooter.xv, shooter.yv = velocity_from_aim(45, 20)
        kills = game.combat_flight(shooter)
        self.assertIsInstance(kills, int)

    def test_dead_message_times_out(self):
        game = self.make_game()
        game.setup()
        game.real_time = True
        pygame.event.clear()
        start = pygame.time.get_ticks()
        game.dead_message(game.tanks[0], game.tanks[1], timeout_ms=100)
        self.assertLess(pygame.time.get_ticks() - start, 2000)
        self.assertFalse(game.quit)

    def test_dead_message_key_dismisses(self):
        game = self.make_game()
        game.setup()
        game.real_time = True
        pygame.event.clear()
        pygame.event.post(pygame.event.Event(pygame.KEYDOWN, key=pygame.K_SPACE))
        start = pygame.time.get_ticks()
        game.dead_message(game.tanks[0], game.tanks[1], timeout_ms=5000)
        self.assertLess(pygame.time.get_ticks() - start, 1000)


if __name__ == "__main__":
    unittest.main()
