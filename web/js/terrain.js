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
