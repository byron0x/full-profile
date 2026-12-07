import assert from 'node:assert/strict';
import test from 'node:test';
import { members } from '../../../site/data/members.js';
import { profileOf } from '../../../site/data/profiles.js';
import { mountProfile } from '../../../site/profile/mount.js';
import { makeStage } from '../../public/fake-dom.mjs';

test('N4, N9, N12: destroying the earlier controller preserves the page scroll state', () => {
  const { document, window, stage } = makeStage();
  const now = Date.UTC(2026, 11, 6, 12);
  const options = {
    member: (name) => members.find((member) => member.name === name),
    load: (name) => Promise.resolve(profileOf(name, now)),
    now: () => now,
  };
  const first = mountProfile(options, { document, window });
  const second = mountProfile(options, { document, window });
  const snapshot = () => ({
    dialogs: stage.all(document.body, 'dialog').filter((dialog) => dialog.open).length,
    overflow: document.body.style.getPropertyValue('overflow'),
  });

  document.body.style.setProperty('overflow', 'auto');
  assert.equal(first.open({ name: 'ada' }), true);
  assert.deepEqual(snapshot(), { dialogs: 1, overflow: 'hidden' });
  const secondOpened = second.open({ name: 'mira' });
  first.destroy();
  const afterFirst = snapshot();
  second.destroy();

  assert.deepEqual(
    [afterFirst, snapshot()],
    [secondOpened ? { dialogs: 1, overflow: 'hidden' } : { dialogs: 0, overflow: 'auto' },
      { dialogs: 0, overflow: 'auto' }],
    'the last open dialog owns the lock until the page becomes scrollable again',
  );
});
