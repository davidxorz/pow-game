import os

os.environ.setdefault("SDL_VIDEODRIVER", "dummy")
os.environ.setdefault("SDL_AUDIODRIVER", "dummy")

import random
import unittest

from pow.ai import asinus_turn, ms_kuz_turn, penguin_turn
from pow.game import Game


def make_game(ai_levels, seed=7):
    return Game(num_humans=1, ai_levels=ai_levels, real_time=False, rng=random.Random(seed))


def place(game, human_x, ai_x):
    game.terrain.heights = [100] * 702
    human, ai = game.tanks
    human.x, human.y = human_x, 101
    ai.x, ai.y = ai_x, 101


class AISetupTests(unittest.TestCase):
    def test_ai_tanks_created(self):
        game = make_game([1, 2, 3])
        game.setup()
        self.assertEqual(len(game.tanks), 4)
        human = game.tanks[0]
        self.assertEqual(human.ai_level, 0)
        self.assertEqual(human.name, "Player 1")
        ai = game.tanks[1:]
        self.assertEqual([t.ai_level for t in ai], [1, 2, 3])
        self.assertEqual([t.name for t in ai], ["Penguinis1", "Ms. Kuz2", "Asinus3"])


class PenguinTests(unittest.TestCase):
    def test_shoots_toward_target_right(self):
        game = make_game([1])
        game.setup()
        place(game, 600, 100)
        penguin = game.tanks[1]
        penguin_turn(game, penguin)
        self.assertGreater(penguin.xv, 0)
        self.assertGreater(penguin.yv, 0)

    def test_shoots_toward_target_left(self):
        game = make_game([1])
        game.setup()
        place(game, 100, 600)
        penguin = game.tanks[1]
        penguin_turn(game, penguin)
        self.assertLess(penguin.xv, 0)
        self.assertGreater(penguin.yv, 0)

    def test_speed_capped_and_weapon_valid(self):
        game = make_game([1])
        game.setup()
        place(game, 650, 50)
        penguin = game.tanks[1]
        penguin_turn(game, penguin)
        self.assertLessEqual((penguin.xv**2 + penguin.yv**2) ** 0.5, penguin.health * 10 + 1.5)
        self.assertEqual(penguin.weapon, 0)


class MsKuzTests(unittest.TestCase):
    def test_shoots_toward_majority_side(self):
        game = make_game([2])
        game.setup()
        place(game, 600, 100)
        kuz = game.tanks[1]
        ms_kuz_turn(game, kuz)
        self.assertGreater(kuz.xv, 0)
        self.assertGreater(kuz.yv, 0)

    def test_speed_within_limits(self):
        game = make_game([2])
        game.setup()
        place(game, 600, 100)
        kuz = game.tanks[1]
        ms_kuz_turn(game, kuz)
        self.assertLessEqual((kuz.xv**2 + kuz.yv**2) ** 0.5, 50)


class AsinusTests(unittest.TestCase):
    def test_random_shot_toward_target(self):
        game = make_game([3])
        game.setup()
        place(game, 600, 100)
        asinus = game.tanks[1]
        asinus_turn(game, asinus)
        self.assertGreater(asinus.xv, 0)
        self.assertGreaterEqual(asinus.yv, 0)
        self.assertLessEqual((asinus.xv**2 + asinus.yv**2) ** 0.5, 31)


class AITurnTests(unittest.TestCase):
    def test_ai_take_turn_completes_flight(self):
        game = make_game([1])
        game.setup()
        ai = game.tanks[1]
        game.ai_take_turn(ai)
        self.assertFalse(game.quit)


if __name__ == "__main__":
    unittest.main()
