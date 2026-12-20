import os

os.environ.setdefault("SDL_VIDEODRIVER", "dummy")
os.environ.setdefault("SDL_AUDIODRIVER", "dummy")

import random
import unittest

from pow.data import load_killed_phrases, load_weapons
from pow.game import Game
from pow.terrain import Terrain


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


if __name__ == "__main__":
    unittest.main()
