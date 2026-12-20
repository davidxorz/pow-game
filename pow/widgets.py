import pygame

from pow import constants as c


def wrap_text(font, text, max_width):
    lines = []
    current = ""
    for word in text.split(" "):
        candidate = f"{current} {word}".strip()
        if font.size(candidate)[0] <= max_width:
            current = candidate
        else:
            if current:
                lines.append(current)
            current = word
    lines.append(current)
    return lines


class Menu:
    def __init__(self, shell, title, items):
        self.shell = shell
        self.title = title
        self.items = items
        self.index = 0

    def show(self):
        while self.shell.running:
            self.draw()
            event = pygame.event.wait()
            if event.type == pygame.QUIT:
                self.shell.running = False
                return None
            if event.type != pygame.KEYDOWN:
                continue
            if event.key == pygame.K_UP:
                self.index = (self.index - 1) % len(self.items)
            elif event.key == pygame.K_DOWN:
                self.index = (self.index + 1) % len(self.items)
            elif event.key == pygame.K_RETURN:
                return self.index
            elif event.key == pygame.K_ESCAPE and self.shell.confirm_quit():
                self.shell.running = False
                return None
        return None

    def draw(self):
        self.shell.draw_background()
        title = self.shell.font.render(self.title, True, c.TEXT_COLOR)
        self.shell.screen.blit(title, title.get_rect(center=(c.WIDTH // 2, 60)))
        y = 140
        for i, item in enumerate(self.items):
            image = self.shell.font.render(item, True, c.TEXT_COLOR)
            if i == self.index:
                pygame.draw.circle(self.shell.screen, c.MISSILE_COLOR, (90, y + 10), 5)
            self.shell.screen.blit(image, (110, y))
            y += 40
        pygame.display.flip()


def text_input(shell, prompt, default="", max_length=12):
    text = ""
    while shell.running:
        shell.draw_background()
        label = shell.font.render(prompt, True, c.TEXT_COLOR)
        shell.screen.blit(label, (60, 180))
        entry = shell.font.render(text + "_", True, c.TEXT_COLOR)
        shell.screen.blit(entry, (60, 230))
        pygame.display.flip()
        event = pygame.event.wait()
        if event.type == pygame.QUIT:
            shell.running = False
            return default
        if event.type != pygame.KEYDOWN:
            continue
        if event.key == pygame.K_RETURN:
            return text if text else default
        if event.key == pygame.K_BACKSPACE:
            text = text[:-1]
        elif event.key == pygame.K_ESCAPE:
            if shell.confirm_quit():
                shell.running = False
                return default
        elif event.unicode and event.unicode.isprintable() and len(text) < max_length:
            text += event.unicode
    return default


def prompt_number(shell, prompt, low, high):
    while shell.running:
        shell.draw_background()
        label = shell.font.render(prompt, True, c.TEXT_COLOR)
        shell.screen.blit(label, (60, 180))
        pygame.display.flip()
        event = pygame.event.wait()
        if event.type == pygame.QUIT:
            shell.running = False
            return low
        if event.type != pygame.KEYDOWN:
            continue
        if event.key == pygame.K_ESCAPE:
            if shell.confirm_quit():
                shell.running = False
                return low
            continue
        if pygame.K_0 <= event.key <= pygame.K_9:
            value = event.key - pygame.K_0
        elif pygame.K_KP0 <= event.key <= pygame.K_KP9:
            value = event.key - pygame.K_KP0
        else:
            continue
        if low <= value <= high:
            return value
    return low


def prompt_int(shell, prompt, low, high):
    text = ""
    while shell.running:
        shell.draw_background()
        label = shell.font.render(prompt, True, c.TEXT_COLOR)
        shell.screen.blit(label, (60, 180))
        entry = shell.font.render(text + "_", True, c.TEXT_COLOR)
        shell.screen.blit(entry, (60, 230))
        pygame.display.flip()
        event = pygame.event.wait()
        if event.type == pygame.QUIT:
            shell.running = False
            return low
        if event.type != pygame.KEYDOWN:
            continue
        if event.key == pygame.K_RETURN:
            value = int(text) if text else 0
            if low <= value <= high:
                return value
        elif event.key == pygame.K_BACKSPACE:
            text = text[:-1]
        elif event.key == pygame.K_ESCAPE:
            if shell.confirm_quit():
                shell.running = False
                return low
        elif event.unicode and event.unicode.isdigit() and len(text) < 3:
            text += event.unicode
    return low


def show_text_pages(shell, title, lines):
    wrapped = []
    for line in lines:
        wrapped.extend(wrap_text(shell.small_font, line, 640))
    per_page = 16
    pages = [wrapped[i:i + per_page] for i in range(0, len(wrapped), per_page)] or [[]]
    page = 0
    while shell.running:
        shell.draw_background()
        heading = shell.font.render(title, True, c.TEXT_COLOR)
        shell.screen.blit(heading, (30, 20))
        y = 60
        for line in pages[page]:
            image = shell.small_font.render(line, True, c.TEXT_COLOR)
            shell.screen.blit(image, (30, y))
            y += 22
        footer = shell.small_font.render(
            f"Page {page + 1}/{len(pages)} - ENTER: next, ESC: back", True, c.TEXT_COLOR
        )
        shell.screen.blit(footer, (30, 420))
        pygame.display.flip()
        event = pygame.event.wait()
        if event.type == pygame.QUIT:
            shell.running = False
            return
        if event.type != pygame.KEYDOWN:
            continue
        if event.key in (pygame.K_RETURN, pygame.K_SPACE):
            page += 1
            if page >= len(pages):
                return
        elif event.key == pygame.K_ESCAPE:
            return
