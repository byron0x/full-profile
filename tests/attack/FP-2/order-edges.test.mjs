import assert from 'node:assert/strict';
import test from 'node:test';
import { badgeWall, wallMarkup } from '../../../site/profile/badges.js';

const catalog = [
  ['first-task', 0], ['first-bug', 0], ['top-marks', 3], ['builder', 2], ['bug-hunter', 1], ['all-rounder', 0],
  ['guardian', 1], ['on-a-roll', 2], ['pioneer', 0], ['factory-top-3', 1], ['society-top-3', 2], ['hub-voice', 1],
];

function rejects(input, type) {
  for (const render of [badgeWall, wallMarkup]) assert.throws(() => render(input), type);
}

test('E1: both renderers check the types of all thirteen entries before applying the twelve-entry limit', () => {
  const badges = catalog.map(([id, tier]) => ({ id, tier }));
  const earned = badges.map((badge) => ({ ...badge, next: null }));
  const ahead = catalog.map(([id]) => ({ id, have: 0, need: 1 }));
  for (const [field, input, extra, fix] of [
    ['badges', { badges: [...badges], earned, ahead: [] }, { id: 'builder', tier: '2' }, { tier: 2 }],
    ['earned', { badges, earned: [...earned], ahead: [] }, { id: 'builder', tier: 2, next: 0 }, { next: null }],
    ['ahead', { badges: [], earned: [], ahead: [...ahead] }, { id: 'builder', have: '0', need: 1 }, { have: 0 }],
  ]) {
    assert.equal(badgeWall(input).length, 12, field);
    input[field].push(extra);
    rejects(input, TypeError);
    Object.assign(extra, fix);
    rejects(input, RangeError);
  }
});

test('E1, E3: matching all ids and all tiers separately does not match a tier assigned to a different badge', () => {
  const input = {
    badges: [{ id: 'builder', tier: 2 }, { id: 'guardian', tier: 1 }],
    earned: [{ id: 'guardian', tier: 2, next: null }, { id: 'builder', tier: 1, next: null }],
    ahead: [],
  };
  rejects(input, RangeError);
  input.earned[0].tier = 1;
  input.earned[1].tier = 2;
  assert.deepEqual(badgeWall(input).slice(0, 2).map((b) => b.label), ['Builder II', 'Guardian I']);
});

test('E3, E4: changing the card order moves progress with the badge while the unearned rows keep catalog order', () => {
  const earned = [
    { id: 'builder', tier: 2, next: { have: 64, need: 100 } },
    { id: 'guardian', tier: 1, next: { have: 1, need: 4 } },
    { id: 'first-task', tier: 0, next: null },
  ];
  const ahead = [{ id: 'hub-voice', have: 2, need: 3 }, { id: 'first-bug', have: 0, need: 1 }];
  const rest = ['first-bug', 'top-marks', 'bug-hunter', 'all-rounder', 'on-a-roll', 'pioneer', 'factory-top-3',
    'society-top-3', 'hub-voice'];
  for (const order of [[2, 0, 1], [1, 2, 0], [0, 1, 2]]) {
    const badges = order.map((i) => ({ id: earned[i].id, tier: earned[i].tier }));
    const input = { badges, earned, ahead };
    const wall = badgeWall(input);
    const ids = [...badges.map((b) => b.id), ...rest];
    assert.deepEqual(wall.map((b) => b.id), ids);
    assert.deepEqual([...wallMarkup(input).matchAll(/data-id="([^"]+)"/g)].map((m) => m[1]), ids);
    assert.deepEqual(wall.slice(0, 3).map((b) => b.progress?.words ?? null),
      order.map((i) => ['64 of 100', '1 of 4', null][i]));
    assert.equal(wall[3].progress.words, '0 of 1');
    assert.equal(wall[11].progress.words, '2 of 3');
  }
});

test('E1, E5: earned and upcoming goals agree on the count limit and reject a fractional amount', () => {
  const last = Number.MAX_SAFE_INTEGER;
  const earnedGoal = (next) => ({
    badges: [{ id: 'builder', tier: 1 }], earned: [{ id: 'builder', tier: 1, next }], ahead: [],
  });
  const aheadGoal = (goal) => ({ badges: [], earned: [], ahead: [{ id: 'builder', ...goal }] });
  for (const make of [earnedGoal, aheadGoal]) {
    const near = make({ have: last - 1, need: last });
    const row = badgeWall(near).find((b) => b.id === 'builder');
    assert.deepEqual(row.progress, { have: last - 1, need: last, fill: 19,
      words: '9,007,199,254,740,990 of 9,007,199,254,740,991' });
    rejects(make({ have: last, need: last }), RangeError);
    rejects(make({ have: last, need: last + 1 }), RangeError);
    rejects(make({ have: 0.5, need: 2 }), RangeError);
    rejects(make({ have: '1', need: 2 }), TypeError);
  }
});
