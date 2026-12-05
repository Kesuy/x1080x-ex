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

test('shared pause respects Retry-After across independent tab runtimes', async () => {
  const store = new Map();
  const oldGet = globalThis.GM_getValue, oldSet = globalThis.GM_setValue;
  globalThis.GM_getValue = (key, fallback) => store.get(key) ?? fallback;
  globalThis.GM_setValue = (key, value) => store.set(key, value);
  try {
    const tab1 = await import('../src/request-manager.js?tab1');
    const tab2 = await import('../src/request-manager.js?tab2');
    const url = 'https://javclub.me/refer/example';
    const before = Date.now();
    assert.throws(() => tab1.checkAutomaticResponse(url, {status:429, responseHeaders:'Retry-After: 3600'}));
    assert.throws(() => tab2.assertAutomaticRequestAllowed('https://hdblog.me/article', before + 1800000), error => error.restricted);
    assert.ok(store.get('x1080x-ex:automatic-request-stop:javclub').until >= before + 3600000);
    assert.doesNotThrow(() => tab2.assertAutomaticRequestAllowed('https://unrelated.example/article'));
  } finally {
    if (oldGet === undefined) delete globalThis.GM_getValue; else globalThis.GM_getValue = oldGet;
    if (oldSet === undefined) delete globalThis.GM_setValue; else globalThis.GM_setValue = oldSet;
  }
});

test('recognizes explicit block HTML even if HTTP status is 200', () => {
  const url = 'https://blocked-html.example/a';
  assert.throws(() => checkAutomaticResponse(url,{status:200,responseText:'<h1>Sorry, you have been blocked</h1><h2>Why have I been blocked?</h2>'}), e => e.restricted);
  assert.throws(() => assertAutomaticRequestAllowed(url), e => e.restricted);
});

test('denial after an HTTP redirect also stops the final origin', () => {
  const initial='https://redirect-source.example/path', finalUrl='https://redirect-final.example/path';
  assert.throws(()=>checkAutomaticResponse(initial,{status:403,finalUrl}),e=>e.restricted);
  assert.throws(()=>assertAutomaticRequestAllowed(initial),e=>e.restricted);
  assert.throws(()=>assertAutomaticRequestAllowed(finalUrl),e=>e.restricted);
});
