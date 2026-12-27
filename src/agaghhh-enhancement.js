import { organizeSettingsPanel } from './settings-layout.js';
import { getResolvedThreadActress, getThreadHeadingText, parseThreadTitle, setResolvedThreadActress } from './core.js';
import { isAgaghhhHost } from './site-domains.js';
export { isAgaghhhHost };
import { copyCodeWithButtonFeedback } from './clipboard.js';
import { isX1080xPreviewEnabled, setX1080xPreviewEnabled } from './preview-visibility.js';
import { placeModernResourceActionButton } from './modern-header-actions.js';
import {
  FC2_ACTRESS_SOURCES,
  FC2_ATTACHMENT_ACTRESS_KEY,
  fc2AttachmentWorkId,
  isFc2AttachmentActressEnabled,
  normalizeFc2Cookie,
} from './fc2-attachment-actress.js';
import {
  hdblogSearchCodeForThreadCode,
  installAgaghhhHdblogPreview,
  HDBLOG_PREVIEW_TIMEOUT_KEY,
  HDBLOG_PREVIEW_RETRIES_KEY,
  DEFAULT_HDBLOG_PREVIEW_TIMEOUT_MS,
  DEFAULT_HDBLOG_PREVIEW_RETRIES,
  getHdblogPreviewLoadingSettings,
} from './agaghhh-hdblog-preview.js';
import {
  AGAGHHH_DOWNLOAD_GUARD_ENABLED_KEY,
  isDownloadGuardEnabled,
} from './download-guard.js';
import {
  AGAGHHH_JAVFREE_PREVIEW_FALLBACK_ENABLED_KEY,
  isAgaghhhJavfreePreviewFallbackEnabled,
} from './javfree.js';

export const AGAGHHH_BATCH_OPEN_ENABLED_KEY = 'x1080x-ex:agaghhh-batch-open-enabled';
export const AGAGHHH_BATCH_OPEN_INTERVAL_MIN_KEY = 'x1080x-ex:agaghhh-batch-open-interval-min-ms';
export const AGAGHHH_BATCH_OPEN_INTERVAL_MAX_KEY = 'x1080x-ex:agaghhh-batch-open-interval-max-ms';
export const AGAGHHH_BATCH_OPEN_HISTORY_ENABLED_KEY = 'x1080x-ex:agaghhh-batch-open-history-enabled';
export const AGAGHHH_BATCH_OPEN_HISTORY_LIMIT_KEY = 'x1080x-ex:agaghhh-batch-open-history-limit';
export const AGAGHHH_BATCH_OPEN_HISTORY_KEY = 'x1080x-ex:agaghhh-batch-open-history';
export const AGAGHHH_BATCH_OPEN_HISTORY_COLOR_KEY = 'x1080x-ex:agaghhh-batch-open-history-color';
export const AGAGHHH_BATCH_OPEN_UNOPENED_ONLY_KEY = 'x1080x-ex:agaghhh-batch-open-unopened-only';
export const AGAGHHH_BATCH_PROGRESS_LOCATOR_ENABLED_KEY = 'x1080x-ex:agaghhh-batch-progress-locator-enabled';
export const DEFAULT_AGAGHHH_BATCH_OPEN_HISTORY_LIMIT = 5000;
export const DEFAULT_AGAGHHH_BATCH_OPEN_HISTORY_COLOR = '#bd10e0';
export const DEFAULT_AGAGHHH_BATCH_OPEN_INTERVAL_MIN_MS = 1800;
export const DEFAULT_AGAGHHH_BATCH_OPEN_INTERVAL_MAX_MS = 3500;
export const AGAGHHH_DOWNLOAD_ENABLED_KEY = 'x1080x-ex:agaghhh-download-enabled';
export const AGAGHHH_CROSS_SEARCH_ENABLED_KEY = 'x1080x-ex:agaghhh-cross-search-enabled';
export const AGAGHHH_COPY_CODE_ENABLED_KEY = 'x1080x-ex:agaghhh-copy-code-enabled';
export const AGAGHHH_SEARCH_AUTO_REDIRECT_ENABLED_KEY = 'x1080x-ex:agaghhh-search-auto-redirect-enabled';
export const AGAGHHH_SEARCH_FILTER_ENABLED_KEY = 'x1080x-ex:agaghhh-search-filter-enabled';
export const AGAGHHH_BLOCKED_KEYWORDS_KEY = 'x1080x-ex:agaghhh-blocked-keywords';
export const DEFAULT_AGAGHHH_BLOCKED_KEYWORDS = '无码破解\n無碼破解';
export const AGAGHHH_REAL_ACTRESS_ENABLED_KEY = 'x1080x-ex:agaghhh-real-actress-enabled';
export const AGAGHHH_HDBLOG_PREVIEW_ENABLED_KEY = 'x1080x-ex:agaghhh-hdblog-preview-enabled';
const LEGACY_AGAGHHH_ENHANCEMENT_ENABLED_KEY = 'x1080x-ex:agaghhh-enhancement-enabled';
const MODERN_RESOURCE_HISTORY_KEY = 'x1080x-ex:1080xin-resource-history';

const SETTINGS_PANEL_ID = 'x1080x-ex-settings-panel';
const DOWNLOAD_BUTTON_ID = 'x1080x-ex-download';
const SEARCH_BUTTON_ID = 'x1080x-ex-agaghhh-hdblog-search';
const COPY_BUTTON_ID = 'x1080x-ex-agaghhh-copy-code';
const PREVIEW_TOGGLE_BUTTON_ID = 'x1080x-ex-agaghhh-preview-toggle';
const BATCH_BUTTON_ID = 'x1080x-ex-open-page';
const BATCH_PROGRESS_BUTTON_ID = 'x1080x-ex-batch-progress-locator';
const BATCH_TOOLBAR_ID = 'x1080x-ex-open-page-toolbar';
const AV_WIKI_ORIGIN = 'https://av-wiki.net';
const AV_WIKI_TIMEOUT = 20000;
const REAL_ACTRESS_BOUND_ATTR = 'data-x1080x-real-actress-bound';
const REAL_ACTRESS_BYPASS_ATTR = 'data-x1080x-real-actress-bypass';

function normalizeText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function legacyDefault() {
  if (typeof GM_getValue !== 'function') return true;
  return GM_getValue(LEGACY_AGAGHHH_ENHANCEMENT_ENABLED_KEY, true) !== false;
}

function readBooleanSetting(key) {
  if (typeof GM_getValue !== 'function') return true;
  const stored = GM_getValue(key, null);
  if (stored === null || stored === undefined) return legacyDefault();
  return stored !== false;
}

export function isAgaghhhBatchOpenEnabled() {
  return readBooleanSetting(AGAGHHH_BATCH_OPEN_ENABLED_KEY);
}

function readBatchOpenIntervalMs(key, fallback) {
  if (typeof GM_getValue !== 'function') return fallback;
  const numeric = Number(GM_getValue(key, fallback));
  return Number.isFinite(numeric) && numeric >= 100 && numeric <= 600000
    ? Math.round(numeric)
    : fallback;
}

export function getAgaghhhBatchOpenInterval() {
  const delayMin = readBatchOpenIntervalMs(
    AGAGHHH_BATCH_OPEN_INTERVAL_MIN_KEY,
    DEFAULT_AGAGHHH_BATCH_OPEN_INTERVAL_MIN_MS
  );
  const delayMax = readBatchOpenIntervalMs(
    AGAGHHH_BATCH_OPEN_INTERVAL_MAX_KEY,
    DEFAULT_AGAGHHH_BATCH_OPEN_INTERVAL_MAX_MS
  );
  if (delayMax < delayMin) {
    return {
      delayMin: DEFAULT_AGAGHHH_BATCH_OPEN_INTERVAL_MIN_MS,
      delayMax: DEFAULT_AGAGHHH_BATCH_OPEN_INTERVAL_MAX_MS,
    };
  }
  return { delayMin, delayMax };
}

export function isAgaghhhBatchOpenHistoryEnabled() {
  if (typeof GM_getValue !== 'function') return false;
  return GM_getValue(AGAGHHH_BATCH_OPEN_HISTORY_ENABLED_KEY, false) === true;
}

export function isAgaghhhBatchOpenUnopenedOnlyEnabled() {
  if (typeof GM_getValue !== 'function') return false;
  return GM_getValue(AGAGHHH_BATCH_OPEN_UNOPENED_ONLY_KEY, false) === true;
}

