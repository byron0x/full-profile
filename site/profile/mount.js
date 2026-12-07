// FP-5 builds this (tasks/FP-5.md). Keep the export as it is. Until it is built, the page says so (demo.js).
import { passportMarkup, passportWords } from '../passport/words.js';
import { frameMarkup, profileWords, tileMarkup } from './words.js';
import { wallMarkup } from './badges.js';
import { nextFlow, startFlow } from './flow.js';
import { COUNT_MS, countAt, flip, layoutFor } from './flip.js';

const BASE = 'https://app.joinhans.io';
const REDUCED = '(prefers-reduced-motion: reduce)';
const NAME = /^[a-z0-9_]{3,20}$/;
const LISTENS = ['click', 'keydown', 'cancel', 'pointermove', 'pointerout'];

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Missing, null or an object: the request's card and trigger (N3). */
function isPlace(value) {
  return value === undefined || value === null || typeof value === 'object';
}

/** B8h: a count with a comma between each group of three digits from the right. */
function withCommas(count) {
  const digits = String(count);
  let out = '';
  for (let i = 0; i < digits.length; i += 1) {
    if (i > 0 && (digits.length - i) % 3 === 0) out += ',';
    out += digits[i];
  }
  return out;
}

/** Whether a request's card or trigger can be measured and focused: an element of the page. */
function isElement(value) {
  return value !== null && typeof value === 'object' && typeof value.getBoundingClientRect === 'function';
}

/** Whether the page holds the element; anything else is not on it. */
function onPage(document, element) {
  if (!isElement(element)) return false;
  try {
    return document.body.contains(element);
  } catch {
    return false;
  }
}

/** A box with a width and a height above 0, or null. */
function sized(element) {
  if (!isElement(element)) return null;
  const { left, top, width, height } = element.getBoundingClientRect();
  return width > 0 && height > 0 ? { left, top, width, height } : null;
}

/** N1: checks the options, then returns { open(request), close(), destroy() }. */
function checkOptions(options) {
  if (!isRecord(options)) throw new TypeError('Invalid type for options');
  const { member, load, now, ask, base } = options;
  if (typeof member !== 'function' || typeof load !== 'function' || typeof now !== 'function'
    || !(ask === undefined || ask === null || typeof ask === 'function')
    || !(base === undefined || typeof base === 'string')) {
    throw new TypeError('Invalid type for an option');
  }
  const shown = base ?? '';
  if (shown !== '' && shown !== BASE) throw new RangeError('Invalid value for base');
  return { member, load, now, ask: ask ?? null, base: shown };
}

