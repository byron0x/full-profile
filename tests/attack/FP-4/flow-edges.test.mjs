import assert from 'node:assert/strict';
import test from 'node:test';
import { nextFlow } from '../../../site/profile/flow.js';

const state = (phase, data, seq, name = 'nova') => ({ phase, data, seq, name });
const answer = (seq, ok) => ({ type: 'answer', seq, ok });

// Replay events against the previous result. Every call receives ordinary, read-only records.
function take(before, event, expected, { load = null, paint = null, after = null } = {}) {
  const prior = { ...before };
  const input = { ...event };
  const result = nextFlow(Object.freeze(before), Object.freeze(event));
  assert.deepEqual(result, { state: expected, load, paint, after }, JSON.stringify({ before, event }));
  assert.notEqual(result.state, before);
  assert.deepEqual(before, prior);
  assert.deepEqual(event, input);
  return result.state;
}

test('an answer can race the grow timer in either order and can settle the load just once', () => {
  for (const [ok, word] of [[true, 'ready'], [false, 'failed']]) {
    const initial = state('opening', 'loading', 0);
    const grown = { type: 'grown' };
    let dataFirst = take(initial, answer(0, ok), state('opening', word, 0), { paint: word });
    dataFirst = take(dataFirst, answer(0, !ok), dataFirst);
    dataFirst = take(dataFirst, grown, state('open', word, 0));

    let timerFirst = take(initial, grown, state('open', 'loading', 0));
    timerFirst = take(timerFirst, answer(0, ok), state('open', word, 0), { paint: word });
    timerFirst = take(timerFirst, grown, timerFirst);
    timerFirst = take(timerFirst, answer(0, !ok), timerFirst);
    assert.deepEqual(timerFirst, dataFirst);
  }
});

test('a retried load can reach the largest count and still finish and close', () => {
  const last = Number.MAX_SAFE_INTEGER;
  for (const phase of ['opening', 'open']) {
    const failed = state(phase, 'failed', last - 1);
    let next = take(failed, { type: 'retry' }, state(phase, 'loading', last), {
      load: { name: 'nova', seq: last }, paint: 'loading',
    });
    next = take(next, { type: 'retry' }, next);
    next = take(next, answer(last - 1, true), next);
    next = take(next, answer(last, false), state(phase, 'failed', last), { paint: 'failed' });
    next = take(next, { type: 'close', motion: false }, state('closing', 'failed', last), {
      paint: 'close', after: { type: 'shut', ms: 0 },
    });
    next = take(next, answer(last, true), next);
    take(next, { type: 'shut' }, state('closed', 'none', last, null), { paint: 'shut' });
  }
});

test('after closing an unfinished request, only the reopened member can settle the next load', () => {
  const following = { type: 'open', name: 'sol', motion: true };
  const closing = state('closing', 'loading', 41);
  let next = take(state('opening', 'loading', 41), { type: 'close', motion: true }, closing, {
    paint: 'close', after: { type: 'shut', ms: 300 },
  });
  const secondClose = { type: 'close', motion: false };
  for (const event of [following, { type: 'grown' }, answer(41, true), { type: 'retry' }, secondClose]) {
    next = take(next, event, closing);
  }
  next = take(next, { type: 'shut' }, state('closed', 'none', 41, null), { paint: 'shut' });
  next = take(next, { type: 'shut' }, next);
  next = take(next, following, state('opening', 'loading', 42, 'sol'), {
    load: { name: 'sol', seq: 42 }, paint: 'open', after: { type: 'grown', ms: 420 },
  });
  next = take(next, answer(41, true), next);
  next = take(next, answer(43, false), next);
  next = take(next, answer(42, true), state('opening', 'ready', 42, 'sol'), { paint: 'ready' });
  take(next, { type: 'grown' }, state('open', 'ready', 42, 'sol'));
});
