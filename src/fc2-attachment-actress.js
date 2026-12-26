import { sanitizeFilename } from './core.js';

export const FC2_ATTACHMENT_ACTRESS_KEY = 'x1080x-ex:fc2-attachment-actress-enabled';
export const FC2_ACTRESS_SOURCES = [
  { host: 'fc2db.net', path: id => `/work/${id}/`, cookieKey: 'x1080x-ex:fc2db-cookie' },
  { host: 'fc2cmadb.com', path: id => `/articles/${id}`, cookieKey: 'x1080x-ex:fc2cmadb-cookie' },
];

const LOOKUP_TIMEOUT = 5000;
const ATTACHMENT_EXTENSION = /\.(?:torrent|rar|zip)$/i;
const UNKNOWN_ACTRESS = '未知演员';
const OUTSIDE_WORK = 'nav, footer, aside, #rec-carousel, .rec-carousel, .rec-carousel__slide, #comments, .comments-area, .comment-list, .related, .related-works, .recommendations, [data-preview], .bg-card:has(> a[href*="/work/"])';
const ARTICLE_COMPONENT = 'Articles/Show';

export function isFc2AttachmentActressEnabled() {
  return typeof GM_getValue === 'function' && GM_getValue(FC2_ATTACHMENT_ACTRESS_KEY, false) === true;
}

export function fc2AttachmentWorkId(code) {
  return String(code || '').match(/^FC2-(\d+)$/i)?.[1] || '';
}

export function isFc2NamedAttachment(name) {
  return ATTACHMENT_EXTENSION.test(name);
}

export function normalizeFc2Cookie(value) {
  const cookie = typeof value === 'string' ? value.trim().replace(/^cookie:\s*/i, '') : '';
  return /[\u0000-\u001f\u007f]/.test(cookie) ? '' : cookie;
}

function cleanNames(values) {
  return [...new Set(values
    .filter(value => typeof value === 'string')
    .map(value => value.trim().replace(/\s+/g, ' '))
    .filter(value => value && !/^(?:[-—?？]+|\d+|女優|女优|出演者|演员|未登録|未标注|無名|无名|不詳|不明|未知(?:演员|女優|女优)?|素人|anonymous|unknown|n\/a|none)$/i.test(value))
    .map(value => sanitizeFilename(value.replace(/\[/g, '［').replace(/\]/g, '］')))
    .filter(Boolean))];
}