export function isAgaghhhBatchProgressLocatorEnabled() {
  if (typeof GM_getValue !== 'function') return true;
  return GM_getValue(AGAGHHH_BATCH_PROGRESS_LOCATOR_ENABLED_KEY, true) !== false;
}

export function getAgaghhhBatchOpenHistoryLimit() {
  if (typeof GM_getValue !== 'function') return DEFAULT_AGAGHHH_BATCH_OPEN_HISTORY_LIMIT;
  const numeric = Number(GM_getValue(
    AGAGHHH_BATCH_OPEN_HISTORY_LIMIT_KEY,
    DEFAULT_AGAGHHH_BATCH_OPEN_HISTORY_LIMIT
  ));
  return Number.isInteger(numeric) && numeric >= 1 && numeric <= 50000
    ? numeric
    : DEFAULT_AGAGHHH_BATCH_OPEN_HISTORY_LIMIT;
}

export function getAgaghhhBatchOpenHistoryColor() {
  if (typeof GM_getValue !== 'function') return DEFAULT_AGAGHHH_BATCH_OPEN_HISTORY_COLOR;
  const value = String(GM_getValue(
    AGAGHHH_BATCH_OPEN_HISTORY_COLOR_KEY,
    DEFAULT_AGAGHHH_BATCH_OPEN_HISTORY_COLOR
  ) || '').trim();
  return /^#[0-9a-f]{6}$/i.test(value)
    ? value.toLowerCase()
    : DEFAULT_AGAGHHH_BATCH_OPEN_HISTORY_COLOR;
}

export function isAgaghhhDownloadEnabled() {
  return readBooleanSetting(AGAGHHH_DOWNLOAD_ENABLED_KEY);
}

export function isAgaghhhCrossSearchEnabled() {
  return readBooleanSetting(AGAGHHH_CROSS_SEARCH_ENABLED_KEY);
}

export function isAgaghhhCopyCodeEnabled() {
  return readBooleanSetting(AGAGHHH_COPY_CODE_ENABLED_KEY);
}

export function isAgaghhhSearchAutoRedirectEnabled() {
  return readBooleanSetting(AGAGHHH_SEARCH_AUTO_REDIRECT_ENABLED_KEY);
}

export function isAgaghhhSearchFilterEnabled() {
  if (typeof GM_getValue !== 'function') return true;
  return GM_getValue(AGAGHHH_SEARCH_FILTER_ENABLED_KEY, true) !== false;
}

function normalizeSearchFilterText(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleLowerCase();
}

export function parseAgaghhhBlockedKeywords(value) {
  const seen = new Set();
  const keywords = [];
  String(value ?? '')
    .split(/[\r\n,;，；]+/)
    .map((entry) => entry.trim())
    .filter(Boolean)
    .forEach((entry) => {
      const normalized = normalizeSearchFilterText(entry);
      if (!normalized || seen.has(normalized)) return;
      seen.add(normalized);
      keywords.push(entry);
    });
  return keywords;
}

export function getAgaghhhBlockedKeywordsText() {
  if (typeof GM_getValue !== 'function') return DEFAULT_AGAGHHH_BLOCKED_KEYWORDS;
  const stored = GM_getValue(AGAGHHH_BLOCKED_KEYWORDS_KEY, null);
  return stored === null || stored === undefined
    ? DEFAULT_AGAGHHH_BLOCKED_KEYWORDS
    : String(stored);
}

function normalizeAgaghhhBlockedKeywordsText(value) {
  return parseAgaghhhBlockedKeywords(value).join('\n');
}

export function isAgaghhhRealActressEnabled() {
  return readBooleanSetting(AGAGHHH_REAL_ACTRESS_ENABLED_KEY);
}

export function isAgaghhhHdblogPreviewEnabled() {
  return isX1080xPreviewEnabled();
}

export function isAgaghhhForumSearchPage(locationObject = globalThis.location) {
  if (!isAgaghhhHost(locationObject)) return false;
  let url;
  try {
    url = new URL(locationObject?.href || '');
  } catch {
    return false;
  }
  if (/^\/search\/?$/.test(url.pathname)) {
    return Boolean(normalizeText(url.searchParams.get('q')))
      && (url.searchParams.get('page') ?? '1') === '1';
  }
  if (!/\/search\.php$/i.test(url.pathname) || url.searchParams.get('mod') !== 'forum') return false;
  const hasSearch = normalizeText(url.searchParams.get('srchtxt')) || url.searchParams.has('searchid');
  if (!hasSearch) return false;
  const page = Number.parseInt(url.searchParams.get('page') || '1', 10);
  return !Number.isFinite(page) || page <= 1;
}

function isAgaghhhThreadResultUrl(value, baseUrl) {
  try {
    const url = new URL(value, baseUrl);
    if (!isAgaghhhHost({ hostname: url.hostname })) return false;
    return (url.searchParams.get('mod') === 'viewthread' && url.searchParams.has('tid'))
      || /(?:thread|viewthread)[-_]\d+/i.test(url.pathname);
  } catch {
    return false;
  }
}

export function collectAgaghhhSearchResults(document) {
  if (!document) return [];
  const baseUrl = document.baseURI || 'https://agaghhh.cc/';
  return [...document.querySelectorAll('#ct .slst li.pbw')]
    .map((element) => {
      const link = element.querySelector(
        'h3.xs3 a[href*="mod=viewthread"][href*="tid="], h3 a[href*="viewthread"], a[href*="mod=viewthread"][href*="tid="]'
      );
      if (!link) return null;
      let url = '';
      try {
        url = new URL(link.getAttribute('href'), baseUrl).href;
      } catch {
        return null;
      }
      if (!isAgaghhhThreadResultUrl(url, baseUrl)) return null;
      const forumLink = element.querySelector(
        'a[href*="mod=forumdisplay"][href*="fid="]'
      );
      return {
        element,
        link,
        url,
        title: normalizeText(link.textContent),
        forum: normalizeText(forumLink?.textContent),
        text: normalizeText(element.textContent),
      };
    })
    .filter(Boolean);
}

function isAgaghhhSearchResultBlocked(candidate, keywords) {
  const haystack = normalizeSearchFilterText(
    [candidate?.title, candidate?.forum, candidate?.text].filter(Boolean).join(' ')
  );
  return (keywords || []).some((keyword) => {
    const normalizedKeyword = normalizeSearchFilterText(keyword);
    return normalizedKeyword && haystack.includes(normalizedKeyword);
  });
}

export function filterAgaghhhSearchResults(document, keywords) {
  const candidates = collectAgaghhhSearchResults(document);
  const blocked = [];
  const remaining = [];
  for (const candidate of candidates) {
    (isAgaghhhSearchResultBlocked(candidate, keywords) ? blocked : remaining).push(candidate);
  }
  blocked.forEach(({ element }) => element.remove());
  return { blocked, remaining };
}

function getAgaghhhBlockedKeywords() {
  return parseAgaghhhBlockedKeywords(getAgaghhhBlockedKeywordsText());
}

function modernSearchUrls(document) {
  const root = document.querySelector('#main-content, main');
  if (!root) return [];
  const results = new Map();
  for (const link of root.querySelectorAll(
    'article.thread-row a.resource-title[href], .search-results a[href*="/resources/"], .search-result a[href*="/resources/"]'
  )) {
    if (link.closest('nav, aside, footer, .is-sticky, .related, .recommendations, [hidden]')) continue;
    try {
      const url = new URL(link.getAttribute('href'), document.baseURI);
      const id = url.pathname.match(/^\/resources\/([a-z0-9]+)\/?$/i)?.[1];
      if (id && url.origin === document.location.origin && !results.has(id)) results.set(id, url.href);
    } catch {
      // Ignore malformed links.
    }
  }
  return [...results.values()];
}

export function collectAgaghhhSearchResultUrls(document) {
  if (!document) return [];
  if (/^\/search\/?$/.test(document.location?.pathname)) return modernSearchUrls(document);
  const seen = new Set();
  const anchors = document.querySelectorAll(
    '#ct .slst a[href], #threadlist a.xst[href], #threadlist a[href*="mod=viewthread"][href*="tid="]'
  );
  return [...anchors]
    .map((anchor) => {
      try {
        return new URL(anchor.getAttribute('href'), document.baseURI).href;
      } catch {
        return '';
      }
    })
    .filter((url) => url && isAgaghhhThreadResultUrl(url, document.baseURI))
    .filter((url) => !seen.has(url) && seen.add(url));
}