/** Puts the full profile on a page (SPEC.md N1 to N12): returns { open(request), close(), destroy() }. */
export function mountProfile(options, env) {
  const { member, load, now, ask, base } = checkOptions(options);
  const { document, window } = env ?? { document: globalThis.document, window: globalThis.window };
  const reduced = () => window.matchMedia(REDUCED).matches;

  let flow = startFlow();
  let destroyed = false;
  let timer = null;
  let frame = null;
  let dialog = null;
  let request = null; // { card, trigger, focused }
  let rest = null; // the passport's box at rest
  let shownCard = '';
  let overflow = '';

  const q = (selector) => dialog.querySelector(selector);
  /**
   * N3, N4, N9: one profile at a time on the page, whichever mount shows it. Another mount's open (or closing) profile
   * holds the body's overflow, so this one opens nothing until it is gone, and the page keeps its own overflow.
   */
  const shownElsewhere = () => [...document.body.children].some((child) =>
    child !== dialog && child.closest('dialog.fp')?.open);
  const ppc = () => q('.fp-passport')?.querySelector('.ppc') ?? null;
  const lean = (tx, ty) => {
    const card = ppc();
    if (!card) return;
    card.style.setProperty('--ppc-tx', String(tx));
    card.style.setProperty('--ppc-ty', String(ty));
  };

  function onEvent(event) {
    const { type, target } = event;
    if (type === 'keydown') {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      feed({ type: 'close', motion: !reduced() });
    } else if (type === 'cancel') {
      event.preventDefault();
      feed({ type: 'close', motion: !reduced() });
    } else if (type === 'click') {
      if (target.closest('.fp-close') || target.closest('.fp-backdrop')) feed({ type: 'close', motion: !reduced() });
      else if (target.closest('.fp-retry')) feed({ type: 'retry' });
    } else if (type === 'pointermove') {
      if (!target.closest('.fp-passport') || event.pointerType === 'touch' || reduced()) return;
      const box = sized(ppc());
      if (!box) return;
      const at = (offset, size) => Math.round(Math.min(1, Math.max(-1, (2 * offset) / size - 1)) * 100) / 100;
      lean(at(event.clientX - box.left, box.width), at(event.clientY - box.top, box.height));
    } else if (type === 'pointerout') {
      const into = event.relatedTarget;
      const passport = target.closest('.fp-passport');
      if (passport && !(into && passport.contains(into))) lean(0, 0);
    }
  }

  /** N4, N5: the paint open. */
  function paintOpen(card) {
    let button = null;
    try {
      button = ask ? ask(card) : null;
    } catch {
      button = null;
    }
    // N12: the page may destroy the mount from inside ask; then nothing is shown, locked, heard or loaded.
    if (destroyed) return;
    const hasButton = button !== null && typeof button === 'object';
    dialog = document.createElement('dialog');
    dialog.setAttribute('class', 'fp');
    dialog.setAttribute('aria-label', passportWords(card).full);
    dialog.innerHTML = frameMarkup(card, { base, ask: hasButton });
    shownCard = passportMarkup(card, { base, ask: false });
    if (hasButton) {
      try {
        q('[data-slot="ask"]').appendChild(button);
      } catch {
        // the page's hook gave something that is not an element: its place stays empty
      }
    }
    for (const type of LISTENS) dialog.addEventListener(type, onEvent);
    document.body.appendChild(dialog);
    dialog.showModal();
    overflow = document.body.style.getPropertyValue('overflow');
    document.body.style.setProperty('overflow', 'hidden');

    const passport = q('.fp-passport');
    rest = sized(passport);
    if (!reduced()) {
      const from = sized(request.card) ?? sized(request.trigger);
      const move = from && rest && layoutFor(window.innerWidth) === 'split' ? flip(from, rest) : null;
      if (move) {
        passport.style.setProperty('--fp-x', `${move.x}px`);
        passport.style.setProperty('--fp-y', `${move.y}px`);
        passport.style.setProperty('--fp-s', String(move.s));
        dialog.setAttribute('data-motion', 'grow');
      } else dialog.setAttribute('data-motion', 'rise');
    }
    q('.fp-close').focus();
  }

  /** N7: the paint ready, with the record of that answer and its time. */
  function paintReady({ record, t }) {
    const tile = q('.fp-tile');
    tile.innerHTML = tileMarkup(record, { now: t });
    tile.setAttribute('data-state', 'ready');
    tile.removeAttribute('aria-busy');
    q('[data-slot="wall"]').innerHTML = wallMarkup(record);
    const words = profileWords(record, { now: t });
    words.agents.forEach((agent, i) => { q(`[data-text="agent-${i}"]`).textContent = agent.name; });
    words.feed.forEach((item, i) => { q(`[data-text="line-${i}"]`).textContent = item.line; });
    const card = passportMarkup(record, { base, ask: false });
    if (card !== shownCard) {
      q('.fp-passport').innerHTML = card;
      shownCard = card;
    }
    if (reduced()) return;
    const counters = [];
    dialog.querySelectorAll('[data-count]').forEach((el) => {
      counters.push({ el, value: Number(el.getAttribute('data-count')) });
      el.textContent = '0';
    });
    if (frame !== null) window.cancelAnimationFrame(frame);
    let first = null;
    const step = (time) => {
      frame = null;
      if (first === null) first = time;
      const ms = time - first;
      for (const { el, value } of counters) el.textContent = withCommas(ms >= COUNT_MS ? value : countAt(value, ms));
      if (ms < COUNT_MS) frame = window.requestAnimationFrame(step);
    };
    frame = window.requestAnimationFrame(step);
  }

  /** N8: the paints failed and loading. */
  function paintFailed() {
    const tile = q('.fp-tile');
    tile.setAttribute('data-state', 'failed');
    tile.removeAttribute('aria-busy');
    if (document.activeElement === q('.fp-close')) q('.fp-retry').focus();
  }
  function paintLoading() {
    q('.fp-close').focus();
    const tile = q('.fp-tile');
    tile.setAttribute('data-state', 'loading');
    tile.setAttribute('aria-busy', 'true');
  }

  /** N9: the paint close; `settled` when the grow had ended (the flow was `open`, not `opening`). */
  function paintClose(settled) {
    lean(0, 0);
    if (reduced()) {
      dialog.removeAttribute('data-motion');
      return;
    }
    const passport = q('.fp-passport');
    // M10, N9: once the grow is over, the box at rest is measured again here, with data-motion removed, so a window
    // resized since the open still shrinks the passport onto its trigger. A close during the grow keeps the open's box.
    if (!rest || settled) {
      dialog.removeAttribute('data-motion');
      rest = sized(passport) ?? rest;
    }
    const trigger = onPage(document, request.trigger) ? sized(request.trigger) : null;
    const move = trigger && rest && layoutFor(window.innerWidth) === 'split' ? flip(trigger, rest) : null;
    if (move) {
      passport.style.setProperty('--fp-x', `${move.x}px`);
      passport.style.setProperty('--fp-y', `${move.y}px`);
      passport.style.setProperty('--fp-s', String(move.s));
      dialog.setAttribute('data-motion', 'shrink');
    } else dialog.setAttribute('data-motion', 'fall');
  }

  /** N9, N12: the paint shut: everything put back as it was. */
  function paintShut() {
    if (timer !== null) window.clearTimeout(timer);
    if (frame !== null) window.cancelAnimationFrame(frame);
    timer = null;
    frame = null;
    if (!dialog) return;
    for (const type of LISTENS) dialog.removeEventListener(type, onEvent);
    dialog.close();
    dialog.remove();
    dialog = null;
    if (overflow) document.body.style.setProperty('overflow', overflow);
    else document.body.style.removeProperty('overflow');
    const back = request.trigger ?? request.focused;
    request = null;
    rest = null;
    if (onPage(document, back) && typeof back.focus === 'function') back.focus();
  }

  /** N6: one load, its answer fed to the flow, however it ends. */
  function startLoad({ name, seq }) {
    const answer = (value) => {
      if (destroyed) return;
      let result = null;
      try {
        const t = now();
        if (isRecord(value) && value.name === name) {
          profileWords(value, { now: t });
          result = { record: value, t };
        }
      } catch {
        result = null;
      }
      feed({ type: 'answer', seq, ok: result !== null }, result);
    };
    // A load that throws rejects this promise, so every answer comes after the paint that asked for it.
    new Promise((resolve) => { resolve(load(name)); }).then(answer, () => answer(null)).catch(() => undefined);
  }

  /** N11: feeds an event to the flow and does what its answer says, in order. */
  function feed(event, answer = null) {
    const settled = flow.phase === 'open';
    const step = nextFlow(flow, event);
    flow = step.state;
    if (step.after) {
      if (timer !== null) window.clearTimeout(timer);
      const { type, ms } = step.after;
      timer = window.setTimeout(() => {
        timer = null;
        feed({ type });
      }, ms);
    }
    if (step.paint === 'open') paintOpen(request.member);
    else if (step.paint === 'ready') paintReady(answer);
    else if (step.paint === 'failed') paintFailed();
    else if (step.paint === 'loading') paintLoading();
    else if (step.paint === 'close') paintClose(settled);
    else if (step.paint === 'shut') paintShut();
    if (step.load && !destroyed) startLoad(step.load);
  }

  return {
    open(given) {
      if (!isRecord(given) || typeof given.name !== 'string' || !isPlace(given.card) || !isPlace(given.trigger)) {
        throw new TypeError('Invalid type for the request');
      }
      if (destroyed || flow.phase !== 'closed' || !NAME.test(given.name) || shownElsewhere()) return false;
      let card;
      try {
        card = member(given.name);
        if (!isRecord(card) || card.name !== given.name) return false;
        passportWords(card);
      } catch {
        return false;
      }
      const focused = document.activeElement === document.body ? null : document.activeElement;
      request = { member: card, card: given.card ?? null, trigger: given.trigger ?? null, focused };
      feed({ type: 'open', name: given.name, motion: !reduced() });
      return true;
    },
    close() {
      if (!destroyed) feed({ type: 'close', motion: !reduced() });
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      paintShut();
      flow = startFlow();
    },
  };
}
