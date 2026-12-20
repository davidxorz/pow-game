import pygame

from pow import constants as c
from pow.data import load_quoted_lines
from pow.draw import sy
from pow.game import Game
from pow.widgets import Menu, prompt_int, prompt_number, show_text_pages, text_input

WALL_NAMES = {c.WALL_NORMAL: "NORMAL", c.WALL_WRAP: "WRAP-AROUND", c.WALL_RUBBER: "RUBBER"}
AI_MENU_NAMES = {1: "Penguinis", 2: "Ms. Kuz", 3: "Asinus"}


class Shell:
    def __init__(self):
        pygame.init()
        pygame.key.set_repeat(250, 60)
        self.screen = pygame.display.set_mode((c.WIDTH, c.HEIGHT))
        pygame.display.set_caption("The Physics of War")
        self.font = pygame.font.Font(None, 28)
        self.small_font = pygame.font.Font(None, 22)
        self.wall = c.WALL_NORMAL
        self.trace = False
        self.running = True

    def run(self):
        while self.running:
            choice = Menu(self, "THE PHYSICS OF WAR", [
                "Declare War", "Mission Briefing", "View Intro", "Options", "Declare Ceasefire"
            ]).show()
            if not self.running or choice is None:
                break
            if choice == 0:
                self.declare_war()
            elif choice == 1:
                self.briefing_menu()
            elif choice == 2:
                self.intro_screen()
            elif choice == 3:
                self.options_menu()
            elif self.confirm_quit():
                self.running = False

    def declare_war(self):
        humans = prompt_number(self, "How many human players? (1-6)", 1, 6)
        if not self.running:
            return
        names = []
        for i in range(humans):
            name = text_input(self, f"Player {i + 1}, enter your name:", default=f"Player {i + 1}")
            if not self.running:
                return
            names.append(name)
        max_comps = 6 - humans
        min_comps = 1 if humans == 1 else 0
        comps = prompt_number(self, f"How many computer players? ({min_comps}-{max_comps})", min_comps, max_comps)
        if not self.running:
            return
        ai_levels = []
        for i in range(comps):
            level = Menu(self, f"Intelligence of computer player #{i + 1}",
                         [AI_MENU_NAMES[1], AI_MENU_NAMES[2], AI_MENU_NAMES[3]]).show()
            if not self.running or level is None:
                return
            ai_levels.append(level + 1)
        choice = Menu(self, "How many rounds?", ["10", "20", "50", "100", "Other (1-100)"]).show()
        if not self.running or choice is None:
            return
        if choice == 4:
            rounds = prompt_int(self, "Enter number of rounds (1-100):", 1, 100)
        else:
            rounds = [10, 20, 50, 100][choice]
        if not self.running:
            return
        game = Game(num_humans=humans, ai_levels=ai_levels, wall=self.wall, trace=self.trace,
                    player_names=names, num_rounds=rounds)
        game.run()

    def briefing_menu(self):
        while self.running:
            choice = Menu(self, "MISSION BRIEFING", ["Controls", "Walls & AI", "Back"]).show()
            if not self.running or choice is None or choice == 2:
                return
            if choice == 0:
                show_text_pages(self, "CONTROLS", load_quoted_lines("instructions.txt"))
            else:
                show_text_pages(self, "WALLS & AI", load_quoted_lines("wallsandai.txt"))

    def options_menu(self):
        index = 0
        while self.running:
            self.draw_background()
            title = self.font.render("OPTIONS", True, c.TEXT_COLOR)
            self.screen.blit(title, title.get_rect(center=(c.WIDTH // 2, 60)))
            rows = [
                f"Trace missile path: {'ON' if self.trace else 'OFF'}",
                f"Walls: {WALL_NAMES[self.wall]}",
                "Back",
            ]
            y = 140
            for i, row in enumerate(rows):
                image = self.font.render(row, True, c.TEXT_COLOR)
                if i == index:
                    pygame.draw.circle(self.screen, c.MISSILE_COLOR, (90, y + 10), 5)
                self.screen.blit(image, (110, y))
                y += 40
            hint = self.small_font.render(
                "UP/DOWN: select, LEFT/RIGHT or ENTER: change, ESC: back", True, c.TEXT_COLOR
            )
            self.screen.blit(hint, (60, 400))
            pygame.display.flip()
            event = pygame.event.wait()
            if event.type == pygame.QUIT:
                self.running = False
                return
            if event.type != pygame.KEYDOWN:
                continue
            if event.key == pygame.K_ESCAPE:
                return
            if event.key == pygame.K_UP:
                index = (index - 1) % 3
            elif event.key == pygame.K_DOWN:
                index = (index + 1) % 3
            elif event.key in (pygame.K_RETURN, pygame.K_LEFT, pygame.K_RIGHT):
                if index == 2:
                    return
                if index == 0:
                    self.trace = not self.trace
                else:
                    self.wall = self.wall % 3 + 1

    def intro_screen(self):
        clock = pygame.time.Clock()
        y = 460
        while y > 360 and self.running:
            self.draw_background()
            image = self.font.render("THE PHYSICS OF WAR", True, c.TEXT_COLOR)
            self.screen.blit(image, image.get_rect(center=(c.WIDTH // 2, sy(y))))
            pygame.display.flip()
            clock.tick(30)
            y -= 4
            for event in pygame.event.get():
                if event.type == pygame.QUIT:
                    self.running = False
        self.draw_background()
        for text, y_pos in [
            ("THE PHYSICS OF WAR", 360),
            ("Version 1.4 - by David Zhang (2002)", 320),
            ("Python + pygame port", 290),
            ("Press any key", 200),
        ]:
            image = self.font.render(text, True, c.TEXT_COLOR)
            self.screen.blit(image, image.get_rect(center=(c.WIDTH // 2, sy(y_pos))))
        pygame.display.flip()
        while self.running:
            event = pygame.event.wait()
            if event.type == pygame.QUIT or event.type == pygame.KEYDOWN:
                return

    def draw_background(self):
        self.screen.fill(c.BACKGROUND_COLOR)

    def confirm_quit(self):
        self.draw_background()
        image = self.font.render("Do you really want to quit? (y/n)", True, c.TEXT_COLOR)
        self.screen.blit(image, image.get_rect(center=(c.WIDTH // 2, 200)))
        pygame.display.flip()
        while True:
            event = pygame.event.wait()
            if event.type == pygame.QUIT:
                return True
            if event.type == pygame.KEYDOWN:
                if event.key == pygame.K_y:
                    return True
                if event.key == pygame.K_n:
                    return False
