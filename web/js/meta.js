export function sortScores(tanks) {
  const ordered = [...tanks];
  for (let x = ordered.length - 1; x > 0; x--) {
    for (let y = 0; y < x; y++) {
      const a = ordered[y];
      const b = ordered[y + 1];
      if (a.points < b.points || (a.points === b.points && a.wins < b.wins)) {
        ordered[y] = b;
        ordered[y + 1] = a;
      }
    }
  }
  return ordered;
}

export function applyWinnerBonus(tank) {
  tank.wins += 1;
  tank.points += 10;
  tank.money += 10;
}

export function applyRoundScoring(tanks, roundKills) {
  tanks.forEach((t, i) => {
    t.kills += roundKills[i];
    t.points += roundKills[i] * 5;
    t.money += roundKills[i] * 5;
  });
}

export function aiPurchase(weapons, tank, rng) {
  const roll = Math.floor(rng() * 2) + 6;
  if (roll !== 6) return;
  let weapon = weapons.length - 1;
  while (weapon >= 3) {
    const cost = weapons[weapon].cost;
    if (tank.money < cost) {
      weapon -= 1;
    } else {
      tank.inventory[weapon] += 1;
      tank.money -= cost;
    }
  }
}