export function findAgaghhhSingleSearchResultUrl(
  document = globalThis.document,
  locationObject = globalThis.location
) {
  if (!document || !isAgaghhhForumSearchPage(locationObject)) return '';
  if (/^\/search\/?$/.test(document.location?.pathname)
    && document.querySelector('#main-content, main')?.querySelector(
      '[aria-busy="true"], a[rel="next"], a[href*="/search?"][href*="page=2"], .pagination a, .pg .pg-n, .pg button:not([disabled])'
    )) return '';
  const results = collectAgaghhhSearchResultUrls(document);
  return results.length === 1 ? results[0] : '';
}

export function installAgaghhhSearchAutoRedirect(
  document = globalThis.document,
  locationObject = globalThis.location
) {
  if (!isAgaghhhSearchAutoRedirectEnabled()) return '';
  const target = findAgaghhhSingleSearchResultUrl(document, locationObject);
  if (!target) return '';
  if (typeof locationObject?.assign === 'function') locationObject.assign(target);
  else if (locationObject && 'href' in locationObject) locationObject.href = target;
  return target;
}

function firstPostContent(document) {
  const firstPost = [...document.querySelectorAll('#postlist [id^="post_"]')]
    .find((element) => /^post_\d+$/i.test(element.id))
    || document.querySelector('#postlist > div, #postlist')
    || document.querySelector('#first-post');
  return firstPost?.querySelector('[id^="postmessage_"], .t_f, .post-text')
    || firstPost || null;
}

export function extractThreadPerformerField(document) {
  const content = firstPostContent(document);
  if (!content) return { found: false, value: '' };

  // Modern Next.js posts keep line separators inside an inline <span>.
  // Chrome's innerText collapses them to spaces, so use textContent first.
  // For <br>-based older posts innerText remains a useful fallback.
  for (const source of [content.textContent, content.innerText]) {
    const raw = String(source || '').replace(/\r/g, '');
    const lines = raw.split('\n').map(line => line.trim());
    for (let index = 0; index < lines.length; index += 1) {
      const match = lines[index].match(/^(?:出演者|演员|演員)\s*[:：]\s*(.*)$/i);
      if (!match) continue;
      const inlineValue = normalizeText(match[1]);
      if (inlineValue) return { found: true, value: inlineValue };

      const nextLine = normalizeText(lines[index + 1] || '');
      if (nextLine && !/^[^:：]{1,14}\s*[:：]/u.test(nextLine)) {
        return { found: true, value: nextLine };
      }
      return { found: true, value: '' };
    }

    // Also accept flattened single-line metadata, including an empty field
    // directly followed by 監督： or メーカー：.
    const flattened = normalizeText(raw);
    const inline = flattened.match(
      /(?:^|\s)(?:出演者|演员|演員)\s*[:：]\s*(.*?)(?=\s*(?:監督|メーカー|レーベル|ジャンル|品番|配信開始日|商品発売日|収録時間|発売日|导演|導演|片商|系列)\s*[:：]|$)/iu
    );
    if (inline) return { found: true, value: normalizeText(inline[1]) };
  }
  return { found: false, value: '' };
}

function nodeActressText(node) {
  if (!node) return '';
  const anchors = [...node.querySelectorAll?.('a') || []]
    .map((anchor) => normalizeText(anchor.textContent))
    .filter(Boolean)
    .filter((text) => !/^(?:FANZA|ソクミル|DUGA|続きを読む)$/i.test(text));
  if (anchors.length) return [...new Set(anchors)].join(' ');
  return normalizeText(node.textContent)
    .replace(/^AV女優名\s*[:：]?\s*/i, '')
    .replace(/\s+(?:メーカー品番|FANZA品番|SOKMIL品番|DUGA品番|配信開始日)\b.*$/i, '')
    .trim();
}

function scopeForCode(document, code) {
  const upperCode = String(code || '').toUpperCase();
  const articles = [...document.querySelectorAll('article')];
  return articles.find((article) => normalizeText(article.textContent).toUpperCase().includes(upperCode))
    || document.body
    || document.documentElement;
}

export function parseAvWikiActressesFromDocument(document, code = '') {
  if (!document) return '';
  const scope = scopeForCode(document, code);
  if (!scope) return '';

  for (const row of scope.querySelectorAll('tr')) {
    const cells = [...row.querySelectorAll(':scope > th, :scope > td')];
    if (cells.length < 2) continue;
    if (/^AV女優名\s*[:：]?$/i.test(normalizeText(cells[0].textContent))) {
      return nodeActressText(cells[1]);
    }
  }

  for (const term of scope.querySelectorAll('dt')) {
    if (!/^AV女優名\s*[:：]?$/i.test(normalizeText(term.textContent))) continue;
    const value = term.nextElementSibling;
    const text = nodeActressText(value);
    if (text) return text;
  }

  const labels = [...scope.querySelectorAll('strong, b, span, div, p, li')]
    .filter((element) => /^AV女優名\s*[:：]?$/i.test(normalizeText(element.textContent)));
  for (const label of labels) {
    const candidates = [
      label.nextElementSibling,
      label.parentElement?.nextElementSibling,
      label.parentElement?.querySelector(':scope > *:not(strong):not(b):not(span)'),
    ];
    for (const candidate of candidates) {
      const text = nodeActressText(candidate);
      if (text) return text;
    }
  }

  const text = String(scope.innerText || scope.textContent || '').replace(/\r/g, '');
  const lines = text.split('\n').map((line) => normalizeText(line)).filter(Boolean);
  const labelIndex = lines.findIndex((line) => /^AV女優名\s*[:：]?$/i.test(line));
  if (labelIndex >= 0) return normalizeText(lines[labelIndex + 1] || '');
  const inline = lines.find((line) => /^AV女優名\s*[:：]/i.test(line));
  return inline ? normalizeText(inline.replace(/^AV女優名\s*[:：]\s*/i, '')) : '';
}

export function findAvWikiResultUrl(document, code) {
  if (!document || !code) return '';
  const targetCode = String(code).toUpperCase();
  const targetPath = `/${String(code).toLowerCase()}/`;
  const anchors = [...document.querySelectorAll('a[href]')];
  for (const anchor of anchors) {
    try {
      const url = new URL(anchor.getAttribute('href'), AV_WIKI_ORIGIN);
      if (url.origin !== AV_WIKI_ORIGIN) continue;
      if (url.pathname.toLowerCase() === targetPath) return url.href;
    } catch {
      // Ignore malformed links.
    }
  }
  for (const anchor of anchors) {
    const article = anchor.closest('article');
    const text = normalizeText(article?.textContent || anchor.textContent).toUpperCase();
    if (!text.includes(targetCode)) continue;
    try {
      const url = new URL(anchor.getAttribute('href'), AV_WIKI_ORIGIN);
      if (url.origin === AV_WIKI_ORIGIN && url.pathname !== '/') return url.href;
    } catch {
      // Ignore malformed links.
    }
  }
  return '';
}

function requestHtml(url, gmRequest = globalThis.GM_xmlhttpRequest) {
  return new Promise((resolve, reject) => {
    if (typeof gmRequest !== 'function') {
      reject(new Error('当前油猴环境不支持 GM_xmlhttpRequest。'));
      return;
    }
    gmRequest({
      method: 'GET',
      url,
      responseType: 'text',
      timeout: AV_WIKI_TIMEOUT,
      headers: {
        Accept: 'text/html,application/xhtml+xml',
        Referer: `${AV_WIKI_ORIGIN}/`,
      },
      onload: (response) => {
        if (response.status < 200 || response.status >= 300) {
          reject(new Error(`av-wiki 请求失败（HTTP ${response.status || 0}）`));
          return;
        }
        resolve(String(response.responseText || response.response || ''));
      },
      onerror: () => reject(new Error('av-wiki 网络请求失败。')),
      ontimeout: () => reject(new Error(`av-wiki 请求超时（${AV_WIKI_TIMEOUT / 1000} 秒）。`)),
    });
  });
}

function parseHtml(html, document = globalThis.document) {
  const Parser = document?.defaultView?.DOMParser || globalThis.DOMParser;
  if (typeof Parser !== 'function') return null;
  return new Parser().parseFromString(String(html || ''), 'text/html');
}

