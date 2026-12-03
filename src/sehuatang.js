import { DOWNLOAD_ICON_PATH } from './download-icon.js';
import { organizeSettingsPanel } from './settings-layout.js';
import { downloadSehuatangNamedTxtBlob } from './sehuatang-download.js';
import { saveDownloadBlob } from './blob-download.js';
const PREFIX = 'x1080x-ex:sehuatang-';
export const SHT_ATTACHMENTS_ENABLED_KEY = PREFIX + 'attachments-enabled';
export const SHT_DOWNLOAD_ENABLED_KEY = PREFIX + 'attachment-download-enabled';
export const SHT_ED2K_EXPORT_ENABLED_KEY = PREFIX + 'ed2k-export-enabled';
export const SHT_RENAME_TXT_ENABLED_KEY = PREFIX + 'rename-txt-by-title-enabled';
export const SHT_REPLY_ENABLED_KEY = PREFIX + 'quick-reply-enabled';
export const SHT_HIDDEN_NOTICE_ENABLED_KEY = PREFIX + 'reply-hidden-notice-enabled';
export const SHT_REPLY_PHRASE_KEY = PREFIX + 'reply-phrase';
export const SHT_POSITION_KEY = PREFIX + 'toolbar-position';
export const DEFAULT_SHT_REPLY_PHRASE = '感谢楼主分享，辛苦了！';
const TOOLBAR_ID = 'x1080x-ex-sehuatang-toolbar';
const PANEL_ID = 'x1080x-ex-sehuatang-settings';
const LOCATE_HASH = '#x1080x-ex-locate-attachments';
const DOWNLOAD_HASH = '#x1080x-ex-download-attachments';

function read(key, fallback) {
  return typeof GM_getValue === 'function' ? GM_getValue(key, fallback) : fallback;
}

function save(key, value) {
  if (typeof GM_setValue === 'function') GM_setValue(key, value);
}

export function isSehuatangHost(location = globalThis.location) {
  return /^(www\.)?sehuatang\.org$/i.test(location?.hostname || '');
}

export function getSehuatangSettings() {
  const phrase = read(SHT_REPLY_PHRASE_KEY, DEFAULT_SHT_REPLY_PHRASE);
  return {
    attachments: read(SHT_ATTACHMENTS_ENABLED_KEY, true) !== false,
    download: read(SHT_DOWNLOAD_ENABLED_KEY, true) !== false,
    ed2kExport: read(SHT_ED2K_EXPORT_ENABLED_KEY, true) !== false,
    renameText: read(SHT_RENAME_TXT_ENABLED_KEY, true) !== false,
    reply: read(SHT_REPLY_ENABLED_KEY, true) !== false,
    hiddenNotice: read(SHT_HIDDEN_NOTICE_ENABLED_KEY, true) !== false,
    phrase: typeof phrase === 'string' ? phrase : DEFAULT_SHT_REPLY_PHRASE,
  };
}

function isThread(location) {
  return /^\/thread-\d+-\d+-\d+\.html$/i.test(location.pathname)
    || (location.pathname.endsWith('/forum.php')
      && new URLSearchParams(location.search).get('mod') === 'viewthread'
      && /^\d+$/.test(new URLSearchParams(location.search).get('tid') || ''));
}

