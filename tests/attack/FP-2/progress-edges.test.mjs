import assert from 'node:assert/strict';
import test from 'node:test';
import { badgeWall, wallMarkup } from '../../../site/profile/badges.js';

function withProgress(have, need) {
  return {
    badges: [{ id: 'builder', tier: 1 }],
    earned: [{ id: 'builder', tier: 1, next: { have, need } }],
    ahead: [{ id: 'on-a-roll', have, need }],
  };
}

test('all nineteen internal five-percent boundaries change at the exact count for both kinds of progress', () => {
  const step = 450359962737049;
  const need = step * 20;
  for (let band = 1; band <= 19; band++) {
    const threshold = band * step;
    for (const [have, fill] of [[threshold - 1, band - 1], [threshold, band], [threshold + 1, band]]) {
      const wall = badgeWall(withProgress(have, need));
      for (const id of ['builder', 'on-a-roll']) {
        const progress = wall.find(entry => entry.id === id).progress;
        assert.deepEqual([progress.have, progress.need, progress.fill], [have, need, fill], id + ' at ' + have);
      }
    }
  }
});

test('the wall uses the supplied next goal at each earned builder, bug hunter and streak tier', () => {
  const awards = [
    ['builder', 'Builder', [10, 50, 100]], ['bug-hunter', 'Bug hunter', [5, 25, 100]],
    ['on-a-roll', 'On a roll', [7, 30, 100]],
  ];
  for (const [id, name, thresholds] of awards) {
    for (const [index, need] of thresholds.entries()) {
      for (const have of [index === 0 ? 0 : thresholds[index - 1], need - 1]) {
        const next = { have, need };
        const badge = { id, tier: index };
        const input = index === 0 ? { badges: [], earned: [], ahead: [{ id, ...next }] }
          : { badges: [badge], earned: [{ ...badge, next }], ahead: [] };
        const row = badgeWall(input).find(entry => entry.id === id);
        assert.deepEqual([row.earned, row.tier, row.label], [index > 0, index, name + ['', ' I', ' II'][index]]);
        assert.deepEqual(row.progress, { have, need, fill: Math.floor(have * 20 / need), words: have + ' of ' + need });
      }
    }
    const badge = { id, tier: 3 };
    const terminal = { badges: [badge], earned: [{ ...badge, next: null }], ahead: [] };
    const row = badgeWall(terminal)[0];
    assert.deepEqual([row.label, row.progress], [name + ' III', null]);
    assert.ok(!wallMarkup(terminal).includes('class="fp-progress"'));
  }
});

test('rendered progress text preserves comma groups and the same fill step as the wall record', () => {
  const cases = [
    [999, 1001, 19, '999 of 1,001'],
    [1000, 20000, 1, '1,000 of 20,000'],
    [999999, 20000000, 0, '999,999 of 20,000,000'],
    [1000000, 20000000, 1, '1,000,000 of 20,000,000'],
    [9007199254740990, 9007199254740991, 19, '9,007,199,254,740,990 of 9,007,199,254,740,991'],
  ];
  for (const [have, need, fill, words] of cases) {
    const input = withProgress(have, need);
    const items = wallMarkup(input).split('</li>');
    for (const id of ['builder', 'on-a-roll']) {
      assert.deepEqual(badgeWall(input).find(row => row.id === id).progress, { have, need, fill, words });
      const item = items.find(markup => markup.includes(`data-id="${id}"`));
      assert.ok(item.includes(`class="fp-bar-fill" data-fill="${fill}"`));
      assert.ok(item.includes(`<span class="fp-progress-words">${words}</span>`));
    }
  }
});