export async function fetchRealActressFromAvWiki(code, gmRequest = globalThis.GM_xmlhttpRequest, document = globalThis.document) {
  const normalizedCode = String(code || '').trim().toUpperCase();
  if (!normalizedCode) return '';

  // The canonical article is directly addressable and more reliable than
  // av-wiki's WordPress search endpoint (which may be blocked or throttled).
  const detailUrl = `${AV_WIKI_ORIGIN}/${normalizedCode.toLowerCase()}/`;
  let directError = null;
  try {
    const detailDocument = parseHtml(await requestHtml(detailUrl, gmRequest), document);
    const actress = parseAvWikiActressesFromDocument(detailDocument, normalizedCode);
    if (actress) return actress;
  } catch (error) {
    directError = error;
  }

  try {
    const searchUrl = `${AV_WIKI_ORIGIN}/?s=${encodeURIComponent(normalizedCode)}`;
    const searchDocument = parseHtml(await requestHtml(searchUrl, gmRequest), document);
    if (!searchDocument) return '';

    const fromSearch = parseAvWikiActressesFromDocument(searchDocument, normalizedCode);
    if (fromSearch) return fromSearch;

    const matchingUrl = findAvWikiResultUrl(searchDocument, normalizedCode);
    if (!matchingUrl || matchingUrl === detailUrl) return '';
    const matchingDocument = parseHtml(await requestHtml(matchingUrl, gmRequest), document);
    return parseAvWikiActressesFromDocument(matchingDocument, normalizedCode);
  } catch (error) {
    if (directError) throw directError;
    throw error;
  }
}

export function appendActressToTitleText(titleText, actress) {
  const cleanTitle = normalizeText(titleText);
  const cleanActress = normalizeText(actress);
  if (!cleanActress || cleanTitle.includes(cleanActress)) return cleanTitle;
  return `${cleanTitle} ${cleanActress}`;
}

function threadTitleElement(document) {
  return document.querySelector('#thread_subject, .thread-header h1')
    || document.querySelector('h1.ts, .vwthd h1, h1');
}

function threadCode(document) {
  return parseThreadTitle(getThreadHeadingText(document)).code;
}

export function buildHdblogSearchUrlForThreadCode(code) {
  const keyword = hdblogSearchCodeForThreadCode(code);
  return keyword ? `https://javclub.me/?s=${encodeURIComponent(keyword)}` : '';
}

function openSearchTab(document, url) {
  if (!url) return;
  if (typeof GM_openInTab === 'function') {
    GM_openInTab(url, { active: true, insert: true, setParent: true });
    return;
  }
  document.defaultView?.open(url, '_blank', 'noopener');
}

function isModernResourceDetailPage(document) {
  const pathname = document?.defaultView?.location?.pathname || '';
  return /^\/resources\/[a-z0-9]+\/?$/i.test(pathname);
}

function installHdblogSearchButton(document) {
  const code = threadCode(document);
  if (!code) return;
  let button = document.getElementById(SEARCH_BUTTON_ID);
  const created = !button;
  if (!button) {
    button = document.createElement('button');
    button.id = SEARCH_BUTTON_ID;
    button.type = 'button';
    button.textContent = '🔍';
    button.title = '按当前番号在 JavClub 搜索';
    button.setAttribute('aria-label', '在 JavClub 搜索当前番号');
    Object.assign(button.style, {
      float: 'right', position: 'relative', zIndex: '20', margin: '0 0 6px 6px',
      padding: '7px 10px', minWidth: '38px', border: '1px solid #2878c8',
      borderRadius: '5px', color: '#fff', background: '#398bd4', cursor: 'pointer',
      fontSize: '14px', lineHeight: '20px',
    });
    button.addEventListener('mouseenter', () => { button.style.background = '#246eaf'; });
    button.addEventListener('mouseleave', () => { button.style.background = '#398bd4'; });
    button.addEventListener('click', () => {
      const url = buildHdblogSearchUrlForThreadCode(threadCode(document));
      if (!url) {
        document.defaultView?.alert('没有识别到影片番号。');
        return;
      }
      openSearchTab(document, url);
    });
  }

  if (isModernResourceDetailPage(document)) {
    placeModernResourceActionButton(document, button);
    return;
  }
  if (!created) return;

  const downloadButton = document.getElementById(DOWNLOAD_BUTTON_ID);
  const title = threadTitleElement(document);
  const host = downloadButton?.parentElement
    || title?.closest('.vwthd, .ts')
    || title?.parentElement;
  if (!host) return;
  if (downloadButton) downloadButton.insertAdjacentElement('afterend', button);
  else host.prepend(button);
}

function updatePreviewToggleButton(button) {
  const enabled = isX1080xPreviewEnabled();
  if (button.dataset.previewEnabled === String(enabled)) return;
  button.dataset.previewEnabled = String(enabled);
  button.textContent = enabled ? '👁️' : '🙈';
  button.title = enabled
    ? '关闭 Preview（批量下载跳过 Preview 图片）'
    : '开启 Preview（批量下载包含 Preview 图片）';
  button.setAttribute('aria-label', button.title);
  button.setAttribute('aria-pressed', String(enabled));
  button.style.background = enabled ? '#398bd4' : '#667085';
  button.style.borderColor = enabled ? '#2878c8' : '#667085';
}

function installPreviewToggleButton(document, gmRequest = globalThis.GM_xmlhttpRequest) {
  if (!threadCode(document)) return;
  let button = document.getElementById(PREVIEW_TOGGLE_BUTTON_ID);
  const created = !button;
  if (!button) {
    button = document.createElement('button');
    button.id = PREVIEW_TOGGLE_BUTTON_ID;
    button.type = 'button';
    Object.assign(button.style, {
      float: 'right', position: 'relative', zIndex: '20', margin: '0 0 6px 6px',
      padding: '7px 10px', minWidth: '38px', border: '1px solid #2878c8',
      borderRadius: '5px', color: '#fff', cursor: 'pointer',
      fontSize: '14px', lineHeight: '20px',
    });
    button.addEventListener('mouseenter', () => {
      button.style.filter = 'brightness(0.88)';
    });
    button.addEventListener('mouseleave', () => {
      button.style.filter = '';
    });
    button.addEventListener('click', () => {
      const enabled = !isX1080xPreviewEnabled();
      if (!setX1080xPreviewEnabled(enabled)) {
        document.defaultView?.alert?.('无法保存 Preview 开关状态，请检查脚本管理器。');
        return;
      }
      updatePreviewToggleButton(button);
      if (!enabled) {
        document.getElementById('x1080x-ex-agaghhh-hdblog-preview')?.remove();
      } else {
        void installAgaghhhHdblogPreview(document, document.location, gmRequest);
      }
    });
  }
  updatePreviewToggleButton(button);
  if (isModernResourceDetailPage(document)) {
    placeModernResourceActionButton(document, button);
    return;
  }
  if (!created) return;

  const searchButton = document.getElementById(SEARCH_BUTTON_ID);
  const title = threadTitleElement(document);
  const host = searchButton?.parentElement || title?.closest('.vwthd, .ts') || title?.parentElement;
  if (!host) return;
  if (searchButton) searchButton.insertAdjacentElement('afterend', button);
  else host.prepend(button);
}

function installCopyCodeButton(document) {
  const code = threadCode(document);
  if (!code) return;
  let button = document.getElementById(COPY_BUTTON_ID);
  const created = !button;
  if (!button) {
    button = document.createElement('button');
    button.id = COPY_BUTTON_ID;
    button.type = 'button';
    button.textContent = '📋';
    button.title = '复制当前番号到剪切板';
    button.setAttribute('aria-label', '复制当前番号到剪切板');
    Object.assign(button.style, {
      float: 'right', position: 'relative', zIndex: '20', margin: '0 0 6px 6px',
      padding: '7px 10px', minWidth: '38px', border: '1px solid #2878c8',
      borderRadius: '5px', color: '#fff', background: '#398bd4', cursor: 'pointer',
      fontSize: '14px', lineHeight: '20px',
    });
    button.addEventListener('mouseenter', () => {
      if (!button.disabled) button.style.background = '#246eaf';
    });
    button.addEventListener('mouseleave', () => {
      if (!button.disabled) button.style.background = '#398bd4';
    });
    button.addEventListener('click', () => {
      void copyCodeWithButtonFeedback(button, document, threadCode(document));
    });
  }

  if (isModernResourceDetailPage(document)) {
    placeModernResourceActionButton(document, button);
    return;
  }
  if (!created) return;

  const downloadButton = document.getElementById(DOWNLOAD_BUTTON_ID);
  const searchButton = document.getElementById(SEARCH_BUTTON_ID);
  const title = threadTitleElement(document);
  const host = downloadButton?.parentElement
    || searchButton?.parentElement
    || title?.closest('.vwthd, .ts')
    || title?.parentElement;
  if (!host) return;
  const previewButton = document.getElementById(PREVIEW_TOGGLE_BUTTON_ID);
  if (previewButton) previewButton.insertAdjacentElement('afterend', button);
  else if (searchButton) searchButton.insertAdjacentElement('afterend', button);
  else if (downloadButton) downloadButton.insertAdjacentElement('afterend', button);
  else host.prepend(button);
}

