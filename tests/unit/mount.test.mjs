import test from 'node:test';
import assert from 'node:assert/strict';
import { mountProfile } from '../../site/profile/mount.js';
import { frameMarkup, tileMarkup } from '../../site/profile/words.js';
import { members } from '../../site/data/members.js';
import { profileOf } from '../../site/data/profiles.js';
import { makeStage } from '../public/fake-dom.mjs';

// FP-5's own tests of SPEC.md section 7, through the stand-in page. The stage's clock starts at 0.
const NOW = Date.parse('2026-12-06T12:00:00.000Z');
const BASE = 'https://app.joinhans.io';
const byName = new Map(members.map((m) => [m.name, m]));
const settle = () => new Promise((resolve) => { setImmediate(resolve); });

/** A page with a button per member (row i at 40, 300 + 40 i, 120 by 24); each load waits for the test's answer. */
function page({ view, reduced = false, ask = true, now = () => NOW } = {}) {
  const { document, window, stage } = makeStage({ view });
  stage.reduced = reduced;
  const root = document.createElement('main');
  document.body.appendChild(root);
  const rows = {};
  members.forEach((m, i) => {
    const b = document.createElement('button');
    root.appendChild(b);
    stage.box(b, { left: 40, top: 300 + 40 * i, width: 120, height: 24 });
    rows[m.name] = b;
  });
  const loads = [];
  const p = {
    document, window, stage, rows, loads, env: { document, window },
    dialog: () => stage.all(document.body, 'dialog')[0] ?? null,
    q: (selector) => p.dialog()?.querySelector(selector) ?? null,
  };
  p.options = {
    member: (name) => byName.get(name) ?? null,
    load: (...args) => new Promise((resolve, reject) => { loads.push({ args, resolve, reject }); }),
    ask: ask ? () => document.createElement('button') : null,
    now,
    base: BASE,
  };
  return p;
}
const fp = (el) => ['--fp-x', '--fp-y', '--fp-s'].map((k) => el.style.getPropertyValue(k));

test('N1: ask and base may be missing; base \'\' is allowed', () => {
  const p = page();
  const { ask, base, ...rest } = p.options;
  assert.equal(typeof ask, 'function');
  assert.equal(base, BASE);
  for (const options of [rest, { ...rest, base: '' }, { ...rest, ask: undefined }]) {
    const handle = mountProfile(options, p.env);
    assert.equal(handle.open({ name: 'mira' }), true);
    assert.deepEqual(p.stage.writes.at(-1), frameMarkup(byName.get('mira'), { base: '', ask: false }));
    handle.destroy();
  }
  assert.throws(() => mountProfile({ ...rest, base: null }, p.env), TypeError);
  assert.throws(() => mountProfile({ ...rest, ask: true }, p.env), TypeError);
  assert.throws(() => mountProfile({ ...rest, base: 'https://app.joinhans.io/x' }, p.env), RangeError);
});

test('N3: the request\'s types are checked; a closed profile opens again', () => {
  const p = page();
  const handle = mountProfile(p.options, p.env);
  for (const bad of [[], { name: 'ada', card: 5 }, { name: 'ada', trigger: 'row' }, { name: null }, undefined]) {
    assert.throws(() => handle.open(bad), TypeError, JSON.stringify(bad));
  }
  assert.equal(handle.open({ name: 'ada', trigger: p.rows.ada }), true);
  handle.close();
  p.stage.advance(300);
  assert.equal(p.dialog(), null);
  assert.equal(handle.open({ name: 'zed', trigger: p.rows.zed }), true);
  assert.equal(p.dialog().getAttribute('aria-label'), 'Full profile of @zed');
  assert.deepEqual(p.loads.map((l) => l.args), [['ada'], ['zed']]);
});

test('N5: the trigger\'s box when no card is given', () => {
  const p = page();
  mountProfile(p.options, p.env).open({ name: 'ada', trigger: p.rows.ada });
  assert.equal(p.dialog().getAttribute('data-motion'), 'grow');
  assert.deepEqual(fp(p.q('.fp-passport')), ['-177px', '-32px', '0.3306']);
});

test('N6: a record that fails section 2 at the page\'s clock is a failed answer', async () => {
  const p = page({ now: () => -1 });
  mountProfile(p.options, p.env).open({ name: 'ada' });
  p.loads[0].resolve(profileOf('ada', NOW));
  await settle();
  assert.equal(p.q('.fp-tile').getAttribute('data-state'), 'failed');
});

test('N7: a member\'s text is written as text, never as markup', async () => {
  const p = page();
  const base = profileOf('ada', NOW);
  const record = { ...base, agents: { first: { name: '<b>x</b> & "y"', percent: 60 }, second: null } };
  const items = base.feed.items.map((item, i) => (i === 0 ? { ...item, line: '<i>z</i>' } : item));
  record.feed = { ...base.feed, items };
  mountProfile(p.options, p.env).open({ name: 'ada' });
  p.loads[0].resolve(record);
  await settle();
  assert.equal(p.q('[data-text="agent-0"]').textContent, '<b>x</b> & "y"');
  assert.equal(p.q('[data-text="line-0"]').textContent, '<i>z</i>');
  assert.ok(p.stage.writes.every((w) => !w.includes('<b>x') && !w.includes('<i>z')));
  assert.equal(p.stage.writes[1], tileMarkup(record, { now: NOW }));
});

