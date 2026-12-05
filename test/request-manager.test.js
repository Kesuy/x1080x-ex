import test from 'node:test';
import assert from 'node:assert/strict';
import { assertAutomaticRequestAllowed, checkAutomaticResponse, mapSequential } from '../src/request-manager.js';
import { retryJavclubPreviewRequest } from '../src/javclub-preview-loading.js';
test('403, 429 and challenge HTML stop subsequent automatic requests', () => {
  for (const [url, response] of [
    ['https://denied.example/a', { status: 403 }],
    ['https://limited.example/a', { status: 429, responseHeaders: 'Retry-After: 3600' }],
    ['https://challenged.example/a', { status: 200, responseHeaders: 'cf-mitigated: challenge' }],
    ['https://html-challenge.example/a', { status: 200, responseText: '<title>Just a moment...</title>' }],
  ]) {
    assert.throws(() => checkAutomaticResponse(url, response), e => e.restricted);
    assert.throws(() => assertAutomaticRequestAllowed(url), e => e.restricted);
  }
  assert.doesNotThrow(() => checkAutomaticResponse('https://normal.example', { status: 200, responseText: '<title>Normal</title>' }));
});
test('explicit denial never retries even when marked retryable', async () => {
  let count = 0;
  await assert.rejects(retryJavclubPreviewRequest(async () => {
    count++;
    throw Object.assign(new Error('denied'), { status: 429, retryable: true });
  }, 5));
  assert.equal(count, 1);
});
test('sequential tasks do not overlap', async () => {
  let active = 0;
  const result = await mapSequential([1,2,3], async value => {
    assert.equal(active++, 0);
    await Promise.resolve();
    active--;
    return value;
  });
  assert.deepEqual(result, [1,2,3]);
});