const modernActionObservers = new WeakMap();

// Ignore changes to our own toolbar and Preview so they cannot recursively
// trigger another render. Next.js header/post replacement is still observed.
function isInternalPreviewMutation(mutation) {
  const selectors = '#x1080x-ex-resource-actions, #x1080x-ex-agaghhh-hdblog-preview';
  if (mutation.target?.nodeType === 1 && mutation.target.closest?.(selectors)) return true;
  const nodes = [...mutation.addedNodes, ...mutation.removedNodes];
  return nodes.length > 0 && nodes.every((node) =>
    node.nodeType === 1 && (node.matches?.(selectors) || node.closest?.(selectors)));
}

function refreshModernResourceActionButtons(document, gmRequest = globalThis.GM_xmlhttpRequest) {
  if (!isModernResourceDetailPage(document) || !document.querySelector('.thread-header h1')) return;
  const downloadButton = document.getElementById(DOWNLOAD_BUTTON_ID);
  if (downloadButton) {
    placeModernResourceActionButton(document, downloadButton);
    // Rebind if React replaced the button after the original listener attached.
    if (isAgaghhhDownloadEnabled() && isAgaghhhRealActressEnabled()) {
      bindRealActressDownload(document, gmRequest);
    }
  }

  if (isAgaghhhCrossSearchEnabled()) installHdblogSearchButton(document);
  else document.getElementById(SEARCH_BUTTON_ID)?.remove();

  installPreviewToggleButton(document, gmRequest);
  if (isAgaghhhCopyCodeEnabled()) installCopyCodeButton(document);
  else document.getElementById(COPY_BUTTON_ID)?.remove();
}