function originalPost(document) {
  const floor = [...document.querySelectorAll('#postlist [id^="postnum"]')]
    .find((node) => /^(楼主|樓主|1\s*#|1\s*楼)$/.test(node.textContent.trim()));
  const id = floor?.id.replace(/^postnum/, '');
  return id ? document.getElementById('post_' + id) || document.getElementById('pid' + id) : null;
}

export function hasSehuatangReplyHiddenContent(document) {
  const post = originalPost(document);
  if (!post) return false;
  const body = post.querySelector('[id^="postmessage_"]');
  return [...(body?.querySelectorAll('.locked') || [])].some((node) => {
    if (node.closest('.quote, blockquote, .tip, [id$="_menu"]')) return false;
    const text = node.textContent.replace(/\s+/g, '');
    if (!/[隐隱]藏/.test(text) || !/回[复覆復]/.test(text)) return false;
    for (let element = node; element && post.contains(element); element = element.parentElement) {
      const style = document.defaultView?.getComputedStyle(element);
      if (element.hidden || style?.display === 'none' || style?.visibility === 'hidden') return false;
    }
    return true;
  });
}

// Export only visible, user-authorized resource code blocks in the original post.
const ED2K_EXPORT_SELECTOR = '[data-x1080x-ed2k-export]';
const ed2kDownloadStates = new WeakMap();
const ed2kControls = new WeakMap();
const ed2kPending = new WeakSet();

export function extractEd2kLinks(text) {
  const links = String(text || '').match(/ed2k:\/\/\|file\|[^|\r\n]+\|\d+\|[a-f0-9]{32}\|\//gi) || [];
  const seen = new Set();
  return links.filter(link => {
    const parts = link.split('|');
    const key = parts[3] + ':' + parts[4].toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function isVisibleResourceNode(node, body) {
  if (node.closest('.quote, blockquote, .locked, .tip, [id$="_menu"], [hidden]')) return false;
  for (let el = node; el && body.contains(el); el = el.parentElement) {
    const style = node.ownerDocument.defaultView?.getComputedStyle(el);
    if (style?.display === 'none' || style?.visibility === 'hidden') return false;
  }
  return true;
}

export function collectSehuatangEd2kBlocks(document) {
  const body = originalPost(document)?.querySelector('[id^="postmessage_"]');
  if (!body) return [];
  const blocks = [...body.querySelectorAll('.blockcode, pre')].filter(node =>
    !node.parentElement?.closest('.blockcode, pre') && isVisibleResourceNode(node, body));
  return blocks.flatMap(block => {
    const rows = [...block.querySelectorAll('li')];
    const nodes = rows.length ? rows : [block];
    const text = nodes.filter(node => isVisibleResourceNode(node, body)).map(node => {
      const walker = document.createTreeWalker(node, 4);
      const chunks = [];
      while (walker.nextNode()) {
        const parent = walker.currentNode.parentElement;
        if (parent && !parent.closest(ED2K_EXPORT_SELECTOR)
          && !parent.closest('script, style, em') && isVisibleResourceNode(parent, body)) {
          chunks.push(walker.currentNode.nodeValue);
        }
      }
      const hrefs = [...node.querySelectorAll('a[href^="ed2k:" i]')]
        .filter(anchor => isVisibleResourceNode(anchor, body)).map(anchor => anchor.getAttribute('href'));
      return [chunks.join(''), ...hrefs].join('\n');
    }).join('\n');
    const links = extractEd2kLinks(text);
    return links.length ? [{ block, links }] : [];
  });
}

function createEd2kControl(document, block, count, floating = false) {
  const button = document.createElement('button');
  button.type = 'button';
  const kind = floating ? 'floating' : 'inline';
  if (floating) button.dataset.action = 'download-ed2k';
  else {
    button.dataset.x1080xEd2kExport = '1';
    button.style.cssText = 'display:inline-flex!important;align-items:center;margin:4px 8px;padding:4px 10px;border:1px solid #cbd5e1;border-radius:6px;background:#f8fafc;color:#2563eb;font:inherit;cursor:pointer;vertical-align:middle;position:relative';
  }
  const controls = ed2kControls.get(block) || {};
  ed2kControls.set(block, controls);
  const paint = (error = '') => {
    const state = ed2kDownloadStates.get(block);
    const pending = ed2kPending.has(block);
    button.disabled = pending;
    button.dataset.downloadState = state || 'idle';
    button.textContent = pending ? '正在下载…' : state === 'saved' ? '✓ 已下载 TXT'
      : state === 'started' ? '✓ 已发起下载' : error ? '下载失败，点击重试'
      : floating ? '下载 ED2K TXT（' + count + ' 条）' : '下载 TXT';
    button.title = error || (state === 'saved' ? '已确认下载' : state === 'started' ? '已提交下载，请查看浏览器下载列表' : '导出当前资源区块的 ED2K 链接');
    button.style.background = state ? '#dcfce7' : '#f8fafc';
    button.style.color = state ? '#166534' : '#2563eb';
  };
  controls[kind] = { button, paint };
  const sync = error => Object.values(controls).forEach(control => control.paint(error));
  paint();
  button.addEventListener('click', async () => {
    if (!getSehuatangSettings().ed2kExport || ed2kPending.has(block)) return;
    const current = collectSehuatangEd2kBlocks(document);
    const entry = current.find(item => item.block === block);
    if (!entry) return;
    const name = sehuatangAttachmentDownloadName(document, 'ED2K.txt', true);
    const ordinal = current.indexOf(entry) + 1;
    const filename = current.length > 1 ? name.replace(/\.txt$/i, ' (' + ordinal + ').txt') : name;
    ed2kPending.add(block);
    sync();
    let error = '';
    try {
      const blob = new document.defaultView.Blob([entry.links.join('\r\n') + '\r\n'], { type: 'text/plain;charset=utf-8' });
      const result = await saveDownloadBlob(blob, filename, document, { browserDownload: true });
      ed2kDownloadStates.set(block, result.confirmed ? 'saved' : 'started');
    } catch (cause) {
      error = '下载失败：' + (cause?.message || String(cause));
    } finally {
      ed2kPending.delete(block);
      sync(error);
    }
  });
  return button;
}

export function installSehuatangEd2kExport(document) {
  if (!getSehuatangSettings().ed2kExport) {
    document.querySelectorAll(ED2K_EXPORT_SELECTOR).forEach(button => button.remove());
    return [];
  }
  const blocks = collectSehuatangEd2kBlocks(document);
  const active = new Set(blocks.map(({ block }) => block));
  document.querySelectorAll(ED2K_EXPORT_SELECTOR).forEach(button => {
    if (!active.has(button.closest('.blockcode, pre') || button.previousElementSibling)) button.remove();
  });
  blocks.forEach(({ block, links }) => {
    let button = block.querySelector(ED2K_EXPORT_SELECTOR);
    if (!button && block.nextElementSibling?.matches(ED2K_EXPORT_SELECTOR)) button = block.nextElementSibling;
    if (button) return;
    button = createEd2kControl(document, block, links.length);
    const copy = block.querySelector('em, [onclick*="copycode"], [onclick*="copyCode"]');
    if (copy) copy.after(button);
    else if (block.matches('pre')) block.after(button);
    else block.append(button);
  });
  return blocks;
}

export function collectSehuatangAttachments(document) {
  const post = originalPost(document);
  if (!post) return [];
  const seen = new Set();
  return [...post.querySelectorAll('a[href]')].flatMap((link) => {
    // Only native file attachments; do not include preview images, menu copies or replies.
    if (link.querySelector('img') || link.closest('[id$="_menu"], .tip, .pattimg')) return [];
    let url;
    try { url = new URL(link.getAttribute('href'), document.baseURI); } catch { return []; }
    const aid = url.searchParams.get('aid');
    if (url.origin !== document.location.origin || !aid
      || !(url.pathname.endsWith('/attachment.php')
        || (url.pathname.endsWith('/forum.php') && url.searchParams.get('mod') === 'attachment'))
      || seen.has(aid)) return [];
    seen.add(aid);
    return [{ link, name: link.textContent.trim() || '附件 ' + (seen.size) }];
  });
}

export function sehuatangFirstPageUrl(location, action = 'locate') {
  const url = new URL(location.href);
  url.pathname = url.pathname.replace(/^(\/thread-\d+)-\d+-(\d+\.html)$/i, '$1-1-$2');
  for (const key of ['page', 'authorid', 'ordertype', 'pid', 'goto']) url.searchParams.delete(key);
  if (url.pathname.endsWith('/forum.php')) url.searchParams.set('page', '1');
  url.hash = action === 'download' ? DOWNLOAD_HASH : LOCATE_HASH;
  return url.href;
}

function createSehuatangButton(document, text, action) {
  const node = document.createElement('button');
  node.type = 'button';
  node.textContent = text;
  node.dataset.action = action;
  return node;
}

function focusAttachment(link) {
  link.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  link.focus({ preventScroll: true });
  link.animate?.([
    { outline: '4px solid #f59e0b', backgroundColor: '#fef3c7' },
    { outline: '4px solid #f59e0b', backgroundColor: '#fef3c7', offset: .8 },
    { outline: '0 solid transparent', backgroundColor: 'transparent' },
  ], { duration: 2500 });
}

// A post may contain both a file-list TXT and the actual resource TXT.
// Never rename both to the same title: preserve directory-list filenames.
// ASCII '/' cannot be saved in a Windows filename: replace with '／'.
export function sehuatangAttachmentDownloadName(document, filename, enabled = getSehuatangSettings().renameText) {
  const original = String(filename || '').trim();
  if (!enabled || !/\.txt$/i.test(original)
    || /(?:目录(?:树)?|目錄(?:樹)?|清单|清單|文件列表|readme|file[\s_-]*list)/iu.test(original)) return original;
  const heading = String(document?.querySelector('#thread_subject')?.textContent || '').trim();
  if (!heading) return original;
  const title = heading.replace(/^(?:【[^】]*(?:ED2K|整理)[^】]*】\s*)+/iu, '').trim();
  if (!title) return original;
  const replacements = { '\\': '＼', '/': '／', ':': '：', '*': '＊', '?': '？',
    '"': '＂', '<': '〈', '>': '〉', '|': '｜' };
  const safeTitle = title.replace(/[\\/:*?"<>|]/g, (char) => replacements[char])
    .replace(/[\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ')
    .replace(/[.\s]+$/g, '').slice(0, 180).replace(/[.\s]+$/g, '');
  return safeTitle ? safeTitle + '.txt' : original;
}

// Restore the v1.10.46 native, user-gesture download behavior.
// The same-origin download attribute is important: without it, Discuz
// attachments with target="_blank" may open a new tab instead of downloading.
// Do not fetch attachment bytes: extra requests have returned HTTP 403.
// The suggested name is best effort only; Content-Disposition filename wins.
export function downloadSehuatangAttachment(document, link) {
  if (!getSehuatangSettings().download) {
    return '附件下载已关闭，请在「⚙️ 98堂设置」中开启。';
  }
  const file = collectSehuatangAttachments(document).find((entry) => entry.link === link);
  if (!file) {
    return '附件链接已变化，请重新选择楼主附件。';
  }
  const suggested = sehuatangAttachmentDownloadName(document, file.name);
  const originalDownload = link.getAttribute('download');
  link.setAttribute('download', suggested);
  try {
    // Keep the signed URL, target and native handlers unchanged.
    // The click must run synchronously inside the user's click gesture.
    link.click();
  } finally {
    if (originalDownload === null) link.removeAttribute('download');
    else link.setAttribute('download', originalDownload);
  }
  return '已触发网站后台附件下载，请查看浏览器下载列表（服务器可能使用原文件名）。';
}

// Use the site's own button, form validation and result UI. No direct POST or automatic retry.
export function submitSehuatangQuickReply(document, phrase) {
  const editor = document.getElementById('fastpostmessage');
  const submit = document.getElementById('fastpostsubmit');
  const form = document.getElementById('fastpostform');
  if (!editor || !submit || !form?.contains(editor) || !form.contains(submit)
    || editor.disabled || editor.readOnly || submit.disabled) {
    document.getElementById('f_pst')?.scrollIntoView?.({ block: 'center' });
    return { submitted: false, message: '快捷回复不可用，请先登录或查看网站的回复权限提示。' };
  }
  const text = String(phrase || '').trim();
  if (!text) return { submitted: false, message: '请先在「⚙️ 98堂设置」中填写回复短语。' };
  if (editor.value.trim()) {
    editor.scrollIntoView?.({ block: 'center' });
    editor.focus({ preventScroll: true });
    return { submitted: false, message: '回复框已有草稿，已保留；请在原回复框检查并发表。' };
  }
  const view = document.defaultView;
  editor.value = text;
  editor.dispatchEvent(new view.Event('input', { bubbles: true }));
  editor.dispatchEvent(new view.Event('change', { bubbles: true }));
  form.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  // Discuz initializes reply rules/captcha from the native button's mouseover handler.
  submit.dispatchEvent(new view.MouseEvent('mouseover', { bubbles: true }));
  submit.click();
  return { submitted: true, message: '已交给网站发表，请查看原生回复结果；如需验证码请手动完成。' };
}

export function openSehuatangSettings(document = globalThis.document, { embedded = false, onSaved } = {}) {
  if (!document?.body) return null;
  document.getElementById(PANEL_ID)?.remove();
  const settings = getSehuatangSettings();
  const overlay = document.createElement('div');
  overlay.id = PANEL_ID;
  Object.assign(overlay.style, { position: 'fixed', inset: '0', zIndex: '2147483646',
    display: 'grid', placeItems: 'center', padding: '16px', background: '#0006' });
  const form = document.createElement('form');
  Object.assign(form.style, { width: 'min(440px, 100%)', maxHeight: '85vh', overflow: 'auto',
    padding: '24px', boxSizing: 'border-box', background: '#fff', color: '#222',
    borderRadius: '12px', font: '14px/1.7 system-ui, sans-serif' });
  form.innerHTML = `
    <h2 style="margin:0 0 18px;font-size:20px">98堂设置</h2>
    <div>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:12px">
        <input type="checkbox" data-setting="attachments" style="margin-top:3px">
        <span><strong>附件定位图标</strong><small style="display:block;color:#64748b;margin-top:3px">在楼主附件旁显示定位按钮，点击跳到对应附件。</small></span>
      </label>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:12px">
        <input type="checkbox" data-setting="download" style="margin-top:3px">
        <span><strong>附件下载图标</strong><small style="display:block;color:#64748b;margin-top:3px">主要 TXT 通过脚本管理器读取 Blob 并按标题下载；其他附件仍沿用网站原生下载，权限规则不变。</small></span>
      </label>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:12px">
        <input type="checkbox" data-setting="rename-text" style="margin-top:3px">
        <span><strong>下载 TXT 附件按帖子标题命名</strong><small style="display:block;color:#64748b;margin-top:3px">默认开启。主要 TXT 优先通过脚本管理器读取 Blob 并按帖子标题下载，无需选择 Chrome 下载文件夹；目录、清单及 ZIP 保持原名和原生下载方式。读取失败后，本页再次下载该附件时使用网站原生下载。</small></span>
      </label>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:12px">
        <input type="checkbox" data-setting="ed2k-export" style="margin-top:3px">
        <span><strong>ED2K 资源链接导出 TXT</strong><small style="display:block;color:#64748b;margin-top:3px">楼主可见资源代码区旁添加下载按钮，按帖子标题保存合法授权链接，不下载实际资源。</small></span>
      </label>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:12px">
        <input type="checkbox" data-setting="hidden-notice" style="margin-top:3px">
        <span><strong>回复后可见内容提示</strong><small style="display:block;color:#64748b;margin-top:3px">提示楼主回复后可见的内容，不会自动绕过限制。</small></span>
      </label>
    </div>
    <div>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:12px">
        <input type="checkbox" data-setting="reply" style="margin-top:3px">
        <span><strong>快捷回复按钮</strong><small style="display:block;color:#64748b;margin-top:3px">点击后交由网站发表，已有草稿不会被覆盖；验证码和权限仍由网站处理。</small></span>
      </label>
      <label style="display:block;margin-bottom:12px">
        <span style="display:block;font-weight:600;margin-bottom:7px">快捷回复短语</span>
        <textarea data-setting="phrase" rows="3" placeholder="输入快捷回复内容"
          style="display:block;width:100%;box-sizing:border-box;padding:9px 11px;border:1px solid #cbd5e1;border-radius:7px;resize:vertical;font:inherit"></textarea>
        <small style="display:block;color:#64748b;margin-top:5px">保存后，下次点击快捷回复会使用此短语。</small>
      </label>
    </div>
    <div>
      <div data-setting="floating-position">
        <p style="color:#64748b;margin:0 0 12px">浮动栏显示楼主附件，支持定位、下载和快捷回复。拖动顶部可以移动并记住位置，滚动页面时仍可见。</p>
        <button type="button" data-action="reset-position">重置浮动栏位置</button>
        <small style="display:block;color:#64748b;margin-top:8px">点击后需保存设置才会恢复默认位置。</small>
      </div>
    </div>
    <div style="display:flex;justify-content:flex-end;gap:12px;margin-top:20px">
      <button type="button" data-action="cancel" style="padding:7px 14px">取消</button>
      <button type="submit" style="padding:7px 16px;font-weight:600">保存</button>
    </div>`;
  organizeSettingsPanel(form, [
    { key: 'attachments', title: '附件功能', description: '附件定位、下载和内容提示',
      settings: ['attachments', 'download', 'rename-text', 'ed2k-export', 'hidden-notice'] },
    { key: 'reply', title: '快捷回复', description: '启用快捷回复并设置回复短语',
      settings: ['reply', 'phrase'] },
    { key: 'position', title: '浮动栏位置', description: '浮动按钮的位置管理',
      settings: ['floating-position'] },
  ]);

  const field = (name) => form.querySelector(`[data-setting="${name}"]`);
  field('attachments').checked = settings.attachments;
  field('download').checked = settings.download;
  field('ed2k-export').checked = settings.ed2kExport;
  field('rename-text').checked = settings.renameText;
  field('reply').checked = settings.reply;
  field('hidden-notice').checked = settings.hiddenNotice;
  field('phrase').value = settings.phrase;
  let resetPosition = false;
  form.querySelector('[data-action="reset-position"]').addEventListener('click', (event) => {
    resetPosition = true;
    event.target.textContent = '保存后恢复默认位置';
  });
  form.querySelector('[data-action="cancel"]').addEventListener('click', () => overlay.remove());
  overlay.addEventListener('click', (event) => { if (event.target === overlay) overlay.remove(); });
  overlay.addEventListener('keydown', (event) => { if (event.key === 'Escape') overlay.remove(); });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (field('reply').checked && !field('phrase').value.trim()) {
      field('phrase').setCustomValidity('请填写回复短语，或关闭快捷回复按钮。');
      field('phrase').reportValidity();
      return;
    }
    save(SHT_ATTACHMENTS_ENABLED_KEY, field('attachments').checked);
    save(SHT_DOWNLOAD_ENABLED_KEY, field('download').checked);
    save(SHT_ED2K_EXPORT_ENABLED_KEY, field('ed2k-export').checked);
    save(SHT_RENAME_TXT_ENABLED_KEY, field('rename-text').checked);
    save(SHT_REPLY_ENABLED_KEY, field('reply').checked);
    save(SHT_HIDDEN_NOTICE_ENABLED_KEY, field('hidden-notice').checked);
    save(SHT_REPLY_PHRASE_KEY, field('phrase').value.trim());
    if (resetPosition) save(SHT_POSITION_KEY, null);
    overlay.remove();
    if (typeof onSaved === 'function') onSaved();
    if (isSehuatangHost(document.defaultView?.location)) installSehuatangToolbar(document);
  });
  field('phrase').addEventListener('input', () => field('phrase').setCustomValidity(''));
  field('reply').addEventListener('change', () => field('phrase').setCustomValidity(''));
  overlay.append(form);
  if (!embedded) document.body.append(overlay);
  return overlay;
}

const installations = new WeakMap();
const initiatedAttachmentsByDocument = new WeakMap();
const nativeRetryAttachmentsByDocument = new WeakMap();

export function installSehuatangToolbar(document) {
  installations.get(document)?.();
  document.getElementById(TOOLBAR_ID)?.remove();
  const view = document.defaultView;
  const initiatedAttachments = initiatedAttachmentsByDocument.get(document) || new Map();
  initiatedAttachmentsByDocument.set(document, initiatedAttachments);
  const nativeRetryAttachments = nativeRetryAttachmentsByDocument.get(document) || new Set();
  nativeRetryAttachmentsByDocument.set(document, nativeRetryAttachments);
  const settings = getSehuatangSettings();
  if (!isSehuatangHost(view.location) || !isThread(view.location)) return null;
  let ed2kEntries = installSehuatangEd2kExport(document);
  if (!settings.attachments && !settings.download && !settings.reply && !ed2kEntries.length
      && !(settings.hiddenNotice && hasSehuatangReplyHiddenContent(document))) return null;
  const host = document.createElement('div');
  host.id = TOOLBAR_ID;
  Object.assign(host.style, { position: 'fixed', zIndex: '2147483640', width: '220px', maxWidth: 'calc(100vw - 16px)' });
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
    :host{font:13px/1.5 system-ui,sans-serif;color:#334155;color-scheme:light}
    *{box-sizing:border-box} .bar{padding:8px;background:#fff;border:1px solid #e2e8f0;border-radius:12px;box-shadow:0 6px 24px #0f172a26;max-height:calc(100vh - 16px);overflow-y:auto}
    .handle{cursor:move;touch-action:none;user-select:none;text-align:center;font-size:12px;color:#64748b;padding:2px 0 8px}
    button{font:inherit;cursor:pointer;border:1px solid #dbe3ee;border-radius:7px;background:#f8fafc;color:#334155;padding:9px 7px;width:100%;text-align:left;overflow-wrap:anywhere}
    button:hover{background:#eff6ff;border-color:#93c5fd}button:focus-visible{outline:2px solid #2563eb}
    .actions{display:flex;justify-content:center}.ed2k-actions{display:grid;gap:5px;margin-bottom:8px}.ed2k-actions:empty{display:none}.ed2k-actions button{text-align:center;font-weight:600}
    button[data-action="reply"]{width:auto;max-width:100%;min-width:112px;display:inline-flex;align-items:center;justify-content:center;padding:7px 14px;border-radius:999px;font-weight:600;background:linear-gradient(135deg,#3b82f6,#2563eb);color:#fff;border-color:#2563eb;box-shadow:0 2px 6px #2563eb26}
    button[data-action="reply"]:hover{background:linear-gradient(135deg,#2563eb,#1d4ed8)}button:disabled{opacity:.55;cursor:wait}
    .attachments{margin-bottom:12px}.attachments[hidden]{display:none}
    .attachment-list{max-height:40vh;overflow-y:auto;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px}
    .choices:empty{display:none}.files-heading{font-size:12px;color:#64748b;margin-bottom:6px}
    .attachment-row,.hidden-notice{height:56px;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:6px;padding:8px;box-sizing:border-box}
    .attachment-row+.attachment-row,.choices:not(:empty)+.hidden-notice:not(:empty){border-top:1px solid #e2e8f0}
    .attachment-name{min-width:0;overflow-wrap:anywhere;font-size:12px;line-height:18px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
    .file-actions{display:flex;gap:4px}.file-actions button{width:28px;height:28px;padding:5px;display:grid;place-items:center;flex:none}
    .file-actions svg,.attachment-lock svg{width:16px;height:16px;display:block}
    .file-actions button[data-download-state="started"]{background:#eef2ff;border-color:#a5b4fc;color:#4338ca}
    .file-actions button[data-download-state="saved"]{background:#dcfce7;border-color:#86efac;color:#166534}
    .hidden-notice{color:#475569;font-size:12px;line-height:18px}
    .hidden-notice:empty{display:none}.hidden-notice strong{display:block;font-weight:600}.hidden-notice small{display:block;font-size:11px;color:#64748b;line-height:16px;margin-top:2px}
    .attachment-lock{width:28px;height:28px;display:grid;place-items:center;border:1px solid #dbe3ee;border-radius:7px;background:#f8fafc;color:#94a3b8}
    .status{font-size:12px;max-height:25vh;overflow:auto;overflow-wrap:anywhere}.status:empty{display:none}
  </style><div class="bar"><div class="handle" title="拖动移动；双击打开98堂设置">⠿ 98堂助手</div><section class="attachments" hidden><div class="files-heading"></div><div class="attachment-list"><div class="choices"></div><div class="hidden-notice" role="note"></div></div></section><div class="actions"></div><div class="status" role="status" aria-live="polite"></div></div>`;
  const actions = root.querySelector('.actions');
  const ed2kActions = document.createElement('div');
  ed2kActions.className = 'ed2k-actions';
  actions.before(ed2kActions);
  let renderedEd2k = [];
  const renderEd2kActions = () => {
    if (ed2kEntries.length === renderedEd2k.length && ed2kEntries.every((entry, i) => entry.block === renderedEd2k[i].block && entry.links.length === renderedEd2k[i].links.length)) return;
    renderedEd2k = ed2kEntries;
    ed2kActions.replaceChildren(...ed2kEntries.map(({ block, links }) => createEd2kControl(document, block, links.length, true)));
  };
  const choices = root.querySelector('.choices');
  const attachmentsSection = root.querySelector('.attachments');
  const filesHeading = root.querySelector('.files-heading');
  const hiddenNotice = root.querySelector('.hidden-notice');
  const status = root.querySelector('.status');
  const handle = root.querySelector('.handle');
  handle.addEventListener('dblclick', () => openSehuatangSettings(document));
  let position = read(SHT_POSITION_KEY, null);
  let drag = null;
  const place = () => {
    const rect = host.getBoundingClientRect();
    const content = document.getElementById('ct') || document.getElementById('wp');
    const edge = content?.getBoundingClientRect().right;
    const x = position?.x ?? (edge ? edge + 18 : view.innerWidth - rect.width - 18);
    const y = position?.y ?? view.innerHeight * .36;
    host.style.left = Math.max(8, Math.min(Number.isFinite(x) ? x : 8, view.innerWidth - rect.width - 8)) + 'px';
    host.style.top = Math.max(8, Math.min(Number.isFinite(y) ? y : 8, view.innerHeight - rect.height - 8)) + 'px';
  };
  handle.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    const rect = host.getBoundingClientRect();
    drag = { x: event.clientX, y: event.clientY, left: rect.left, top: rect.top };
    handle.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  });
  handle.addEventListener('pointermove', (event) => {
    if (!drag) return;
    position = { x: drag.left + event.clientX - drag.x, y: drag.top + event.clientY - drag.y };
    place();
  });
  const finishDrag = () => {
    if (!drag) return;
    drag = null;
    position = { x: parseFloat(host.style.left), y: parseFloat(host.style.top) };
    save(SHT_POSITION_KEY, position);
  };
  handle.addEventListener('pointerup', finishDrag);
  handle.addEventListener('pointercancel', finishDrag);
  handle.addEventListener('lostpointercapture', finishDrag);
  view.addEventListener('resize', place);
  let replyTimer;
  let attachmentObserver;
  installations.set(document, () => {
    view.removeEventListener('resize', place);
    view.clearTimeout(replyTimer);
    attachmentObserver?.disconnect();
    installations.delete(document);
  });
  const renderAttachments = () => {
    choices.replaceChildren();
    hiddenNotice.replaceChildren();
    attachmentsSection.hidden = true;
    filesHeading.textContent = '';
    status.textContent = '';
    const hiddenReply = settings.hiddenNotice && hasSehuatangReplyHiddenContent(document);
    if (hiddenReply) {
      hiddenNotice.innerHTML = '<div><strong>回复后可见</strong><small>隐藏内容（附件或链接）</small></div><span class="attachment-lock" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/></svg></span>';
      filesHeading.textContent = '楼主附件';
      attachmentsSection.hidden = false;
    }
    if (!settings.attachments && !settings.download) {
      place();
      return;
    }
    if (!originalPost(document)) {
      // Never mistake the first reply on page 2 for the original post.
      const action = settings.attachments ? 'locate' : 'download';
      const target = sehuatangFirstPageUrl(view.location, action);
      const current = new URL(view.location.href);
      current.hash = action === 'download' ? DOWNLOAD_HASH : LOCATE_HASH;
      if (target !== current.href) {
        const back = createSehuatangButton(document, '查看楼主附件', 'original-post');
        back.title = '返回主题第一页查看楼主附件列表';
        back.addEventListener('click', () => {
          const currentSettings = getSehuatangSettings();
          if (currentSettings.attachments || currentSettings.download) view.location.assign(target);
        });
        choices.append(back);
        filesHeading.textContent = '楼主附件';
        attachmentsSection.hidden = false;
      }
      else status.textContent = '当前页面未找到楼主正文，请查看网站的权限或隐藏内容提示。';
      place();
      return;
    }
    const attachments = collectSehuatangAttachments(document);
    if (!attachments.length && !hiddenReply && !ed2kEntries.length) status.textContent = '楼主暂无可见文件附件；隐藏或付费附件请按网站提示操作。';
    else if (attachments.length) {
      filesHeading.textContent = `楼主附件（${attachments.length}）`;
      attachmentsSection.hidden = false;
      attachments.forEach(({ link, name }) => {
        const row = document.createElement('div');
        row.className = 'attachment-row';
        const filename = document.createElement('span');
        filename.className = 'attachment-name';
        filename.textContent = name;
        filename.title = name;
        const icons = document.createElement('div');
        icons.className = 'file-actions';
        const addIcon = (action, label, path, handler) => {
          const icon = createSehuatangButton(document, '', action);
          icon.title = label;
          icon.setAttribute('aria-label', label);
          icon.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
          icon.addEventListener('click', handler);
          icons.append(icon);
          return icon;
        };
        if (settings.attachments) addIcon('attachment', `定位附件：${name}`,
          'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0', () => {
            if (getSehuatangSettings().attachments) focusAttachment(link);
          });
        if (settings.download) {
          const downloadName = sehuatangAttachmentDownloadName(document, name, settings.renameText);
          const key = `${link.href}\n${name}`;
          const showNativeRetry = (icon) => {
            icon.title = '使用原生下载：' + name;
            icon.setAttribute('aria-label', icon.title);
          };
          const showInitiated = (icon, confirmed = false) => {
            icon.dataset.downloadState = confirmed ? 'saved' : 'started';
            icon.textContent = confirmed ? '✓' : '↗';
            icon.title = confirmed ? '已确认下载：' + downloadName
              : '已发起网站后台下载或按标题提交保存（请查看浏览器下载列表）';
            icon.setAttribute('aria-label', icon.title);
          };
          const icon = addIcon('download-attachment', `下载附件：${downloadName}`,
            DOWNLOAD_ICON_PATH, () => {
              const current = getSehuatangSettings();
              if (!current.download) {
                status.textContent = '附件下载已关闭，请在「⚙️ 98堂设置」中开启。';
                place();
                return;
              }
              const markStarted = (message) => {
                initiatedAttachments.set(key, 'started');
                showInitiated(icon);
                status.textContent = message;
                place();
              };
              const nativeDownload = () => {
                try {
                  const message = downloadSehuatangAttachment(document, link);
                  if (message.startsWith('已触发网站后台附件下载')) markStarted(message);
                  else { status.textContent = message; place(); }
                } catch (error) {
                  status.textContent = '原生附件下载失败：' + (error?.message || String(error));
                  place();
                }
              };
              const target = sehuatangAttachmentDownloadName(document, name, current.renameText);
              // The filename differs only for a main resource TXT.
              // Keep directory TXT, unchanged names, ZIP and other files native.
              if (target === name || nativeRetryAttachments.has(key)) {
                nativeDownload();
                return;
              }
              icon.disabled = true;
              status.textContent = '正在获取附件 TXT 并按帖子标题保存…';
              place();
              void downloadSehuatangNamedTxtBlob(document, link, target).then(() => {
                markStarted('已按帖子标题提交下载：' + target + '（请在浏览器下载列表确认保存结果）');
              }, (error) => {
                // Keep the user's next click on the native path even if the status
                // message is replaced or the attachment list is rendered again.
                nativeRetryAttachments.add(key);
                showNativeRetry(icon);
                status.textContent = 'TXT 自动命名失败（' + (error?.message || String(error))
                  + '）。再次点击该附件的下载图标即可使用原生下载，文件名由网站决定。';
                const fallback = createSehuatangButton(document, '使用原生下载', 'native-download-fallback');
                fallback.style.cssText = 'margin-top:6px;padding:4px 8px;width:auto;display:block;font-size:12px';
                fallback.addEventListener('click', nativeDownload);
                status.append(fallback);
                place();
              }).finally(() => {
                icon.disabled = false;
                place();
              });
            });
          if (initiatedAttachments.has(key)) showInitiated(icon, initiatedAttachments.get(key) === 'saved');
          else if (nativeRetryAttachments.has(key)) showNativeRetry(icon);
        }
        row.append(filename, icons);
        choices.append(row);
      });
    }
    place();
  };
  if (settings.reply) {
    const replyButton = createSehuatangButton(document, '💬 快捷回复', 'reply');
    replyButton.title = `立即发表：${settings.phrase}`;
    replyButton.addEventListener('click', () => {
      if (replyButton.disabled) return;
      // Read settings again to honor edits made in another tab before posting.
      const current = getSehuatangSettings();
      if (!current.reply) return;
      const result = submitSehuatangQuickReply(document, current.phrase);
      status.textContent = result.message;
      if (result.submitted) {
        replyButton.disabled = true;
        replyTimer = view.setTimeout(() => { replyButton.disabled = false; }, 10000);
      }
      place();
    });
    actions.append(replyButton);
  }
  document.body.append(host);
  renderEd2kActions();
  if (settings.attachments || settings.download || settings.hiddenNotice || settings.ed2kExport) {
    renderAttachments();
    const post = originalPost(document);
    if (post && typeof view.MutationObserver === 'function') {
      const collect = () => settings.attachments || settings.download ? collectSehuatangAttachments(document) : [];
      let previous = collect();
      let previousHidden = settings.hiddenNotice && hasSehuatangReplyHiddenContent(document);
      attachmentObserver = new view.MutationObserver(() => {
        const previousEd2kCount = ed2kEntries.length;
        if (settings.ed2kExport) {
          ed2kEntries = installSehuatangEd2kExport(document);
          renderEd2kActions();
        }
        const current = collect();
        const currentHidden = settings.hiddenNotice && hasSehuatangReplyHiddenContent(document);
        if (previousEd2kCount === ed2kEntries.length && currentHidden === previousHidden && current.length === previous.length && current.every((file, i) => (
          file.link === previous[i].link && file.name === previous[i].name
        ))) return;
        previous = current;
        previousHidden = currentHidden;
        renderAttachments();
      });
      attachmentObserver.observe(post, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['href', 'class', 'style', 'hidden'] });
    }
  }
  place();
  const arrivedToDownload = settings.download && view.location.hash === DOWNLOAD_HASH;
  if ((settings.attachments && view.location.hash === LOCATE_HASH) || arrivedToDownload) {
    view.history.replaceState(view.history.state, '', view.location.pathname + view.location.search);
  }
  return host;
}

export function installSehuatangEnhancement(document = globalThis.document, location = globalThis.location) {
  if (!document?.body || !isSehuatangHost(location)) return null;
  const view = document.defaultView;
  if (view && view.top !== view) return null;
  return installSehuatangToolbar(document);
}
