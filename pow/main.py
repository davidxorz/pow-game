import pygame

from pow.constants import FPS, HEIGHT, WIDTH


def main():
    pygame.init()
    pygame.display.set_mode((WIDTH, HEIGHT))
    pygame.display.set_caption("The Physics of War")
    clock = pygame.time.Clock()
    running = True
    while running:
        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                running = False
        clock.tick(FPS)
    pygame.quit()


if __name__ == "__main__":
    main()
