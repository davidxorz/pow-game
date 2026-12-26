export function menuMove(index, delta, count) {
  return (index + delta + count) % count;
}

export function applyTextKey(text, key, unicode) {
  if (key === 'Backspace') return text.slice(0, -1);
  if (unicode && unicode.length === 1 && unicode >= ' ' && text.length < 12) {
    return text + unicode;
  }
  return text;
}

export function digitInRange(key, low, high) {
  if (!/^[0-9]$/.test(key)) return null;
  const value = Number(key);
  return value >= low && value <= high ? value : null;
}

export function roundLabel(current, total) {
  return `round ${current} of ${total}`;
}

export function roundsRemainingLabel(remaining) {
  return `${remaining} rounds remaining`;
}
