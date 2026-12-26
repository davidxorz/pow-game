import { test } from 'node:test';
import assert from 'node:assert/strict';

import { menuMove, applyTextKey, digitInRange, roundLabel, roundsRemainingLabel } from '../js/ui.js';

test('menuMove wraps in both directions', () => {
  assert.equal(menuMove(0, -1, 5), 4);
  assert.equal(menuMove(4, 1, 5), 0);
  assert.equal(menuMove(2, 1, 5), 3);
});

test('applyTextKey types, backspaces, and caps length', () => {
  assert.equal(applyTextKey('', 'a', 'a'), 'a');
  assert.equal(applyTextKey('ab', 'Backspace', ''), 'a');
  assert.equal(applyTextKey('abc', 'Enter', ''), 'abc');
  assert.equal(applyTextKey('abcdefghijkl', 'm', 'm'), 'abcdefghijkl');
  assert.equal(applyTextKey('abc', 'Shift', ''), 'abc');
});

test('digitInRange validates single digits', () => {
  assert.equal(digitInRange('3', 1, 6), 3);
  assert.equal(digitInRange('9', 1, 6), null);
  assert.equal(digitInRange('x', 1, 6), null);
  assert.equal(digitInRange('0', 0, 5), 0);
});

test('round labels use the requested formats', () => {
  assert.equal(roundLabel(1, 10), 'round 1 of 10');
  assert.equal(roundsRemainingLabel(9), '9 rounds remaining');
});
