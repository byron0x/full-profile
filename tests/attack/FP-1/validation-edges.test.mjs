import assert from 'node:assert/strict';
import test from 'node:test';
import { profileOf } from '../../../site/data/profiles.js';
import { profileWords, tileMarkup } from '../../../site/profile/words.js';

const at = '2026-12-06T12:00:00.000Z';
const options = Object.freeze({ now: Date.parse(at) });
const member = () => profileOf('mira', options.now);

test('a full feed preserves tied-time order and the largest safe remainder count', () => {
  const items = Object.freeze(Array.from({ length: 20 }, (_, index) => Object.freeze({
    id: 'event-' + String(index).padStart(2, '0'), at, area: index % 2 === 0 ? 'Earn' : 'Factory', line: 'Update',
  })));
  const record = Object.freeze({ ...member(), feed: Object.freeze({ items, more: Number.MAX_SAFE_INTEGER }) });
  const words = profileWords(record, options);
  assert.equal(words.more, Number.MAX_SAFE_INTEGER);
  assert.deepEqual(words.feed.map(item => item.id), items.map(item => item.id));
  assert.equal(words.feed[19].ago, 'just now');
  assert.notEqual(words.feed[19], items[19]);
  assert.ok(tileMarkup(record, options).endsWith('<li class="fp-more">+9,007,199,254,740,991</li></ol></section>'));
  for (const feed of [
    { items: items.slice(1), more: 1 },
    { items, more: Number.MAX_SAFE_INTEGER + 1 },
    { items: [...items.slice(0, 18), items[19], items[18]], more: 0 },
  ]) {
    for (const render of [profileWords, tileMarkup]) {
      assert.throws(() => render({ ...record, feed }, options), RangeError);
    }
  }
});

test('the type of an excess grade is checked before length and before the rendering clock', () => {
  const base = member();
  const grades = Array(10_000).fill(0);
  grades[9999] = 100;
  const withGrades = list => ({ ...base, facts: { ...base.facts, grades: list } });
  const last = profileWords(withGrades(Object.freeze(grades)), options).numbers.at(-1);
  assert.deepEqual(last, { key: 'grade', label: 'Best grade', value: 100, shown: '100' });
  for (const render of [profileWords, tileMarkup]) {
    assert.throws(() => render(withGrades([...grades, 0]), null), RangeError);
    assert.throws(() => render(withGrades([...grades, '100']), options), TypeError);
  }
});

test('rank format and displayed percentile follow the supplied board independently', () => {
  const record = member();
  record.ranks = Object.freeze({
    hub: Object.freeze({ rank: 10_000, percent: 1 }), society: null,
    factory: Object.freeze({ rank: 3, percent: 100 }),
  });
  const expected = [
    { board: 'factory', label: 'Factory', rank: '#3', size: 'l', top: 'Top 100%', top3: true },
    { board: 'society', label: 'Society', rank: null, size: null, top: null, top3: false },
    { board: 'hub', label: 'Hub', rank: '#10,000', size: 's', top: 'Top 1%', top3: false },
  ];
  assert.deepEqual(profileWords(record, options).ranks, expected);
  const html = tileMarkup(record, options);
  assert.ok(html.includes('data-board="factory" data-size="l" data-top3="true"'));
  assert.ok(html.includes('data-board="society" data-none="true"'));
  assert.ok(html.includes('data-board="hub" data-size="s" data-top3="false"'));
});
