import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import {
  FC2_ACTRESS_SOURCES,
  addFc2ActressSuffix,
  lookupFc2AttachmentActresses,
} from '../src/fc2-attachment-actress.js';

const ID = '4960963';
const PRIMARY = `https://fc2db.net/work/${ID}/`;
const SECONDARY = `https://fc2cmadb.com/articles/${ID}`;
const outsideWork = `
  <nav><a href="/actress/10/">导航人物</a></nav>
  <div class="bg-card"><a href="/work/8765432/">其他作品</a><a href="/actress/11/">推荐人物</a></div>
  <section id="rec-carousel"><a href="/actress/12/">轮播人物</a></section>
  <div id="comments"><a href="/actress/13/">评论人物</a></div>`;
const detail = names => `<main><div class="grid">
  <a href="https://adult.contents.fc2.com/article/${ID}/">作品链接</a>
  <h2 class="text-xl font-extrabold">作品标题</h2>
  ${names}
</div>${outsideWork}</main>`;

function cmadbPage(props, id = ID) {
  return JSON.stringify({
    component: 'Articles/Show',
    version: 'current-version',
    url: `/articles/${id}`,
    props,
  });
}

async function lookup(t, responses) {
  const dom = new JSDOM();
  t.after(() => dom.window.close());
  const calls = [];
  const cookies = new Map(FC2_ACTRESS_SOURCES.map(source => [source.cookieKey, 'sid=' + source.host]));
  const names = await lookupFc2AttachmentActresses(ID, {
    document: dom.window.document,
    getValue: (key, fallback) => cookies.get(key) ?? fallback,
    gmRequest(details) {
      calls.push(details);
      const response = responses[calls.length - 1];
      if (!response) return details.onerror();
      if (response === 'timeout') return details.ontimeout();
      details.onload({ status: 200, finalUrl: details.url, ...response });
    },
  });
  return { calls, names };
}

test('FC2DB takes priority and reads only distinct performer links in the work details', async t => {
  const { calls, names } = await lookup(t, [{ responseText: detail(`
    <a href="/actress/1/">演员甲</a><a href="/actress/1/">演员甲</a>
    <a href="/actress/2/">演员乙</a><a href="/actress/3/">不明</a>
    <a href="/writer/1/">发行方</a><a href="https://example.com/actress/4/">外站人物</a>
  `) }]);
  assert.deepEqual(names, ['演员甲', '演员乙']);
  assert.deepEqual(calls.map(({ url, cookie, redirect }) => [url, cookie, redirect]), [
    [PRIMARY, 'sid=fc2db.net', 'error'],
  ]);
});

test('FC2DB with only excluded links falls back to the requested FC2CMADB work and its deferred performers', async t => {
  const { calls, names } = await lookup(t, [
    { responseText: detail('') },
    { responseText: `<script data-page="app" type="application/json">${cmadbPage({ article: { video_id: ID, writer: { name: '发行方' } } })}</script>` },
    { responseText: cmadbPage({ actresses: [{ name: '演员丙' }, { name: '素人' }] }) },
  ]);
  assert.deepEqual(names, ['演员丙']);
  assert.deepEqual(calls.map(({ url, cookie }) => [url, cookie]), [
    [PRIMARY, 'sid=fc2db.net'],
    [SECONDARY, 'sid=fc2cmadb.com'],
    [SECONDARY, 'sid=fc2cmadb.com'],
  ]);
  assert.equal(calls[2].headers['X-Inertia-Version'], 'current-version');
  assert.equal(calls[2].headers['X-Inertia-Partial-Data'], 'actresses');
});

test('source timeouts, wrong work numbers, and unrelated pages give the unknown suffix', async t => {
  const scenarios = [
    ['timeout', { responseText: '<main>请登录</main>' }],
    [{ responseText: detail('<a href="/actress/1/">演员甲</a>'), finalUrl: 'https://example.com/work/4960963/' },
      { responseText: `<script type="application/json">${cmadbPage({ article: { video_id: 1234567 }, actresses: [{ name: '演员乙' }] })}</script>` }],
    [{ responseText: `<main>${outsideWork}</main>` }, { status: 403 }],
  ];
  for (const responses of scenarios) {
    const { calls, names } = await lookup(t, responses);
    assert.equal(calls.length, 2);
    assert.deepEqual(names, []);
    assert.equal(addFc2ActressSuffix('片名[外挂字幕].rar', names), '片名[外挂字幕][未知演员].rar');
  }
});

test('FC2CMADB can return performers in the initial page', async t => {
  const { calls, names } = await lookup(t, [
    { status: 404 },
    { responseText: `<script type="application/json">${cmadbPage({ article: { video_id: ID }, actresses: [{ name: '演员丁' }] })}</script>` },
  ]);
  assert.equal(calls.length, 2);
  assert.deepEqual(names, ['演员丁']);
});

test('FC2 filenames support torrent, RAR and ZIP with safe, nonduplicated suffixes', () => {
  assert.equal(addFc2ActressSuffix('片名.torrent', ['A/B', 'C[D]']), '片名[A／B、C［D］].torrent');
  assert.equal(addFc2ActressSuffix('片名.RAR', ['甲']), '片名[甲].RAR');
  assert.equal(addFc2ActressSuffix('片名[甲].RAR', ['甲']), '片名[甲].RAR');
  assert.equal(addFc2ActressSuffix('片名.zip', ['甲']), '片名[甲].zip');
  assert.equal(addFc2ActressSuffix('片名.ZIP', []), '片名[未知演员].ZIP');
  assert.equal(addFc2ActressSuffix('片名.zip.txt', ['甲']), '片名.zip.txt');
});
