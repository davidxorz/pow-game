import pygame

from pow import constants as c
from pow.ui import rounds_remaining_label


def sort_scores(tanks):
    ordered = list(tanks)
    for x in range(len(ordered) - 1, 0, -1):
        for y in range(x):
            a, b = ordered[y], ordered[y + 1]
            if a.points < b.points or (a.points == b.points and a.wins < b.wins):
                ordered[y], ordered[y + 1] = b, a
    return ordered


def show_scoreboard(game, final):
    ordered = sort_scores(game.tanks)
    game.screen.fill(c.BACKGROUND_COLOR)
    title = game.font.render("FINAL SCORE" if final else "UPDATED SCORE", True, c.TEXT_COLOR)
    game.screen.blit(title, title.get_rect(center=(c.WIDTH // 2, 50)))
    for text, x in [("NAME", 50), ("WINS", 250), ("KILLS", 350), ("POINTS", 450)]:
        image = game.small_font.render(text, True, c.TEXT_COLOR)
        game.screen.blit(image, (x, 100))
    y = 140
    for tank in ordered:
        for text, x in [(tank.name, 50), (str(tank.wins), 250), (str(tank.kills), 350), (str(tank.points), 450)]:
            image = game.small_font.render(text, True, c.TEXT_COLOR)
            game.screen.blit(image, (x, y))
        y += 26
    footer = game.small_font.render("Press any key to continue...", True, c.TEXT_COLOR)
    game.screen.blit(footer, (220, 420))
    pygame.display.flip()
    if not game.real_time:
        return
    while True:
        event = pygame.event.wait()
        if event.type == pygame.QUIT:
            game.quit = True
            return
        if event.type == pygame.KEYDOWN:
            if event.key == pygame.K_ESCAPE and game.confirm_quit():
                game.quit = True
            return


def purchase_phase(game):
    for tank in game.tanks:
        if game.quit:
            return
        if tank.money <= 0:
            continue
        if tank.ai_level == 0:
            human_purchase(game, tank)
        else:
            ai_purchase(game, tank)


def ai_purchase(game, tank):
    if game.rng.randint(6, 7) != 6:
        return
    weapon = len(game.weapons) - 1
    while weapon >= 3:
        cost = game.weapons[weapon].cost
        if tank.money < cost:
            weapon -= 1
        else:
            tank.inventory[weapon] += 1
            tank.money -= cost


def human_purchase(game, tank):
    while not game.quit:
        affordable = [(i, w) for i, w in enumerate(game.weapons) if w.cost <= tank.money]
        choice = shop_menu(game, tank, affordable)
        if choice is None or choice == len(affordable):
            return
        index, weapon = affordable[choice]
        if weapon.cost == 0:
            continue
        tank.money -= weapon.cost
        tank.inventory[index] += 1


def shop_menu(game, tank, affordable):
    index = 0
    rows = len(affordable) + 1
    while not game.quit:
        game.screen.fill(c.BACKGROUND_COLOR)
        name = game.font.render(tank.name, True, c.TEXT_COLOR)
        game.screen.blit(name, name.get_rect(center=(c.WIDTH // 2, 40)))
        cash = game.small_font.render(f"Cash: ${tank.money}", True, c.TEXT_COLOR)
        game.screen.blit(cash, (500, 70))
        remaining = game.small_font.render(rounds_remaining_label(game.num_rounds - game.rounds_played), True, c.TEXT_COLOR)
        game.screen.blit(remaining, (10, 10))
        for text, x in [("WEAPON", 50), ("COST", 350), ("INVENTORY", 450)]:
            image = game.small_font.render(text, True, c.TEXT_COLOR)
            game.screen.blit(image, (x, 100))
        y = 130
        for i, (wi, weapon) in enumerate(affordable):
            if i == index:
                pygame.draw.circle(game.screen, c.MISSILE_COLOR, (35, y + 8), 5)
            for text, x in [(weapon.name, 50), (str(weapon.cost), 350), (str(tank.inventory[wi]), 450)]:
                image = game.small_font.render(text, True, c.TEXT_COLOR)
                game.screen.blit(image, (x, y))
            y += 26
        if index == len(affordable):
            pygame.draw.circle(game.screen, c.MISSILE_COLOR, (35, y + 8), 5)
        image = game.small_font.render("No more purchases", True, c.TEXT_COLOR)
        game.screen.blit(image, (50, y))
        pygame.display.flip()
        event = pygame.event.wait()
        if event.type == pygame.QUIT:
            game.quit = True
            return None
        if event.type != pygame.KEYDOWN:
            continue
        if event.key == pygame.K_UP:
            index = (index - 1) % rows
        elif event.key == pygame.K_DOWN:
            index = (index + 1) % rows
        elif event.key == pygame.K_RETURN:
            return index
        elif event.key == pygame.K_ESCAPE and game.confirm_quit():
            game.quit = True
            return None
    return None
