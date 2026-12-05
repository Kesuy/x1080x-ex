import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { expandHdblogPreviewImages } from '../src/hdblog-preview.js';
import { installJavclubPreviewController } from '../src/preview-controller.js';
import { collectHdblogPixhostPreviewImages } from '../src/hdblog-article.js';

function installDomGlobals(window, storedDomains = null) {
  const names = [
    'window', 'document', 'location', 'URL', 'Blob', 'FileReader', 'AbortController',
    'GM_info', 'GM_getValue', 'GM_setValue', 'GM_registerMenuCommand',
    'GM_xmlhttpRequest', 'GM_openInTab',
  ];
  const previous = new Map(names.map((name) => [name, globalThis[name]]));

  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.location = window.location;
  globalThis.URL = window.URL;
  globalThis.Blob = window.Blob;
  globalThis.FileReader = window.FileReader;
  globalThis.AbortController = window.AbortController;
  globalThis.GM_info = {
    downloadMode: 'default',
    scriptHandler: 'Tampermonkey',
    version: '5.5.0',
  };
  globalThis.GM_getValue = (_key, fallback) => storedDomains ?? fallback;
  globalThis.GM_setValue = () => {};
  globalThis.GM_registerMenuCommand = () => {};
  globalThis.GM_xmlhttpRequest = () => {};
  globalThis.GM_openInTab = () => {};

  return () => {
    for (const [name, value] of previous) {
      if (value === undefined) delete globalThis[name];
      else globalThis[name] = value;
    }
  };
}

test('hdblog 文章页将 Preview 缩略图和图片链接直接展开为大图', async () => {
  const dom = new JSDOM(`
    <main id="genesis-content">
      <article class="entry">
        <header class="entry-header"><h1 class="entry-title">FC2PPV-4967987</h1></header>
        <div class="entry-content">
          <p><strong>Preview:</strong></p>
          <p>
            <a id="preview-one" href="/uploads/fc2-4967987-01.jpg">
              <img id="image-one" src="/uploads/fc2-4967987-01-300x169.jpg"
                   srcset="/uploads/fc2-4967987-01-300x169.jpg 300w, /uploads/fc2-4967987-01-768x432.jpg 768w"
                   width="300" height="169" loading="lazy">
            </a>
          </p>
          <p><a id="preview-two" href="https://img.example/fc2-4967987-02.webp">Preview 2</a></p>
          <p><strong>Download:</strong></p>
          <p>
            <a href="/uploads/not-preview.jpg">
              <img id="after-boundary" src="/uploads/not-preview-thumb.jpg" width="200" height="100">
            </a>
          </p>
        </div>
      </article>
    </main>
  `, { url: 'https://hdblog.me/983852/fc2ppv-4967987/', pretendToBeVisual: true });
  const restore = installDomGlobals(dom.window);

  try {
    await import(`../src/userscript.js?hdblog-preview=${Date.now()}`);
    await installJavclubPreviewController(dom.window.document, dom.window.location);

    const first = dom.window.document.querySelector('#image-one');
    assert.equal(first.src, 'https://hdblog.me/uploads/fc2-4967987-01.jpg');
    assert.equal(first.hasAttribute('srcset'), false);
    assert.equal(first.hasAttribute('width'), false);
    assert.equal(first.hasAttribute('height'), false);
    assert.equal(first.loading, 'eager');
    assert.equal(first.dataset.x1080xPreviewExpanded, '1');
    assert.equal(first.draggable, false);
    assert.equal(first.closest('a')?.draggable, false);
    assert.equal(first.style.getPropertyValue('-webkit-user-drag'), 'none');
    assert.equal(first.closest('a')?.style.getPropertyValue('-webkit-user-drag'), 'none');
    assert.equal(first.style.getPropertyValue('width'), 'auto');
    assert.equal(first.style.getPropertyValue('max-width'), '100%');
    assert.equal(first.style.getPropertyPriority('width'), 'important');
    assert.equal(first.style.getPropertyValue('height'), 'auto');

    const secondAnchor = dom.window.document.querySelector('#preview-two');
    const second = secondAnchor.querySelector('img');
    assert.ok(second);
    assert.equal(second.src, 'https://img.example/fc2-4967987-02.webp');
    assert.equal(secondAnchor.href, 'https://img.example/fc2-4967987-02.webp');
    assert.equal(second.dataset.x1080xPreviewExpanded, '1');

    const afterBoundary = dom.window.document.querySelector('#after-boundary');
    assert.equal(afterBoundary.src, 'https://hdblog.me/uploads/not-preview-thumb.jpg');
    assert.equal(afterBoundary.getAttribute('width'), '200');
    assert.equal(afterBoundary.dataset.x1080xPreviewExpanded, undefined);
  } finally {
    restore();
    dom.window.close();
  }
});

