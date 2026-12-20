import random

import pygame

from pow import constants as c
from pow.draw import sy


class Terrain:
    def __init__(self, width=c.TERRAIN_COLUMNS):
        self.width = width
        self.heights = [0] * (width + 2)

    def generate(self, rng=random):
        block_height = 0
        for block in range(c.BLOCK_COUNT):
            if block == 0:
                block_height = rng.randint(1, 300)
            elif block_height >= 150:
                block_height = rng.randint(block_height - 150, 300)
            else:
                block_height = rng.randint(1, block_height + 150)
            for x in range(block * c.BLOCK_WIDTH + 1, (block + 1) * c.BLOCK_WIDTH + 1):
                self.heights[x] = block_height
        self.heights[0] = 0
        self.heights[self.width + 1] = 0

    def height_at(self, x):
        return self.heights[x]

    def carve(self, cx, cy, radius, wrap=False):
        for dx in range(-radius, radius + 1):
            x = cx + dx
            half = round((radius**2 - dx**2) ** 0.5)
            high = round(cy + half)
            low = round(cy - half)
            if 1 <= x <= self.width:
                self._remove_one(high, low, x)
            elif wrap:
                self._remove_one(high, low, x + self.width if x < 1 else x - self.width)

    def _remove_one(self, high, low, x):
        height = self.heights[x]
        if low <= height <= high:
            height = low
        elif height > high:
            height -= high - low
        self.heights[x] = max(height, 1)

    def draw(self, screen):
        for x in range(1, self.width + 1):
            pygame.draw.line(
                screen, c.GROUND_COLOR, (x - 1, sy(0)), (x - 1, sy(self.heights[x]))
            )
