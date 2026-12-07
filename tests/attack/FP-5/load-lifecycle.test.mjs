import test from 'node:test';
import assert from 'node:assert/strict';
import { members } from '../../../site/data/members.js';
import { profileOf } from '../../../site/data/profiles.js';
import { mountProfile } from '../../../site/profile/mount.js';
import { tileMarkup } from '../../../site/profile/words.js';
import { makeStage } from '../../public/fake-dom.mjs';

const NOW = Date.parse('2026-12-06T12:00:00Z');
const settle = () => new Promise((resolve) => setImmediate(resolve));

function setup(env = makeStage(), now = () => NOW) {
  const loads = [];
  const handle = mountProfile({
    member: (name) => members.find((record) => record.name === name),
    load: (...args) => new Promise((resolve, reject) => { loads.push({ args, resolve, reject }); }),
    now,
  }, env);
  const find = (selector) => env.document.body.querySelector(selector);
  return { ...env, handle, loads, find };
}

test('an obsolete retry rejects after the same member reopens and finishes a newer request', async () => {
  const p = setup();
  p.stage.reduced = true;
  assert.equal(p.handle.open({ name: 'ada' }), true);
  p.loads[0].resolve(profileOf('mira', NOW));
  await settle();
  assert.equal(p.find('.fp-tile').getAttribute('data-state'), 'failed');
  const retry = p.find('.fp-retry');
  assert.equal(p.document.activeElement, retry);
  p.stage.click(retry);
  p.stage.click(retry);
  assert.equal(p.find('.fp-tile').getAttribute('aria-busy'), 'true');
  assert.equal(p.document.activeElement, p.find('.fp-close'));
  assert.equal(p.loads.length, 2);
  p.handle.close();
  p.stage.advance(0);
  assert.equal(p.handle.open({ name: 'ada' }), true);
  p.loads[2].resolve(profileOf('ada', NOW));
  await settle();
  const writes = p.stage.writes.length;
  const texts = p.stage.texts.length;
  p.loads[1].reject(new Error('old request failed'));
  await settle();
  assert.equal(p.find('.fp-tile').getAttribute('data-state'), 'ready');
  assert.equal(p.find('.fp-tile').hasAttribute('aria-busy'), false);
  assert.equal(p.document.activeElement, p.find('.fp-close'));
  assert.deepEqual([p.stage.writes.length, p.stage.texts.length], [writes, texts]);
  assert.deepEqual(p.loads.map(({ args }) => args), [['ada'], ['ada'], ['ada']]);
  p.handle.destroy();
});

test('a wrong-member record arriving in the last millisecond of closing cannot focus Try again', async () => {
  const p = setup();
  assert.equal(p.handle.open({ name: 'mira' }), true);
  p.handle.close();
  p.stage.advance(299);
  const tile = p.find('.fp-tile');
  const writes = p.stage.writes.length;
  p.loads[0].resolve(profileOf('ada', NOW));
  await settle();
  assert.equal(tile.getAttribute('data-state'), 'loading');
  assert.equal(p.document.activeElement, p.find('.fp-close'));
  assert.equal(p.stage.writes.length, writes);
  assert.equal(p.handle.open({ name: 'ada' }), false);
  p.stage.advance(1);
  assert.equal(p.find('dialog'), null);
  assert.equal(p.handle.open({ name: 'ada' }), true);
  p.loads[1].resolve(profileOf('ada', NOW));
  await settle();
  assert.equal(p.find('.fp-tile').getAttribute('data-state'), 'ready');
  p.handle.destroy();
});

test('destroy suppresses an already-resolved load before its callback runs on a remounted page', async () => {
  const env = makeStage();
  env.stage.reduced = true;
  let clockReads = 0;
  const first = setup(env, () => { clockReads += 1; return NOW; });
  first.handle.open({ name: 'mira' });
  first.loads[0].resolve(profileOf('mira', NOW));
  first.handle.destroy();
  const readsAtDestroy = clockReads;
  const second = setup(env);
  assert.equal(second.handle.open({ name: 'mira' }), true);
  const writes = env.stage.writes.length;
  await settle();
  assert.equal(clockReads, readsAtDestroy);
  assert.equal(env.stage.writes.length, writes);
  assert.equal(second.find('.fp-tile').getAttribute('data-state'), 'loading');
  assert.equal(first.handle.open({ name: 'ada' }), false);
  first.handle.destroy();
  second.loads[0].resolve(profileOf('mira', NOW));
  await settle();
  assert.equal(second.find('.fp-tile').getAttribute('data-state'), 'ready');
  second.handle.destroy();
  assert.equal(second.find('dialog'), null);
  assert.deepEqual([env.stage.timerCount(), env.stage.frameCount(), env.stage.listenerCount()], [0, 0, 0]);
});

test('a deferred load paints feed times using the delivery time', async () => {
  const env = makeStage();
  env.stage.reduced = true;
  let clock = NOW;
  const p = setup(env, () => clock);
  const record = profileOf('ada', NOW);
  p.handle.open({ name: 'ada' });
  clock += 4 * 24 * 60 * 60 * 1000;
  const expected = tileMarkup(record, { now: clock });
  assert.notEqual(expected, tileMarkup(record, { now: NOW }));
  p.loads[0].resolve(record);
  await settle();
  assert.equal(p.find('.fp-tile').getAttribute('data-state'), 'ready');
  assert.ok(p.stage.writes.includes(expected));
  p.handle.destroy();
});