test('hdblog Preview 大图设置关闭时保留原始缩略图', async () => {
  const dom = new JSDOM(`
    <main id="genesis-content"><article class="entry"><div class="entry-content">
      <p><strong>Preview:</strong></p>
      <p><a href="/full.jpg"><img id="preview-disabled" src="/thumb.jpg" width="300"></a></p>
    </div></article></main>
  `, { url: 'https://hdblog.me/example/', pretendToBeVisual: true });
  const restore = installDomGlobals(dom.window);
  globalThis.GM_getValue = (key, fallback) => (
    key === 'x1080x-ex:hdblog-expand-preview-images' ? false : fallback
  );

  try {
    await import(`../src/userscript.js?hdblog-preview-disabled=${Date.now()}`);
    await installJavclubPreviewController(dom.window.document, dom.window.location);
    const image = dom.window.document.querySelector('#preview-disabled');
    assert.equal(image.src, 'https://hdblog.me/thumb.jpg');
    assert.equal(image.getAttribute('width'), '300');
    assert.equal(image.dataset.x1080xPreviewExpanded, undefined);
  } finally {
    restore();
    dom.window.close();
  }
});

test('非 hdblog 域名不修改同样的 Preview 页面结构', async () => {
  const dom = new JSDOM(`
    <main id="genesis-content"><article class="entry"><div class="entry-content">
      <p><strong>Preview:</strong></p>
      <p><a href="/full.jpg"><img id="preview" src="/thumb.jpg" width="300"></a></p>
    </div></article></main>
  `, { url: 'https://example.com/post/' });
  const restore = installDomGlobals(dom.window, 'example.com');

  try {
    await import(`../src/userscript.js?non-hdblog-preview=${Date.now()}`);
    await installJavclubPreviewController(dom.window.document, dom.window.location);
    const image = dom.window.document.querySelector('#preview');
    assert.equal(image.src, 'https://example.com/thumb.jpg');
    assert.equal(image.getAttribute('width'), '300');
    assert.equal(image.dataset.x1080xPreviewExpanded, undefined);
  } finally {
    restore();
    dom.window.close();
  }
});


test('JavClub 関連作品 YARPP 推荐区不属于 Preview，缩略图和链接样式保持原状', () => {
  const dom = new JSDOM(`<!doctype html><body class="single single-post">
    <main id="genesis-content"><article class="entry">
      <header><h1 class="entry-title">FC2-PPV 5002680</h1></header>
      <div class="entry-content">
        <p>Preview:</p>
        <p><a id="real-preview" href="/preview-full.jpg">
          <img id="real-image" src="/preview-thumb.jpg" width="180"></a></p>
        <p><a href="https://pixhost.cc/show/123/real-preview.jpg">
          <img src="https://t1.pixhost.cc/thumbs/123/real-preview.jpg"></a></p>
        <div class="yarpp yarpp-related yarpp-template-yarpp-template-thumbnail">
          <h2>関連作品</h2>
          <ul class="yarpp-custom-thumbnails"><li>
            <a id="related-link" href="https://imgsky.me/images/2026/11/03/sample.th.jpg">
              <img id="related-thumb" src="https://imgsky.me/images/2026/11/03/sample.th.jpg" width="100"></a>
          </li><li>
            <a id="related-pixhost" href="https://pixhost.cc/show/456/not-preview.jpg">
              <img src="https://t2.pixhost.cc/thumbs/456/not-preview.jpg"></a>
          </li></ul>
        </div>
        <p><a id="after-related" href="/other-full.jpg"><img id="after-thumb" src="/other-thumb.jpg"></a></p>
      </div>
    </article></main>`, { url: 'https://javclub.me/1013935.html' });
  try {
    const doc = dom.window.document;
    const expanded = expandHdblogPreviewImages(doc, dom.window.location);
    assert.equal(expanded, 1, '只放大真正 Preview');
    assert.equal(doc.querySelector('#real-image').dataset.x1080xPreviewLarge, '1');
    const related = doc.querySelector('#related-link');
    const thumb = doc.querySelector('#related-thumb');
    assert.equal(related.getAttribute('style'), null, '相关作品链接不能注入宽度/位移样式');
    assert.equal(related.href, 'https://imgsky.me/images/2026/11/03/sample.th.jpg');
    assert.equal(thumb.getAttribute('width'), '100');
    assert.equal(thumb.dataset.x1080xPreviewLarge, undefined);
    assert.equal(doc.querySelector('#after-related').getAttribute('style'), null);
    assert.equal(doc.querySelector('#after-thumb').dataset.x1080xPreviewLarge, undefined);
    const collected = collectHdblogPixhostPreviewImages(doc);
    assert.equal(collected.length, 1, '下载器不得把 YARPP 的 Pixhost 缩略图算作 Preview');
    assert.match(collected[0].pixhostShowUrl, /real-preview\.jpg$/);
  } finally {
    dom.window.close();
  }
});

 test('failed expanded image keeps its actual address and is not marked loaded', () => {
  const dom = new JSDOM('<main><article class="entry"><div class="entry-content"><p>Preview:</p><a href="https://example.test/full.jpg"><img src="https://example.test/thumb.jpg"></a></div></article></main>', {url:'https://javclub.me/123.html'});
  const image = dom.window.document.querySelector('img');
  expandHdblogPreviewImages(dom.window.document, dom.window.location);
  assert.equal(image.dataset.x1080xPreviewState, 'loading');
  image.dispatchEvent(new dom.window.Event('error'));
  assert.equal(image.dataset.x1080xPreviewState, 'error');
  assert.equal(image.src, 'https://example.test/full.jpg');
  expandHdblogPreviewImages(dom.window.document, dom.window.location);
  assert.equal(image.src, 'https://example.test/full.jpg');
  dom.window.close();
});