function observeModernResourceActionButtons(document, gmRequest, locationObject) {
  if (!document?.body || modernActionObservers.has(document)) return;
  const Observer = document.defaultView?.MutationObserver;
  if (typeof Observer !== 'function') return;
  let redirectTimer;
  const observer = new Observer((mutations) => {
    if (mutations.every(isInternalPreviewMutation)) return;
    if (/^\/search\/?$/.test(locationObject.pathname)) {
      clearTimeout(redirectTimer);
      if (isAgaghhhSearchAutoRedirectEnabled() && isAgaghhhForumSearchPage(locationObject)) {
        redirectTimer = setTimeout(() => {
          if (installAgaghhhSearchAutoRedirect(document, locationObject)) observer.disconnect();
        }, 180);
      }
      return;
    }
    refreshModernResourceActionButtons(document, gmRequest);
    // Next.js can hydrate the resource title and first post after document-idle.
    // The Preview installer deduplicates in-flight lookups and completed pages.
    if (isAgaghhhHdblogPreviewEnabled()) {
      void installAgaghhhHdblogPreview(document, document.location, gmRequest);
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
  modernActionObservers.set(document, observer);
}

function bindRealActressDownload(document, gmRequest) {
  const button = document.getElementById(DOWNLOAD_BUTTON_ID);
  if (!button || button.getAttribute(REAL_ACTRESS_BOUND_ATTR) === '1') return;
  button.setAttribute(REAL_ACTRESS_BOUND_ATTR, '1');

  button.addEventListener('click', async (event) => {
    if (button.getAttribute(REAL_ACTRESS_BYPASS_ATTR) === '1') {
      button.removeAttribute(REAL_ACTRESS_BYPASS_ATTR);
      return;
    }

    const performer = extractThreadPerformerField(document);
    if (!performer.found || performer.value) return;

    const code = threadCode(document);
    if (!code || getResolvedThreadActress(document, code)) return;
    if (fc2AttachmentWorkId(code) && isFc2AttachmentActressEnabled()) return;

    event.preventDefault();
    event.stopImmediatePropagation();

    const originalNodes = [...button.childNodes];
    button.disabled = true;
    button.textContent = '查演员…';

    let actress = '';
    try {
      actress = await fetchRealActressFromAvWiki(code, gmRequest, document);
    } catch (error) {
      console.warn('[x1080x-ex] av-wiki actress lookup failed', {
        code,
        error: error?.message || String(error),
      });
    }

    // Preserve the script-drawn icon. Changing textContent back to an empty
    // string previously removed the SVG after each actress lookup.
    button.replaceChildren(...originalNodes);
    button.disabled = false;
    if (actress) {
      setResolvedThreadActress(document, code, actress);
      console.info('[x1080x-ex] real actress resolved', { code, actress });
    }

    // React may replace the toolbar during the awaited request. Resume on the
    // current button, then let the normal downloader handle its async work.
    const currentButton = document.getElementById(DOWNLOAD_BUTTON_ID) || button;
    currentButton.setAttribute(REAL_ACTRESS_BYPASS_ATTR, '1');
    currentButton.click();
  }, true);
}

function closeX1080xSettingsPanel(document) {
  document?.getElementById(SETTINGS_PANEL_ID)?.remove();
}

export function openX1080xSettingsPanel(document = globalThis.document, { embedded = false, onSaved } = {}) {
  if (!document?.body) return null;
  closeX1080xSettingsPanel(document);

  const host = document.createElement('div');
  host.id = SETTINGS_PANEL_ID;
  host.setAttribute('data-x1080x-settings-host', '1');
  const root = typeof host.attachShadow === 'function'
    ? host.attachShadow({ mode: 'open' })
    : host;
  const overlay = document.createElement('div');
  Object.assign(overlay.style, {
    position: 'fixed', inset: '0', zIndex: '2147483646', display: 'flex',
    alignItems: 'center', justifyContent: 'center', padding: '20px',
    background: 'rgba(0,0,0,.42)', boxSizing: 'border-box',
  });

  const panel = document.createElement('form');
  Object.assign(panel.style, {
    width: 'min(520px, 100%)', maxHeight: 'calc(100vh - 40px)', overflow: 'auto',
    padding: '22px', borderRadius: '10px', background: '#fff', color: '#222',
    boxShadow: '0 18px 60px rgba(0,0,0,.28)', boxSizing: 'border-box',
    font: '14px/1.5 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  });
  panel.innerHTML = `
    <h2 style="margin:0 0 18px;font-size:20px">x1080x 设置</h2>
    <div style="margin:2px 0 18px;padding:14px 15px;border:1px solid #e3e6ea;border-radius:8px;background:#f8f9fa">
      <div style="font-weight:700;margin-bottom:11px">x1080x 增强功能</div>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:8px">
        <input data-setting="batch-open" type="checkbox" style="margin-top:3px">
        <span><strong>批量打开帖子功能</strong><small style="display:block;margin-top:2px;color:#666">在列表页显示“后台顺序打开本页主题”按钮。</small></span>
      </label>
      <div data-batch-open-interval-row style="margin:0 0 13px 24px">
        <span style="display:block;font-weight:600;margin-bottom:6px">主题打开间隔（秒）</span>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <input data-setting="batch-open-interval-min" type="number" min="0.1" max="600" step="0.1" aria-label="最小间隔"
            style="width:88px;box-sizing:border-box;padding:6px 8px;border:1px solid #bbb;border-radius:6px">
          <span>—</span>
          <input data-setting="batch-open-interval-max" type="number" min="0.1" max="600" step="0.1" aria-label="最大间隔"
            style="width:88px;box-sizing:border-box;padding:6px 8px;border:1px solid #bbb;border-radius:6px">
          <button type="button" data-action="reset-batch-open-interval" style="padding:6px 10px;appearance:none;background:#fff !important;color:#333 !important;border:1px solid #bbb !important;border-radius:6px;cursor:pointer;font:inherit;line-height:1.4">恢复默认</button>
        </div>
        <small style="display:block;margin-top:5px;color:#666">每个主题在该范围内随机等待；默认 1.8–3.5 秒。定期长停顿规则保持不变。</small>
      </div>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:8px">
        <input data-setting="batch-open-history" type="checkbox" style="margin-top:3px">
        <span><strong>保存批量打开记录</strong><small style="display:block;margin-top:2px;color:#666">记录脚本批量打开过的主题并持久标记；手动访问过的链接也使用相同颜色显示。</small></span>
      </label>
      <div data-batch-open-history-row style="margin:0 0 13px 24px">
        <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:10px">
          <input data-setting="batch-open-unopened-only" type="checkbox" style="margin-top:3px">
          <span><strong>批量只打开未打开主题</strong><small style="display:block;margin-top:2px;color:#666">开启后，批量打开时跳过已经保存在“批量打开记录”中的主题。</small></span>
        </label>
        <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:10px">
          <input data-setting="batch-progress-locator" type="checkbox" style="margin-top:3px">
          <span><strong>显示“定位浏览进度”按钮</strong><small style="display:block;margin-top:2px;color:#666">在批量打开按钮旁显示入口，跳到已打开记录与未打开主题相邻的分页位置。</small></span>
        </label>
        <label style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <span style="font-weight:600">最多保存</span>
          <input data-setting="batch-open-history-limit" type="number" min="1" max="50000" step="1" aria-label="批量打开记录保存条数"
            style="width:100px;box-sizing:border-box;padding:6px 8px;border:1px solid #bbb;border-radius:6px">
          <span>条</span>
        </label>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px">
          <span style="font-weight:600">访问标记颜色</span>
          <input data-setting="batch-open-history-color" type="color" aria-label="批量打开记录标记颜色"
            style="width:44px;height:32px;padding:2px;border:1px solid #bbb;border-radius:6px;background:#fff;cursor:pointer">
          <button type="button" data-action="reset-batch-open-history-color"
            style="padding:6px 10px;appearance:none;background:#fff !important;color:#333 !important;border:1px solid #bbb !important;border-radius:6px;cursor:pointer;font:inherit;line-height:1.4">还原默认紫色</button>
        </div>
        <small style="display:block;margin-top:5px;color:#666">默认 5000 条；超过上限后自动删除最旧记录。默认标记颜色为 #bd10e0。关闭此功能不会删除已经保存的记录。</small>
      </div>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:6px">
        <input data-setting="search-filter" type="checkbox" style="margin-top:3px">
        <span><strong>搜索结果屏蔽</strong><small style="display:block;margin-top:2px;color:#666">在论坛搜索页按关键词隐藏结果；匹配标题、摘要或所属版块。</small></span>
      </label>
      <label data-search-filter-keywords-row style="display:block;margin:0 0 13px 24px">
        <span style="display:block;font-weight:600;margin-bottom:6px">搜索结果屏蔽关键词</span>
        <textarea data-setting="blocked-keywords" rows="4" placeholder="每行一个关键词，也支持逗号分隔"
          style="width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #bbb;border-radius:6px;resize:vertical"></textarea>
        <small style="display:block;margin-top:5px;color:#666">默认屏蔽“无码破解 / 無碼破解”；可自行增删。关闭上方开关后不做任何屏蔽。</small>
      </label>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:6px">
        <input data-setting="download" type="checkbox" style="margin-top:3px">
        <span><strong>下载增强</strong><small style="display:block;margin-top:2px;color:#666">在帖子页显示下载按钮，并使用现有附件、图片、种子下载与自动命名逻辑。</small></span>
      </label>
      <label data-download-guard-row style="display:flex;align-items:flex-start;gap:9px;margin:0 0 13px 24px">
        <input data-setting="download-guard" type="checkbox" style="margin-top:3px">
        <span><strong>下载时保护标签页</strong><small style="display:block;margin-top:2px;color:#666">下载中在标签标题显示“⬇ 下载中”，关闭标签页时由浏览器弹出确认提示。</small></span>
      </label>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:8px">
        <input data-setting="cross-search" type="checkbox" style="margin-top:3px">
        <span><strong>跨站搜索按钮（🔍）</strong><small style="display:block;margin-top:2px;color:#666">在帖子标题旁显示搜索按钮，识别番号后直接打开 JavClub 搜索；可独立于下载增强使用。</small></span>
      </label>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:13px">
        <input data-setting="copy-code" type="checkbox" style="margin-top:3px">
        <span><strong>复制番号按钮（📋）</strong><small style="display:block;margin-top:2px;color:#666">一键复制当前番号；FC2 作品只复制数字。详情页预览开关位于大搜索与复制按钮之间。</small></span>
      </label>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:13px">
        <input data-setting="search-auto-redirect" type="checkbox" style="margin-top:3px">
        <span><strong>搜索单结果自动跳转</strong><small style="display:block;margin-top:2px;color:#666">x1080x 论坛搜索第一页只有 1 个唯一主题时，自动进入该主题；0 个或多个结果不跳转。</small></span>
      </label>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:13px">
        <input data-setting="hdblog-preview" type="checkbox" style="margin-top:3px">
        <span><strong>显示 JavClub 大预览图</strong><small style="display:block;margin-top:2px;color:#666">与详情页 👁️／🙈 按钮共用状态。关闭后隐藏 Preview，且批量下载不包含这些 Preview 图片；原帖封面及附件不受影响。</small></span>
      </label>
      <div data-hdblog-preview-load-settings style="margin:0 0 13px 24px">
        <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">
          <label style="display:flex;align-items:center;gap:6px">
            <span>超时时间（秒）</span>
            <input data-setting="hdblog-preview-timeout" type="number" min="3" max="120" step="1"
              style="width:78px;box-sizing:border-box;padding:6px 8px;border:1px solid #bbb;border-radius:6px">
          </label>
          <label style="display:flex;align-items:center;gap:6px">
            <span>失败重试次数</span>
            <input data-setting="hdblog-preview-retries" type="number" min="0" max="5" step="1"
              style="width:65px;box-sizing:border-box;padding:6px 8px;border:1px solid #bbb;border-radius:6px">
          </label>
          <button type="button" data-action="reset-hdblog-preview-settings"
            style="padding:6px 10px;appearance:none;background:#fff !important;color:#333 !important;border:1px solid #bbb !important;border-radius:6px;cursor:pointer;font:inherit;line-height:1.4">恢复默认</button>
        </div>
        <small style="display:block;margin-top:5px;color:#666">默认 30 秒、重试 2 次。仅在 JavClub 搜索到匹配文章，且文章加载失败或 Preview 已存在但加载失败时才重试；没有匹配文章或文章没有 Preview 时直接使用后备源。</small>
      </div>
      <label style="display:flex;align-items:flex-start;gap:9px;margin:-5px 0 13px 24px">
        <input data-setting="javfree-preview-fallback" type="checkbox" style="margin-top:3px">
        <span><strong>JavFree Preview 后备源</strong><small style="display:block;margin-top:2px;color:#666">JavClub 没有可用 Preview 时，再搜索 javfree.me，并只取封面后的第 1 张 Preview。</small></span>
      </label>
      <label style="display:flex;align-items:flex-start;gap:9px">
        <input data-setting="real-actress" type="checkbox" style="margin-top:3px">
        <span><strong>查真实演员信息</strong><small style="display:block;margin-top:2px;color:#666">仅当帖子“出演者”为空且启用了下载增强时，通过 av-wiki 查询演员并追加到附件文件名。</small></span>
      </label>
      <div style="margin:13px 0">
        <label style="display:flex;align-items:flex-start;gap:9px">
          <input data-setting="fc2-attachment-actress" type="checkbox" style="margin-top:3px">
          <span><strong>FC2 附件文件名加演员</strong><small style="display:block;margin-top:2px;color:#666">需启用下载增强。点击脚本的「下载资源」时先查 FC2DB，再查 FC2CMADB，为 .torrent、.rar 和 .zip 加上 [演员名] 或 [未知演员]。</small></span>
        </label>
        <div data-fc2-cookie-fields style="margin:10px 0 0 24px">
          <small style="display:block;color:#666">Cookie 可选。登录对应网站后，可复制作品页请求的 Cookie 值（name=value; name2=value2）。每组 Cookie 只用于对应网站。</small>
        </div>
      </div>
    </div>
    <div style="display:flex;justify-content:flex-end;gap:10px">
      <button type="button" data-action="cancel" style="padding:7px 14px">取消</button>
      <button type="submit" style="padding:7px 16px;font-weight:600">保存</button>
    </div>`;

  organizeSettingsPanel(panel, [
  {
    "key": "batch",
    "title": "批量打开",
    "description": "批量打开帖子及打开间隔设置",
    "settings": [
      "batch-open",
      "batch-open-interval-min"
    ]
  },
  {
    "key": "history",
    "title": "浏览记录",
    "description": "已打开标记、跳过已读主题和浏览进度",
    "settings": [
      "batch-open-history",
      "batch-open-unopened-only"
    ]
  },
  {
    "key": "filter",
    "title": "搜索与过滤",
    "description": "搜索结果过滤、单结果自动跳转",
    "settings": [
      "search-filter",
      "blocked-keywords",
      "search-auto-redirect"
    ]
  },
  {
    "key": "download",
    "title": "下载与按钮",
    "description": "下载增强、标签保护及标题快捷操作",
    "settings": [
      "download",
      "download-guard",
      "cross-search",
      "copy-code"
    ]
  },
  {
    "key": "preview",
    "title": "预览与演员",
    "description": "预览图后备源和演员信息补全",
    "settings": [
      "hdblog-preview",
      "hdblog-preview-timeout",
      "hdblog-preview-retries",
      "javfree-preview-fallback",
      "real-actress",
      "fc2-attachment-actress"
    ]
  }
]);

  const batchInput = panel.querySelector('[data-setting="batch-open"]');
  const batchIntervalMinInput = panel.querySelector('[data-setting="batch-open-interval-min"]');
  const batchIntervalMaxInput = panel.querySelector('[data-setting="batch-open-interval-max"]');
  const batchIntervalResetButton = panel.querySelector('[data-action="reset-batch-open-interval"]');
  const batchHistoryInput = panel.querySelector('[data-setting="batch-open-history"]');
  const batchUnopenedOnlyInput = panel.querySelector('[data-setting="batch-open-unopened-only"]');
  const batchProgressLocatorInput = panel.querySelector('[data-setting="batch-progress-locator"]');
  const batchHistoryLimitInput = panel.querySelector('[data-setting="batch-open-history-limit"]');
  const batchHistoryColorInput = panel.querySelector('[data-setting="batch-open-history-color"]');
  const batchHistoryColorResetButton = panel.querySelector('[data-action="reset-batch-open-history-color"]');
  const downloadInput = panel.querySelector('[data-setting="download"]');
  const downloadGuardInput = panel.querySelector('[data-setting="download-guard"]');
  const crossSearchInput = panel.querySelector('[data-setting="cross-search"]');
  const copyCodeInput = panel.querySelector('[data-setting="copy-code"]');
  const searchFilterInput = panel.querySelector('[data-setting="search-filter"]');
  const blockedKeywordsInput = panel.querySelector('[data-setting="blocked-keywords"]');
  const searchAutoRedirectInput = panel.querySelector('[data-setting="search-auto-redirect"]');
  const previewInput = panel.querySelector('[data-setting="hdblog-preview"]');
  const previewTimeoutInput = panel.querySelector('[data-setting="hdblog-preview-timeout"]');
  const previewRetriesInput = panel.querySelector('[data-setting="hdblog-preview-retries"]');
  const previewResetButton = panel.querySelector('[data-action="reset-hdblog-preview-settings"]');
  const javfreePreviewInput = panel.querySelector('[data-setting="javfree-preview-fallback"]');
  const actressInput = panel.querySelector('[data-setting="real-actress"]');
  const fc2ActressInput = panel.querySelector('[data-setting="fc2-attachment-actress"]');
  const fc2CookieFields = panel.querySelector('[data-fc2-cookie-fields]');
  const fc2Cookies = FC2_ACTRESS_SOURCES.map(({ host, cookieKey }) => {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:end;gap:8px;margin-top:8px';
    const label = document.createElement('label');
    label.style.cssText = 'flex:1;min-width:0';
    label.textContent = host + ' Cookie';
    const input = document.createElement('input');
    input.type = 'password';
    input.autocomplete = 'off';
    input.dataset.setting = host.replace(/\..*$/, '') + '-cookie';
    input.style.cssText = 'display:block;width:100%;box-sizing:border-box;padding:6px 8px;border:1px solid #bbb;border-radius:6px';
    const stored = typeof GM_getValue === 'function' && Boolean(GM_getValue(cookieKey, ''));
    input.placeholder = stored ? '已保存，输入可替换' : '可留空';
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.dataset.action = 'reset-fc2-cookie';
    clear.textContent = '清除';
    clear.setAttribute('aria-label', '清除 ' + host + ' Cookie');
    clear.style.cssText = 'padding:6px 10px';
    const field = { cookieKey, input, clear, cleared: false };
    clear.addEventListener('click', () => {
      field.cleared = true;
      input.value = '';
      input.placeholder = '保存后清除';
    });
    label.append(input);
    row.append(label, clear);
    fc2CookieFields.append(row);
    return field;
  });
  batchInput.checked = isAgaghhhBatchOpenEnabled();
  const batchInterval = getAgaghhhBatchOpenInterval();
  batchIntervalMinInput.value = String(batchInterval.delayMin / 1000);
  batchIntervalMaxInput.value = String(batchInterval.delayMax / 1000);
  batchHistoryInput.checked = isAgaghhhBatchOpenHistoryEnabled();
  batchUnopenedOnlyInput.checked = isAgaghhhBatchOpenUnopenedOnlyEnabled();
  batchProgressLocatorInput.checked = isAgaghhhBatchProgressLocatorEnabled();
  batchHistoryLimitInput.value = String(getAgaghhhBatchOpenHistoryLimit());
  batchHistoryColorInput.value = getAgaghhhBatchOpenHistoryColor();
  downloadInput.checked = isAgaghhhDownloadEnabled();
  downloadGuardInput.checked = isDownloadGuardEnabled(AGAGHHH_DOWNLOAD_GUARD_ENABLED_KEY);
  crossSearchInput.checked = isAgaghhhCrossSearchEnabled();
  copyCodeInput.checked = isAgaghhhCopyCodeEnabled();
  searchFilterInput.checked = isAgaghhhSearchFilterEnabled();
  blockedKeywordsInput.value = getAgaghhhBlockedKeywordsText();
  searchAutoRedirectInput.checked = isAgaghhhSearchAutoRedirectEnabled();
  previewInput.checked = isAgaghhhHdblogPreviewEnabled();
  const previewLoading = getHdblogPreviewLoadingSettings();
  previewTimeoutInput.value = String(previewLoading.timeoutMs / 1000);
  previewRetriesInput.value = String(previewLoading.retryCount);
  javfreePreviewInput.checked = isAgaghhhJavfreePreviewFallbackEnabled();
  actressInput.checked = isAgaghhhRealActressEnabled();
  fc2ActressInput.checked = isFc2AttachmentActressEnabled();

  const syncBatchIntervalFields = () => {
    const disabled = !batchInput.checked;
    batchIntervalMinInput.disabled = disabled;
    batchIntervalMaxInput.disabled = disabled;
    batchIntervalResetButton.disabled = disabled;
  };
  const syncBatchHistoryFields = () => {
    const detailsDisabled = !batchInput.checked || !batchHistoryInput.checked;
    batchHistoryInput.disabled = !batchInput.checked;
    batchUnopenedOnlyInput.disabled = detailsDisabled;
    batchProgressLocatorInput.disabled = detailsDisabled;
    batchHistoryLimitInput.disabled = detailsDisabled;
    batchHistoryColorInput.disabled = false;
    batchHistoryColorResetButton.disabled = false;
  };
  const syncDownloadGuardField = () => {
    downloadGuardInput.disabled = !downloadInput.checked;
    fc2ActressInput.disabled = !downloadInput.checked;
    for (const { input, clear } of fc2Cookies) {
      input.disabled = clear.disabled = !downloadInput.checked || !fc2ActressInput.checked;
    }
  };
  const syncPreviewFallbackFields = () => {
    const disabled = !previewInput.checked;
    javfreePreviewInput.disabled = disabled;
    previewTimeoutInput.disabled = disabled;
    previewRetriesInput.disabled = disabled;
    previewResetButton.disabled = disabled;
  };
  const syncSearchFilterFields = () => {
    blockedKeywordsInput.disabled = !searchFilterInput.checked;
  };
  syncBatchIntervalFields();
  syncBatchHistoryFields();
  syncDownloadGuardField();
  syncPreviewFallbackFields();
  syncSearchFilterFields();
  batchInput.addEventListener('change', () => {
    syncBatchIntervalFields();
    syncBatchHistoryFields();
  });
  batchHistoryInput.addEventListener('change', syncBatchHistoryFields);
  downloadInput.addEventListener('change', syncDownloadGuardField);
  fc2ActressInput.addEventListener('change', syncDownloadGuardField);
  previewInput.addEventListener('change', syncPreviewFallbackFields);
  previewResetButton.addEventListener('click', () => {
    previewTimeoutInput.value = String(DEFAULT_HDBLOG_PREVIEW_TIMEOUT_MS / 1000);
    previewRetriesInput.value = String(DEFAULT_HDBLOG_PREVIEW_RETRIES);
    previewResetButton.blur();
  });
  searchFilterInput.addEventListener('change', syncSearchFilterFields);
  batchIntervalResetButton.addEventListener('click', () => {
    batchIntervalMinInput.value = String(DEFAULT_AGAGHHH_BATCH_OPEN_INTERVAL_MIN_MS / 1000);
    batchIntervalMaxInput.value = String(DEFAULT_AGAGHHH_BATCH_OPEN_INTERVAL_MAX_MS / 1000);
    batchIntervalResetButton.blur();
  });
  batchHistoryColorResetButton.addEventListener('click', () => {
    batchHistoryColorInput.value = DEFAULT_AGAGHHH_BATCH_OPEN_HISTORY_COLOR;
    batchHistoryColorResetButton.blur();
  });

  panel.querySelector('[data-action="cancel"]')?.addEventListener('click', () => closeX1080xSettingsPanel(document));
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) closeX1080xSettingsPanel(document);
  });
  panel.addEventListener('submit', (event) => {
    event.preventDefault();
    const batchIntervalMinSeconds = Number(batchIntervalMinInput.value);
    const batchIntervalMaxSeconds = Number(batchIntervalMaxInput.value);
    if (
      !Number.isFinite(batchIntervalMinSeconds)
      || !Number.isFinite(batchIntervalMaxSeconds)
      || batchIntervalMinSeconds < 0.1
      || batchIntervalMaxSeconds > 600
      || batchIntervalMaxSeconds < batchIntervalMinSeconds
    ) {
      document.defaultView?.alert('批量打开主题间隔请输入 0.1–600 秒，且最大间隔不能小于最小间隔。');
      batchIntervalMinInput.focus();
      return;
    }
    const previewTimeoutSeconds = Number(previewTimeoutInput.value);
    const previewRetries = Number(previewRetriesInput.value);
    if (!Number.isInteger(previewTimeoutSeconds) || previewTimeoutSeconds < 3
      || previewTimeoutSeconds > 120
      || !Number.isInteger(previewRetries) || previewRetries < 0 || previewRetries > 5) {
      document.defaultView?.alert('JavClub Preview 超时时间必须为 3–120 秒整数，失败重试次数必须为 0–5 的整数。');
      previewTimeoutInput.focus();
      return;
    }
    const batchHistoryLimit = Number(batchHistoryLimitInput.value);
    if (
      !Number.isInteger(batchHistoryLimit)
      || batchHistoryLimit < 1
      || batchHistoryLimit > 50000
    ) {
      document.defaultView?.alert('批量打开记录保存条数请输入 1–50000 的整数。');
      batchHistoryLimitInput.focus();
      return;
    }
    const batchIntervalMinMs = Math.round(batchIntervalMinSeconds * 1000);
    const batchIntervalMaxMs = Math.round(batchIntervalMaxSeconds * 1000);
    if (typeof GM_setValue === 'function') {
      GM_setValue(AGAGHHH_BATCH_OPEN_ENABLED_KEY, batchInput.checked);
      GM_setValue(AGAGHHH_BATCH_OPEN_INTERVAL_MIN_KEY, batchIntervalMinMs);
      GM_setValue(AGAGHHH_BATCH_OPEN_INTERVAL_MAX_KEY, batchIntervalMaxMs);
      GM_setValue(AGAGHHH_BATCH_OPEN_HISTORY_ENABLED_KEY, batchHistoryInput.checked);
      GM_setValue(AGAGHHH_BATCH_OPEN_UNOPENED_ONLY_KEY, batchUnopenedOnlyInput.checked);
      GM_setValue(AGAGHHH_BATCH_PROGRESS_LOCATOR_ENABLED_KEY, batchProgressLocatorInput.checked);
      GM_setValue(AGAGHHH_BATCH_OPEN_HISTORY_LIMIT_KEY, batchHistoryLimit);
      GM_setValue(AGAGHHH_BATCH_OPEN_HISTORY_COLOR_KEY, batchHistoryColorInput.value);
      // Saving preferences never prunes existing history. The limit bounds only
      // the recent array cache when subsequent visits are appended.
      GM_setValue(AGAGHHH_DOWNLOAD_ENABLED_KEY, downloadInput.checked);
      GM_setValue(AGAGHHH_DOWNLOAD_GUARD_ENABLED_KEY, downloadGuardInput.checked);
      GM_setValue(AGAGHHH_CROSS_SEARCH_ENABLED_KEY, crossSearchInput.checked);
      GM_setValue(AGAGHHH_COPY_CODE_ENABLED_KEY, copyCodeInput.checked);
      GM_setValue(AGAGHHH_SEARCH_FILTER_ENABLED_KEY, searchFilterInput.checked);
      GM_setValue(
        AGAGHHH_BLOCKED_KEYWORDS_KEY,
        normalizeAgaghhhBlockedKeywordsText(blockedKeywordsInput.value)
      );
      GM_setValue(AGAGHHH_SEARCH_AUTO_REDIRECT_ENABLED_KEY, searchAutoRedirectInput.checked);
      GM_setValue(AGAGHHH_HDBLOG_PREVIEW_ENABLED_KEY, previewInput.checked);
      GM_setValue(HDBLOG_PREVIEW_TIMEOUT_KEY, previewTimeoutSeconds * 1000);
      GM_setValue(HDBLOG_PREVIEW_RETRIES_KEY, previewRetries);
      GM_setValue(AGAGHHH_JAVFREE_PREVIEW_FALLBACK_ENABLED_KEY, javfreePreviewInput.checked);
      GM_setValue(AGAGHHH_REAL_ACTRESS_ENABLED_KEY, actressInput.checked);
      GM_setValue(FC2_ATTACHMENT_ACTRESS_KEY, fc2ActressInput.checked);
      for (const { cookieKey, input, cleared } of fc2Cookies) {
        const cookie = normalizeFc2Cookie(input.value);
        if (cookie || cleared) GM_setValue(cookieKey, cookie);
      }
    }
    closeX1080xSettingsPanel(document);
    const view = document.defaultView;
    if (typeof onSaved === 'function') onSaved();
    else if (view?.location?.reload) view.location.reload();
  });

  overlay.append(panel);
  root.append(overlay);
  if (!embedded) document.body.append(host);
  return overlay;
}

export function installX1080xSettingsMenu(
  document = globalThis.document,
  locationObject = globalThis.location
) {
  if (!document || !isAgaghhhHost(locationObject)) return;
  const view = document.defaultView;
  if (view && view.top !== view) return;
  if (typeof GM_registerMenuCommand !== 'function') return;
  GM_registerMenuCommand('⚙️ x1080x 设置', () => {
    try {
      openX1080xSettingsPanel(document);
    } catch (error) {
      console.error('[x1080x-ex] failed to open agaghhh settings', error);
      document.defaultView?.alert?.(`x1080x 设置打开失败：${error?.message || error}`);
    }
  });
}

export function installAgaghhhEnhancement(
  document = globalThis.document,
  locationObject = globalThis.location,
  gmRequest = globalThis.GM_xmlhttpRequest
) {
  if (!document || !isAgaghhhHost(locationObject)) return;

  if (isAgaghhhForumSearchPage(locationObject) && isAgaghhhSearchFilterEnabled()) {
    filterAgaghhhSearchResults(document, getAgaghhhBlockedKeywords());
  }
  if (installAgaghhhSearchAutoRedirect(document, locationObject)) return;

  if (!isAgaghhhBatchOpenEnabled()) {
    document.getElementById(BATCH_BUTTON_ID)?.remove();
    document.getElementById(BATCH_PROGRESS_BUTTON_ID)?.remove();
    document.getElementById(BATCH_TOOLBAR_ID)?.remove();
  } else if (!isAgaghhhBatchOpenHistoryEnabled() || !isAgaghhhBatchProgressLocatorEnabled()) {
    document.getElementById(BATCH_PROGRESS_BUTTON_ID)?.remove();
  }

  if (isAgaghhhHdblogPreviewEnabled()) {
    void installAgaghhhHdblogPreview(document, locationObject, gmRequest);
  }

  const downloadEnabled = isAgaghhhDownloadEnabled();
  if (!downloadEnabled) document.getElementById(DOWNLOAD_BUTTON_ID)?.remove();

  if (isAgaghhhCrossSearchEnabled()) installHdblogSearchButton(document);
  else document.getElementById(SEARCH_BUTTON_ID)?.remove();

  installPreviewToggleButton(document, gmRequest);
  if (isAgaghhhCopyCodeEnabled()) installCopyCodeButton(document);
  else document.getElementById(COPY_BUTTON_ID)?.remove();

  if (downloadEnabled && isAgaghhhRealActressEnabled()) bindRealActressDownload(document, gmRequest);
  refreshModernResourceActionButtons(document, gmRequest);
  observeModernResourceActionButtons(document, gmRequest, locationObject);
}
