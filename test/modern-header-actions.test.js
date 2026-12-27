import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import {
  ensureModernResourceActionGroup,
  placeModernResourceActionButton,
  ensureModernDownloadStatus,
  renderModernDownloadButton,
} from '../src/modern-header-actions.js';

function headerDom() {
  return new JSDOM(`<!doctype html><html><body>
    <header class="thread-header">
      <div class="thread-header-nums"><span class="thread-header-actions"><div class="thread-actions">
        <button class="button secondary dock-side small">收藏</button>
        <button class="button dock-main small">回复主题</button>
      </div></span></div>
      <h1><span class="topic-tags">BT</span>FNS-267 [BT] 示例标题</h1>
    </header>
  </body></html>`, { url: 'https://1080xin.com/resources/ResourceID' });
}

test('modern resource actions are grouped in stable download/search/copy order immediately before favorite', () => {
  const dom = headerDom();
  const doc = dom.window.document;
  const favorite = doc.querySelector('.dock-side');
  const download = doc.createElement('button');
  download.id = 'x1080x-ex-download';
  const search = doc.createElement('button');
  search.id = 'x1080x-ex-agaghhh-hdblog-search';
  const copy = doc.createElement('button');
  copy.id = 'x1080x-ex-agaghhh-copy-code';
  const preview = doc.createElement('button');
  preview.id = 'x1080x-ex-agaghhh-preview-toggle';

  placeModernResourceActionButton(doc, copy);
  placeModernResourceActionButton(doc, search);
  placeModernResourceActionButton(doc, preview);
  placeModernResourceActionButton(doc, download);

  const group = doc.getElementById('x1080x-ex-resource-actions');
  assert.ok(group);
  assert.equal(group.parentElement, doc.querySelector('.thread-actions'));
  assert.equal(group.nextElementSibling, favorite);
  assert.deepEqual([...group.children].map((button) => button.id), [
    'x1080x-ex-download',
    'x1080x-ex-agaghhh-hdblog-search',
    'x1080x-ex-agaghhh-preview-toggle',
    'x1080x-ex-agaghhh-copy-code',
  ]);
  assert.equal(download.style.float, 'none');
  assert.equal(copy.style.margin, '0px');
  dom.window.close();
});

test('download details reserve the flexible space before actions and the button keeps a fixed width', () => {
  const dom = headerDom();
  const doc = dom.window.document;
  const status = ensureModernDownloadStatus(doc);
  const actions = doc.querySelector('.thread-header-actions');
  assert.equal(status.nextElementSibling, actions);
  assert.equal(status.style.flex, '1 1 0px');
  assert.equal(status.style.minWidth, '0');
  assert.equal(status.style.contain, 'inline-size');
  assert.equal(status.style.overflow, 'hidden');
  const button = doc.createElement('button');
  button.id = 'x1080x-ex-download';
  placeModernResourceActionButton(doc, button);
  const width = button.style.width;
  renderModernDownloadButton(button, 'progress', '1/3');
  status.textContent = '已处理 3/3 · 已保存 2 · 失败 1';
  placeModernResourceActionButton(doc, button);
  assert.equal(button.style.width, width);
  assert.equal(width, '44px');
  assert.equal(button.textContent, '1/3');
  assert.equal(button.querySelector('svg').getAttribute('data-icon'), 'progress');
  renderModernDownloadButton(button, 'done', '3/3');
  assert.equal(button.style.width, width);
  assert.equal(ensureModernDownloadStatus(doc), status);
  assert.equal(status.nextElementSibling, actions);
  dom.window.close();
});

test('modern action group is recreated before favorite after React replaces the header action area', () => {
  const dom = headerDom();
  const doc = dom.window.document;
  const oldDownload = doc.createElement('button');
  oldDownload.id = 'x1080x-ex-download';
  placeModernResourceActionButton(doc, oldDownload);
  doc.querySelector('.thread-actions').outerHTML = `<div class="thread-actions">
    <button class="button secondary dock-side small">收藏</button>
    <button class="button dock-main small">回复主题</button>
  </div>`;

  const newDownload = doc.createElement('button');
  newDownload.id = 'x1080x-ex-download';
  placeModernResourceActionButton(doc, newDownload);
  const group = ensureModernResourceActionGroup(doc);
  assert.equal(group.parentElement, doc.querySelector('.thread-actions'));
  assert.equal(group.nextElementSibling, doc.querySelector('.dock-side'));
  assert.equal(group.firstElementChild, newDownload);
  dom.window.close();
});

test('late toolbar keeps compact buttons and moves the original group without losing state', () => {
  const dom = headerDom();
  const doc = dom.window.document;
  const actions = doc.querySelector('.thread-actions');
  actions.remove();
  const buttons = ['download', 'agaghhh-hdblog-search', 'agaghhh-preview-toggle', 'agaghhh-copy-code'].map(id => {
    const button = doc.createElement('button');
    button.id = 'x1080x-ex-' + id;
    placeModernResourceActionButton(doc, button);
    return button;
  });
  const group = doc.querySelector('h1').nextElementSibling;
  assert.equal(group.style.width, 'max-content');
  assert.deepEqual([...group.children], buttons);
  for (const button of buttons) {
    const width = button === buttons[0] ? '44px' : '38px';
    assert.equal(button.style.width, width);
    assert.equal(button.style.maxWidth, width);
    assert.equal(button.style.height, '36px');
  }
  renderModernDownloadButton(buttons[0], 'progress', '1/3');
  doc.querySelector('.thread-header-actions').append(actions);
  placeModernResourceActionButton(doc, buttons[2]);
  assert.equal(actions.firstElementChild, group);
  assert.equal(group.nextElementSibling, actions.querySelector('.dock-side'));
  assert.deepEqual([...group.children], buttons);
  assert.equal(buttons[0].dataset.downloadState, 'progress');
  assert.equal(doc.querySelectorAll('#x1080x-ex-resource-actions').length, 1);
  dom.window.close();
});
