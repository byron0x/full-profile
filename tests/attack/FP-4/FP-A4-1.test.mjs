import assert from 'node:assert/strict';
import test from 'node:test';
import { nextFlow } from '../../../site/profile/flow.js';

test('S1, S3, S5: a successful open at the sequence limit must return a usable state', () => {
  const closed = { phase: 'closed', name: null, data: 'none', seq: Number.MAX_SAFE_INTEGER };
  let result;
  try {
    result = nextFlow(closed, { type: 'open', name: 'ada', motion: false });
  } catch (error) {
    assert.ok(error instanceof RangeError, 'the flow may decline an unrepresentable increment');
    return;
  }

  assert.doesNotThrow(() => nextFlow(result.state, { type: 'close', motion: false }),
    'the machine must accept its own output as the next state');
  if (result.load !== null) {
    assert.ok(Number.isSafeInteger(result.load.seq), 'the load must carry an admissible answer sequence');
  }
});
