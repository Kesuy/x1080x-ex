import { preparePreviewForNativeSave } from './preview-native-save.js';
import { isX1080xPreviewEnabled } from './preview-visibility.js';
import { getThreadHeadingText, parseThreadTitle } from './core.js';
import {
  collectHdblogSearchResults,
  filterSearchCandidates,
  parseBlockedKeywords,
} from './hdblog-search.js';
import { isHdblogReferUrl } from './hdblog-refer.js';
import { isHdblogArticleUrl } from './hdblog-search.js';
import { partitionPreviewCandidates } from './hdblog-preview-variants.js';
import { makePreviewGestureFriendly } from './preview-gesture.js';
import { filterPixhostUnavailableImageUrls } from './preview-image-health.js';
import {
  isPixhostShowUrl,
  resolvePixhostShowUrl,
} from './pixhost.js';
import {
  fetchOfficialPreviewFallbackForCode,
  installOfficialPreviewFallbackSetting,
  isOfficialPreviewFallbackEnabled,
} from './agaghhh-preview-official.js';
import {
  fetchJavfreePreviewForCode,
  isAgaghhhJavfreePreviewFallbackEnabled,
} from './javfree.js';

installOfficialPreviewFallbackSetting();

const HDBLOG_ORIGIN = 'https://javclub.me';
const HDBLOG_BLOCKED_KEYWORDS_KEY = 'x1080x-ex:hdblog-blocked-keywords';
const DEFAULT_HDBLOG_BLOCKED_KEYWORDS = 'モザイク破壊';
export const HDBLOG_PREVIEW_TIMEOUT_KEY = 'x1080x-ex:hdblog-preview-request-timeout-ms';
export const HDBLOG_PREVIEW_RETRIES_KEY = 'x1080x-ex:hdblog-preview-retry-count';
export const DEFAULT_HDBLOG_PREVIEW_TIMEOUT_MS = 30000;
export const DEFAULT_HDBLOG_PREVIEW_RETRIES = 2;
const REQUEST_TIMEOUT = DEFAULT_HDBLOG_PREVIEW_TIMEOUT_MS;
const previewLookups = new WeakMap();

