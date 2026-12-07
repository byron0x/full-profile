import assert from 'node:assert/strict';
import test from 'node:test';
import { profileOf } from '../../../site/data/profiles.js';
import { agoWords, frameMarkup, profileWords, tileMarkup } from '../../../site/profile/words.js';

test('the seven-day threshold uses the activity year across a UTC year boundary', () => {
  const at = '2024-12-31T23:59:59.999Z';
  const boundary = Date.parse('2025-01-07T23:59:59.999Z');
  assert.equal(agoWords(at, boundary - 1), '6 d ago');
  assert.equal(agoWords(at, boundary), '31 Dec 2024');
  assert.equal(agoWords(at, boundary + 1), '31 Dec 2024');
  const leapDay = '2024-02-29T23:59:59.999Z';
  assert.equal(agoWords(leapDay, Date.parse('2024-03-07T23:59:59.999Z')), '29 Feb');
});

test('changing the page clock updates only the relative time, with independent output records', () => {
  const now = Date.parse('2026-12-06T12:00:00.000Z');
  const record = profileOf('mira', now);
  const original = structuredClone(record);
  const first = profileWords(record, { now });
  const later = profileWords(record, { now: now + 7 * 86_400_000 });
  assert.equal(first.feed[0].ago, '1 min ago');
  assert.equal(later.feed[0].ago, '6 Dec');
  first.feed[0].line = 'Updated display text';
  first.agents[0].name = 'Updated agent';
  first.ranks[0].rank = '#1';
  assert.equal(later.feed[0].line, original.feed.items[0].line);
  assert.equal(later.agents[0].name, original.agents.first.name);
  assert.equal(later.ranks[0].rank, '#120');
  assert.deepEqual(record, original);
});

test('a score of zero appears in the tile after an initially empty grade history', () => {
  const now = Date.parse('2026-12-06T12:00:00.000Z');
  const profile = profileOf('otto99', now);
  const score = () => tileMarkup(profile, { now }).match(/<li class="fp-stat" data-key="grade">(.*?)<\/li>/)[1];
  assert.equal(score(), '<strong class="fp-num">—</strong><span class="fp-label">Best grade</span>');
  profile.facts.grades = [0];
  assert.equal(score(), '<strong class="fp-num" data-count="0">0</strong><span class="fp-label">Best grade</span>');
});

test('enabling the page action adds exactly one slot outside the passport', () => {
  const profile = profileOf('mira', Date.parse('2026-12-06T12:00:00.000Z'));
  const slot = '<div class="fp-ask" data-slot="ask"></div>';
  for (const base of ['', 'https://app.joinhans.io']) {
    const without = frameMarkup(profile, { base, ask: false });
    const withAction = frameMarkup(profile, { base, ask: true });
    assert.equal(without.includes(slot), false);
    assert.equal(withAction.split(slot).length, 2);
    assert.equal(withAction.replace(slot, ''), without);
    assert.ok(withAction.includes('</article></div>' + slot + '</div><div class="fp-tile"'));
  }
});
