import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const file = new URL('../../../site/profile/profile.css', import.meta.url);
const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const widths = [320, 719, 720, 1023, 1024, 1199, 1200, 1440];

// The checked elements use exact class selectors. Apply their width rules in stylesheet order.
function styleAt(width, selector) {
  const style = {};
  const stack = [];
  for (const [, chunk, brace] of css.matchAll(/([^{}]*)([{}])/g)) {
    if (brace === '{') {
      stack.push(chunk.trim());
      continue;
    }
    const rule = stack.pop();
    if (!rule?.split(',').some((item) => item.trim() === selector)) continue;
    const active = stack.every((context) => {
      const media = /^@media\s*\(\s*(min|max)-width:\s*(\d+)px\s*\)$/.exec(context);
      return media && (media[1] === 'min' ? width >= Number(media[2]) : width <= Number(media[2]));
    });
    if (!active) continue;
    for (const declaration of chunk.split(';')) {
      const colon = declaration.indexOf(':');
      if (colon < 0) continue;
      const name = declaration.slice(0, colon).trim();
      const value = declaration.slice(colon + 1).trim().replace(/\s+/g, ' ');
      style[name] = value;
      if (name === 'overflow') {
        const [x, y = x] = value.split(' ');
        style['overflow-x'] = x;
        style['overflow-y'] = y;
      }
    }
  }
  return style;
}

function px(value) {
  assert.match(value ?? '', /^(?:0|[\d.]+px)$/);
  return Number.parseFloat(value);
}

test('resizing transfers vertical scrolling between the whole sheet and the detail tile', () => {
  for (const width of widths) {
    const stage = styleAt(width, '.fp-stage');
    const tile = styleAt(width, '.fp-tile');
    const root = styleAt(width, '.fp');
    const [scroll, other] = width < 720 ? [stage, tile] : [tile, stage];
    assert.equal(root['overflow-y'], 'hidden', String(width));
    assert.equal(scroll['overflow-y'], 'auto', String(width));
    assert.equal(scroll['overflow-x'], 'hidden', String(width));
    assert.equal(scroll['overscroll-behavior'], 'contain', String(width));
    assert.equal(other['overflow-y'] ?? 'visible', 'visible', String(width));
    if (width >= 720) {
      assert.equal(stage.display, 'grid', String(width));
      assert.equal(px(tile['min-width']), 0, String(width));
      assert.equal(px(tile['min-height']), 0, String(width));
    } else {
      assert.equal(stage.display, 'block', String(width));
      assert.equal(tile['overflow-x'], 'visible', String(width));
    }
  }
});

test('the close control clears the sheet and its keyboard focus ring fits inside the viewport', () => {
  for (const width of widths) {
    const stage = styleAt(width, '.fp-stage');
    const close = styleAt(width, '.fp-close');
    const focus = styleAt(width, '.fp-close:focus-visible');
    const outlineWidth = focus.outline?.match(/\b[\d.]+px\b/)?.[0];
    const ring = px(outlineWidth) + px(focus['outline-offset']);
    assert.ok(ring > 0, String(width));
    assert.ok(px(close.width) >= 44 && px(close.height) >= 44, String(width));
    assert.ok(px(close.top) >= ring && px(close.right) >= ring, String(width));
    assert.ok(Number(close['z-index']) > Number(stage['z-index']), String(width));
    if (width < 720) assert.ok(px(close.top) + px(close.height) + ring <= px(stage.top), String(width));
  }
});

test('long activity and agent text can shrink while the adjacent time and percentage remain visible', () => {
  for (const width of widths) {
    const agent = styleAt(width, '.fp-agent');
    const name = styleAt(width, '.fp-agent-name');
    const event = styleAt(width, '.fp-event');
    const line = styleAt(width, '.fp-line');
    assert.match(agent['grid-template-columns'], /^minmax\(0,\s*1fr\) auto$/, String(width));
    assert.equal(px(name['min-width']), 0, String(width));
    assert.equal(name['white-space'], 'nowrap', String(width));
    assert.equal(name['text-overflow'], 'ellipsis', String(width));
    assert.equal(name['overflow-x'], 'hidden', String(width));
    assert.match(event['grid-template-columns'], /^auto minmax\(0,\s*1fr\) auto$/, String(width));
    assert.equal(px(line['min-width']), 0, String(width));
    assert.match(line['overflow-wrap'], /^(?:break-word|anywhere)$/, String(width));
    assert.equal(styleAt(width, '.fp-ago')['white-space'], 'nowrap', String(width));
  }
});
