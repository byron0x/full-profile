import assert from 'node:assert/strict';
import test from 'node:test';
import { members } from '../../../site/data/members.js';
import { mountProfile } from '../../../site/profile/mount.js';
import { makeStage } from '../../public/fake-dom.mjs';

test('destroying the mount inside the ask callback leaves no dialog, listener or subsequent load', async () => {
  const env = makeStage();
  const { document, stage } = env;
  const member = members.find(({ name }) => name === 'ada');
  const loads = [];
  let askCalls = 0;
  const handle = mountProfile({
    member: () => member,
    ask: () => {
      askCalls += 1;
      handle.destroy();
      return null;
    },
    load: (name) => {
      loads.push(name);
      return Promise.resolve(null);
    },
    now: () => 0,
  }, env);
  handle.open({ name: 'ada' });
  await new Promise((resolve) => setImmediate(resolve));
  handle.destroy();
  assert.equal(askCalls, 1);
  assert.deepEqual({
    dialogs: stage.all(document.body, 'dialog').length,
    listeners: stage.listenerCount(),
    timers: stage.timerCount(),
    frames: stage.frameCount(),
    overflow: document.body.style.getPropertyValue('overflow'),
    loads,
  }, { dialogs: 0, listeners: 0, timers: 0, frames: 0, overflow: '', loads: [] });
});
