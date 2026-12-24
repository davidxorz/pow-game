export function generateTerrain(rng = Math.random) {
  const heights = new Array(702).fill(0);
  let blockHeight = 0;
  for (let block = 0; block < 7; block++) {
    if (block === 0) {
      blockHeight = randInt(1, 300, rng);
    } else if (blockHeight >= 150) {
      blockHeight = randInt(blockHeight - 150, 300, rng);
    } else {
      blockHeight = randInt(1, blockHeight + 150, rng);
    }
    for (let x = block * 100 + 1; x <= (block + 1) * 100; x++) {
      heights[x] = blockHeight;
    }
  }
  return heights;
}

function randInt(low, high, rng) {
  return Math.floor(rng() * (high - low + 1)) + low;
}

export function carveTerrain(heights, cx, cy, radius, wrap = false) {
  for (let dx = -radius; dx <= radius; dx++) {
    const x = cx + dx;
    const half = Math.round(Math.sqrt(radius ** 2 - dx ** 2));
    const high = Math.round(cy + half);
    const low = Math.round(cy - half);
    if (x >= 1 && x <= 700) {
      removeOne(heights, high, low, x);
    } else if (wrap) {
      removeOne(heights, high, low, x < 1 ? x + 700 : x - 700);
    }
  }
}

function removeOne(heights, high, low, x) {
  let h = heights[x];
  if (low <= h && h <= high) {
    h = low;
  } else if (h > high) {
    h -= high - low;
  }
  heights[x] = Math.max(h, 1);
}