export function addFc2ActressSuffix(name, names) {
  const label = cleanNames(names).join('、') || UNKNOWN_ACTRESS;
  return name.replace(ATTACHMENT_EXTENSION, extension => {
    const suffix = `[${label}]${extension}`;
    return name.endsWith(suffix) ? extension : suffix;
  });
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function requestWork(url, cookie, gmRequest, headers = {}) {
  const target = new URL(url);
  return new Promise((resolve) => {
    let request;
    const finish = (body = '') => {
      clearTimeout(timer);
      resolve(body);
    };
    // Tampermonkey can use fetch mode for redirect handling, where its own
    // timeout may be ignored.
    const timer = setTimeout(() => {
      finish();
      request?.abort?.();
    }, LOOKUP_TIMEOUT);
    try {
      request = gmRequest({
        method: 'GET',
        url,
        redirect: 'error',
        timeout: LOOKUP_TIMEOUT,
        nocache: true,
        ...(cookie ? { cookie } : { anonymous: true }),
        headers: { Referer: url, ...headers },
        onload: (response) => {
          try {
            const finalUrl = new URL(response.finalUrl || url);
            const sameWork = finalUrl.origin === target.origin
              && finalUrl.pathname.replace(/\/$/, '') === target.pathname.replace(/\/$/, '');
            finish(response.status >= 200 && response.status < 300 && sameWork
              ? response.responseText || '' : '');
          } catch {
            finish();
          }
        },
        onerror: () => finish(),
        onabort: () => finish(),
        ontimeout: () => finish(),
      });
    } catch {
      finish();
    }
  });
}

function parseFc2dbNames(page, url, id) {
  const canonical = page.querySelector('link[rel="canonical"]')?.getAttribute('href');
  if (canonical && new URL(canonical, url).pathname.replace(/\/$/, '') !== `/work/${id}`) return [];
  const detailGrid = [...page.querySelectorAll('.grid')].find(grid =>
    !grid.closest(OUTSIDE_WORK) && [...grid.querySelectorAll('a[href*="fc2.com/article/"]')].some(link => {
      const href = new URL(link.getAttribute('href'), url);
      return href.hostname === 'adult.contents.fc2.com' && href.pathname.replace(/\/$/, '') === `/article/${id}`;
    }));
  const heading = [...page.querySelectorAll('h2.text-xl.font-extrabold, h1')]
    .find(element => !element.closest(OUTSIDE_WORK));
  const detail = heading?.closest('main, article, #content') || heading?.parentElement;
  const origin = new URL(url).origin;
  const scope = detailGrid || detail;
  if (!scope) return [];
  const performerRows = [...scope.querySelectorAll('span, dt, th')]
    .filter(label => /^(?:出演女優|女優|出演者|女优|演员)\s*[:：]?$/.test(label.textContent.trim()))
    .map(label => label.parentElement);
  return cleanNames([...scope.querySelectorAll('a[href*="/actress/"]:not([rel~="ugc"])')]
    .filter(link => {
      if (link.closest(OUTSIDE_WORK)) return false;
      if ((!detailGrid || performerRows.length) && !performerRows.some(row => row.contains(link))) return false;
      const href = new URL(link.getAttribute('href'), url);
      return href.origin === origin && /^\/actress\/\d+\/?$/.test(href.pathname);
    })
    .map(link => link.textContent));
}

function cmadbNames(props) {
  return cleanNames(Array.isArray(props?.actresses) ? props.actresses.map(person => person?.name) : []);
}

async function lookupCmadbNames(page, url, id, request) {
  const article = [...page.querySelectorAll('script[type="application/json"], #app[data-page]')]
    .map(node => parseJson(node.tagName === 'SCRIPT' ? node.textContent : node.getAttribute('data-page')))
    .find(data => data?.component === ARTICLE_COMPONENT && String(data.props?.article?.video_id) === id);
  if (!article) return [];
  const names = cmadbNames(article.props);
  if (names.length || typeof article.version !== 'string' || !article.version) return names;

  // The article can defer its actress list to an Inertia partial response.
  const payload = parseJson(await request(url, {
    Accept: 'text/html, application/xhtml+xml',
    'X-Inertia': 'true',
    'X-Inertia-Version': article.version,
    'X-Inertia-Partial-Component': ARTICLE_COMPONENT,
    'X-Inertia-Partial-Data': 'actresses',
  }));
  if (payload?.component !== ARTICLE_COMPONENT || payload.url?.replace(/\/$/, '') !== `/articles/${id}`) return [];
  return cmadbNames(payload.props);
}

export async function lookupFc2AttachmentActresses(id, {
  document = globalThis.document,
  gmRequest = globalThis.GM_xmlhttpRequest,
  getValue = globalThis.GM_getValue,
} = {}) {
  if (!/^\d+$/.test(id) || typeof gmRequest !== 'function' || !document) return [];

  for (const source of FC2_ACTRESS_SOURCES) {
    try {
      const url = `https://${source.host}${source.path(id)}`;
      const cookie = normalizeFc2Cookie(getValue?.(source.cookieKey, ''));
      const request = (target, headers) => requestWork(target, cookie, gmRequest, headers);
      const html = await request(url);
      if (!html) continue;
      // Keep external HTML detached and inert while reading its metadata.
      const template = document.createElement('template');
      template.innerHTML = html;
      const page = template.content;
      const names = source.host === 'fc2db.net'
        ? parseFc2dbNames(page, url, id)
        : await lookupCmadbNames(page, url, id, request);
      if (names.length) return names;
    } catch {
      // A failed lookup must fall back to the next source or the unknown label.
    }
  }
  return [];
}
