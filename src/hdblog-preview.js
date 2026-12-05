import { mapSequential, isJavclubRequestUrl, isAutomaticRequestAllowed } from './request-manager.js';
import { isPixhostRemovedPlaceholder } from './preview-image-health.js';
import { isPixhostShowUrl, resolvePixhostShowUrl } from './pixhost.js';
import { isHdblogPreviewExpansionEnabled } from './hdblog-article.js';
import { getJavclubPreviewLoadingSettings } from './javclub-preview-loading.js';
import { makePreviewGestureFriendly } from './preview-gesture.js';

const IMAGE_EXTENSION_PATTERN = /\.(?:jpe?g|png|webp|gif|avif)$/i;
const PREVIEW_BOUNDARY_PATTERN = /^(?:downloads?(?:\s+links?)?|links?|magnets?(?:\s+links?)?|torrents?(?:\s+links?)?|password|information|filed\s+under|tagged\s+with|leave\s+a\s+reply|comments?|下载(?:链接)?|下載(?:連結)?|磁力(?:链接|連結)?|种子|種子|解压密码|解壓密碼)\b/i;
const PREVIEW_VIEWPORT_WIDTH = 'min(var(--x1080x-hdblog-article-width, 100%), calc(100vw - 40px))';
// JavClub includes YARPP recommendations in the same .entry-content after Preview.
// These are thumbnail cards, never part of the Preview gallery.
const RELATED_CONTENT_SELECTOR = '.yarpp, .yarpp-related, .yarpp-custom-thumbnails, .related-posts, .related-posts-container, [class*="related-posts"]';

function normalizeText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function isHdblogHost(locationObject) {
  const hostname = String(locationObject?.hostname ?? '').toLowerCase().replace(/\.$/, '');
  return ['javclub.me', 'hdblog.me'].some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
}

