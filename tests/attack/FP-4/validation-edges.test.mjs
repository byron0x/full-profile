import assert from 'node:assert/strict';
import test from 'node:test';
import { nextFlow } from '../../../site/profile/flow.js';

const last = Number.MAX_SAFE_INTEGER;

test('S3, S4: a wrong state type wins before conflicting state values and event errors', () => {
  const event = { type: 'answer', seq: -1, ok: null };
  const state = { phase: 'closed', name: 'ada', data: 'ready', seq: null };
  assert.throws(() => nextFlow(state, event), TypeError);
  assert.throws(() => nextFlow({ ...state, seq: last }, event), RangeError);
  assert.throws(() => nextFlow({ ...state, name: null, data: 'none', seq: last }, event), TypeError);
});

test('S5, S6: the last representable retry ignores the previous answer and accepts its own', () => {
  const failed = { phase: 'open', name: 'ada', data: 'failed', seq: last - 1 };
  const retry = nextFlow(failed, { type: 'retry' });
  assert.deepEqual(retry.load, { name: 'ada', seq: last });
  assert.equal(retry.state.seq, last);
  assert.equal(retry.paint, 'loading');

  const stale = nextFlow(retry.state, { type: 'answer', seq: last - 1, ok: false });
  assert.deepEqual(stale, { state: retry.state, load: null, paint: null, after: null });
  const accepted = nextFlow(stale.state, { type: 'answer', seq: last, ok: true });
  assert.deepEqual(accepted.state, { ...failed, data: 'ready', seq: last });
  assert.equal(accepted.paint, 'ready');
});

test('S5: closing and shutting at the maximum count preserve the sequence without a new load', () => {
  const state = { phase: 'open', name: 'ada', data: 'ready', seq: last };
  const closing = nextFlow(state, { type: 'close', motion: false });
  assert.deepEqual(closing, {
    state: { ...state, phase: 'closing' }, load: null, paint: 'close', after: { type: 'shut', ms: 0 },
  });
  assert.deepEqual(nextFlow(closing.state, { type: 'shut' }), {
    state: { phase: 'closed', name: null, data: 'none', seq: last }, load: null, paint: 'shut', after: null,
  });
});
