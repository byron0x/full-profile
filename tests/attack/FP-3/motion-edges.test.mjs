import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const css = readFileSync(new URL('../../../site/profile/profile.css', import.meta.url), 'utf8');
const stack = [];
const rules = [];
for (const [, content, brace] of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]*)([{}])/g)) {
  if (brace === '{') {
    stack.push(content.trim());
    continue;
  }
  const header = stack.pop();
  if (!header.startsWith('.fp')) continue;
  const selectors = header.split(',').map((s) => s.trim().replace(/\s+/g, ' '));
  const media = stack.join(' ').replace(/\s/g, '');
  const values = new Map();
  for (const [, name, value] of content.matchAll(/([\w-]+)\s*:\s*([^;]+);?/g)) values.set(name, value.trim());
  rules.push({ selectors, media, values });
}

function style(selector, property, reduced = false) {
  const omit = reduced ? '(prefers-reduced-motion:no-preference)' : '(prefers-reduced-motion:reduce)';
  const matches = rules.filter((r) => !r.media.includes(omit) && r.selectors.includes(selector)
    && r.values.has(property));
  return matches.at(-1)?.values.get(property);
}

function timeMs(value) {
  const match = /^(\d*\.?\d+)(ms|s)$/.exec(value);
  assert.ok(match, value);
  return Number(match[1]) * (match[2] === 'ms' ? 1 : 1000);
}

function animation(selector) {
  const value = style(selector, 'animation');
  assert.ok(value, selector);
  const names = value.match(/\bfp-[\w-]+\b/g);
  assert.equal(names?.length, 1, selector);
  const times = value.split(/\s+/).filter((v) => /^\d*\.?\d+m?s$/.test(v)).map(timeMs);
  return { name: names[0], duration: times[0], delay: times[1] ?? 0, value };
}

const ready = '.fp-tile[data-state="ready"]';

test('M1, M2, M10: closing interrupts each wide entrance with a fresh exit and holds its last frame', () => {
  for (const open of ['grow', 'rise']) {
    for (const close of ['shrink', 'fall']) {
      for (const part of ['passport', 'tile', 'ask', 'close', 'backdrop']) {
        const enter = animation(`.fp[data-motion="${open}"] .fp-${part}`);
        const exit = animation(`.fp[data-motion="${close}"] .fp-${part}`);
        assert.notEqual(exit.name, enter.name, part);
        assert.equal(exit.delay, 0, part);
        assert.equal(exit.duration, part === 'tile' ? 220 : 300, part);
        assert.match(exit.value, /\b(forwards|both)\b/, part);
        assert.ok(enter.duration + enter.delay <= 620, part);
        if (enter.delay) assert.match(enter.value, /\b(backwards|both)\b/, part);
      }
    }
  }
});

test('M4, M5: all twelve earned badges pop in wall order while locked badges share only their section entrance', () => {
  const selector = ready + ' .fp-badge[data-earned="true"]';
  const pop = animation(selector);
  assert.equal(pop.duration, 420);
  assert.match(pop.value, /var\(--hv-spring\)/);
  const starts = Array.from({ length: 12 }, (_, i) => {
    const override = style(`${selector}:nth-child(${i + 1})`, 'animation-delay');
    return override ? timeMs(override) : pop.delay;
  });
  assert.deepEqual(starts, [240, 310, 380, 450, 520, 590, 660, 730, 800, 870, 940, 1010]);
  assert.equal(starts[11] + pop.duration, 1430);
  for (const rule of rules.filter((r) => r.values.get('animation')?.split(/\s+/).includes(pop.name))) {
    for (const badge of rule.selectors.filter((s) => s.includes('.fp-badge'))) {
      assert.match(badge, /\[data-earned="true"\]/);
    }
  }
});

test('M4, M7: each top-three ring waits a full second after its own medallion finishes popping', () => {
  const medal = ready + ' .fp-medal';
  const pop = animation(medal);
  for (let position = 1; position <= 3; position += 1) {
    const child = `:nth-child(${position})`;
    const start = style(medal + child, 'animation-delay');
    const top = medal + '[data-top3="true"]';
    const shine = animation(top + ' .fp-medal-ring::before');
    const offset = style(top + child + ' .fp-medal-ring::before', 'animation-delay');
    assert.equal((offset ? timeMs(offset) : shine.delay) - (start ? timeMs(start) : pop.delay) - pop.duration, 1000);
    assert.equal(shine.duration, 6000);
    assert.match(shine.value, /\binfinite\b/);
  }
});

test('M12: reduced motion leaves every progress level visible at its final fill without an entrance', () => {
  for (let step = 0; step <= 20; step += 1) {
    const fill = style(`.fp-bar-fill[data-fill="${step}"]`, 'transform', true);
    assert.equal(Number(/^scaleX\(([^)]+)\)$/.exec(fill)?.[1]), step / 20, `fill ${step}`);
  }
  for (const rule of rules.filter((r) => !r.media.includes('(prefers-reduced-motion:no-preference)'))) {
    for (const property of ['animation', 'transition']) {
      if (rule.values.has(property)) assert.equal(rule.values.get(property), 'none', rule.selectors.join(', '));
    }
  }
  for (const selector of ['.fp', '.fp *']) {
    assert.equal(style(selector, 'animation', true), 'none');
    assert.equal(style(selector, 'transition', true), 'none');
  }
});
