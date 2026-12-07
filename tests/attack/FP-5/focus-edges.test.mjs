import test from 'node:test';
import assert from 'node:assert/strict';
import { members } from '../../../site/data/members.js';
import { mountProfile } from '../../../site/profile/mount.js';
import { makeStage } from '../../public/fake-dom.mjs';

function page() {
  const { document, window, stage } = makeStage();
  const row = () => {
    const button = document.createElement('button');
    button.setAttribute('data-passport', 'ada');
    document.body.appendChild(button);
    stage.box(button, { left: 40, top: 300, width: 120, height: 24 });
    return button;
  };
  const original = row();
  const prior = document.createElement('button');
  document.body.appendChild(prior);
  prior.focus();
  const handle = mountProfile({
    member: (name) => members.find((member) => member.name === name),
    load: () => new Promise(() => {}),
    now: () => Date.parse('2026-12-06T12:00:00Z'),
  }, { document, window });
  const find = (selector) => document.body.querySelector(selector);
  assert.equal(handle.open({ name: 'ada', trigger: original }), true);
  return { document, stage, handle, find, row, original, prior };
}

test('N9: reinserting the original row during a fall restores focus to its button', () => {
  const p = page();
  const closeButton = p.find('.fp-close');
  p.original.remove();
  const replacement = p.row();
  p.handle.close();
  assert.equal(p.find('dialog').getAttribute('data-motion'), 'fall');
  p.stage.advance(299);
  p.document.body.appendChild(p.original);
  assert.equal(p.document.activeElement, closeButton);
  assert.equal(p.stage.inert(replacement), true);
  p.stage.advance(1);
  assert.equal(p.find('dialog'), null);
  assert.equal(p.document.activeElement, p.original);
});

test('N9: replacing the trigger during shrink leaves both its replacement and the prior focus untouched', () => {
  const p = page();
  p.handle.close();
  assert.equal(p.find('dialog').getAttribute('data-motion'), 'shrink');
  p.stage.advance(299);
  p.original.remove();
  const replacement = p.row();
  p.stage.advance(1);
  assert.equal(p.document.activeElement, p.document.body);
  assert.equal(p.stage.inert(replacement), false);
  assert.equal(p.handle.open({ name: 'ada', trigger: replacement }), true);
  p.handle.destroy();
  assert.equal(p.document.activeElement, replacement);
});

test('N9, N11: dismissing during grow uses the moved trigger and one original closing deadline', () => {
  const p = page();
  p.stage.passportMoving = { left: 400, top: 210, width: 330, height: 450 };
  p.stage.advance(50);
  p.stage.box(p.original, { left: 200, top: 110, width: 80, height: 20 });
  assert.equal(p.stage.escape().defaultPrevented, true);
  const passport = p.find('.fp-passport');
  assert.equal(p.find('dialog').getAttribute('data-motion'), 'shrink');
  const motion = ['--fp-x', '--fp-y', '--fp-s'].map((key) => passport.style.getPropertyValue(key));
  assert.deepEqual(motion, ['-37px', '-224px', '0.2204']);
  p.stage.advance(100);
  assert.equal(p.stage.cancel().defaultPrevented, true);
  p.stage.advance(199);
  p.handle.close();
  assert.equal(p.stage.timerCount(), 1);
  assert.equal(p.document.activeElement, p.find('.fp-close'));
  p.stage.advance(1);
  assert.equal(p.find('dialog'), null);
  assert.equal(p.document.activeElement, p.original);
  assert.equal(p.stage.timerCount(), 0);
});

test('N9, N11: keys on a retired dialog cannot dismiss the next profile or remove page listeners', () => {
  const p = page();
  let hostKeys = 0;
  p.prior.addEventListener('keydown', () => { hostKeys += 1; });
  const retiredClose = p.find('.fp-close');
  p.handle.close();
  p.stage.advance(300);
  assert.equal(p.stage.listenerCount(), 1);
  p.prior.focus();
  assert.equal(p.handle.open({ name: 'mira' }), true);
  assert.equal(p.stage.key(retiredClose, 'Escape').defaultPrevented, false);
  p.stage.advance(500);
  assert.equal(p.find('dialog').getAttribute('aria-label'), 'Full profile of @mira');
  assert.equal(p.document.activeElement, p.find('.fp-close'));
  p.handle.destroy();
  assert.equal(p.document.activeElement, p.prior);
  assert.equal(p.stage.listenerCount(), 1);
  p.stage.key(p.prior, 'Enter');
  assert.equal(hostKeys, 1);
});
