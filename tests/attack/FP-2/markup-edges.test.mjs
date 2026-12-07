import assert from 'node:assert/strict';
import test from 'node:test';
import { wallMarkup } from '../../../site/profile/badges.js';

test('E3–E6: a final-tier badge and a progressing badge keep their own markup in card order', () => {
  const markup = wallMarkup({
    badges: [{ id: 'hub-voice', tier: 3 }, { id: 'on-a-roll', tier: 2 }],
    earned: [
      { id: 'on-a-roll', tier: 2, next: { have: 62, need: 100 } },
      { id: 'hub-voice', tier: 3, next: null },
    ],
    ahead: [],
  });

  const finalTier = '<li class="fp-badge" data-id="hub-voice" data-earned="true" data-tier="3">'
    + '<span class="fp-badge-pic"><img src="art/badges/hub-voice.svg" alt=""></span>'
    + '<strong class="fp-badge-name">Hub voice III</strong></li>';
  const progressing = '<li class="fp-badge" data-id="on-a-roll" data-earned="true" data-tier="2">'
    + '<span class="fp-badge-pic"><img src="art/badges/on-a-roll.svg" alt=""></span>'
    + '<strong class="fp-badge-name">On a roll II</strong>'
    + '<span class="fp-progress"><span class="fp-bar"><span class="fp-bar-fill" data-fill="12"></span></span>'
    + '<span class="fp-progress-words">62 of 100</span></span></li>';
  const firstUnearned = '<li class="fp-badge" data-id="first-task" data-earned="false" data-tier="0">'
    + '<span class="fp-badge-pic"><img src="art/badges/first-task.svg" alt=""></span>'
    + '<strong class="fp-badge-name">First task</strong>'
    + '<span class="fp-badge-line">Had a first task accepted</span></li>';

  const expected = finalTier + progressing + firstUnearned;
  assert.equal(markup.slice(0, expected.length), expected);
});