function absoluteHttpUrl(document, value) {
  if (!value || /^(?:data:|blob:|javascript:)/i.test(value)) return '';
  try {
    const url = new URL(value, document.baseURI);
    return /^https?:$/.test(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

function isUnresolvedRefer(document, anchor) {
  const url = absoluteHttpUrl(document, anchor?.getAttribute('href'));
  return url && isJavclubRequestUrl(url) && /^\/refer\//i.test(new URL(url).pathname);
}
function canLoadPreviewUrl(url, externalOnly) {
  return Boolean(url) && (!externalOnly || !isJavclubRequestUrl(url)) && isAutomaticRequestAllowed(url);
}
function pixhostShowHref(document, anchor) {
  const href = absoluteHttpUrl(document, anchor?.getAttribute('href'));
  return href && isPixhostShowUrl(href, document.baseURI) ? href : '';
}

function directImageHref(document, anchor) {
  const href = absoluteHttpUrl(document, anchor?.getAttribute('href'));
  if (!href || isUnresolvedRefer(document, anchor) || isPixhostShowUrl(href, document.baseURI)) return '';
  try {
    return IMAGE_EXTENSION_PATTERN.test(new URL(href).pathname) ? href : '';
  } catch {
    return '';
  }
}

function wordpressOriginalUrl(document, value) {
  const href = absoluteHttpUrl(document, value);
  if (!href) return '';
  try {
    const url = new URL(href);
    if (!/(?:\/wp-content\/uploads\/|\/uploads\/)/i.test(url.pathname)) return '';
    const originalPath = url.pathname.replace(
      /-\d{2,5}x\d{2,5}(?=\.(?:jpe?g|png|webp|gif|avif)$)/i,
      ''
    );
    if (originalPath === url.pathname) return '';
    url.pathname = originalPath;
    return url.href;
  } catch {
    return '';
  }
}

function largestSrcsetUrl(document, value) {
  const candidates = String(value ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part, order) => {
      const match = part.match(/^(.*?)\s+(\d+(?:\.\d+)?)(w|x)$/i);
      const rawUrl = match ? match[1] : part.split(/\s+/, 1)[0];
      const amount = match ? Number(match[2]) : order;
      const score = match?.[3]?.toLowerCase() === 'x' ? amount * 100000 : amount;
      const url = absoluteHttpUrl(document, rawUrl);
      return url ? { url, score } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score);
  return candidates[0]?.url || '';
}

const LAZY_IMAGE_ATTRS = ['data-original', 'data-lazy-src', 'data-src', 'data-lazyload', 'data-actualsrc', 'data-original-src'];
function previewThumbnailUrl(document, image) {
  const candidates = [
    ...LAZY_IMAGE_ATTRS.map(key => image?.getAttribute(key)),
    largestSrcsetUrl(document, image?.getAttribute('data-lazy-srcset')),
    largestSrcsetUrl(document, image?.getAttribute('data-srcset')),
    image?.currentSrc,
    image?.getAttribute('src'),
  ];
  for (const candidate of candidates) {
    const url = absoluteHttpUrl(document, candidate);
    if (url) return url;
  }
  return '';
}

// Promote an image URL that the article actually supplies, without resolving
// or modifying the enclosing link. A placeholder src is not the lazy image.
function activateExistingPreviewThumbnail(document, image) {
  if (!image || image.dataset.x1080xPreviewState) return;
  const url = previewThumbnailUrl(document, image);
  if (!canLoadPreviewUrl(url, true)) return;
  image.loading = 'eager';
  if (image.src === url) return;
  // Only restore the explicit external source; leave anchor and lazy metadata
  // intact so the original site can still handle its own image.
  image.src = url;
  image.dataset.x1080xPreviewThumbnail = '1';
}
function bestPreviewImageUrl(document, image) {
  const anchor = image.closest('a[href]');
  if (pixhostShowHref(document, anchor) || isUnresolvedRefer(document, anchor)) return '';

  const rawCandidates = [
    directImageHref(document, anchor),
    image.getAttribute('data-orig-file'),
    ...LAZY_IMAGE_ATTRS.map(key => image.getAttribute(key)),
    image.currentSrc,
    image.getAttribute('src'),
  ];

  for (const candidate of rawCandidates) {
    const direct = absoluteHttpUrl(document, candidate);
    if (!direct) continue;
    const original = wordpressOriginalUrl(document, direct);
    if (original) return original;
    if (candidate === rawCandidates[0] || candidate === image.getAttribute('data-orig-file') || LAZY_IMAGE_ATTRS.some(key => candidate === image.getAttribute(key))) {
      return direct;
    }
  }

  const srcsetCandidates = [
    image.getAttribute('data-srcset'),
    image.getAttribute('data-lazy-srcset'),
    image.getAttribute('srcset'),
  ];
  for (const value of srcsetCandidates) {
    const url = largestSrcsetUrl(document, value);
    if (url) return wordpressOriginalUrl(document, url) || url;
  }

  for (const candidate of rawCandidates) {
    const url = absoluteHttpUrl(document, candidate);
    if (url) return url;
  }
  return '';
}

function textNodesUnder(root) {
  const view = root.ownerDocument.defaultView;
  const walker = root.ownerDocument.createTreeWalker(root, view.NodeFilter.SHOW_TEXT);
  const nodes = [];
  let node = walker.nextNode();
  while (node) {
    const parent = node.parentElement;
    if (parent && !parent.closest('script, style, noscript, textarea')) nodes.push(node);
    node = walker.nextNode();
  }
  return nodes;
}

function findPreviewMarker(root) {
  return textNodesUnder(root).find((node) => /^preview\s*[:：]?$/i.test(normalizeText(node.nodeValue))) || null;
}

function isAfter(reference, node) {
  return Boolean(reference.compareDocumentPosition(node) & 4);
}

function findBoundary(root, marker) {
  const textBoundary = textNodesUnder(root).find((node) => {
    if (!isAfter(marker, node)) return false;
    const text = normalizeText(node.nodeValue);
    return text && (
      PREVIEW_BOUNDARY_PATTERN.test(text)
      || /^(?:関連作品|関連記事|関連動画|Related(?:\s+(?:Posts|Articles|Videos|Works))?)\s*[:：]?$/i.test(text)
    );
  }) || null;
  const relatedBoundary = [...root.querySelectorAll(RELATED_CONTENT_SELECTOR)]
    .find((element) => isAfter(marker, element)) || null;
  if (relatedBoundary && (!textBoundary || isAfter(relatedBoundary, textBoundary))) {
    return relatedBoundary;
  }
  return textBoundary;
}

function inPreviewRange(marker, boundary, node) {
  const element = node.nodeType === 1 ? node : node.parentElement;
  if (element?.closest?.(RELATED_CONTENT_SELECTOR)) return false;
  if (!isAfter(marker, node)) return false;
  return !boundary || !isAfter(boundary, node);
}

function findArticleContent(document) {
  const article = document.querySelector(
    'main#genesis-content article.entry, main#genesis-content article, article.entry, article.post, article'
  );
  if (article) {
    return article.querySelector('.entry-content, .post-content, .post-entry, .entry-body') || article;
  }
  return document.querySelector('main#genesis-content, main, #content') || document.body;
}

function revealPreviewOverflow(image) {
  const document = image.ownerDocument;
  const view = document.defaultView;
  let ancestor = image.parentElement;

  while (ancestor && ancestor !== document.body && ancestor !== document.documentElement) {
    try {
      const computed = view?.getComputedStyle?.(ancestor);
      if (computed?.overflow === 'hidden' || computed?.overflow === 'clip') {
        ancestor.style.setProperty('overflow', 'visible', 'important');
      }
      if (computed?.overflowX === 'hidden' || computed?.overflowX === 'clip') {
        ancestor.style.setProperty('overflow-x', 'visible', 'important');
      }
    } catch {
      // 某些 userscript / 测试环境可能不提供完整的 computedStyle，忽略即可。
    }
    ancestor = ancestor.parentElement;
  }
}

function styleViewportBleed(element) {
  element.style.setProperty('display', 'block', 'important');
  element.style.setProperty('float', 'none', 'important');
  element.style.setProperty('clear', 'both', 'important');
  element.style.setProperty('box-sizing', 'border-box', 'important');
  element.style.setProperty('position', 'relative', 'important');
  element.style.setProperty('left', '50%', 'important');
  element.style.setProperty('transform', 'translateX(-50%)', 'important');
  element.style.setProperty('width', PREVIEW_VIEWPORT_WIDTH, 'important');
  element.style.setProperty('max-width', 'none', 'important');
  element.style.setProperty('margin', '14px 0', 'important');
  element.style.setProperty('overflow', 'visible', 'important');
}

function styleExpandedImage(image, fullUrl) {
  if (!fullUrl || !isAutomaticRequestAllowed(fullUrl) || image.dataset.x1080xPreviewFailedUrl === fullUrl || image.dataset.x1080xPreviewState === 'loading') return false;
  if (image.dataset.x1080xPreviewLarge === '1' && image.src === fullUrl) {
    makePreviewGestureFriendly(image);
    return false;
  }

  // Layout markers are not proof that the network image loaded.
  const original = new Map(['src', 'srcset', 'sizes', 'width', 'height', 'loading', ...LAZY_IMAGE_ATTRS, 'data-srcset', 'data-lazy-srcset'].map(key => [key, image.getAttribute(key)]));
  const originalAnchor = image.closest('a[href]');
  const originalHref = originalAnchor?.getAttribute('href');
  image.dataset.x1080xPreviewState = 'loading';
  const finish = (ok) => {
    if (image.dataset.x1080xPreviewState !== 'loading') return;
    image.removeEventListener('load', loaded);
    image.removeEventListener('error', failed);
    image.dataset.x1080xPreviewState = ok ? 'loaded' : 'error';
    if (!ok) {
      image.dataset.x1080xPreviewFailedUrl = fullUrl;
      delete image.dataset.x1080xPreviewLarge;
      delete image.dataset.x1080xPreviewExpanded;
      if (originalAnchor && originalHref) originalAnchor.setAttribute('href', originalHref);
      for (const [key, value] of original) {
        if (value === null) image.removeAttribute(key); else image.setAttribute(key, value);
      }
      image.title = '原图未加载，已保留原始图片；请检查网络或网站限制。';
      console.warn('[x1080x-ex] Preview 图片加载失败', {host: new URL(fullUrl).hostname, reason: 'image-error-or-placeholder'});
    }
  };
  const loaded = () => {
    if (image.currentSrc && image.currentSrc !== fullUrl) return;
    finish(image.naturalWidth > 0 && image.naturalHeight > 0 && !isPixhostRemovedPlaceholder(fullUrl, image.naturalWidth, image.naturalHeight));
  };
  const failed = () => finish(false);
  image.addEventListener('load', loaded);
  image.addEventListener('error', failed);
  [
    'srcset', 'sizes', 'width', 'height',
    ...LAZY_IMAGE_ATTRS, 'data-srcset', 'data-lazy-srcset',
  ].forEach((attribute) => image.removeAttribute(attribute));
  // Known external image URLs do not require a JavClub request. Eager loading
  // also avoids unloaded zero-height lazy images in background tabs.
  image.loading = isJavclubRequestUrl(fullUrl) ? 'lazy' : 'eager';
  image.src = fullUrl;
  image.decoding = 'async';
  image.dataset.x1080xPreviewLarge = '1';
  image.dataset.x1080xPreviewExpanded = '1';

  revealPreviewOverflow(image);

  image.style.setProperty('display', 'block', 'important');
  image.style.setProperty('float', 'none', 'important');
  image.style.setProperty('clear', 'both', 'important');
  image.style.setProperty('width', 'auto', 'important');
  image.style.setProperty('height', 'auto', 'important');
  image.style.setProperty('max-height', 'none', 'important');
  image.style.setProperty('object-fit', 'contain', 'important');

  const anchor = image.closest('a[href]');
  if (anchor) {
    anchor.href = fullUrl;
    styleViewportBleed(anchor);
    anchor.style.setProperty('text-align', 'center', 'important');

    image.style.setProperty('max-width', '100%', 'important');
    image.style.setProperty('position', 'static', 'important');
    image.style.setProperty('left', 'auto', 'important');
    image.style.setProperty('transform', 'none', 'important');
    image.style.setProperty('margin', '0 auto', 'important');
  } else {
    image.style.setProperty('max-width', PREVIEW_VIEWPORT_WIDTH, 'important');
    image.style.setProperty('position', 'relative', 'important');
    image.style.setProperty('left', '50%', 'important');
    image.style.setProperty('transform', 'translateX(-50%)', 'important');
    image.style.setProperty('margin', '14px 0', 'important');
  }
  makePreviewGestureFriendly(image);
  if (image.complete && image.naturalWidth > 0) loaded();
  return true;
}

function previewRange(document, locationObject) {
  if (!document || !isHdblogHost(locationObject)) return null;
  const content = findArticleContent(document);
  if (!content) return null;
  const marker = findPreviewMarker(content);
  if (!marker) return null;
  return { content, marker, boundary: findBoundary(content, marker) };
}

export function expandHdblogPreviewImages(document, locationObject = document?.location, { externalOnly = false } = {}) {
  const range = previewRange(document, locationObject);
  if (!range) return 0;
  const { content, marker, boundary } = range;
  let expanded = 0;
  const handled = new Set();

  [...content.querySelectorAll('a[href]')]
    .filter((anchor) => inPreviewRange(marker, boundary, anchor))
    .forEach((anchor) => {
      if (pixhostShowHref(document, anchor)) return;
      const fullUrl = directImageHref(document, anchor);
      if (!fullUrl || !canLoadPreviewUrl(wordpressOriginalUrl(document, fullUrl) || fullUrl, externalOnly)) return;
      let image = anchor.querySelector('img');
      if (!image) {
        image = document.createElement('img');
        image.alt = normalizeText(anchor.textContent) || 'Preview';
        anchor.replaceChildren(image);
      }
      if (styleExpandedImage(image, wordpressOriginalUrl(document, fullUrl) || fullUrl)) {
        handled.add(image);
        expanded += 1;
      }
    });

  [...content.querySelectorAll('img')]
    .filter((image) => inPreviewRange(marker, boundary, image) && !handled.has(image))
    .forEach((image) => {
      const anchor = image.closest('a[href]');
      if (isUnresolvedRefer(document, anchor)) {
        // Keep the site-provided link intact. Only request a thumbnail URL
        // already supplied by the page, never infer a protected destination.
        activateExistingPreviewThumbnail(document, image);
        return;
      }
      if (pixhostShowHref(document, anchor)) {
        activateExistingPreviewThumbnail(document, image);
        return;
      }
      const url = bestPreviewImageUrl(document, image);
      if (canLoadPreviewUrl(url, externalOnly) && styleExpandedImage(image, url)) expanded += 1;
    });

  return expanded;
}

export async function expandHdblogPixhostPreviewImages(
  document,
  locationObject = document?.location,
  gmRequest = globalThis.GM_xmlhttpRequest,
  { externalOnly = false } = {}
) {
  const range = previewRange(document, locationObject);
  if (!range) return 0;
  const { content, marker, boundary } = range;
  const anchors = [...content.querySelectorAll('a[href]')]
    .filter((anchor) => inPreviewRange(marker, boundary, anchor))
    .map((anchor) => ({ anchor, showUrl: pixhostShowHref(document, anchor) }))
    .filter(({ anchor, showUrl }) => !anchor.dataset.x1080xPreviewResolveState && canLoadPreviewUrl(showUrl, externalOnly));

  const { timeoutMs, retryCount } = getJavclubPreviewLoadingSettings();
  const results = await mapSequential(anchors, async ({ anchor, showUrl }) => {
    if (!isHdblogPreviewExpansionEnabled() || !canLoadPreviewUrl(showUrl, externalOnly)) return false;
    let image = anchor.querySelector('img');
    activateExistingPreviewThumbnail(document, image);
    const thumbnailUrl = previewThumbnailUrl(document, image);
    const fullUrl = await resolvePixhostShowUrl(
      document, showUrl, thumbnailUrl, gmRequest, timeoutMs, retryCount
    );
    if (!isHdblogPreviewExpansionEnabled() || !canLoadPreviewUrl(fullUrl, externalOnly)) {
      anchor.dataset.x1080xPreviewResolveState = 'unavailable';
      anchor.title = '图床原图地址未取得，保留原始图床链接。';
      console.warn('[x1080x-ex] Preview 图床解析未成功', {host: new URL(showUrl).hostname});
      return false;
    }
    anchor.dataset.x1080xPreviewResolveState = 'resolved';
    if (!image) {
      image = document.createElement('img');
      image.alt = normalizeText(anchor.textContent) || 'Preview';
      anchor.replaceChildren(image);
    }
    return styleExpandedImage(image, fullUrl);
  });

  return results.filter(Boolean).length;
}

export function hasHdblogPreviewCandidates(document, locationObject = document?.location) {
  const range = previewRange(document, locationObject);
  return !!range && [...range.content.querySelectorAll('img, a[href]')].some(node => inPreviewRange(range.marker, range.boundary, node));
}

export function installHdblogPreviewImages(document = globalThis.document, locationObject = globalThis.location, options = {}, gmRequest = globalThis.GM_xmlhttpRequest) {
  if (!document || !isHdblogHost(locationObject) || !isHdblogPreviewExpansionEnabled()) return;
  expandHdblogPreviewImages(document, locationObject, options);
  return expandHdblogPixhostPreviewImages(document, locationObject, gmRequest, options);
}