test('后台标签页外站图片自动展开，站内图片切换前台后才展开', async () => {
  const dom = new JSDOM('<main><article class="entry"><div class="entry-content"><p>Preview:</p><a href="https://example.test/full.jpg"><img src="https://example.test/thumb.jpg"></a></div></article></main>', {url:'https://javclub.me/123.html'});
  const restore = installDomGlobals(dom.window);
  try {
    let visibility = 'hidden';
    Object.defineProperty(dom.window.document, 'visibilityState', { configurable: true, get: () => visibility });
    const image = dom.window.document.querySelector('img');
    const same = dom.window.document.createElement('a');
    same.href = 'https://javclub.me/local-full.jpg';
    same.innerHTML = '<img src="/local-thumb.jpg">';
    image.parentElement.after(same);
    await installJavclubPreviewController(dom.window.document, dom.window.location);
    await installJavclubPreviewController(dom.window.document, dom.window.location);
    assert.equal(image.src, 'https://example.test/full.jpg');
    assert.equal(image.loading, 'eager');
    assert.equal(same.querySelector('img').src, 'https://javclub.me/local-thumb.jpg');
    visibility = 'visible';
    dom.window.document.dispatchEvent(new dom.window.Event('visibilitychange'));
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(image.src, 'https://example.test/full.jpg');
    assert.equal(same.querySelector('img').src, 'https://javclub.me/local-full.jpg');
  } finally { restore(); dom.window.close(); }
});

test('old immediate display entry works without controller; pending image does not block a different actual URL', async () => {
  const dom = new JSDOM('<article class="entry"><div class="entry-content"><p>Preview:</p><a href="https://cdn.example.test/first.jpg"><img src="https://cdn.example.test/thumb.jpg"></a></div></article>', {url:'https://javclub.me/864.html',pretendToBeVisual:true});
  const restore = installDomGlobals(dom.window);
  try {
    await import(`../src/userscript.js?legacy-preview=${Date.now()}`);
    const img = dom.window.document.querySelector('img');
    assert.equal(img.src,'https://cdn.example.test/first.jpg');
    assert.equal(img.loading,'eager');
    assert.equal(img.style.getPropertyValue('width'),'100%');
    expandHdblogPreviewImages(dom.window.document, dom.window.location);
    assert.equal(img.dataset.x1080xPreviewState,'loading');
    img.parentElement.href='https://cdn.example.test/second.jpg';
    expandHdblogPreviewImages(dom.window.document, dom.window.location);
    assert.equal(img.src,'https://cdn.example.test/second.jpg');
  } finally {restore();dom.window.close();}
});

