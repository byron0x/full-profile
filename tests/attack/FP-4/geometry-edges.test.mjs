import assert from 'node:assert/strict';
import test from 'node:test';
import { countAt, flip, layoutFor } from '../../../site/profile/flip.js';

const box = (left, top, width, height) => ({ left, top, width, height });

test('G3: shared offsets leave fractional centers unchanged in both directions', () => {
  for (const offset of [0, 1048576, -(2 ** 36)]) {
    const from = box(offset - 320.25, offset + 204.5, 31.5, 21);
    const to = box(offset + 320, offset - 44.5, 32, 20);
    assert.deepEqual(flip(from, to), { x: -640, y: 250, s: 0.9844 });
    assert.deepEqual(flip(to, from), { x: 641, y: -249, s: 1.0159 });
  }
});

test('G3: scale rounds at a fourth-decimal tie and stays bounded across very different positive widths', () => {
  for (const [fromWidth, toWidth, expected] of [
    [1, 1024, 0.01], [41, 4096, 0.01], [42, 4096, 0.0103],
    [33, 32, 1.0313], [65535, 16384, 3.9999], [65537, 16384, 4],
    [1e-200, 1e200, 0.01], [1e200, 1e-200, 4],
  ]) {
    const from = box(-fromWidth / 2, -4, fromWidth, 8);
    const to = box(-toWidth / 2, -6, toWidth, 12);
    assert.deepEqual(flip(from, to), { x: 0, y: 0, s: expected }, `${fromWidth} / ${toWidth}`);
  }
});

test('G5: eighth-duration frames round a large count correctly on exact half counts', () => {
  const target = 2 ** 48 + 256;
  // At the eighths of the duration the cubic has denominator 512.
  const numerators = [0, 169, 296, 387, 448, 485, 504, 511, 512];
  for (const [frame, numerator] of numerators.entries()) {
    const expected = Number((BigInt(target) * BigInt(numerator) + 256n) / 512n);
    assert.equal(countAt(target, frame * 112.5), expected, `frame ${frame}`);
  }
  assert.equal(countAt(target, -0.125), 0);
  assert.equal(countAt(target, 900.125), target);
});

test('G6: the two representable neighbors of 720 select opposite layouts without rounding', () => {
  const step = 2 ** -43;
  assert.equal(layoutFor(720 - step), 'sheet');
  assert.equal(layoutFor(720), 'split');
  assert.equal(layoutFor(720 + step), 'split');
  assert.equal(layoutFor(Number.MIN_VALUE), 'sheet');
  assert.equal(layoutFor(Number.MAX_VALUE), 'split');
});