test('N8: a failure leaves the focus where it is when it is not on the X', async () => {
  const p = page();
  mountProfile(p.options, p.env).open({ name: 'ada' });
  const button = p.q('[data-slot="ask"]').children[0];
  p.stage.focus(button);
  p.loads[0].reject(new Error('down'));
  await settle();
  assert.equal(p.q('.fp-tile').getAttribute('data-state'), 'failed');
  assert.equal(p.document.activeElement, button);
});

test('N9: other keys do nothing; Esc twice closes once', () => {
  const p = page();
  mountProfile(p.options, p.env).open({ name: 'ada', trigger: p.rows.ada });
  const enter = p.stage.key(p.q('.fp-close'), 'Enter');
  assert.equal(enter.defaultPrevented, false);
  assert.equal(p.dialog().getAttribute('data-motion'), 'grow');
  p.stage.advance(100);
  p.stage.escape();
  assert.equal(p.dialog().getAttribute('data-motion'), 'shrink');
  p.stage.advance(150);
  assert.equal(p.stage.escape().defaultPrevented, true, 'the browser never closes it under the motion');
  p.stage.advance(149);
  assert.equal(p.dialog().open, true);
  p.stage.advance(1);
  assert.equal(p.dialog(), null);
});

test('N9: on a phone, or with a trigger of no size, the passport falls', () => {
  const phone = page({ view: { width: 390, height: 800 } });
  mountProfile(phone.options, phone.env).open({ name: 'ada', trigger: phone.rows.ada });
  phone.stage.click(phone.q('.fp-backdrop'));
  assert.equal(phone.dialog().getAttribute('data-motion'), 'fall');
  const flat = page();
  const handle = mountProfile(flat.options, flat.env);
  handle.open({ name: 'ada', trigger: flat.rows.ada });
  flat.stage.box(flat.rows.ada, { left: 40, top: 300, width: 0, height: 24 });
  handle.close();
  assert.equal(flat.dialog().getAttribute('data-motion'), 'fall');
  flat.stage.advance(300);
  assert.equal(flat.document.activeElement, flat.rows.ada, 'the focus still goes back to the trigger');
});

test('N10: the lean stays while the pointer moves inside the passport, and only the passport leans', async () => {
  const p = page();
  mountProfile(p.options, p.env).open({ name: 'ada' });
  p.loads[0].resolve(profileOf('ada', NOW));
  await settle();
  const card = p.q('.fp-passport').querySelector('.ppc');
  const lean = () => [card.style.getPropertyValue('--ppc-tx'), card.style.getPropertyValue('--ppc-ty')];
  p.stage.pointTo(p.q('.fp-tile'));
  p.stage.moveTo(368.25, 64);
  assert.deepEqual(lean(), ['', ''], 'the tile does not lean the card');
  p.stage.pointTo(card);
  p.stage.moveTo(96, 624);
  assert.deepEqual(lean(), ['-1', '1']);
  p.stage.pointTo(card.querySelector('.ppc-portrait'));
  assert.deepEqual(lean(), ['-1', '1'], 'a move inside the passport keeps the lean');
  p.stage.moveTo(277.5, 344);
  assert.deepEqual(lean(), ['0', '0']);
});

test('N12: destroy before any open, and destroy while it closes', () => {
  const p = page();
  const unused = mountProfile(p.options, p.env);
  unused.destroy();
  assert.equal(unused.open({ name: 'ada' }), false);
  assert.deepEqual([p.stage.writes.length, p.stage.listenerCount(), p.stage.timerCount()], [0, 0, 0]);
  const handle = mountProfile(p.options, p.env);
  handle.open({ name: 'ada', trigger: p.rows.ada });
  handle.close();
  handle.destroy();
  assert.equal(p.dialog(), null);
  assert.deepEqual([p.stage.listenerCount(), p.stage.timerCount(), p.stage.frameCount()], [0, 0, 0]);
  assert.equal(p.document.activeElement, p.rows.ada);
  assert.equal(p.document.body.style.getPropertyValue('overflow'), '');
});

test('N5, N12: a mount destroyed inside ask shows, locks, hears and loads nothing, and opens no more', async () => {
  const { document, window, stage } = makeStage();
  document.body.style.setProperty('overflow', 'auto');
  const loads = [];
  let asked = 0;
  const handle = mountProfile({
    member: (name) => byName.get(name),
    ask: () => {
      asked += 1;
      handle.destroy();
      return document.createElement('button');
    },
    load: (name) => {
      loads.push(name);
      return Promise.resolve(profileOf(name));
    },
    now: () => NOW,
  }, { document, window });
  handle.open({ name: 'ada' });
  await settle();
  stage.advance(2000);
  await settle();
  const left = () => ({
    dialogs: stage.all(document.body, 'dialog').length,
    listeners: stage.listenerCount(),
    timers: stage.timerCount(),
    frames: stage.frameCount(),
    overflow: document.body.style.getPropertyValue('overflow'),
    loads: [...loads],
  });
  const none = { dialogs: 0, listeners: 0, timers: 0, frames: 0, overflow: 'auto', loads: [] };
  assert.equal(asked, 1);
  assert.deepEqual(left(), none);
  assert.equal(handle.open({ name: 'mira' }), false, 'a destroyed mount opens nothing');
  handle.close();
  handle.destroy();
  assert.deepEqual(left(), none);
});

