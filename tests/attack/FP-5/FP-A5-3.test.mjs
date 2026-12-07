import assert from 'node:assert/strict';
import test from 'node:test';
import { members } from '../../../site/data/members.js';
import { mountProfile } from '../../../site/profile/mount.js';
import { makeStage } from '../../public/fake-dom.mjs';

test('M10: after a desktop resize the closing passport still lands on the trigger', (t) => {
  const env = makeStage({ view: { width: 1440, height: 800 },
    passportBox: { left: 100, top: 100, width: 400, height: 600 } });
  const { document, stage } = env;
  const trigger = document.createElement('button');
  document.body.appendChild(trigger);
  stage.box(trigger, { left: 80, top: 130, width: 48, height: 24 });
  const handle = mountProfile({ member: () => members[0], load: () => new Promise(() => {}), now: () => 0 }, env);
  t.after(() => handle.destroy());
  handle.open({ name: members[0].name, trigger });
  stage.advance(1000);
  stage.view.width = 800;
  stage.passportBox = { left: 24, top: 64, width: 240, height: 400 };
  handle.close();
  const dialog = document.body.querySelector('dialog');
  assert.equal(dialog.getAttribute('data-motion'), 'shrink');
  const style = dialog.querySelector('.fp-passport').style;
  // New passport center (144, 264) must land on trigger center (104, 142) at one fifth of its width.
  assert.deepEqual(['--fp-x', '--fp-y', '--fp-s'].map(k => style.getPropertyValue(k)), ['-40px', '-122px', '0.2']);
});
