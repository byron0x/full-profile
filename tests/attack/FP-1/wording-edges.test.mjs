import assert from 'node:assert/strict';
import test from 'node:test';
import { profileOf } from '../../../site/data/profiles.js';
import { profileWords, tileMarkup } from '../../../site/profile/words.js';

const now = Date.parse('2026-12-07T00:00:00.000Z');

test('missing boards keep their own medal positions in every combination', () => {
  const profile = profileOf('otto99', now);
  const boards = [
    { key: 'factory', label: 'Factory', rank: 3, shown: '#3', size: 'l', percent: 2, top3: true },
    { key: 'society', label: 'Society', rank: 9_999, shown: '#9,999', size: 'm', percent: 46, top3: false },
    { key: 'hub', label: 'Hub', rank: 99_999, shown: '#99,999', size: 's', percent: 100, top3: false },
  ];
  for (let mask = 0; mask < 8; mask++) {
    const medals = boards.map(({ key, label, rank, shown, size, percent, top3 }, index) => {
      const present = Boolean(mask & (1 << index));
      profile.ranks[key] = present ? { rank, percent } : null;
      const state = present ? `data-size="${size}" data-top3="${top3}"` : 'data-none="true"';
      const top = present ? `<span class="fp-medal-top">Top ${percent}%</span>` : '';
      return `<li class="fp-medal" data-board="${key}" ${state}><span class="fp-medal-ring">`
        + `<strong>${present ? shown : '—'}</strong></span><span class="fp-medal-label">${label}</span>${top}</li>`;
    });
    const tile = tileMarkup(profile, { now });
    assert.equal(tile.match(/<ul class="fp-medals">.*?<\/ul>/)?.[0],
      `<ul class="fp-medals">${medals.join('')}</ul>`);
  }
});

test('agent fills step at five percent and tied agents keep their assigned places', () => {
  const profile = profileOf('otto99', now);
  const percentages = [[100, 0, 20, 0], [96, 4, 19, 0], [95, 5, 19, 1], [50, 50, 10, 10]];
  for (const [first, second, firstFill, secondFill] of percentages) {
    profile.agents = { first: { name: 'North', percent: first }, second: { name: 'South', percent: second } };
    assert.deepEqual(profileWords(profile, { now }).agents, [
      { place: 'first', name: 'North', percent: `${first}%`, fill: firstFill },
      { place: 'second', name: 'South', percent: `${second}%`, fill: secondFill },
    ]);
    const expected = '<ol class="fp-agent-list"><li class="fp-agent" data-place="first">'
      + `<span class="fp-agent-name" data-text="agent-0"></span><span class="fp-agent-pct">${first}%</span>`
      + `<span class="fp-bar"><span class="fp-bar-fill" data-fill="${firstFill}"></span></span></li>`
      + '<li class="fp-agent" data-place="second"><span class="fp-agent-label">Runner-up</span>'
      + `<span class="fp-agent-name" data-text="agent-1"></span><span class="fp-agent-pct">${second}%</span>`
      + `<span class="fp-bar"><span class="fp-bar-fill" data-fill="${secondFill}"></span></span></li></ol>`;
    assert.ok(tileMarkup(profile, { now }).includes(expected));
  }
});

test('a full feed preserves same-instant ID order, double-digit slots and a grouped remainder', () => {
  const profile = profileOf('otto99', now);
  const at = '2026-11-30T00:00:00.000Z';
  const ids = Array.from({ length: 20 }, (_, index) => `work:${index}`).sort();
  const items = ids.map((id, i) => ({
    id, at, area: i % 2 === 0 ? 'Factory' : 'Earn', line: `Contribution ${id.slice(5)}`,
  }));
  profile.feed = { items, more: 1_000_001 };
  const words = profileWords(profile, { now });
  assert.deepEqual(words.feed, items.map(item => ({ ...item, ago: '30 Nov' })));
  const rows = items.map(({ area }, i) => `<li class="fp-event" data-area="${area === 'Factory' ? 'factory' : 'earn'}">`
    + `<span class="fp-area">${area}</span><p class="fp-line" data-text="line-${i}"></p>`
    + `<time class="fp-ago" datetime="${at}">30 Nov</time></li>`);
  const feed = `<ol class="fp-events">${rows.join('')}<li class="fp-more">+1,000,001</li></ol>`;
  assert.ok(tileMarkup(profile, { now }).endsWith(`${feed}</section>`));
});