test('N2, N3: only an open profile dialog blocks another mount', (t) => {
  const { document, window } = makeStage();
  const add = (tag, classes) => {
    const element = document.createElement(tag);
    element.setAttribute('class', classes);
    document.body.appendChild(element);
    return element;
  };
  add('details', 'fp').setAttribute('open', '');
  add('dialog', 'preferences').showModal();
  const other = add('dialog', 'theme fp');
  // The profile's N2 interface does not include the card's tagName or classList conveniences.
  const read = (element, key) => {
    const value = Reflect.get(element, key, element);
    return typeof value === 'function' ? value.bind(element) : value;
  };
  const body = new Proxy(document.body, { get(target, key) {
    if (key !== 'children') return read(target, key);
    return target.children.map(child => new Proxy(child, { get(element, field) {
      assert.ok(field !== 'tagName' && field !== 'classList', `unexpected element read: ${String(field)}`);
      return read(element, field);
    } }));
  } });
  const page = { body, createElement: name => document.createElement(name),
    get activeElement() { return document.activeElement; } };
  const handle = mountProfile({
    member: (name) => byName.get(name),
    load: (name) => Promise.resolve(profileOf(name, NOW)),
    now: () => NOW,
  }, { document: page, window });
  t.after(() => handle.destroy());
  other.showModal();
  assert.equal(handle.open({ name: 'ada' }), false);
  other.close();
  assert.equal(handle.open({ name: 'ada' }), true);
});

test('N3, N4, N9, N12: two mounts on a page show one profile at a time; the page overflow comes back', async () => {
  const { document, window, stage } = makeStage();
  const options = {
    member: (name) => byName.get(name),
    load: (name) => Promise.resolve(profileOf(name, NOW)),
    now: () => NOW,
  };
  const first = mountProfile(options, { document, window });
  const second = mountProfile(options, { document, window });
  const shown = () => stage.all(document.body, 'dialog').filter((d) => d.open).length;
  const overflow = () => document.body.style.getPropertyValue('overflow');
  document.body.style.setProperty('overflow', 'auto');
  assert.equal(first.open({ name: 'ada' }), true);
  assert.equal(second.open({ name: 'mira' }), false, 'one profile at a time on the page');
  assert.deepEqual([shown(), overflow()], [1, 'hidden']);
  // while the first one closes it still holds the page
  first.close();
  assert.equal(second.open({ name: 'mira' }), false, 'not while the first one is closing');
  stage.advance(2000);
  await settle();
  assert.deepEqual([shown(), overflow()], [0, 'auto']);
  // once it is shut the other mount opens, and gives back the page's own overflow
  assert.equal(second.open({ name: 'mira' }), true);
  assert.deepEqual([shown(), overflow()], [1, 'hidden']);
  assert.equal(first.open({ name: 'ada' }), false);
  first.destroy();
  assert.deepEqual([shown(), overflow()], [1, 'hidden'], 'destroying the other mount leaves this profile as it is');
  second.destroy();
  assert.deepEqual([shown(), overflow()], [0, 'auto']);
});

test('M10, N9: the close measures the resting passport again once the grow is over, not during it', () => {
  const run = (beforeClose) => {
    const env = makeStage({ view: { width: 1440, height: 800 },
      passportBox: { left: 100, top: 100, width: 400, height: 600 } });
    const { document, stage } = env;
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    stage.box(trigger, { left: 80, top: 130, width: 48, height: 24 });
    const handle = mountProfile({ member: (name) => byName.get(name), load: () => new Promise(() => {}),
      now: () => NOW }, env);
    handle.open({ name: 'ada', trigger });
    beforeClose(stage);
    stage.view.width = 800;
    stage.passportBox = { left: 24, top: 64, width: 240, height: 400 };
    handle.close();
    const dialog = document.body.querySelector('dialog');
    const style = dialog.querySelector('.fp-passport').style;
    const moves = ['--fp-x', '--fp-y', '--fp-s'].map((k) => style.getPropertyValue(k));
    const got = [dialog.getAttribute('data-motion'), ...moves];
    handle.destroy();
    return got;
  };
  // the grow is over: the box at rest now is the new one, centre (144, 264), onto the trigger's centre (104, 142)
  assert.deepEqual(run((stage) => stage.advance(1000)), ['shrink', '-40px', '-122px', '0.2']);
  // a close during the grow keeps the open's box, centre (300, 400): the one jump M10 allows
  assert.deepEqual(run((stage) => stage.advance(100)), ['shrink', '-196px', '-258px', '0.12']);
});