export function getHdblogPreviewLoadingSettings() {
  const read = typeof GM_getValue === 'function'
    ? GM_getValue
    : (_key, fallback) => fallback;
  const timeoutMs = Number(read(HDBLOG_PREVIEW_TIMEOUT_KEY, DEFAULT_HDBLOG_PREVIEW_TIMEOUT_MS));
  const retries = Number(read(HDBLOG_PREVIEW_RETRIES_KEY, DEFAULT_HDBLOG_PREVIEW_RETRIES));
  return {
    timeoutMs: Number.isInteger(timeoutMs) && timeoutMs >= 3000 && timeoutMs <= 120000
      ? timeoutMs : DEFAULT_HDBLOG_PREVIEW_TIMEOUT_MS,
    retryCount: Number.isInteger(retries) && retries >= 0 && retries <= 5
      ? retries : DEFAULT_HDBLOG_PREVIEW_RETRIES,
  };
}
const CONTAINER_ID = 'x1080x-ex-agaghhh-hdblog-preview';
const PREVIEW_IMAGE_ATTR = 'data-x1080x-hdblog-preview-url';
const IMAGE_EXTENSION_PATTERN = /\.(?:jpe?g|png|webp|gif|avif)(?:[?#]|$)/i;
const PREVIEW_BOUNDARY_PATTERN = /^(?:btfile|katfile|freedl|rapidgator|downloads?(?:\s+links?)?|links?|magnets?(?:\s+links?)?|torrents?(?:\s+links?)?|password|information|filed\s+under|tagged\s+with|leave\s+a\s+reply|comments?|下载(?:链接)?|下載(?:連結)?|磁力(?:链接|連結)?|种子|種子|解压密码|解壓密碼)\b/i;
// YARPP recommendation cards live in the same article body as Preview on JavClub.
// This must match the boundary enforced by the on-site hdblog-preview module.
const RELATED_CONTENT_SELECTOR = '.yarpp, .yarpp-related, .yarpp-custom-thumbnails, .related-posts, .related-posts-container, [class*="related-posts"]';
const RELATED_HEADING_PATTERN = /^(?:関連作品|関連記事|関連動画|Related(?:\s+(?:Posts|Articles|Videos|Works))?)\s*[:：]?$/i;

function normalizeText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function absoluteHttpUrl(value, baseUrl) {
  if (!value || /^(?:data:|blob:|javascript:)/i.test(String(value))) return '';
  try {
    const url = new URL(String(value), baseUrl);
    return /^https?:$/.test(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

function requestText(url, gmRequest, referer = '', timeoutMs = REQUEST_TIMEOUT) {
  return new Promise((resolve, reject) => {
    if (typeof gmRequest !== 'function') {
      reject(new Error('当前 userscript 管理器不支持 GM_xmlhttpRequest'));
      return;
    }
    gmRequest({
      method: 'GET',
      url,
      responseType: 'text',
      timeout: timeoutMs,
      headers: {
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        ...(referer ? { Referer: referer } : {}),
      },
      onload(response) {
        if (response.status >= 400 || response.status === 0) {
          const error = new Error(`请求失败（HTTP ${response.status || 0}）`);
          error.status = response.status;
          reject(error);
          return;
        }
        resolve({
          html: String(response.responseText ?? response.response ?? ''),
          finalUrl: response.finalUrl || response.responseURL || url,
          responseHeaders: response.responseHeaders || '',
        });
      },
      onerror: () => reject(new Error('网络请求失败')),
      ontimeout: () => reject(new Error('网络请求超时')),
    });
  });
}

function parseHtml(html, baseUrl, hostDocument = globalThis.document) {
  const Parser = hostDocument?.defaultView?.DOMParser || globalThis.DOMParser;
  if (typeof Parser !== 'function') return null;
  const parsed = new Parser().parseFromString(String(html || ''), 'text/html');
  const base = parsed.createElement('base');
  base.href = baseUrl;
  (parsed.head || parsed.documentElement).prepend(base);
  return parsed;
}

function getHdblogBlockedKeywords() {
  if (typeof GM_getValue === 'function' && GM_getValue('x1080x-ex:hdblog-search-filter-enabled', true) === false) return [];
  const stored = typeof GM_getValue === 'function'
    ? GM_getValue(HDBLOG_BLOCKED_KEYWORDS_KEY, null)
    : null;
  return parseBlockedKeywords(
    stored === null || stored === undefined ? DEFAULT_HDBLOG_BLOCKED_KEYWORDS : stored
  );
}

function codeTokenMatches(title, code) {
  const normalized = normalizeText(title).toUpperCase();
  const target = String(code || '').trim().toUpperCase();
  if (!target) return false;
  const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^A-Z0-9])${escaped}(?:$|[^A-Z0-9])`, 'i').test(normalized);
}

export function chooseHdblogSearchResult(candidates, code, keywords = getHdblogBlockedKeywords()) {
  const { blocked, remaining } = filterSearchCandidates(candidates, keywords);
  if (!remaining.length) return { blocked, remaining, selected: null };
  if (remaining.length === 1) return { blocked, remaining, selected: remaining[0] };

  const slug = String(code || '').trim().toLowerCase();
  const exactSlug = remaining.filter((candidate) => {
    try {
      const parts = new URL(candidate.url).pathname.toLowerCase().split('/').filter(Boolean);
      return parts.at(-1) === slug;
    } catch {
      return false;
    }
  });
  if (exactSlug.length === 1) return { blocked, remaining, selected: exactSlug[0] };

  const exactTitle = remaining.filter((candidate) => codeTokenMatches(candidate.title, code));
  if (exactTitle.length === 1) return { blocked, remaining, selected: exactTitle[0] };
  if (exactTitle.length > 1) {
    // Multiple posts can share one FC2 code, often regular + watermark.
    // Prefer the regular result; only include exact-code matches as fallbacks.
    const isWatermarked = (candidate) => /\bwith\s+watermark\b|(?:带|含|有)水印|ウォーターマーク/iu.test(
      candidate.article?.querySelector('.entry-content, .entry-summary')?.textContent
        || candidate.article?.textContent || candidate.title || ''
    );
    const ranked = [...exactTitle].sort((a, b) =>
      Number(isWatermarked(a)) - Number(isWatermarked(b)));
    return { blocked, remaining, selected: ranked[0], alternates: ranked.slice(1) };
  }
  return { blocked, remaining, selected: null };
}

function responseHeader(value, name) {
  const lower = String(name || '').toLowerCase();
  const line = String(value || '').split(/\r?\n/).find((entry) => {
    const separator = entry.indexOf(':');
    return separator > 0 && entry.slice(0, separator).trim().toLowerCase() === lower;
  });
  return line ? line.slice(line.indexOf(':') + 1).trim() : '';
}

function redirectFromHtml(html, baseUrl, hostDocument) {
  const parsed = parseHtml(html, baseUrl, hostDocument);
  const meta = parsed?.querySelector('meta[http-equiv]');
  if (meta && /^refresh$/i.test(meta.getAttribute('http-equiv') || '')) {
    const content = meta.getAttribute('content') || '';
    const match = content.match(/(?:^|;)\s*url\s*=\s*["']?([^"']+)\s*$/i);
    const target = absoluteHttpUrl(match?.[1], baseUrl);
    if (target) return target;
  }
  const scriptMatch = String(html).match(
    /(?:window\.)?location(?:\.href)?\s*=\s*["']([^"']+)["']/i
  );
  return absoluteHttpUrl(scriptMatch?.[1], baseUrl);
}

async function resolveHdblogReferTarget(document, referUrl, articleUrl, gmRequest, timeoutMs = REQUEST_TIMEOUT) {
  try {
    const response = await requestText(referUrl, gmRequest, articleUrl, timeoutMs);
    const finalUrl = absoluteHttpUrl(response.finalUrl, referUrl);
    if (finalUrl && finalUrl !== referUrl && !isHdblogReferUrl(finalUrl, referUrl)) {
      return finalUrl;
    }
    const location = absoluteHttpUrl(responseHeader(response.responseHeaders, 'location'), referUrl);
    if (location && !isHdblogReferUrl(location, referUrl)) return location;
    const htmlTarget = redirectFromHtml(response.html, referUrl, document);
    return htmlTarget && !isHdblogReferUrl(htmlTarget, referUrl) ? htmlTarget : '';
  } catch {
    return '';
  }
}

function previewThumbnailUrl(document, image) {
  const candidates = [
    image?.currentSrc,
    image?.getAttribute('src'),
    image?.getAttribute('data-original'),
    image?.getAttribute('data-lazy-src'),
    image?.getAttribute('data-src'),
  ];
  for (const candidate of candidates) {
    const url = absoluteHttpUrl(candidate, document.baseURI);
    if (url) return url;
  }
  return '';
}

function wordpressOriginalUrl(value) {
  const href = absoluteHttpUrl(value, HDBLOG_ORIGIN);
  if (!href) return '';
  try {
    const url = new URL(href);
    if (!/(?:\/wp-content\/uploads\/|\/uploads\/)/i.test(url.pathname)) return '';
    url.pathname = url.pathname.replace(
      /-\d{2,5}x\d{2,5}(?=\.(?:jpe?g|png|webp|gif|avif)$)/i,
      ''
    );
    return url.href;
  } catch {
    return '';
  }
}

function largestSrcsetUrl(document, value) {
  return String(value ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part, order) => {
      const match = part.match(/^(.*?)\s+(\d+(?:\.\d+)?)(w|x)$/i);
      const rawUrl = match ? match[1] : part.split(/\s+/, 1)[0];
      const amount = match ? Number(match[2]) : order;
      const score = match?.[3]?.toLowerCase() === 'x' ? amount * 100000 : amount;
      const url = absoluteHttpUrl(rawUrl, document.baseURI);
      return url ? { url, score } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)[0]?.url || '';
}

function pixhostAssetIdentity(value, baseUrl) {
  const href = absoluteHttpUrl(value, baseUrl);
  if (!href) return '';
  try {
    const url = new URL(href);
    const hostname = url.hostname.toLowerCase().replace(/^www\./, '');
    const isPixhostHost = /^(?:(?:t|img)\d+\.)?(?:pixhost\.(?:to|cc|org)|pixho\.st)$/i.test(hostname);
    if (!isPixhostHost) return '';
    const match = url.pathname.match(/^\/(?:show|images|thumbs)\/(\d+)\/([^/?#]+)$/i);
    if (!match) return '';
    return `pixhost:${match[1]}/${match[2].toLowerCase()}`;
  } catch {
    return '';
  }
}

function existingPixhostAssets(content) {
  const identities = new Set();
  if (!content) return identities;
  const add = (value) => {
    const identity = pixhostAssetIdentity(value, content.ownerDocument?.baseURI);
    if (identity) identities.add(identity);
  };
  for (const anchor of content.querySelectorAll('a[href]')) add(anchor.getAttribute('href'));
  for (const image of content.querySelectorAll('img')) {
    add(image.currentSrc);
    add(image.getAttribute('src'));
    add(image.getAttribute('data-original'));
    add(image.getAttribute('data-lazy-src'));
    add(image.getAttribute('data-src'));
  }
  return identities;
}

function bestImageUrl(document, image) {
  if (!image) return '';
  const anchorHref = absoluteHttpUrl(image.closest('a[href]')?.getAttribute('href'), document.baseURI);
  const directAnchorHref = anchorHref
    && !isPixhostShowUrl(anchorHref, document.baseURI)
    && IMAGE_EXTENSION_PATTERN.test(anchorHref)
    ? anchorHref
    : '';
  const candidates = [
    directAnchorHref,
    image.getAttribute('data-orig-file'),
    image.getAttribute('data-original'),
    image.getAttribute('data-lazy-src'),
    image.getAttribute('data-src'),
    image.currentSrc,
    image.getAttribute('src'),
  ];
  for (const candidate of candidates) {
    const url = absoluteHttpUrl(candidate, document.baseURI);
    if (!url) continue;
    return wordpressOriginalUrl(url) || url;
  }
  const srcset = largestSrcsetUrl(
    document,
    image.getAttribute('data-srcset') || image.getAttribute('data-lazy-srcset') || image.getAttribute('srcset')
  );
  return wordpressOriginalUrl(srcset) || srcset;
}

function textNodesUnder(root) {
  const view = root.ownerDocument.defaultView;
  const showText = view?.NodeFilter?.SHOW_TEXT ?? 4;
  const walker = root.ownerDocument.createTreeWalker(root, showText);
  const nodes = [];
  let node = walker.nextNode();
  while (node) {
    const parent = node.parentElement;
    if (parent && !parent.closest('script, style, noscript, textarea')) nodes.push(node);
    node = walker.nextNode();
  }
  return nodes;
}

function isAfter(reference, node) {
  return Boolean(reference?.compareDocumentPosition(node) & 4);
}

function previewRange(document) {
  const article = document.querySelector(
    'main#genesis-content article.entry, main#genesis-content article, article.entry, article.post, article'
  );
  const content = article?.querySelector('.entry-content, .post-content, .post-entry, .entry-body')
    || article
    || document.querySelector('main#genesis-content, main, #content')
    || document.body;
  if (!content) return null;
  const nodes = textNodesUnder(content);
  const marker = nodes.find((node) => /^preview\s*[:：]?$/i.test(normalizeText(node.nodeValue)));
  if (!marker) return null;
  const textBoundary = nodes.find((node) => (
    isAfter(marker, node) && (
      PREVIEW_BOUNDARY_PATTERN.test(normalizeText(node.nodeValue))
      || RELATED_HEADING_PATTERN.test(normalizeText(node.nodeValue))
    )
  )) || null;
  // Some articles have no visible related-work heading; the recommendation
  // container itself must still terminate the Preview scan.
  const relatedBoundary = [...content.querySelectorAll(RELATED_CONTENT_SELECTOR)]
    .find((node) => isAfter(marker, node)) || null;
  const boundary = relatedBoundary && (!textBoundary || isAfter(relatedBoundary, textBoundary))
    ? relatedBoundary : textBoundary;
  return { content, marker, boundary };
}

function inPreviewRange(range, node) {
  if (!range || !isAfter(range.marker, node)) return false;
  const element = node.nodeType === 1 ? node : node.parentElement;
  // Never treat recommendation thumbnails as Preview, even when a theme moves
  // the recommendation block inside the surrounding Preview markup.
  if (element?.closest?.(RELATED_CONTENT_SELECTOR)) return false;
  return !range.boundary || !isAfter(range.boundary, node);
}

export async function collectHdblogPreviewImageUrls(document, articleUrl, gmRequest, healthDocument = null, timeoutMs = REQUEST_TIMEOUT) {
  const range = previewRange(document);
  if (!range) return [];

  const handledImages = new Set();
  const candidates = [];

  for (const anchor of [...range.content.querySelectorAll('a[href]')].filter((node) => inPreviewRange(range, node))) {
    const image = anchor.querySelector('img');
    if (image) handledImages.add(image);
    candidates.push({
      kind: 'anchor',
      anchor,
      image,
      href: absoluteHttpUrl(anchor.getAttribute('href'), document.baseURI),
      thumbUrl: previewThumbnailUrl(document, image),
      values: [
        image?.getAttribute('src'),
        image?.getAttribute('data-original'),
        image?.getAttribute('data-lazy-src'),
        image?.getAttribute('data-src'),
      ],
    });
  }

  for (const image of [...range.content.querySelectorAll('img')]
    .filter((node) => inPreviewRange(range, node) && !handledImages.has(node))) {
    candidates.push({
      kind: 'image',
      image,
      directUrl: bestImageUrl(document, image),
      values: [
        image.currentSrc,
        image.getAttribute('src'),
        image.getAttribute('data-original'),
        image.getAttribute('data-lazy-src'),
        image.getAttribute('data-src'),
      ],
    });
  }

  const resolveCandidates = async (items) => {
    const urls = [];
    const seen = new Set();
    const add = (value) => {
      const url = absoluteHttpUrl(value, articleUrl);
      if (!url) return;
      const key = pixhostAssetIdentity(url, articleUrl) || url;
      if (seen.has(key)) return;
      seen.add(key);
      urls.push(url);
    };

    const resolveOne = async (candidate) => {
      if (candidate.kind === 'image') {
        return candidate.directUrl || bestImageUrl(document, candidate.image);
      }

      let target = candidate.href;
      const image = candidate.image;
      const thumbnail = candidate.thumbUrl;
      if (isHdblogReferUrl(target, document.baseURI)) {
        target = await resolveHdblogReferTarget(document, target, articleUrl, gmRequest, timeoutMs);
      }

      const pixhostShowTarget = target && isPixhostShowUrl(target, document.baseURI);
      if (pixhostShowTarget) {
        target = await resolvePixhostShowUrl(document, target, thumbnail, gmRequest, timeoutMs);
        if (!target) return null;
      }

      if (target && (IMAGE_EXTENSION_PATTERN.test(target) || /^https?:\/\/img\d+\./i.test(target))) {
        return wordpressOriginalUrl(target) || target;
      }

      return image ? bestImageUrl(document, image) : null;
    };

    // Bound concurrent redirects and deduplicate in article order.
    const resolved = new Array(items.length);
    let next = 0;
    const worker = async () => {
      while (next < items.length) {
        const index = next++;
        resolved[index] = await resolveOne(items[index]);
      }
    };
    await Promise.all(Array.from({ length: Math.min(3, items.length) }, worker));
    resolved.forEach((url) => { if (url) add(url); });

    return urls;
  };

  const verify = async (urls) => {
    if (!healthDocument || !urls.length) return urls;
    const checked = await filterPixhostUnavailableImageUrls({ imageUrls: urls }, healthDocument, timeoutMs);
    return checked.imageUrls;
  };
  const { standard, fourK } = partitionPreviewCandidates(candidates);
  if (standard.length) {
    const standardUrls = await verify(await resolveCandidates(standard));
    if (standardUrls.length) return standardUrls;
  }
  return fourK.length ? verify(await resolveCandidates(fourK)) : [];
}

export function hdblogSearchCodeForThreadCode(code) {
  const normalized = String(code || '').trim().toUpperCase();
  const fc2 = normalized.match(/^FC2-(?:PPV-)?(\d{5,9})$/i);
  if (fc2) return fc2[1];

  const uncensored = normalized.match(/^[A-Z0-9]{2,12}-(\d{6}[-_]\d{3,4})$/i);
  return uncensored?.[1] || normalized;
}

// Cache only confirmed article locations, never image URLs or page contents.
const ARTICLE_CACHE_KEY = 'x1080x-ex:javclub-preview-articles';
const ARTICLE_TTL = 30 * 60 * 1000;

function recentArticles() {
  try {
    const now = Date.now();
    return GM_getValue(ARTICLE_CACHE_KEY, []).filter(entry =>
      entry && entry.time <= now && now - entry.time < ARTICLE_TTL
      && typeof entry.url === 'string' && entry.url.startsWith(HDBLOG_ORIGIN + '/')
      && isHdblogArticleUrl(entry.url));
  } catch {
    return [];
  }
}

function rememberArticle(key, url) {
  try {
    const entries = recentArticles().filter(entry => entry.key !== key);
    if (url) entries.unshift({ key, url, time: Date.now() });
    GM_setValue(ARTICLE_CACHE_KEY, entries.slice(0, 40));
  } catch {
    // Storage failures must not prevent displaying the current result.
  }
}

export async function fetchHdblogPreviewForCode(
  code,
  gmRequest = globalThis.GM_xmlhttpRequest,
  hostDocument = globalThis.document,
  verifyImages = false,
  options = {}
) {
  const normalizedCode = String(code || '').trim().toUpperCase();
  if (!normalizedCode) return { code: '', articleUrl: '', imageUrls: [], blocked: [], remaining: [] };
  const searchCode = hdblogSearchCodeForThreadCode(normalizedCode);
  const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT;
  const retryCount = options.retryCount ?? 0;
  const wait = options.wait ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));

  const keywords = getHdblogBlockedKeywords();
  const searchUrl = `${HDBLOG_ORIGIN}/?s=${encodeURIComponent(searchCode)}`;
  const cacheKey = JSON.stringify([normalizedCode, keywords]);
  const cached = verifyImages && typeof GM_getValue === 'function'
    && recentArticles().find(entry => entry.key === cacheKey);
  if (cached) {
    try {
      const response = await requestText(cached.url, gmRequest, searchUrl, timeoutMs);
      const article = parseHtml(response.html, response.finalUrl || cached.url, hostDocument);
      const title = normalizeText(article?.querySelector('main#genesis-content article.entry h1.entry-title')?.textContent);
      if (codeTokenMatches(title, searchCode) && chooseHdblogSearchResult([{ title, url: cached.url }], searchCode, keywords).selected) {
        const imageUrls = await collectHdblogPreviewImageUrls(article, cached.url, gmRequest, hostDocument, timeoutMs);
        if (imageUrls.length) return {
          code: normalizedCode, articleUrl: cached.url, imageUrls, blocked: [], remaining: [{ title, url: cached.url }],
        };
      }
    } catch (error) {
      if (error?.status === 403 || error?.status === 429) throw error;
    }
    rememberArticle(cacheKey, null);
  }
  const searchResponse = await requestText(searchUrl, gmRequest, `${HDBLOG_ORIGIN}/`, timeoutMs);
  const searchDocument = parseHtml(searchResponse.html, searchResponse.finalUrl || searchUrl, hostDocument);
  if (!searchDocument) return { code: normalizedCode, articleUrl: '', imageUrls: [], blocked: [], remaining: [] };

  const candidates = collectHdblogSearchResults(searchDocument);
  // Some WordPress configurations redirect a unique /?s=CODE search directly
  // to /123.html. Accept only an article whose title contains that code.
  if (!candidates.length && isHdblogArticleUrl(searchResponse.finalUrl)) {
    const title = normalizeText(searchDocument.querySelector('main#genesis-content article.entry h1.entry-title')?.textContent);
    if (title && codeTokenMatches(title, searchCode)) {
      candidates.push({ url: searchResponse.finalUrl, title });
    }
  }
  const selection = chooseHdblogSearchResult(candidates, searchCode, keywords);
  if (!selection.selected) {
    return { code: normalizedCode, articleUrl: '', imageUrls: [], ...selection };
  }

  // Try regular first, then other matching-code variants, before provider fallback.
  const articles = [selection.selected, ...(selection.alternates || [])].slice(0, 4);
  let articleUrl = articles[0].url;
  let imageUrls = [];
  for (const candidate of articles) {
    articleUrl = candidate.url;
    for (let attempt = 0; attempt <= retryCount; attempt += 1) {
      let shouldRetry = false;
      try {
        let articleDocument = attempt === 0 && articleUrl === searchResponse.finalUrl
          && previewRange(searchDocument) ? searchDocument : null;
        if (!articleDocument) {
          const response = await requestText(articleUrl, gmRequest, searchUrl, timeoutMs);
          articleDocument = parseHtml(response.html, response.finalUrl || articleUrl, hostDocument);
        }
        // No Preview is final for this article, not for same-code alternatives.
        if (!articleDocument || !previewRange(articleDocument)) break;
        imageUrls = await collectHdblogPreviewImageUrls(
          articleDocument, articleUrl, gmRequest,
          verifyImages ? hostDocument : null, timeoutMs
        );
        if (imageUrls.length) {
          if (verifyImages && typeof GM_setValue === 'function' && codeTokenMatches(candidate.title, searchCode)
            && isHdblogArticleUrl(articleUrl)) rememberArticle(cacheKey, articleUrl);
          break;
        }
        shouldRetry = true;
      } catch (error) {
        shouldRetry = true;
        console.warn('[x1080x-ex] matched JavClub article Preview loading failed', {
          code: normalizedCode, articleUrl, attempt: attempt + 1,
          error: error?.message || String(error),
        });
        // Respect access blocks and rate limits across same-site variants.
        if (error?.status === 403 || error?.status === 429) {
          return { code: normalizedCode, articleUrl, imageUrls: [], ...selection };
        }
      }
      if (!shouldRetry || attempt >= retryCount) break;
      await wait(Math.min(500 * (attempt + 1), 2000));
    }
    if (imageUrls.length) break;
  }
  return { code: normalizedCode, articleUrl, imageUrls, ...selection };
}

function threadCode(document) {
  return parseThreadTitle(getThreadHeadingText(document)).code;
}

function firstPostContent(document) {
  const firstPost = [...document.querySelectorAll('#postlist [id^="post_"]')]
    .find((element) => /^post_\d+$/i.test(element.id))
    || document.querySelector('#postlist > div, #postlist')
    || document.querySelector('#first-post');
  return firstPost?.querySelector('[id^="postmessage_"], .t_f, .post-text, .post-content')
    || firstPost || null;
}

function isThreadPage(locationObject) {
  try {
    const url = new URL(locationObject?.href || '');
    return /^\/resources\/[a-z0-9]+\/?$/i.test(url.pathname)
      || (url.searchParams.get('mod') === 'viewthread' && url.searchParams.has('tid'));
  } catch {
    return false;
  }
}

export function renderAgaghhhHdblogPreview(document, result) {
  if (!document || !result?.imageUrls?.length || document.getElementById(CONTAINER_ID)) return null;
  const content = firstPostContent(document);
  if (!content) return null;

  const existingAssets = existingPixhostAssets(content);
  const seenResultAssets = new Set();
  const imageUrls = result.imageUrls.filter((value) => {
    const url = absoluteHttpUrl(value, document.baseURI);
    if (!url) return false;
    const identity = pixhostAssetIdentity(url, document.baseURI);
    const key = identity || url;
    if (identity && existingAssets.has(identity)) return false;
    if (seenResultAssets.has(key)) return false;
    seenResultAssets.add(key);
    return true;
  });
  if (!imageUrls.length) return null;

  const section = document.createElement('section');
  section.id = CONTAINER_ID;
  section.style.cssText = 'clear:both;margin:24px 0 8px;padding:16px 0 0;border-top:1px solid #ddd';

  const heading = document.createElement('div');
  heading.style.cssText = 'margin:0 0 12px;font-size:15px;font-weight:700;color:#444';
  const source = document.createElement('a');
  source.href = result.sourceUrl || result.articleUrl || '#';
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  source.textContent = `${result.sourceName || 'JavClub'} Preview · ${result.code}`;
  source.style.cssText = 'color:inherit;text-decoration:none';
  heading.append(source);
  section.append(heading);

  const previewReferer = result.referer || result.articleUrl || result.sourceUrl || '';
  imageUrls.forEach((url, index) => {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.style.cssText = 'display:block;clear:both;margin:14px 0;text-align:center';

    const image = document.createElement('img');
    image.src = url;
    image.alt = `${result.code} Preview ${index + 1}`;
    image.loading = index === 0 ? 'eager' : 'lazy';
    image.decoding = 'async';
    image.setAttribute(PREVIEW_IMAGE_ATTR, url);
    if (previewReferer) image.setAttribute('data-x1080x-preview-referer', previewReferer);
    image.style.cssText = 'display:block;width:auto;height:auto;max-width:100%;margin:0 auto;object-fit:contain';
    anchor.append(image);
    makePreviewGestureFriendly(image);
    section.append(anchor);
  });

  content.append(section);
  section.querySelectorAll('img').forEach((image) => {
    void preparePreviewForNativeSave(image);
  });
  return section;
}

// An empty search page, incomplete article, failed image health check or
// transient network error should not immediately replace a valid HDblog Preview.
export async function fetchHdblogPreviewWithRetries(
  code,
  gmRequest = globalThis.GM_xmlhttpRequest,
  hostDocument = globalThis.document,
  settings = getHdblogPreviewLoadingSettings()
) {
  return fetchHdblogPreviewForCode(
    code, gmRequest, hostDocument, true, {
      timeoutMs: settings.timeoutMs,
      retryCount: settings.retryCount,
    }
  );
}

// Downloaders should wait for an already-running Preview lookup before
// taking their job snapshot. This never initiates a new external request.
export function pendingAgaghhhHdblogPreview(document, pageUrl = document?.location?.href) {
  const cached = previewLookups.get(document);
  if (!cached?.promise || !pageUrl || !cached.key.startsWith(`${pageUrl}::`)) return null;
  return cached.promise;
}

export async function installAgaghhhHdblogPreview(
  document = globalThis.document,
  locationObject = globalThis.location,
  gmRequest = globalThis.GM_xmlhttpRequest
) {
  if (!document || !isThreadPage(locationObject) || !isX1080xPreviewEnabled()) return null;
  const code = threadCode(document);
  if (!code || !firstPostContent(document)) return null;

  const pageUrl = document.location?.href || locationObject?.href || '';
  const key = `${pageUrl}::${code}`;
  const section = document.getElementById(CONTAINER_ID);
  if (section && section.dataset.x1080xPreviewKey === key) return section;
  if (section) section.remove();

  const cached = previewLookups.get(document);
  if (cached?.key === key) {
    if (cached.promise) return cached.promise;
    // Without a key on a cache-restored section the MutationObserver repeatedly
    // removes and reinserts it after the Preview toggle, freezing the tab.
    const restored = renderAgaghhhHdblogPreview(document, cached.result);
    if (restored) restored.dataset.x1080xPreviewKey = key;
    return restored;
  }

  const task = (async () => {
    let result = null;
    try {
      result = await fetchHdblogPreviewWithRetries(code, gmRequest, document);
    } catch (error) {
      console.warn('[x1080x-ex] JavClub Preview search/loading failed', {
        code, error: error?.message || String(error),
      });
    }

    // Fallback is reached only after an eligible HDblog article has exhausted
    // its configured retries, or an actual no-result/no-Preview response.
    if (!result?.imageUrls?.length && isAgaghhhJavfreePreviewFallbackEnabled()) {
      try {
        result = await fetchJavfreePreviewForCode(code, gmRequest, document);
        result = await filterPixhostUnavailableImageUrls(result, document);
      } catch (error) {
        console.warn('[x1080x-ex] JavFree preview fallback failed', {
          code, error: error?.message || String(error),
        });
      }
    }

    if (!result?.imageUrls?.length && isOfficialPreviewFallbackEnabled()) {
      try {
        result = await fetchOfficialPreviewFallbackForCode(code, gmRequest, document);
        result = await filterPixhostUnavailableImageUrls(result, document);
      } catch (error) {
        console.warn('[x1080x-ex] official preview fallback failed', {
          code, error: error?.message || String(error),
        });
      }
    }

    // Ignore results from a prior resource when Next.js navigates without a reload.
    if (!isX1080xPreviewEnabled()
      || (document.location?.href || locationObject?.href || '') !== pageUrl
      || threadCode(document) !== code) return null;
    previewLookups.set(document, { key, result, promise: null });
    const rendered = renderAgaghhhHdblogPreview(document, result);
    if (rendered) rendered.dataset.x1080xPreviewKey = key;
    return rendered;
  })();

  previewLookups.set(document, { key, promise: task, result: null });
  try {
    return await task;
  } finally {
    if (previewLookups.get(document)?.promise === task) previewLookups.delete(document);
  }
}
