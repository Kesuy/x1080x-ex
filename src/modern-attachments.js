import { buildAttachmentFilename, parseCurrentThreadTitle } from './core.js';

export function collectModernNativeAttachments(document) {
  if (!document?.querySelector('#first-post')) return [];
  return [...document.querySelectorAll('#first-post .attachments-section .attachment')]
    .map((element) => {
      const button = element.querySelector('.file-get button:not([disabled])');
      const name = element.querySelector('.file-name')?.getAttribute('title')
        || element.querySelector('.file-name')?.textContent?.trim()
        || '';
      if (!button) return null;
      return { name: String(name).trim() || '未命名附件', button, slotId: element.getAttribute('data-slot-id') || '' };
    })
    .filter(Boolean);
}

// Let the site handle browser verification, pricing, confirmation and claims.
// Capture only its final receipt iframe before insertion starts a second GET.
export async function prepareModernAttachmentDownload(document, file, timeout = 60000) {
  const { button } = file;
  if (!button.isConnected || button.disabled) throw new Error('附件按钮已不可用');
  const view = document.defaultView;
  const page = typeof unsafeWindow === 'undefined' ? view : unsafeWindow;
  const body = page.document.body;
  const original = body.appendChild;
  const previous = Object.getOwnPropertyDescriptor(body, 'appendChild');
  const path = view.location.pathname;
  const name = buildAttachmentFilename(parseCurrentThreadTitle(document), file.name);
  return new Promise((resolve, reject) => {
    let hook;
    let timer;
    let active = true;
    function cleanup() {
      active = false;
      view.clearTimeout(timer);
      view.removeEventListener('pagehide', cancel);
      document.removeEventListener('click', onClick, true);
      if (body.appendChild !== hook) return;
      if (previous) Object.defineProperty(body, 'appendChild', previous);
      else delete body.appendChild;
    }
    function cancel() {
      cleanup();
      reject(Object.assign(new Error('未接收到网站附件，请查看网站提示和下载记录，避免重复扣次'), { stopNative: true }));
    }
    function onClick(event) {
      const other = event.target.closest?.('button');
      if (other && other !== button && (other.closest('.file-get') || /^(取消|取消下載)$/.test(other.textContent.trim()))) cancel();
    }
    function append(node) {
      if (active && this === body && node?.tagName === 'IFRAME' && node.hidden
        && node.title === '附件下載' && node.name.startsWith('download-') && node.src) {
        const url = new URL(node.src);
        if (view.location.pathname !== path) cancel();
        else if (url.origin === view.location.origin && /^\/api\/downloads\/file\/[a-zA-Z0-9-]{1,128}$/.test(url.pathname)) {
          cleanup();
          resolve({ url: url.href, name });
          return node;
        }
      }
      return original.call(this, node);
    }
    try {
      hook = typeof exportFunction === 'function' ? exportFunction(append, page) : append;
      body.appendChild = hook;
      if (body.appendChild !== hook) throw new Error('浏览器不支持附件自动命名');
    } catch {
      cleanup();
      if (!requestModernNativeAttachmentDownload(document, [file]).total) return reject(new Error('附件按钮已不可用'));
      resolve({ delegated: true });
      return;
    }
    timer = view.setTimeout(cancel, timeout);
    view.addEventListener('pagehide', cancel);
    document.addEventListener('click', onClick, true);
    try { button.click(); } catch (error) { cleanup(); reject(error); }
  });
}

export function requestModernNativeAttachmentDownload(document, files = collectModernNativeAttachments(document)) {
  if (!files.length) return { status: 'none', total: 0 };

  // Clicking the original website controls preserves its own login, permission,
  // quota and confirmation behavior. The userscript adds no second prompt.
  const triggered = [];
  const failedNames = [];
  for (const file of files) {
    try {
      if (!file.button.isConnected || file.button.disabled) throw new Error('附件按钮已不可用');
      file.button.click();
      triggered.push(file.name);
    } catch (error) {
      failedNames.push(file.name);
      console.warn('[x1080x-ex] native attachment click failed', {
        name: file.name,
        error: String(error?.message || error),
      });
    }
  }
  return {
    status: triggered.length ? 'triggered' : 'failed',
    total: triggered.length,
    attempted: files.length,
    failedNames,
    names: triggered,
  };
}