test('a stalled external image-host request does not block direct images or foreground refer request', async () => {
  const dom = new JSDOM('<article class="entry"><div class="entry-content"><p>Preview:</p><a href="https://pixhost.to/show/999/slow.jpg"><img src="https://t1.pixhost.to/thumbs/999/slow.jpg"></a><a id="refer" href="/refer/independent-test"><img src="https://cdn.example.test/thumb.jpg"></a><a id="direct" href="https://javclub.me/direct.jpg"><img src="/small.jpg"></a></div></article>',{url:'https://javclub.me/865.html',pretendToBeVisual:true});
  const restore = installDomGlobals(dom.window);
  try {
    let pending;
    const requests = [];
    globalThis.GM_xmlhttpRequest = request => {
      requests.push(request.url);
      if (request.url.includes('/show/')) pending = request;
      else request.onload({status:200,finalUrl:'https://cdn.example.test/resolved.jpg',responseText:''});
    };
    const task = installJavclubPreviewController(dom.window.document,dom.window.location);
    await new Promise(resolve => setTimeout(resolve,0));
    assert.equal(dom.window.document.querySelector('#direct img').src,'https://javclub.me/direct.jpg');
    assert.equal(dom.window.document.querySelector('#refer img').src,'https://cdn.example.test/resolved.jpg');
    assert.ok(requests.includes('https://javclub.me/refer/independent-test'));
    assert.equal(requests.filter(url=>url.includes('/show/')).length,1);
    pending.onload({status:200,finalUrl:pending.url,responseText:'<img id="image" src="https://img1.pixhost.to/images/999/slow.jpg">'});
    await task;
  } finally {restore();dom.window.close();}
});

test('JavClub pause leaves local refer untouched while explicit external images still load', async () => {
  const dom = new JSDOM('<article class="entry"><div class="entry-content"><p>Preview:</p><a id="external" href="https://cdn.example.test/full.jpg"><img src="https://cdn.example.test/thumb.jpg"></a><a id="local" href="/refer/example.jpg"><img src="https://cdn.example.test/thumbnail.jpg"></a><a id="localImage" href="/same.jpg"><img src="/small.jpg"></a></div></article>', {url:'https://javclub.me/456.html', pretendToBeVisual:true});
  const restore = installDomGlobals(dom.window);
  try {
    globalThis.GM_getValue = (key, fallback) => key === 'x1080x-ex:automatic-request-stop:javclub' ? {status:429,until:Date.now()+60000} : fallback;
    let requests = 0;
    globalThis.GM_xmlhttpRequest = () => { requests++; };
    await installJavclubPreviewController(dom.window.document, dom.window.location);
    const doc = dom.window.document;
    assert.equal(doc.querySelector('#external img').src, 'https://cdn.example.test/full.jpg');
    assert.equal(doc.querySelector('#external img').loading, 'eager');
    assert.equal(doc.querySelector('#local').href, 'https://javclub.me/refer/example.jpg');
    assert.equal(doc.querySelector('#local img').src, 'https://cdn.example.test/thumbnail.jpg');
    assert.equal(doc.querySelector('#localImage img').src, 'https://javclub.me/small.jpg');
    assert.equal(requests, 0);
  } finally { restore(); dom.window.close(); }
});


test('external lazy thumbnail inside an unresolved refer is activated without changing or requesting the link', () => {
  const dom = new JSDOM('<article><div class="entry-content"><p>Preview:</p><a href="/refer/token"><img src="data:image/gif;base64,R0lGODlhAQABAIAAAAUEBA==" data-src="https://cdn.example.test/thumb.jpg"></a></div></article>', {url:'https://javclub.me/456.html'});
  const doc = dom.window.document;
  expandHdblogPreviewImages(doc, dom.window.location, {externalOnly:true});
  assert.equal(doc.querySelector('img').src, 'https://cdn.example.test/thumb.jpg');
  assert.equal(doc.querySelector('img').loading, 'eager');
  assert.equal(doc.querySelector('a').href, 'https://javclub.me/refer/token');
  dom.window.close();
});
test('controller handles Preview inserted after initialization without a recurring scan', async () => {
  const dom = new JSDOM('<article><div class="entry-content"><p>Preview:</p></div></article>', {url:'https://javclub.me/987.html'});
  const restore = installDomGlobals(dom.window);
  try {
    const doc = dom.window.document;
    await installJavclubPreviewController(doc, dom.window.location);
    doc.querySelector('.entry-content').insertAdjacentHTML('beforeend','<a href="https://late.example.test/full.jpg"><img src="https://late.example.test/thumb.jpg"></a>');
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(doc.querySelector('img').src,'https://late.example.test/full.jpg');
    assert.equal(doc.querySelector('img').loading,'eager');
  } finally { restore(); dom.window.close(); }
});
test('lazy image URL is preferred over a generic HTTP placeholder', () => {
  const dom = new JSDOM('<article><p>Preview:</p><img src="https://cdn.example.test/blank.jpg" data-actualsrc="https://cdn.example.test/actual.jpg"></article>',{url:'https://javclub.me/987.html'});
  expandHdblogPreviewImages(dom.window.document, dom.window.location, {externalOnly:true});
  assert.equal(dom.window.document.querySelector('img').src,'https://cdn.example.test/actual.jpg');
  dom.window.close();
});
