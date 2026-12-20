import os

os.environ.setdefault("SDL_VIDEODRIVER", "dummy")
os.environ.setdefault("SDL_AUDIODRIVER", "dummy")

import unittest

import pygame

from pow import constants as c
from pow.shell import Shell
from pow.widgets import Menu, prompt_number, text_input, wrap_text


def key_event(key, unicode=""):
    return pygame.event.Event(pygame.KEYDOWN, key=key, unicode=unicode)


class ShellTestCase(unittest.TestCase):
    def setUp(self):
        pygame.event.clear()
        self.shell = Shell()

    def tearDown(self):
        pygame.event.clear()


class MenuTests(ShellTestCase):
    def test_navigation_and_select(self):
        menu = Menu(self.shell, "Title", ["One", "Two", "Three"])
        pygame.event.post(key_event(pygame.K_DOWN))
        pygame.event.post(key_event(pygame.K_DOWN))
        pygame.event.post(key_event(pygame.K_RETURN))
        self.assertEqual(menu.show(), 2)

    def test_wrap_around(self):
        menu = Menu(self.shell, "Title", ["One", "Two"])
        pygame.event.post(key_event(pygame.K_UP))
        pygame.event.post(key_event(pygame.K_RETURN))
        self.assertEqual(menu.show(), 1)


class TextInputTests(ShellTestCase):
    def test_typed_name(self):
        for char in "David":
            pygame.event.post(key_event(pygame.K_UNKNOWN, unicode=char))
        pygame.event.post(key_event(pygame.K_RETURN))
        self.assertEqual(text_input(self.shell, "Name:"), "David")

    def test_backspace_and_default(self):
        pygame.event.post(key_event(pygame.K_a, unicode="a"))
        pygame.event.post(key_event(pygame.K_BACKSPACE))
        pygame.event.post(key_event(pygame.K_RETURN))
        self.assertEqual(text_input(self.shell, "Name:", default="Player 1"), "Player 1")


class PromptNumberTests(ShellTestCase):
    def test_valid_digit(self):
        pygame.event.post(key_event(pygame.K_3))
        self.assertEqual(prompt_number(self.shell, "How many?", 1, 6), 3)

    def test_invalid_then_valid(self):
        pygame.event.post(key_event(pygame.K_9))
        pygame.event.post(key_event(pygame.K_2))
        self.assertEqual(prompt_number(self.shell, "How many?", 1, 6), 2)


class OptionsTests(ShellTestCase):
    def test_toggle_trace_and_wall(self):
        pygame.event.post(key_event(pygame.K_RETURN))
        pygame.event.post(key_event(pygame.K_DOWN))
        pygame.event.post(key_event(pygame.K_RIGHT))
        pygame.event.post(key_event(pygame.K_ESCAPE))
        self.shell.options_menu()
        self.assertTrue(self.shell.trace)
        self.assertNotEqual(self.shell.wall, c.WALL_NORMAL)


class WrapTests(ShellTestCase):
    def test_wrap_respects_width(self):
        lines = wrap_text(self.shell.small_font, "word " * 50, 200)
        self.assertGreater(len(lines), 1)
        for line in lines:
            self.assertLessEqual(self.shell.small_font.size(line)[0], 200)


class KeyRepeatTests(ShellTestCase):
    def test_key_repeat_enabled(self):
        self.assertEqual(pygame.key.get_repeat(), (250, 60))


if __name__ == "__main__":
    unittest.main()
