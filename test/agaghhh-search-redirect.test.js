import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import {
  AGAGHHH_SEARCH_AUTO_REDIRECT_ENABLED_KEY,
  collectAgaghhhSearchResultUrls,
  findAgaghhhSingleSearchResultUrl,
  installAgaghhhSearchAutoRedirect,
  isAgaghhhSearchAutoRedirectEnabled,
  openX1080xSettingsPanel,
} from '../src/agaghhh-enhancement.js';

const SEARCH_URL = 'https://agaghhh.cc/search.php?mod=forum&searchsubmit=yes&srchtxt=SVMGM-050&orderby=lastpost&ascdesc=desc';

function searchDom(items, url = SEARCH_URL) {
  return new JSDOM(`<!doctype html><html><body><div id="ct"><div class="slst"><ul>
    ${items.map(({ tid, title }) => `<li class="pbw"><h3 class="xs3"><a href="forum.php?mod=viewthread&tid=${tid}">${title}</a></h3><p>摘要</p></li>`).join('')}
  </ul></div></div></body></html>`, { url });
}

function withGm(values, callback) {
  const oldGet = globalThis.GM_getValue;
  const oldSet = globalThis.GM_setValue;
  globalThis.GM_getValue = (key, fallback) => key in values ? values[key] : fallback;
  globalThis.GM_setValue = (key, value) => { values[key] = value; };
  try {
    return callback();
  } finally {
    globalThis.GM_getValue = oldGet;
    globalThis.GM_setValue = oldSet;
  }
}

test('collects unique Discuz forum search topic URLs and auto-redirects only for one result', () => {
  const one = searchDom([{ tid: 983424, title: 'SVMGM-050 示例' }]);
  assert.deepEqual(collectAgaghhhSearchResultUrls(one.window.document), [
    'https://agaghhh.cc/forum.php?mod=viewthread&tid=983424',
  ]);
  assert.equal(
    findAgaghhhSingleSearchResultUrl(one.window.document, one.window.location),
    'https://agaghhh.cc/forum.php?mod=viewthread&tid=983424'
  );

  const many = searchDom([
    { tid: 983424, title: 'SVMGM-050 示例 A' },
    { tid: 983425, title: 'SVMGM-050 示例 B' },
  ]);
  assert.equal(findAgaghhhSingleSearchResultUrl(many.window.document, many.window.location), '');
});

test('search auto redirect is independently switchable and defaults to enabled', () => {
  withGm({}, () => assert.equal(isAgaghhhSearchAutoRedirectEnabled(), true));

  const dom = searchDom([{ tid: 983424, title: 'SVMGM-050 示例' }]);
  let assigned = '';
  const locationObject = {
    hostname: 'agaghhh.cc',
    href: SEARCH_URL,
    assign(url) { assigned = url; },
  };

  withGm({ [AGAGHHH_SEARCH_AUTO_REDIRECT_ENABLED_KEY]: false }, () => {
    assert.equal(installAgaghhhSearchAutoRedirect(dom.window.document, locationObject), '');
    assert.equal(assigned, '');
  });

  withGm({ [AGAGHHH_SEARCH_AUTO_REDIRECT_ENABLED_KEY]: true }, () => {
    assert.equal(
      installAgaghhhSearchAutoRedirect(dom.window.document, locationObject),
      'https://agaghhh.cc/forum.php?mod=viewthread&tid=983424'
    );
    assert.equal(assigned, 'https://agaghhh.cc/forum.php?mod=viewthread&tid=983424');
  });
});

test('does not auto redirect on later search pages', () => {
  const url = `${SEARCH_URL}&page=2`;
  const dom = searchDom([{ tid: 983424, title: '最后一页唯一结果' }], url);
  assert.equal(findAgaghhhSingleSearchResultUrl(dom.window.document, dom.window.location), '');
});

test('x1080x settings exposes the agaghhh single-result redirect switch', () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://agaghhh.cc/' });
  withGm({}, () => {
    const panel = openX1080xSettingsPanel(dom.window.document);
    const input = panel.querySelector('[data-setting="search-auto-redirect"]');
    assert.ok(input);
    assert.equal(input.checked, true);
    assert.match(input.closest('label').textContent, /搜索单结果自动跳转/);
  });
});

const modernUrl = 'https://1080xin.com/search?q=WAAA-713';
const row = '<article class="thread-row"><a class="resource-title" href="/resources/Ab1?page=1&order=asc">Test</a></article>';
const expected = 'https://1080xin.com/resources/Ab1?page=1&order=asc';
function modernDom(html, url = modernUrl) {
  return new JSDOM('<main id="main-content">' + html + '</main>', { url });
}

test('modern search redirects once by resource ID and preserves original link parameters', () => {
  const dom = modernDom(row + row.replace('page=1', 'page=2') + '<aside>' + row.replace('Ab1', 'Other') + '</aside>');
  const calls = [];
  const location = Object.assign(new URL(modernUrl), { assign: url => calls.push(url) });
  withGm({ [AGAGHHH_SEARCH_AUTO_REDIRECT_ENABLED_KEY]: false }, () => {
    assert.equal(installAgaghhhSearchAutoRedirect(dom.window.document, location), '');
  });
  assert.equal(installAgaghhhSearchAutoRedirect(dom.window.document, location), expected);
  assert.deepEqual(calls, [expected]);
  dom.window.close();
});

test('modern search skips unrelated, empty, multiple, busy, paginated and non-search results', () => {
  for (const [html, url] of [
    [''], ['<nav>' + row + '</nav>'], ['<aside>' + row + '</aside>'],
    [row.replace('/resources/', 'https://example.org/resources/')],
    [row.replace('thread-row', 'thread-row is-sticky')],
    [row + row.replace('Ab1', 'Ab2')], [row + '<div class="pg"><button class="pg-n">2</button></div>'],
    [row + '<div aria-busy="true"></div>'], [row, modernUrl + '&page=2'],
    [row, 'https://1080xin.com/search?q='], [row, 'https://1080xin.com/boards/Ab1'],
  ]) {
    const dom = modernDom(html, url);
    assert.equal(findAgaghhhSingleSearchResultUrl(dom.window.document, dom.window.location), '', html);
    dom.window.close();
  }
});

test('modern asynchronous search waits for the result list to settle', async () => {
  const { installAgaghhhEnhancement } = await import('../src/agaghhh-enhancement.js');
  const dom = modernDom('');
  const calls = [];
  const location = Object.assign(new URL(modernUrl), { assign: url => calls.push(url) });
  const document = dom.window.document;
  installAgaghhhEnhancement(document, location);
  const main = document.querySelector('main');
  main.innerHTML = row;
  await new Promise(resolve => setTimeout(resolve, 10));
  main.insertAdjacentHTML('beforeend', row.replace('Ab1', 'Ab2'));
  await new Promise(resolve => setTimeout(resolve, 240));
  assert.deepEqual(calls, []);
  main.innerHTML = row;
  await new Promise(resolve => setTimeout(resolve, 240));
  assert.deepEqual(calls, [expected]);
  dom.window.close();
});
