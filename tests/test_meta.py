import os

os.environ.setdefault("SDL_VIDEODRIVER", "dummy")
os.environ.setdefault("SDL_AUDIODRIVER", "dummy")

import random
import unittest

import pygame

from pow.game import Game
from pow.meta import ai_purchase, purchase_phase, sort_scores
from pow.tank import Tank


def make_game(**kwargs):
    kwargs.setdefault("real_time", False)
    kwargs.setdefault("rng", random.Random(7))
    return Game(**kwargs)


def key_event(key):
    return pygame.event.Event(pygame.KEYDOWN, key=key, unicode="")


class FixedRng:
    def __init__(self, value):
        self.value = value

    def randint(self, a, b):
        return self.value


class ScoringTests(unittest.TestCase):
    def test_sort_scores_by_points_then_wins(self):
        tanks = [
            Tank(x=0, y=0, name="A", points=10, wins=0),
            Tank(x=0, y=0, name="B", points=30, wins=1),
            Tank(x=0, y=0, name="C", points=30, wins=2),
        ]
        ordered = sort_scores(tanks)
        self.assertEqual([t.name for t in ordered], ["C", "B", "A"])

    def test_kill_scoring(self):
        game = make_game(num_humans=2, ai_levels=())
        game.setup()
        shooter, other = game.tanks
        game.round_kills = [2, -1]
        game.finish_round()
        self.assertEqual(shooter.kills, 2)
        self.assertEqual(shooter.points, 10)
        self.assertEqual(shooter.money, 10)
        self.assertEqual(other.kills, -1)
        self.assertEqual(other.points, -5)
        self.assertEqual(other.money, -5)

    def test_winner_bonus_and_next_order(self):
        game = make_game(num_humans=2, ai_levels=())
        game.setup()
        shooter, other = game.tanks
        other.dead = True
        game.finish_round()
        self.assertEqual(shooter.wins, 1)
        self.assertEqual(shooter.points, 10)
        self.assertEqual(shooter.money, 10)
        self.assertEqual(game.order, [1, 0])


class AIPurchaseTests(unittest.TestCase):
    def test_ai_buys_most_powerful_affordable(self):
        game = make_game(num_humans=0, ai_levels=[1])
        game.setup()
        ai = game.tanks[0]
        ai.money = 50
        game.rng = FixedRng(6)
        ai_purchase(game, ai)
        self.assertEqual(ai.inventory[5], 1)
        self.assertEqual(ai.money, 5)

    def test_ai_saves_when_not_buying(self):
        game = make_game(num_humans=0, ai_levels=[1])
        game.setup()
        ai = game.tanks[0]
        ai.money = 50
        game.rng = FixedRng(7)
        ai_purchase(game, ai)
        self.assertEqual(ai.money, 50)
        self.assertEqual(ai.inventory[5], 0)


class HumanPurchaseTests(unittest.TestCase):
    def setUp(self):
        pygame.event.clear()

    def tearDown(self):
        pygame.event.clear()

    def test_buy_weapon_then_done(self):
        game = make_game(num_humans=1, ai_levels=())
        game.setup()
        human = game.tanks[0]
        human.money = 10
        for key in [pygame.K_DOWN, pygame.K_DOWN, pygame.K_RETURN, pygame.K_UP, pygame.K_RETURN]:
            pygame.event.post(key_event(key))
        purchase_phase(game)
        self.assertEqual(human.inventory[2], 1)
        self.assertEqual(human.money, 5)

    def test_basic_weapon_is_noop(self):
        game = make_game(num_humans=1, ai_levels=())
        game.setup()
        human = game.tanks[0]
        human.money = 10
        for key in [pygame.K_RETURN, pygame.K_UP, pygame.K_RETURN]:
            pygame.event.post(key_event(key))
        purchase_phase(game)
        self.assertEqual(human.money, 10)
        self.assertEqual(human.inventory[0], 32767)

    def test_no_money_no_shop(self):
        game = make_game(num_humans=1, ai_levels=())
        game.setup()
        human = game.tanks[0]
        human.money = 0
        purchase_phase(game)
        self.assertEqual(human.money, 0)


class MatchTests(unittest.TestCase):
    def test_multi_round_ai_match(self):
        game = make_game(num_humans=0, ai_levels=[1, 2], num_rounds=2)
        game.run()
        self.assertEqual(game.rounds_played, 2)
        self.assertEqual(sum(t.wins for t in game.tanks), 2)

    def test_single_round_by_default(self):
        game = make_game(num_humans=0, ai_levels=[1])
        game.run()
        self.assertEqual(game.rounds_played, 1)


if __name__ == "__main__":
    unittest.main()
