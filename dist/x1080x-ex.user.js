// ==UserScript==
// @name         【x1080x 增强】下载附件和主楼图片
// @namespace    https://github.com/Kesuy/x1080x-ex
// @version      1.10.65
// @description  一键下载主楼资源，增强 JavClub 预览与搜索，支持 98堂附件定位与下载、可配置短语快捷回复及可拖动浮动按钮
// @author       Kesuy
// @homepageURL  https://github.com/Kesuy/x1080x-ex
// @supportURL   https://github.com/Kesuy/x1080x-ex/issues
// @updateURL    https://raw.githubusercontent.com/Kesuy/x1080x-ex/main/dist/x1080x-ex.user.js
// @downloadURL  https://raw.githubusercontent.com/Kesuy/x1080x-ex/main/dist/x1080x-ex.user.js
// @match        *://*/*
// @connect      *
// @grant        GM_download
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_listValues
// @grant        GM_deleteValue
// @grant        GM_addValueChangeListener
// @grant        GM_removeValueChangeListener
// @grant        GM_setClipboard
// @grant        GM_registerMenuCommand
// @grant        GM_openInTab
// @run-at       document-idle
// @noframes
// ==/UserScript==
(() => {
  // src/download-icon.js
  var DOWNLOAD_ICON_PATH = "M12 3v12m0 0-4-4m4 4 4-4M5 16v5h14v-5";
  function renderDownloadIcon(button) {
    const svg = button.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "svg");
    for (const [key, value] of Object.entries({ viewBox: "0 0 24 24", width: "19", height: "19", fill: "none", stroke: "currentColor", "stroke-width": "1.8", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" })) svg.setAttribute(key, value);
    svg.style.display = "block";
    const path = button.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", DOWNLOAD_ICON_PATH);
    svg.append(path);
    button.replaceChildren(svg);
  }

  // src/javclub-top-pagination.js
  var JAVCLUB_TOP_PAGINATION_ENABLED_KEY = "x1080x-ex:javclub-top-pagination-enabled";
  var JAVCLUB_TOP_PAGINATION_ID = "x1080x-ex-javclub-top-pagination";
  function isJavclubTopPaginationEnabled() {
    if (typeof GM_getValue !== "function") return true;
    return GM_getValue(JAVCLUB_TOP_PAGINATION_ENABLED_KEY, true) !== false;
  }
  function installJavclubTopPagination(document2 = globalThis.document, locationObject = document2?.defaultView?.location) {
    if (!document2) return false;
    const existing = document2.getElementById(JAVCLUB_TOP_PAGINATION_ID);
    const host = String(locationObject?.hostname || "").toLowerCase();
    const isJavclub = ["javclub.me", "hdblog.me"].some((domain) => host === domain || host.endsWith("." + domain));
    if (!isJavclub || !isJavclubTopPaginationEnabled()) {
      existing?.remove();
      return false;
    }
    const main = document2.querySelector("main#genesis-content");
    const firstArticle = main?.querySelector(":scope > article.entry");
    const bottom = main?.querySelector(":scope > .archive-pagination.pagination:not(#" + JAVCLUB_TOP_PAGINATION_ID + ")");
    if (!firstArticle || !bottom?.querySelector("a[href]")) {
      existing?.remove();
      return false;
    }
    if (existing) return false;
    const top = bottom.cloneNode(true);
    top.id = JAVCLUB_TOP_PAGINATION_ID;
    top.setAttribute("aria-label", "\u9876\u90E8\u7FFB\u9875");
    top.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"));
    top.style.marginTop = "0";
    top.style.marginBottom = "16px";
    firstArticle.before(top);
    return true;
  }

  // src/settings-actions.js
  var siteSettingsTools = /* @__PURE__ */ new Map();
  function registerSettingsTool(id, label, action) {
    siteSettingsTools.set(id, action);
    if ((id === "match-domains" || id === "add-current-domain") && typeof GM_registerMenuCommand === "function") {
      GM_registerMenuCommand(label, action);
    }
  }
  function runSiteSettingsTool(id) {
    const action = siteSettingsTools.get(id);
    if (typeof action !== "function") return false;
    action();
    return true;
  }

  // src/preview-visibility.js
  var X1080X_PREVIEW_ENABLED_KEY = "x1080x-ex:agaghhh-hdblog-preview-enabled";
  var LEGACY_ENHANCEMENT_KEY = "x1080x-ex:agaghhh-enhancement-enabled";
  function isX1080xPreviewEnabled() {
    if (typeof GM_getValue !== "function") return true;
    const stored = GM_getValue(X1080X_PREVIEW_ENABLED_KEY, null);
    return stored === null || stored === void 0 ? GM_getValue(LEGACY_ENHANCEMENT_KEY, true) !== false : stored !== false;
  }
  function setX1080xPreviewEnabled(enabled) {
    if (typeof GM_setValue !== "function") return false;
    GM_setValue(X1080X_PREVIEW_ENABLED_KEY, Boolean(enabled));
    return true;
  }

  // src/core.js
  var CODE_PATTERN = /^([A-Z0-9]+-\d+[A-Z]?)\b\s*/i;
  var SUBTITLE_TAG_PATTERN = /^\[(?:中文)?(?:外掛|外挂)字幕\]\s*/i;
  var DIRECT_FC2_PATTERN = /^FC2-(?:PPV-)?(\d+)\b\s*/i;
  var FC2_PPV_PATTERN = /^FC2-PPV-\d+\b/i;
  var FC2_RELEASE_TAG_PATTERN = /^(?:\[(?:BT|FC2|FC2HD)\]|\((?:BT|FC2|FC2HD)\))\s*/i;
  var LEADING_GROUP_PATTERN = /^(\[([^\]]*)\]|\(([^)]*)\))\s*/u;
  var MGS_RELEASE_PREFIX_PATTERN = /^\[BT\]\s*\(MGS\)\s*\(([^)]+)\)\s*/i;
  var MAGNET_PATTERN = /magnet:\?xt=urn:btih:[a-z0-9]+(?:&[^\s<>"']+)*/gi;
  var HDBLOG_PREVIEW_URL_ATTR = "data-x1080x-hdblog-preview-url";
  var UNCENSORED_SUFFIX_PATTERN = /^(\d{6}[-_]\d{3,4})-([A-Z0-9]{2,12})\b\s*/i;
  var UNCENSORED_CANONICAL_PATTERN = /^([A-Z0-9]{2,12})-(\d{6}[-_]\d{3,4})\b\s*/i;
  var UNCENSORED_RELEASE_TAG_PATTERN = /^(?:\[BT\]|\((?:無碼|无码|UNCENSORED)\))\s*/iu;
  function parseDomainList(value) {
    const domains = String(value ?? "").split(/[\s,;，；]+/).map((entry) => entry.trim()).filter(Boolean).map((entry) => {
      try {
        return new URL(entry.includes("://") ? entry : `https://${entry}`).hostname;
      } catch {
        return "";
      }
    }).map((hostname) => hostname.toLowerCase().replace(/^\*\./, "").replace(/\.$/, "")).filter(Boolean);
    return [...new Set(domains)];
  }
  function isAllowedHost(hostname, domains) {
    const host = String(hostname ?? "").toLowerCase().replace(/\.$/, "");
    return domains.some((domain) => host === domain || host.endsWith(`.${domain}`));
  }
  function isThreadUrl(value, baseUrl) {
    try {
      const url = new URL(value, baseUrl);
      return url.searchParams.get("mod") === "viewthread" && url.searchParams.has("tid") || /(?:thread|viewthread)[-_]\d+/i.test(url.pathname);
    } catch {
      return false;
    }
  }
  function collectForumThreadLinks(document2) {
    const seen = /* @__PURE__ */ new Set();
    const candidates = [
      ...[...document2.querySelectorAll('#threadlist tbody[id^="normalthread_"]')].map((row) => ({
        kind: "discuz",
        link: row.querySelector("a.xst[href]") || row.querySelector('a[href*="mod=viewthread"][href*="tid="]')
      })),
      ...[...document2.querySelectorAll("main#genesis-content article.entry")].map((article) => ({
        kind: "wordpress",
        link: article.querySelector(".entry-header .entry-title a[href], h2.entry-title a[href], .entry-title a[href]")
      })),
      ...[...document2.querySelectorAll("article.thread-row:not(.is-sticky)")].map((article) => ({
        kind: "modern",
        link: article.querySelector('a.resource-title[href*="/resources/"]')
      }))
    ];
    return candidates.filter((candidate) => candidate.link).map(({ kind, link }) => {
      try {
        return {
          kind,
          link,
          url: new URL(link.getAttribute("href"), document2.baseURI).href
        };
      } catch {
        return null;
      }
    }).filter(Boolean).filter((thread) => {
      if (thread.kind === "discuz") return isThreadUrl(thread.url, document2.baseURI);
      const url = new URL(thread.url);
      if (thread.kind === "modern") {
        return url.origin === new URL(document2.baseURI).origin && /^\/resources\/[a-z0-9]+\/?$/i.test(url.pathname);
      }
      return /^https?:$/.test(url.protocol) && url.origin === new URL(document2.baseURI).origin;
    }).filter((thread) => !seen.has(thread.url) && seen.add(thread.url));
  }
  function getThreadHeadingText(document2) {
    const heading = document2?.querySelector("#thread_subject") || document2?.querySelector(".thread-header h1") || document2?.querySelector("h1.ts, .vwthd h1, h1");
    if (!heading) return document2?.title || "";
    if (!heading.matches(".thread-header h1")) return heading.textContent || "";
    const copy = heading.cloneNode(true);
    copy.querySelector(".topic-tags")?.remove();
    return copy.textContent || "";
  }
  function parseThreadTitle(rawTitle) {
    const normalized = String(rawTitle ?? "").replace(/\s+/g, " ").trim();
    const uncensoredSuffixMatch = normalized.match(UNCENSORED_SUFFIX_PATTERN);
    const uncensoredCanonicalMatch = uncensoredSuffixMatch ? null : normalized.match(UNCENSORED_CANONICAL_PATTERN);
    const uncensoredMatch = uncensoredSuffixMatch || uncensoredCanonicalMatch;
    if (uncensoredMatch) {
      const code2 = uncensoredSuffixMatch ? `${uncensoredMatch[2].toUpperCase()}-${uncensoredMatch[1]}` : `${uncensoredMatch[1].toUpperCase()}-${uncensoredMatch[2]}`;
      let remainder2 = normalized.slice(uncensoredMatch[0].length).trimStart();
      while (UNCENSORED_RELEASE_TAG_PATTERN.test(remainder2)) {
        remainder2 = remainder2.replace(UNCENSORED_RELEASE_TAG_PATTERN, "");
      }
      return {
        code: code2,
        cleanTitle: `${code2}${remainder2 ? ` ${remainder2.trim()}` : ""}`,
        hasExternalSubtitle: false
      };
    }
    const directFc2Match = normalized.match(DIRECT_FC2_PATTERN);
    if (directFc2Match) {
      const code2 = `FC2-${directFc2Match[1]}`;
      let remainder2 = normalized.slice(directFc2Match[0].length).trimStart();
      while (FC2_RELEASE_TAG_PATTERN.test(remainder2)) {
        remainder2 = remainder2.replace(FC2_RELEASE_TAG_PATTERN, "");
      }
      return {
        code: code2,
        cleanTitle: `${code2}${remainder2 ? ` ${remainder2.trim()}` : ""}`,
        hasExternalSubtitle: false
      };
    }
    let groupedRemainder = normalized;
    let groupedHasExternalSubtitle = false;
    while (true) {
      const groupMatch = groupedRemainder.match(LEADING_GROUP_PATTERN);
      if (!groupMatch) break;
      const token = groupMatch[1];
      const groupText = (groupMatch[2] ?? groupMatch[3] ?? "").trim();
      groupedRemainder = groupedRemainder.slice(groupMatch[0].length).trimStart();
      if (SUBTITLE_TAG_PATTERN.test(token)) {
        groupedHasExternalSubtitle = true;
        continue;
      }
      const fc2NumberMatch = groupText.match(/^fc(\d+)$/i);
      if (fc2NumberMatch) {
        const code2 = `FC2-${fc2NumberMatch[1]}`;
        return {
          code: code2,
          cleanTitle: `${code2}${groupedRemainder ? ` ${groupedRemainder.trim()}` : ""}`,
          hasExternalSubtitle: groupedHasExternalSubtitle
        };
      }
      const groupedCodeMatch = groupText.match(/^([A-Z0-9]+-\d+[A-Z]?)$/i);
      if (groupedCodeMatch) {
        const code2 = groupedCodeMatch[1].toUpperCase();
        return {
          code: code2,
          cleanTitle: `${code2}${groupedRemainder ? ` ${groupedRemainder.trim()}` : ""}`,
          hasExternalSubtitle: groupedHasExternalSubtitle
        };
      }
    }
    const codeMatch = groupedRemainder.match(CODE_PATTERN);
    if (!codeMatch) {
      return { code: "", cleanTitle: normalized, hasExternalSubtitle: false };
    }
    const code = codeMatch[1].toUpperCase();
    let remainder = groupedRemainder.slice(codeMatch[0].length).trimStart();
    const hasExternalSubtitle = groupedHasExternalSubtitle || SUBTITLE_TAG_PATTERN.test(remainder);
    remainder = remainder.replace(SUBTITLE_TAG_PATTERN, "");
    const mgsReleasePrefix = remainder.match(MGS_RELEASE_PREFIX_PATTERN);
    if (mgsReleasePrefix && mgsReleasePrefix[1].trim().toUpperCase() === code) {
      remainder = remainder.slice(mgsReleasePrefix[0].length);
    }
    while (/^\([^)]*\)\s*/u.test(remainder)) {
      remainder = remainder.replace(/^\([^)]*\)\s*/u, "");
    }
    return {
      code,
      cleanTitle: `${code}${remainder ? ` ${remainder.trim()}` : ""}`,
      hasExternalSubtitle
    };
  }
  var resolvedThreadActresses = /* @__PURE__ */ new WeakMap();
  function setResolvedThreadActress(document2, code, actress) {
    if (!document2 || !code || !String(actress || "").trim()) return;
    resolvedThreadActresses.set(document2, {
      code: String(code).trim().toUpperCase(),
      actress: String(actress).replace(/\s+/g, " ").trim()
    });
  }
  function getResolvedThreadActress(document2, code) {
    if (!document2 || !code) return "";
    const entry = resolvedThreadActresses.get(document2);
    return entry?.code === String(code).trim().toUpperCase() ? entry.actress : "";
  }
  function parseCurrentThreadTitle(document2) {
    const title = parseThreadTitle(getThreadHeadingText(document2));
    const actress = getResolvedThreadActress(document2, title.code);
    if (actress && !title.cleanTitle.includes(actress)) {
      title.cleanTitle = `${title.cleanTitle} ${actress}`;
    }
    return title;
  }
  var WINDOWS_REPLACEMENTS = /* @__PURE__ */ new Map([
    ["<", "\uFF1C"],
    [">", "\uFF1E"],
    [":", "\uFF1A"],
    ['"', "\uFF02"],
    ["/", "\uFF0F"],
    ["\\", "\uFF3C"],
    ["|", "\uFF5C"],
    ["?", "\uFF1F"],
    ["*", "\uFF0A"]
  ]);
  function sanitizeFilename(value) {
    return String(value ?? "").replace(/[<>:"/\\|?*]/g, (character) => WINDOWS_REPLACEMENTS.get(character)).replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim().replace(/[. ]+$/g, "");
  }
  function buildAttachmentFilename(parsedTitle, sourceName) {
    const cleanSource = String(sourceName ?? "").split(/[?#]/, 1)[0];
    const extensionMatch = cleanSource.match(/\.([a-z0-9]{1,10})$/i);
    const extension = extensionMatch ? `.${extensionMatch[1].toLowerCase()}` : ".rar";
    const subtitleSuffix = parsedTitle.hasExternalSubtitle ? "[\u5916\u6302\u5B57\u5E55]" : "";
    return `${sanitizeFilename(parsedTitle.cleanTitle)}${subtitleSuffix}${extension}`;
  }
  function absoluteUrl(document2, value) {
    if (!value || /^(?:javascript:|data:|blob:)/i.test(value)) return "";
    try {
      return new URL(value, document2.baseURI).href;
    } catch {
      return "";
    }
  }
  function attachmentSourceName(link) {
    const candidates = [
      link.getAttribute("download"),
      link.getAttribute("title"),
      link.textContent,
      link.getAttribute("href")
    ];
    for (const candidate of candidates) {
      const match = String(candidate ?? "").trim().match(/([^/?#\s]+\.[a-z0-9]{1,10})(?:[?#]|$)/i);
      if (match) return match[1];
    }
    return "attachment.rar";
  }
  function isContentImage(image) {
    if (image.hasAttribute(HDBLOG_PREVIEW_URL_ATTR)) return false;
    if (image.closest(".attp, .attach, .pattl, .smilie, .avatar")) return false;
    if (image.matches(".post-text img.body-image")) return true;
    const className = image.className || "";
    const src = image.getAttribute("src") || "";
    if (/\b(?:smilie|avatar|qqemoji)\b/i.test(className)) return false;
    if (/(?:static\/image\/(?:smiley|common)|uc_server\/avatar)/i.test(src)) return false;
    const parentHref = image.closest("a")?.getAttribute("href") || "";
    const width = image.naturalWidth || image.width || Number(image.getAttribute("width")) || 0;
    const height = image.naturalHeight || image.height || Number(image.getAttribute("height")) || 0;
    return Boolean(
      image.getAttribute("zoomfile") || image.getAttribute("file") || /^aimg_/i.test(image.id) || /data\/attachment/i.test(src) || /\.(?:jpe?g|png|webp|gif)(?:[?#]|$)/i.test(parentHref) || width >= 200 && height >= 200
    );
  }
  function imageSize(image) {
    const width = image.naturalWidth || image.width || Number(image.getAttribute("width")) || 0;
    const height = image.naturalHeight || image.height || Number(image.getAttribute("height")) || 0;
    return { width, height, area: width * height };
  }
  function largeImageUrl(document2, image) {
    const parentHref = image.closest("a")?.getAttribute("href");
    const candidates = [
      image.getAttribute("zoomfile"),
      image.getAttribute("file"),
      parentHref,
      image.getAttribute("data-original"),
      image.getAttribute("src")
    ];
    for (const candidate of candidates) {
      const url = absoluteUrl(document2, candidate);
      if (url) return url;
    }
    return "";
  }
  function cachedImageUrl(document2, image) {
    return absoluteUrl(
      document2,
      image.currentSrc || image.getAttribute("src") || image.getAttribute("data-original")
    );
  }
  function isPixhostThumbnailUrl(value, baseUrl) {
    try {
      const url = new URL(value, baseUrl);
      return /^t\d+\./i.test(url.hostname) && /^\/thumbs\//i.test(url.pathname);
    } catch {
      return false;
    }
  }
  function pixhostShowUrlForImage(document2, image) {
    const href = absoluteUrl(document2, image?.closest("a[href]")?.getAttribute("href"));
    if (!href) return "";
    try {
      const url = new URL(href);
      const hostname = url.hostname.toLowerCase().replace(/^www\./, "");
      if (!/^(?:pixhost\.(?:to|cc|org)|pixho\.st)$/i.test(hostname)) return "";
      return /^\/show\/\d+\/[^/?#]+$/i.test(url.pathname) ? url.href : "";
    } catch {
      return "";
    }
  }
  function contentImages(document2, content) {
    if (!content) return [];
    const seen = /* @__PURE__ */ new Set();
    return [...content.querySelectorAll("img")].filter(isContentImage).map((image, order) => {
      const cacheUrl = cachedImageUrl(document2, image);
      const pixhostShowUrl = pixhostShowUrlForImage(document2, image);
      const pixhostThumbUrl = isPixhostThumbnailUrl(cacheUrl, document2.baseURI) ? cacheUrl : "";
      return {
        url: largeImageUrl(document2, image),
        cacheUrl,
        ...pixhostShowUrl ? { pixhostShowUrl } : {},
        ...pixhostThumbUrl ? { pixhostThumbUrl } : {},
        ...imageSize(image),
        order
      };
    }).filter((image) => image.url && !seen.has(image.url) && seen.add(image.url));
  }
  function isPixhostAssetUrl(value, baseUrl) {
    try {
      const url = new URL(value, baseUrl);
      const hostname = url.hostname.toLowerCase().replace(/^www\./, "");
      return /^(?:img\d+\.)?(?:pixhost\.(?:to|cc|org)|pixho\.st)$/i.test(hostname) || /^t\d+\./i.test(hostname) && /(?:pixhost|pixho)/i.test(hostname);
    } catch {
      return false;
    }
  }
  function hdblogPreviewImages(document2, content) {
    if (!content) return [];
    const seen = /* @__PURE__ */ new Set();
    return [...content.querySelectorAll(`img[${HDBLOG_PREVIEW_URL_ATTR}]`)].map((image) => absoluteUrl(document2, image.getAttribute(HDBLOG_PREVIEW_URL_ATTR))).filter((url) => url && !seen.has(url) && seen.add(url)).map((url) => ({
      url,
      hdblogPreview: true,
      pixhostPreview: isPixhostAssetUrl(url, document2.baseURI)
    }));
  }
  function contentMagnets(content) {
    const matches = String(content?.textContent ?? "").match(MAGNET_PATTERN) || [];
    return [...new Set(matches.map((value) => value.replace(/[),.;，。；]+$/u, "")))];
  }
  function isFc2PpvTitle(rawTitle) {
    return FC2_PPV_PATTERN.test(String(rawTitle ?? "").replace(/\s+/g, " ").trim());
  }
  function isBtForumThread(document2, rawTitle) {
    if (/\[BT\]/i.test(String(rawTitle ?? ""))) return true;
    return [...document2.querySelectorAll("a[href]")].some((link) => {
      try {
        const url = new URL(link.getAttribute("href"), document2.baseURI);
        return url.searchParams.get("mod") === "forumdisplay" && url.searchParams.get("fid") === "244";
      } catch {
        return false;
      }
    });
  }
  function alphabeticImageLabel(index) {
    let value = index + 1;
    let label = "";
    while (value > 0) {
      value -= 1;
      label = String.fromCharCode(65 + value % 26) + label;
      value = Math.floor(value / 26);
    }
    return label;
  }
  function sequencedImageFilename(code, index, total) {
    const safeCode = sanitizeFilename(code || "thread-image");
    return total === 1 ? `${safeCode}.jpg` : `${safeCode} ${alphabeticImageLabel(index)}.jpg`;
  }
  function extractThreadResources(document2) {
    const rawTitle = getThreadHeadingText(document2);
    const title = parseCurrentThreadTitle(document2);
    const firstPost = [...document2.querySelectorAll('#postlist [id^="post_"]')].find((element) => /^post_\d+$/i.test(element.id)) || document2.querySelector("#postlist > div, #postlist") || document2.querySelector("#first-post");
    const content = firstPost?.querySelector('[id^="postmessage_"], .t_f, .post-text') || firstPost;
    const attachmentLinks = firstPost ? [...firstPost.querySelectorAll('a[href*="mod=attachment"], a[href*="attachment.php"]')] : [];
    const attachments = attachmentLinks.map((link) => ({
      url: absoluteUrl(document2, link.getAttribute("href")),
      sourceName: attachmentSourceName(link)
    })).filter((attachment) => attachment.url);
    const images = contentImages(document2, content);
    const hdblogPreviews = isX1080xPreviewEnabled() ? hdblogPreviewImages(document2, firstPost) : [];
    const magnets = contentMagnets(content);
    const largestImage = images.reduce((largest, image) => {
      if (!largest) return image;
      return image.area > largest.area ? image : largest;
    }, null);
    return {
      title,
      attachments,
      images,
      hdblogPreviews,
      magnets,
      isBtThread: isBtForumThread(document2, rawTitle),
      useFc2AbImageNames: isFc2PpvTitle(rawTitle),
      imageUrl: largestImage?.url || "",
      imageCacheUrl: largestImage?.cacheUrl || "",
      imageFilename: title.code ? `${sanitizeFilename(title.code)}.jpg` : "thread-image.jpg"
    };
  }
  function buildTorrentFilename(value) {
    const raw = String(value ?? "").replace(/\s+/g, " ").trim();
    const normalized = raw.replace(
      /^([A-Z0-9]+-\d+[A-Z]?)\s+\[BT\]\s*(?:\([^)]*\)\s*)*/i,
      "$1 "
    );
    return `${sanitizeFilename(normalized)}.torrent`;
  }
  function buildDownloadJobs(document2) {
    const resources = extractThreadResources(document2);
    const jobs = resources.magnets.map((magnet) => ({
      kind: "torrent",
      url: magnet,
      name: buildTorrentFilename(resources.title.cleanTitle || resources.title.code || "download")
    }));
    jobs.push(...resources.attachments.map((attachment) => ({
      kind: "attachment",
      url: attachment.url,
      name: buildAttachmentFilename(resources.title, attachment.sourceName)
    })));
    const sequenceAllImages = resources.isBtThread || resources.title.code.startsWith("FC2-");
    if (sequenceAllImages) {
      const seenImageUrls = /* @__PURE__ */ new Set();
      const downloadImages = [
        ...resources.images.map((image) => ({
          url: image.cacheUrl || image.url,
          ...image.url && image.url !== (image.cacheUrl || image.url) ? { fallbackUrls: [image.url] } : {},
          ...image.pixhostShowUrl ? { pixhostShowUrl: image.pixhostShowUrl } : {},
          ...image.pixhostThumbUrl ? { pixhostThumbUrl: image.pixhostThumbUrl } : {}
        })),
        ...resources.hdblogPreviews
      ].filter((image) => image.url && !seenImageUrls.has(image.url) && seenImageUrls.add(image.url));
      downloadImages.forEach((image, index) => {
        jobs.push({
          kind: "image",
          url: image.url,
          name: /\.webp(?:[?#]|$)/i.test(image.url) && document2.querySelector("#first-post") ? sequencedImageFilename(resources.title.code, index, downloadImages.length).replace(/\.jpg$/, ".webp") : sequencedImageFilename(resources.title.code, index, downloadImages.length),
          ...image.pixhostShowUrl ? { pixhostShowUrl: image.pixhostShowUrl } : {},
          ...image.pixhostThumbUrl ? { pixhostThumbUrl: image.pixhostThumbUrl } : {},
          ...image.hdblogPreview ? { hdblogPreview: true } : {},
          ...image.pixhostPreview ? { pixhostPreview: true } : {}
        });
      });
    } else {
      if (resources.imageUrl) {
        const preferredUrl = resources.imageCacheUrl || resources.imageUrl;
        jobs.push({
          kind: "image",
          url: preferredUrl,
          ...resources.imageUrl && resources.imageUrl !== preferredUrl ? { fallbackUrls: [resources.imageUrl] } : {},
          name: /\.webp(?:[?#]|$)/i.test(preferredUrl) && document2.querySelector("#first-post") ? resources.hdblogPreviews.length ? `${sanitizeFilename(resources.title.code || "thread-image")} A.webp` : resources.imageFilename.replace(/\.jpg$/, ".webp") : resources.hdblogPreviews.length ? `${sanitizeFilename(resources.title.code || "thread-image")} A.jpg` : resources.imageFilename
        });
      }
      if (resources.hdblogPreviews.length) {
        const safeCode = sanitizeFilename(resources.title.code || "preview");
        resources.hdblogPreviews.forEach((image, index) => {
          jobs.push({
            kind: "image",
            url: image.url,
            name: resources.hdblogPreviews.length === 1 ? `${safeCode} B.jpg` : `${safeCode} B${index + 1}.jpg`,
            ...image.hdblogPreview ? { hdblogPreview: true } : {},
            ...image.pixhostPreview ? { pixhostPreview: true } : {}
          });
        });
      }
    }
    for (const job of jobs) {
      if (job.kind !== "image") continue;
      const sourceImage = resources.images.find((image) => (image.cacheUrl || image.url) === job.url && image.pixhostShowUrl);
      if (!sourceImage) {
        const pixhostThumbSource = resources.images.find((image) => (image.cacheUrl || image.url) === job.url && image.pixhostThumbUrl);
        if (pixhostThumbSource) job.pixhostThumbUrl = pixhostThumbSource.pixhostThumbUrl;
        continue;
      }
      job.pixhostShowUrl = sourceImage.pixhostShowUrl;
      job.pixhostThumbUrl = sourceImage.pixhostThumbUrl || job.url;
    }
    return jobs;
  }

  // src/fc2-attachment-actress.js
  var FC2_ATTACHMENT_ACTRESS_KEY = "x1080x-ex:fc2-attachment-actress-enabled";
  var FC2_ACTRESS_SOURCES = [
    { host: "fc2db.net", path: (id) => `/work/${id}/`, cookieKey: "x1080x-ex:fc2db-cookie" },
    { host: "fc2cmadb.com", path: (id) => `/articles/${id}`, cookieKey: "x1080x-ex:fc2cmadb-cookie" }
  ];
  var LOOKUP_TIMEOUT = 5e3;
  var ATTACHMENT_EXTENSION = /\.(?:torrent|rar|zip)$/i;
  var UNKNOWN_ACTRESS = "\u672A\u77E5\u6F14\u5458";
  var OUTSIDE_WORK = 'nav, footer, aside, #rec-carousel, .rec-carousel, .rec-carousel__slide, #comments, .comments-area, .comment-list, .related, .related-works, .recommendations, [data-preview], .bg-card:has(> a[href*="/work/"])';
  var ARTICLE_COMPONENT = "Articles/Show";
  function isFc2AttachmentActressEnabled() {
    return typeof GM_getValue === "function" && GM_getValue(FC2_ATTACHMENT_ACTRESS_KEY, false) === true;
  }
  function fc2AttachmentWorkId(code) {
    return String(code || "").match(/^FC2-(\d+)$/i)?.[1] || "";
  }
  function isFc2NamedAttachment(name) {
    return ATTACHMENT_EXTENSION.test(name);
  }
  function normalizeFc2Cookie(value) {
    const cookie = typeof value === "string" ? value.trim().replace(/^cookie:\s*/i, "") : "";
    return /[\u0000-\u001f\u007f]/.test(cookie) ? "" : cookie;
  }
  function cleanNames(values) {
    return [...new Set(values.filter((value) => typeof value === "string").map((value) => value.trim().replace(/\s+/g, " ")).filter((value) => value && !/^(?:[-—?？]+|\d+|女優|女优|出演者|演员|未登録|未标注|無名|无名|不詳|不明|未知(?:演员|女優|女优)?|素人|anonymous|unknown|n\/a|none)$/i.test(value)).map((value) => sanitizeFilename(value.replace(/\[/g, "\uFF3B").replace(/\]/g, "\uFF3D"))).filter(Boolean))];
  }
  function addFc2ActressSuffix(name, names) {
    const label = cleanNames(names).join("\u3001") || UNKNOWN_ACTRESS;
    return name.replace(ATTACHMENT_EXTENSION, (extension) => {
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
  function requestWork(url, cookie, gmRequest2, headers = {}) {
    const target = new URL(url);
    return new Promise((resolve) => {
      let request;
      const finish = (body = "") => {
        clearTimeout(timer);
        resolve(body);
      };
      const timer = setTimeout(() => {
        finish();
        request?.abort?.();
      }, LOOKUP_TIMEOUT);
      try {
        request = gmRequest2({
          method: "GET",
          url,
          redirect: "error",
          timeout: LOOKUP_TIMEOUT,
          nocache: true,
          ...cookie ? { cookie } : { anonymous: true },
          headers: { Referer: url, ...headers },
          onload: (response) => {
            try {
              const finalUrl = new URL(response.finalUrl || url);
              const sameWork = finalUrl.origin === target.origin && finalUrl.pathname.replace(/\/$/, "") === target.pathname.replace(/\/$/, "");
              finish(response.status >= 200 && response.status < 300 && sameWork ? response.responseText || "" : "");
            } catch {
              finish();
            }
          },
          onerror: () => finish(),
          onabort: () => finish(),
          ontimeout: () => finish()
        });
      } catch {
        finish();
      }
    });
  }
  function parseFc2dbNames(page, url, id) {
    const canonical = page.querySelector('link[rel="canonical"]')?.getAttribute("href");
    if (canonical && new URL(canonical, url).pathname.replace(/\/$/, "") !== `/work/${id}`) return [];
    const detailGrid = [...page.querySelectorAll(".grid")].find((grid) => !grid.closest(OUTSIDE_WORK) && [...grid.querySelectorAll('a[href*="fc2.com/article/"]')].some((link) => {
      const href = new URL(link.getAttribute("href"), url);
      return href.hostname === "adult.contents.fc2.com" && href.pathname.replace(/\/$/, "") === `/article/${id}`;
    }));
    const heading = [...page.querySelectorAll("h2.text-xl.font-extrabold, h1")].find((element) => !element.closest(OUTSIDE_WORK));
    const detail = heading?.closest("main, article, #content") || heading?.parentElement;
    const origin = new URL(url).origin;
    const scope = detailGrid || detail;
    if (!scope) return [];
    const performerRows = [...scope.querySelectorAll("span, dt, th")].filter((label) => /^(?:出演女優|女優|出演者|女优|演员)\s*[:：]?$/.test(label.textContent.trim())).map((label) => label.parentElement);
    return cleanNames([...scope.querySelectorAll('a[href*="/actress/"]:not([rel~="ugc"])')].filter((link) => {
      if (link.closest(OUTSIDE_WORK)) return false;
      if ((!detailGrid || performerRows.length) && !performerRows.some((row) => row.contains(link))) return false;
      const href = new URL(link.getAttribute("href"), url);
      return href.origin === origin && /^\/actress\/\d+\/?$/.test(href.pathname);
    }).map((link) => link.textContent));
  }
  function cmadbNames(props) {
    return cleanNames(Array.isArray(props?.actresses) ? props.actresses.map((person) => person?.name) : []);
  }
  async function lookupCmadbNames(page, url, id, request) {
    const article = [...page.querySelectorAll('script[type="application/json"], #app[data-page]')].map((node) => parseJson(node.tagName === "SCRIPT" ? node.textContent : node.getAttribute("data-page"))).find((data) => data?.component === ARTICLE_COMPONENT && String(data.props?.article?.video_id) === id);
    if (!article) return [];
    const names = cmadbNames(article.props);
    if (names.length || typeof article.version !== "string" || !article.version) return names;
    const payload = parseJson(await request(url, {
      Accept: "text/html, application/xhtml+xml",
      "X-Inertia": "true",
      "X-Inertia-Version": article.version,
      "X-Inertia-Partial-Component": ARTICLE_COMPONENT,
      "X-Inertia-Partial-Data": "actresses"
    }));
    if (payload?.component !== ARTICLE_COMPONENT || payload.url?.replace(/\/$/, "") !== `/articles/${id}`) return [];
    return cmadbNames(payload.props);
  }
  async function lookupFc2AttachmentActresses(id, {
    document: document2 = globalThis.document,
    gmRequest: gmRequest2 = globalThis.GM_xmlhttpRequest,
    getValue = globalThis.GM_getValue
  } = {}) {
    if (!/^\d+$/.test(id) || typeof gmRequest2 !== "function" || !document2) return [];
    for (const source of FC2_ACTRESS_SOURCES) {
      try {
        const url = `https://${source.host}${source.path(id)}`;
        const cookie = normalizeFc2Cookie(getValue?.(source.cookieKey, ""));
        const request = (target, headers) => requestWork(target, cookie, gmRequest2, headers);
        const html = await request(url);
        if (!html) continue;
        const template = document2.createElement("template");
        template.innerHTML = html;
        const page = template.content;
        const names = source.host === "fc2db.net" ? parseFc2dbNames(page, url, id) : await lookupCmadbNames(page, url, id, request);
        if (names.length) return names;
      } catch {
      }
    }
    return [];
  }

  // src/settings-layout.js
  var STYLE = `
.sx-title { margin:0; padding:20px 24px 16px; font-size:20px; line-height:1.35; font-weight:700; border-bottom:1px solid #e5e7eb; flex:none; }
.sx-workspace { display:flex; min-height:0; flex:1; overflow:hidden; }
.sx-nav { display:flex; flex-direction:column; width:176px; min-width:176px; gap:4px; padding:16px 10px; overflow-y:auto; background:#f8fafc; border-right:1px solid #e5e7eb; box-sizing:border-box; }
.sx-nav button { appearance:none; display:block; border:0; border-radius:7px; padding:11px 12px; width:100%; background:transparent; color:#334155; text-align:left; font:600 13px/1.4 system-ui,sans-serif; cursor:pointer; }
.sx-nav button[aria-selected="true"] { background:#e8f1ff; color:#155bb5; box-shadow:inset 3px 0 #2563eb; }
.sx-nav button:hover:not([aria-selected="true"]) { background:#eef2f7; }
.sx-content { min-width:0; flex:1; padding:18px 24px 24px; overflow-y:auto; box-sizing:border-box; }
.sx-group[hidden] { display:none !important; }
.sx-group-title { font-size:17px; font-weight:700; line-height:1.45; margin:0 0 5px; }
.sx-group-desc { color:#64748b; font-size:12px; margin:0 0 18px; }
.sx-group-body > label, .sx-group-body > div { margin-bottom:16px !important; }
.sx-group-body > label:not([data-search-filter-keywords-row]):not([data-keywords-row]) { padding:9px 10px; border:1px solid #eef0f3; border-radius:7px; background:#fff; }
.sx-group-body label, .sx-group-body div { box-sizing:border-box; }
.sx-group-body input[type="number"], .sx-group-body input[type="text"], .sx-group-body input[type="url"], .sx-group-body input[type="password"], .sx-group-body textarea { max-width:100%; }
.sx-group-body input:disabled, .sx-group-body textarea:disabled { opacity:.55; cursor:not-allowed; }
.sx-group-body small { line-height:1.55; }
.sx-group-body input[type="checkbox"] { flex:none; width:16px; height:16px; accent-color:#2563eb; cursor:pointer; }
.sx-group-body input[type="number"], .sx-group-body input[type="text"], .sx-group-body input[type="url"], .sx-group-body input[type="password"], .sx-group-body textarea { font:inherit; border-color:#cbd5e1; border-radius:7px; }
.sx-group-body button[type="button"] { appearance:none; padding:8px 13px; border:1px solid #cbd5e1; border-radius:7px; background:#fff; color:#334155; cursor:pointer; font:600 13px/1.4 system-ui,sans-serif; }
.sx-group-body button[type="button"]:hover:not(:disabled) { background:#f1f5f9; }
.sx-group-body button[type="button"]:disabled { opacity:.5; cursor:not-allowed; }
.sx-group-body button[type="button"]:focus-visible, .sx-footer button:focus-visible { outline:2px solid #2563eb; outline-offset:2px; }
.sx-footer button { appearance:none; min-height:36px; padding:8px 18px !important; font:600 13px/1.4 system-ui,sans-serif; }
.sx-group-body > [data-batch-open-interval-row], .sx-group-body > [data-batch-open-history-row], .sx-group-body > [data-keywords-row], .sx-group-body > [data-search-filter-keywords-row] { margin-left:0 !important; padding:13px 14px; border-radius:8px; border:1px solid #e6eaf0; background:#f8fafc; }
.sx-group-body > [data-download-guard-row] { margin-left:0 !important; }
.sx-footer { padding:13px 24px; border-top:1px solid #e5e7eb; background:#fff; margin:0 !important; flex:none; }
.sx-footer button { border:1px solid #cbd5e1; border-radius:6px; background:#fff; color:#334155; cursor:pointer; }
.sx-footer button[type="submit"] { background:#2563eb; border-color:#2563eb; color:#fff; }
.sx-footer button:hover { filter:brightness(.96); }
@media (max-width:650px) {
  .sx-title { padding:15px 17px; }
  .sx-workspace { flex-direction:column; }
  .sx-nav { width:100%; min-width:0; flex:none; flex-direction:row; overflow-x:auto; overflow-y:hidden; padding:10px; border-right:0; border-bottom:1px solid #e5e7eb; }
  .sx-nav button { width:auto; flex:none; white-space:nowrap; padding:9px 13px; }
  .sx-nav button[aria-selected="true"] { box-shadow:inset 0 -3px #2563eb; }
  .sx-content { padding:16px; }
  .sx-footer { padding:11px 16px; }
}
`;
  function createSection(document2, key, title, description) {
    const section = document2.createElement("section");
    section.className = "sx-group";
    section.dataset.settingsSection = key;
    const heading = document2.createElement("h3");
    heading.className = "sx-group-title";
    heading.textContent = title;
    section.append(heading);
    const summary = document2.createElement("p");
    summary.className = "sx-group-desc";
    summary.textContent = description;
    section.append(summary);
    const body = document2.createElement("div");
    body.className = "sx-group-body";
    section.append(body);
    return { section, body };
  }
  function appendSection(form, spec) {
    const document2 = form.ownerDocument;
    const nav = form.querySelector("[data-settings-nav]");
    const content = form.querySelector("[data-settings-content]");
    if (!nav || !content) return null;
    const { section, body } = createSection(document2, spec.key, spec.title, spec.description);
    const button = document2.createElement("button");
    button.type = "button";
    button.dataset.settingsTab = spec.key;
    button.textContent = spec.title;
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", "false");
    button.id = "sx-tab-" + spec.key;
    section.setAttribute("role", "tabpanel");
    section.setAttribute("aria-labelledby", button.id);
    nav.append(button);
    content.append(section);
    button.addEventListener("click", () => activateSettingsSection(form, spec.key));
    return { section, body, button };
  }
  function activateSettingsSection(form, key) {
    const group = [...form.querySelectorAll("[data-settings-section]")].find((item) => item.dataset.settingsSection === key);
    if (!group) return false;
    for (const panel of form.querySelectorAll("[data-settings-section]")) {
      panel.hidden = panel !== group;
    }
    for (const tab of form.querySelectorAll("[data-settings-tab]")) {
      const selected = tab.dataset.settingsTab === key;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
    }
    const content = form.querySelector("[data-settings-content]");
    if (content) content.scrollTop = 0;
    return true;
  }
  function organizeSettingsPanel(form, sections) {
    if (!form || form.querySelector("[data-settings-workspace]")) return false;
    const document2 = form.ownerDocument;
    const heading = form.querySelector(":scope > h2");
    const footer = form.querySelector(":scope > div:last-child");
    if (!heading || !footer || !footer.querySelector('[data-action="cancel"]')) return false;
    const sourceRoots = [...form.children].filter((node) => node !== heading && node !== footer && node.tagName === "DIV");
    const findRow = (setting) => {
      let node = form.querySelector('[data-setting="' + setting + '"]');
      if (!node) return null;
      while (node.parentElement && !sourceRoots.includes(node.parentElement) && node.parentElement !== form) {
        node = node.parentElement;
      }
      return node;
    };
    const groups = sections.map((spec) => ({
      ...spec,
      rows: spec.settings.map(findRow).filter(Boolean)
    }));
    const found = groups.reduce((sum, group) => sum + group.rows.length, 0);
    if (!found) return false;
    const originalRows = sourceRoots.flatMap(
      (root) => [...root.children].filter((node) => node.querySelector?.("[data-setting]") || node.hasAttribute?.("data-setting"))
    );
    const assignedRows = new Set(groups.flatMap((group) => group.rows));
    const missing = originalRows.filter((row) => !assignedRows.has(row));
    if (missing.length) {
      groups.push({ key: "more", title: "\u5176\u4ED6\u9009\u9879", description: "\u7AD9\u70B9\u7684\u5176\u4ED6\u914D\u7F6E\u9879", rows: missing });
    }
    const css = document2.createElement("style");
    css.textContent = STYLE;
    const workspace = document2.createElement("div");
    workspace.className = "sx-workspace";
    workspace.dataset.settingsWorkspace = "1";
    const nav = document2.createElement("nav");
    nav.className = "sx-nav";
    nav.dataset.settingsNav = "1";
    nav.setAttribute("role", "tablist");
    nav.setAttribute("aria-label", "\u8BBE\u7F6E\u5206\u7C7B");
    const content = document2.createElement("div");
    content.className = "sx-content";
    content.dataset.settingsContent = "1";
    workspace.append(nav, content);
    nav.addEventListener("keydown", (event) => {
      const tabs = [...nav.querySelectorAll("[data-settings-tab]")];
      const active = tabs.indexOf(nav.getRootNode()?.activeElement || document2.activeElement);
      const keys = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"];
      if (active < 0 || !keys.includes(event.key)) return;
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (active + (["ArrowRight", "ArrowDown"].includes(event.key) ? 1 : -1) + tabs.length) % tabs.length;
      tabs[next].click();
      tabs[next].focus();
    });
    form.style.width = "min(850px, 100%)";
    form.style.maxHeight = "calc(100vh - 32px)";
    form.style.height = "min(690px, calc(100vh - 32px))";
    form.style.overflow = "hidden";
    form.style.display = "flex";
    form.style.flexDirection = "column";
    form.style.padding = "0";
    form.style.background = "#fff";
    heading.className = "sx-title";
    footer.className = "sx-footer";
    form.replaceChildren(css, heading, workspace, footer);
    for (const spec of groups) {
      const created = appendSection(form, spec);
      for (const row of spec.rows) {
        if (row.parentNode !== created.body) created.body.append(row);
      }
    }
    activateSettingsSection(form, groups[0].key);
    form.addEventListener("focusin", (event) => {
      const group = event.target?.closest?.("[data-settings-section]");
      if (group && group.hidden) activateSettingsSection(form, group.dataset.settingsSection);
    });
    form.addEventListener("invalid", (event) => {
      const group = event.target?.closest?.("[data-settings-section]");
      if (group && group.hidden) activateSettingsSection(form, group.dataset.settingsSection);
    }, true);
    return true;
  }
  function addSettingsExtraSection(form, spec, element) {
    if (!form?.querySelector("[data-settings-workspace]")) return false;
    const existing = form.querySelector('[data-settings-section="' + spec.key + '"]');
    const activeKey = form.querySelector('[data-settings-tab][aria-selected="true"]')?.dataset.settingsTab;
    const group = existing ? { body: existing.querySelector(".sx-group-body") } : appendSection(form, spec);
    group.body.append(element);
    if (!existing) activateSettingsSection(form, activeKey || spec.key);
    return true;
  }

  // src/hdblog-image-hosts.js
  var HDBLOG_IMAGE_HOSTS_KEY = "x1080x-ex:hdblog-image-hosts";
  var DEFAULT_HDBLOG_IMAGE_HOSTS = Object.freeze([
    "pixhost.to",
    "pixhost.cc",
    "pixho.st",
    // 旧版本代码曾兼容该域名，保留以免历史文章失效。
    "pixhost.org"
  ]);
  var HDBLOG_SETTINGS_PANEL_ID = "x1080x-ex-hdblog-settings-panel";
  var IMAGE_HOSTS_FIELD_ATTR = "data-x1080x-hdblog-image-hosts-field";
  var IMAGE_HOSTS_BOUND_ATTR = "data-x1080x-hdblog-image-hosts-bound";
  function normalizeHostname(value) {
    const text = String(value ?? "").trim();
    if (!text) return "";
    try {
      const url = new URL(text.includes("://") ? text : `https://${text}`);
      return url.hostname.toLowerCase().replace(/^\*\./, "").replace(/\.$/, "");
    } catch {
      return "";
    }
  }
  function parseHdblogImageHosts(value) {
    const seen = /* @__PURE__ */ new Set();
    return String(value ?? "").split(/[\s,;，；]+/).map(normalizeHostname).filter(Boolean).filter((hostname) => !seen.has(hostname) && seen.add(hostname));
  }
  function getCustomHdblogImageHosts() {
    if (typeof GM_getValue !== "function") return [];
    const stored = GM_getValue(HDBLOG_IMAGE_HOSTS_KEY, "");
    return parseHdblogImageHosts(stored);
  }
  function getHdblogImageHosts() {
    return [.../* @__PURE__ */ new Set([...DEFAULT_HDBLOG_IMAGE_HOSTS, ...getCustomHdblogImageHosts()])];
  }
  function isHdblogImagePageHost(hostname) {
    const host = String(hostname ?? "").toLowerCase().replace(/\.$/, "");
    if (!host) return false;
    return getHdblogImageHosts().some((domain) => host === domain || host === `www.${domain}`);
  }
  function isHdblogHost(locationObject) {
    const hostname = String(locationObject?.hostname ?? "").toLowerCase().replace(/\.$/, "");
    return ["javclub.me", "hdblog.me"].some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
  }
  function enhanceHdblogSettingsPanel(document2, providedForm = null) {
    const overlay = document2?.getElementById(HDBLOG_SETTINGS_PANEL_ID);
    const panel = providedForm || overlay?.querySelector("form");
    if (!panel || panel.querySelector(`[${IMAGE_HOSTS_FIELD_ATTR}]`)) return false;
    const label = document2.createElement("label");
    label.setAttribute(IMAGE_HOSTS_FIELD_ATTR, "1");
    label.style.cssText = "display:block;margin-bottom:18px";
    const title = document2.createElement("span");
    title.textContent = "\u989D\u5916\u56FE\u5E8A\u57DF\u540D";
    title.style.cssText = "display:block;font-weight:600;margin-bottom:6px";
    const textarea = document2.createElement("textarea");
    textarea.setAttribute("data-setting", "image-hosts");
    textarea.rows = 4;
    textarea.placeholder = "\u901A\u5E38\u65E0\u9700\u586B\u5199\uFF1B\u56FE\u5E8A\u66F4\u6362\u57DF\u540D\u65F6\u6BCF\u884C\u6DFB\u52A0\u4E00\u4E2A";
    textarea.value = getCustomHdblogImageHosts().join("\n");
    textarea.style.cssText = "width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #bbb;border-radius:6px;resize:vertical";
    const help = document2.createElement("small");
    help.style.cssText = "display:block;margin-top:5px;color:#666";
    help.textContent = `\u5185\u7F6E\u517C\u5BB9\uFF1A${DEFAULT_HDBLOG_IMAGE_HOSTS.join("\u3001")}\u3002\u53EF\u586B\u4E3B\u57DF\u540D\u6216\u5B8C\u6574 URL\uFF1B\u811A\u672C\u4E5F\u4F1A\u81EA\u52A8\u8BC6\u522B\u5E38\u89C1 /show/ \u56FE\u7247\u5C55\u793A\u9875\u3002`;
    label.append(title, textarea, help);
    if (!addSettingsExtraSection(panel, {
      key: "image-hosts",
      title: "\u56FE\u5E8A\u8BBE\u7F6E",
      description: "\u6269\u5C55 Preview \u56FE\u7247\u7684\u6765\u6E90\u57DF\u540D"
    }, label)) {
      panel.insertBefore(label, panel.lastElementChild || null);
    }
    if (panel.getAttribute(IMAGE_HOSTS_BOUND_ATTR) !== "1") {
      panel.setAttribute(IMAGE_HOSTS_BOUND_ATTR, "1");
      panel.addEventListener("submit", () => {
        const input = panel.querySelector('[data-setting="image-hosts"]');
        if (!input || typeof GM_setValue !== "function") return;
        const hosts = parseHdblogImageHosts(input.value);
        GM_setValue(HDBLOG_IMAGE_HOSTS_KEY, hosts.join("\n"));
      }, true);
    }
    return true;
  }
  function installHdblogImageHostSettings(document2 = globalThis.document, locationObject = globalThis.location) {
    if (!document2?.body || !isHdblogHost(locationObject)) return;
    enhanceHdblogSettingsPanel(document2);
    const MutationObserverCtor = document2.defaultView?.MutationObserver || globalThis.MutationObserver;
    if (typeof MutationObserverCtor !== "function") return;
    const observer = new MutationObserverCtor(() => enhanceHdblogSettingsPanel(document2));
    observer.observe(document2.body, { childList: true, subtree: true });
  }

  // src/javclub-preview-loading.js
  var JAVCLUB_PREVIEW_TIMEOUT_KEY = "x1080x-ex:javclub-preview-request-timeout-ms";
  var JAVCLUB_PREVIEW_RETRIES_KEY = "x1080x-ex:javclub-preview-retry-count";
  var DEFAULT_JAVCLUB_PREVIEW_TIMEOUT_MS = 3e4;
  var DEFAULT_JAVCLUB_PREVIEW_RETRIES = 2;
  function getJavclubPreviewLoadingSettings() {
    const read2 = typeof GM_getValue === "function" ? GM_getValue : (_key, fallback) => fallback;
    const timeoutMs = Number(read2(JAVCLUB_PREVIEW_TIMEOUT_KEY, DEFAULT_JAVCLUB_PREVIEW_TIMEOUT_MS));
    const retryCount = Number(read2(JAVCLUB_PREVIEW_RETRIES_KEY, DEFAULT_JAVCLUB_PREVIEW_RETRIES));
    return {
      timeoutMs: Number.isInteger(timeoutMs) && timeoutMs >= 3e3 && timeoutMs <= 12e4 ? timeoutMs : DEFAULT_JAVCLUB_PREVIEW_TIMEOUT_MS,
      retryCount: Number.isInteger(retryCount) && retryCount >= 0 && retryCount <= 5 ? retryCount : DEFAULT_JAVCLUB_PREVIEW_RETRIES
    };
  }
  async function retryJavclubPreviewRequest(operation, retryCount = 0) {
    const maxRetries = Number.isInteger(retryCount) && retryCount >= 0 && retryCount <= 5 ? retryCount : 0;
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await operation();
      } catch (error) {
        const status = Number(error?.status || 0);
        const retryable = error?.retryable === true || status >= 500;
        if (!retryable || attempt >= maxRetries) throw error;
      }
    }
  }

  // src/pixhost.js
  var PIXHOST_PAGE_HOST_PATTERN = /^(?:www\.)?(?:pixhost\.(?:to|cc|org)|pixho\.st)$/i;
  var PIXHOST_THUMB_HOST_PATTERN = /^t(\d+)\.(.+)$/i;
  var IMAGE_EXTENSION_PATTERN = /\.(?:jpe?g|png|webp|gif|avif)$/i;
  var CANONICAL_SHOW_PATH_PATTERN = /^\/show\/\d+\/[^/?#]+$/i;
  var PIXHOST_UNAVAILABLE_TEXT_PATTERN = /(?:\bpicture\s+removed\b|\b(?:this\s+)?image\s+(?:is\s+)?no\s+longer\s+available\b|\bimage\s+(?:has\s+been\s+)?removed\b|\b(?:image|file)\s+not\s+found\b|\b410\s+gone\b)/i;
  var REQUEST_TIMEOUT = 3e4;
  var resolutionCache = /* @__PURE__ */ new Map();
  function absoluteUrl2(value, baseUrl) {
    if (!value || /^(?:data:|blob:|javascript:)/i.test(String(value))) return "";
    try {
      const url = new URL(String(value), baseUrl);
      return /^https?:$/.test(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  }
  function isDirectImageDeliveryUrl(url) {
    return /^img\d+\./i.test(url.hostname) || /^\/(?:images?|thumbs?|full|raw)\//i.test(url.pathname);
  }
  function isPixhostShowUrl(value, baseUrl = "https://pixhost.to/") {
    const href = absoluteUrl2(value, baseUrl);
    if (!href) return false;
    try {
      const url = new URL(href);
      if (isDirectImageDeliveryUrl(url)) return false;
      if (CANONICAL_SHOW_PATH_PATTERN.test(url.pathname)) return true;
      return (PIXHOST_PAGE_HOST_PATTERN.test(url.hostname) || isHdblogImagePageHost(url.hostname)) && !/^\/(?:images?|thumbs?)\//i.test(url.pathname) && !IMAGE_EXTENSION_PATTERN.test(url.pathname);
    } catch {
      return false;
    }
  }
  function derivePixhostImageUrlFromThumbnail(value, baseUrl = "https://pixhost.to/") {
    const href = absoluteUrl2(value, baseUrl);
    if (!href) return "";
    try {
      const url = new URL(href);
      const hostMatch = url.hostname.match(PIXHOST_THUMB_HOST_PATTERN);
      if (!hostMatch || !/^\/thumbs\//i.test(url.pathname)) return "";
      url.hostname = `img${hostMatch[1]}.${hostMatch[2]}`;
      url.pathname = url.pathname.replace(/^\/thumbs\//i, "/images/");
      return url.href;
    } catch {
      return "";
    }
  }
  function candidateUrl(value, pageUrl) {
    const href = absoluteUrl2(value, pageUrl);
    if (!href || isPixhostShowUrl(href, pageUrl)) return "";
    return href;
  }
  function parseImageHostDocument(document2, html) {
    if (!document2 || !html) return null;
    const parsed = document2.implementation.createHTMLDocument("image-host");
    parsed.documentElement.innerHTML = String(html);
    return parsed;
  }
  function isUnavailableImageHostDocument(parsed) {
    if (!parsed) return false;
    const imageLabels = [...parsed.querySelectorAll("img[alt], img[title]")].flatMap((image) => [image.getAttribute("alt"), image.getAttribute("title")]);
    const text = [parsed.title, parsed.body?.textContent, ...imageLabels].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
    return PIXHOST_UNAVAILABLE_TEXT_PATTERN.test(text);
  }
  function isPixhostUnavailablePage(document2, html) {
    return isUnavailableImageHostDocument(parseImageHostDocument(document2, html));
  }
  function parsePixhostImagePage(document2, html, pageUrl) {
    const parsed = parseImageHostDocument(document2, html);
    if (!parsed || isUnavailableImageHostDocument(parsed)) return "";
    const selectors = [
      ["img.image-img[src]", "src"],
      ["img.image-img[data-src]", "data-src"],
      ["img.image-img[data-original]", "data-original"],
      ["img#image[src]", "src"],
      ["img#image[data-src]", "data-src"],
      ["figure img[src]", "src"],
      ["a#image[href]", "href"],
      ["a.image[href]", "href"],
      ['meta[property="og:image"]', "content"],
      ['meta[name="twitter:image"]', "content"],
      ['link[rel="image_src"]', "href"],
      ["main img[src]", "src"],
      ["main img[data-src]", "data-src"]
    ];
    for (const [selector, attribute] of selectors) {
      const value = parsed.querySelector(selector)?.getAttribute(attribute);
      const url = candidateUrl(value, pageUrl);
      if (url) return url;
    }
    const raw = String(html).match(/<img\b(?=[^>]*\bclass=["'][^"']*\bimage-img\b[^"']*["'])[^>]*\bsrc=["']([^"']+)["'][^>]*>/i)?.[1];
    return candidateUrl(raw, pageUrl);
  }
  function requestPixhostPage(showUrl, gmRequest2, referer, timeout = REQUEST_TIMEOUT) {
    return new Promise((resolve, reject) => {
      if (typeof gmRequest2 !== "function") {
        reject(new Error("\u5F53\u524D userscript \u7BA1\u7406\u5668\u4E0D\u652F\u6301 GM_xmlhttpRequest"));
        return;
      }
      gmRequest2({
        method: "GET",
        url: showUrl,
        responseType: "text",
        timeout,
        headers: {
          Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
          ...referer ? { Referer: referer } : {}
        },
        onload(response) {
          if (response.status < 200 || response.status >= 300) {
            const error = new Error(`\u56FE\u5E8A\u9875\u9762\u8BF7\u6C42\u5931\u8D25\uFF08HTTP ${response.status || 0}\uFF09`);
            error.status = response.status || 0;
            reject(error);
            return;
          }
          resolve({
            html: String(response.responseText ?? response.response ?? ""),
            finalUrl: response.finalUrl || response.responseURL || showUrl
          });
        },
        onerror: () => reject(Object.assign(new Error("\u56FE\u5E8A\u9875\u9762\u8BF7\u6C42\u53D1\u751F\u7F51\u7EDC\u9519\u8BEF"), { retryable: true })),
        ontimeout: () => reject(Object.assign(new Error("\u56FE\u5E8A\u9875\u9762\u8BF7\u6C42\u8D85\u65F6"), { retryable: true }))
      });
    });
  }
  function resolvePixhostShowUrl(document2, showUrl, thumbnailUrl2 = "", gmRequest2 = globalThis.GM_xmlhttpRequest, timeout = REQUEST_TIMEOUT, retryCount = 0) {
    const absoluteShowUrl = absoluteUrl2(showUrl, document2?.baseURI || "https://pixhost.to/");
    if (!absoluteShowUrl || !isPixhostShowUrl(absoluteShowUrl, document2?.baseURI)) {
      return Promise.resolve("");
    }
    if (resolutionCache.has(absoluteShowUrl)) return resolutionCache.get(absoluteShowUrl);
    const fallback = derivePixhostImageUrlFromThumbnail(thumbnailUrl2, document2?.baseURI || absoluteShowUrl);
    const promise = retryJavclubPreviewRequest(
      () => requestPixhostPage(absoluteShowUrl, gmRequest2, document2?.location?.href, timeout),
      retryCount
    ).then(({ html, finalUrl }) => {
      if (isPixhostUnavailablePage(document2, html)) return "";
      return parsePixhostImagePage(document2, html, finalUrl || absoluteShowUrl) || fallback;
    }).catch((error) => {
      if (error?.status === 404 || error?.status === 410) return "";
      resolutionCache.delete(absoluteShowUrl);
      return fallback;
    });
    resolutionCache.set(absoluteShowUrl, promise);
    return promise;
  }

  // src/preview-native-save.js
  function preparePreviewForNativeSave(image, request = globalThis.GM_xmlhttpRequest) {
    const source = image.getAttribute("data-x1080x-hdblog-preview-url");
    const view = image.ownerDocument.defaultView;
    const urls = view?.URL;
    if (!source || typeof request !== "function" || !urls?.createObjectURL) return Promise.resolve(false);
    return new Promise((resolve) => {
      let finished = false;
      const finish = (value) => {
        if (!finished) {
          finished = true;
          resolve(value);
        }
      };
      const referer = image.getAttribute("data-x1080x-preview-referer");
      try {
        request({
          method: "GET",
          url: source,
          responseType: "blob",
          timeout: 3e4,
          headers: { Accept: "image/*", ...referer ? { Referer: referer } : {} },
          async onload(response) {
            try {
              const blob = response.response;
              if (finished || response.status < 200 || response.status >= 300 || !blob?.size || typeof blob.arrayBuffer !== "function") return finish(false);
              const bytes = new Uint8Array(await blob.slice(0, 32).arrayBuffer());
              const text = String.fromCharCode(...bytes);
              const type = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 ? "image/jpeg" : text.startsWith("\x89PNG\r\n\n") ? "image/png" : /^GIF8[79]a/.test(text) ? "image/gif" : text.startsWith("RIFF") && text.slice(8, 12) === "WEBP" ? "image/webp" : text.slice(4, 8) === "ftyp" && /avif|avis/.test(text.slice(8)) ? "image/avif" : "";
              if (!type || finished || !image.isConnected) return finish(false);
              const objectUrl = urls.createObjectURL(new view.Blob([blob], { type }));
              image.src = objectUrl;
              const anchor = image.closest("a");
              if (anchor) anchor.href = objectUrl;
              view.addEventListener("pagehide", (event) => {
                if (event.persisted) return;
                if (image.src === objectUrl) image.src = source;
                if (anchor?.href === objectUrl) anchor.href = source;
                urls.revokeObjectURL(objectUrl);
              });
              finish(true);
            } catch {
              finish(false);
            }
          },
          onerror: () => finish(false),
          ontimeout: () => finish(false),
          onabort: () => finish(false)
        });
      } catch {
        finish(false);
      }
    });
  }

  // src/history-ledger.js
  var HISTORY_LEDGER_PREFIX = "x1080x-ex:visited-id-v3:";
  var HISTORY_LEDGER_REVISION_KEY = "x1080x-ex:visited-id-v3-revision";
  function durableVisitMarkerKey(value) {
    if (typeof value !== "string") return "";
    const valid = /^(?:resource:[a-z0-9]+|tid:\d+|post:\d+)$/i.test(value) || /^url:\/[^\r\n]{1,500}$/.test(value);
    return valid ? HISTORY_LEDGER_PREFIX + value : "";
  }
  function listedDurableVisitIds(keys) {
    if (!Array.isArray(keys)) return [];
    return [...new Set(keys.filter((key) => typeof key === "string" && key.startsWith(HISTORY_LEDGER_PREFIX)).map((key) => key.slice(HISTORY_LEDGER_PREFIX.length)).filter((id) => durableVisitMarkerKey(id)))];
  }
  function readRecentHistoryArray(value) {
    if (typeof value === "string") {
      try {
        value = JSON.parse(value);
      } catch {
        return [];
      }
    }
    return Array.isArray(value) ? value.filter((id) => typeof id === "string") : [];
  }
  function wordpressPostIdFromUrl(value) {
    try {
      const url = new URL(value);
      if (!/^https?:$/.test(url.protocol) || url.username || url.password) return "";
      const path = url.pathname;
      const match = path.match(/^\/(\d+)(?:\.html)?\/?$/i) || path.match(/^\/(\d+)\/[^/]+\/?$/i);
      if (match) return match[1];
      const queryId = /^\/$/.test(path) ? url.searchParams.get("p") : null;
      return queryId && /^\d+$/.test(queryId) ? queryId : "";
    } catch {
      return "";
    }
  }

  // src/hdblog-search.js
  var STORAGE_KEY = "x1080x-ex:hdblog-blocked-keywords";
  var HDBLOG_SEARCH_FILTER_ENABLED_KEY = "x1080x-ex:hdblog-search-filter-enabled";
  var HDBLOG_BROWSE_FILTER_ENABLED_KEY = "x1080x-ex:hdblog-browse-filter-enabled";
  var DEFAULT_BLOCKED_KEYWORDS = "\u30E2\u30B6\u30A4\u30AF\u7834\u58CA";
  function normalizeKeyword(value) {
    return String(value ?? "").normalize("NFKC").replace(/\s+/g, " ").trim().toLocaleLowerCase();
  }
  function parseBlockedKeywords(value) {
    const seen = /* @__PURE__ */ new Set();
    const keywords = [];
    String(value ?? "").split(/[\r\n,;，；]+/).map((entry) => entry.trim()).filter(Boolean).forEach((entry) => {
      const normalized = normalizeKeyword(entry);
      if (!normalized || seen.has(normalized)) return;
      seen.add(normalized);
      keywords.push(entry);
    });
    return keywords;
  }
  function isBlockedTitle(title, keywords) {
    const normalizedTitle = normalizeKeyword(title);
    return keywords.some((keyword) => {
      const normalizedKeyword = normalizeKeyword(keyword);
      return normalizedKeyword && normalizedTitle.includes(normalizedKeyword);
    });
  }
  function isHdblogUrl(value) {
    try {
      const url = new URL(value);
      const host = url.hostname.toLowerCase().replace(/\.$/, "");
      return ["javclub.me", "hdblog.me"].some((domain) => host === domain || host.endsWith(`.${domain}`));
    } catch {
      return false;
    }
  }
  function isHdblogSearchUrl(value) {
    try {
      const url = new URL(value);
      return isHdblogUrl(url.href) && url.searchParams.has("s") && Boolean(url.searchParams.get("s")?.trim());
    } catch {
      return false;
    }
  }
  function isHdblogArticleUrl(value) {
    try {
      const url = new URL(value);
      return isHdblogUrl(url.href) && Boolean(wordpressPostIdFromUrl(url.href));
    } catch {
      return false;
    }
  }
  function filterSearchCandidates(candidates, keywords) {
    const blocked = [];
    const remaining = [];
    for (const candidate of candidates) {
      (isBlockedTitle(candidate.title, keywords) ? blocked : remaining).push(candidate);
    }
    return { blocked, remaining };
  }
  function redirectTargetForSearch(candidates) {
    return candidates.length === 1 ? candidates[0].url : "";
  }
  function collectHdblogSearchResults(document2) {
    const baseUrl = new URL(document2.baseURI);
    return [...document2.querySelectorAll("main#genesis-content article.entry")].map((article) => {
      const link = article.querySelector(
        ".entry-header .entry-title a[href], h2.entry-title a[href], .entry-title a[href]"
      );
      if (!link) return null;
      try {
        const url = new URL(link.getAttribute("href"), document2.baseURI);
        if (!/^https?:$/.test(url.protocol) || url.origin !== baseUrl.origin) return null;
        return {
          article,
          link,
          title: String(link.textContent ?? "").replace(/\s+/g, " ").trim(),
          url: url.href
        };
      } catch {
        return null;
      }
    }).filter(Boolean);
  }
  function filterHdblogSearchResults(document2, keywords) {
    const candidates = collectHdblogSearchResults(document2);
    const { blocked, remaining } = filterSearchCandidates(candidates, keywords);
    blocked.forEach(({ article }) => article.remove());
    return { blocked, remaining };
  }
  function getBlockedKeywords() {
    const stored = typeof GM_getValue === "function" ? GM_getValue(STORAGE_KEY, null) : null;
    if (stored === null || stored === void 0) {
      return parseBlockedKeywords(DEFAULT_BLOCKED_KEYWORDS);
    }
    return parseBlockedKeywords(stored);
  }
  function isHdblogSearchEnhancementEnabled() {
    if (typeof GM_getValue !== "function") return true;
    return GM_getValue(HDBLOG_SEARCH_FILTER_ENABLED_KEY, true) !== false;
  }
  function isHdblogBrowseFilterEnabled() {
    if (typeof GM_getValue !== "function") return false;
    return GM_getValue(HDBLOG_BROWSE_FILTER_ENABLED_KEY, false) === true;
  }
  function applyHdblogSearchEnhancement(windowObject = window) {
    if (!isHdblogSearchEnhancementEnabled() || !isHdblogSearchUrl(windowObject.location.href)) {
      return { blocked: [], remaining: [], redirectTarget: "" };
    }
    const keywords = getBlockedKeywords();
    const result = filterHdblogSearchResults(windowObject.document, keywords);
    const redirectTarget = redirectTargetForSearch(result.remaining);
    if (redirectTarget && redirectTarget !== windowObject.location.href) {
      windowObject.location.assign(redirectTarget);
    }
    return { ...result, redirectTarget };
  }
  function applyHdblogBrowseEnhancement(windowObject = window) {
    const href = windowObject.location.href;
    if (!isHdblogBrowseFilterEnabled() || !isHdblogUrl(href) || isHdblogSearchUrl(href) || isHdblogArticleUrl(href)) {
      return { blocked: [], remaining: [] };
    }
    return filterHdblogSearchResults(windowObject.document, getBlockedKeywords());
  }
  function installHdblogSearchEnhancement() {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    if (isHdblogSearchUrl(window.location.href)) {
      applyHdblogSearchEnhancement(window);
      return;
    }
    applyHdblogBrowseEnhancement(window);
  }

  // src/blob-download.js
  async function saveDownloadBlob(blob, name, document2 = globalThis.document, { browserDownload = false } = {}) {
    const view = document2.defaultView;
    if (!browserDownload && typeof GM_download === "function") {
      const info = typeof GM_info === "object" ? GM_info : {};
      const version = String(info.version || "").split(".").map(Number);
      const supportsBlob = info.scriptHandler === "Tampermonkey" && (version[0] > 5 || version[0] === 5 && (version[1] > 4 || version[1] === 4 && version[2] >= 6226));
      const objectUrl2 = supportsBlob ? null : view.URL.createObjectURL(blob);
      let timer;
      try {
        await new Promise((resolve, reject) => {
          let handle;
          timer = view.setTimeout(() => {
            handle?.abort?.();
            reject(new Error("\u4FDD\u5B58\u6587\u4EF6\u8D85\u65F6\uFF0C\u8BF7\u68C0\u67E5\u6D4F\u89C8\u5668\u4E0B\u8F7D\u5217\u8868"));
          }, 6e4);
          const finish = (callback) => (value) => {
            view.clearTimeout(timer);
            callback(value);
          };
          handle = GM_download({
            url: objectUrl2 || blob,
            name,
            saveAs: false,
            onload: finish(resolve),
            onerror: finish((error) => {
              const reasons = {
                not_enabled: "\u8BF7\u5728 Tampermonkey \u8BBE\u7F6E\u4E2D\u542F\u7528\u4E0B\u8F7D\u529F\u80FD",
                not_whitelisted: "\u8BF7\u5728 Tampermonkey \u8BBE\u7F6E\u4E2D\u5141\u8BB8\u6B64\u6587\u4EF6\u6269\u5C55\u540D",
                not_permitted: "\u8BF7\u6388\u4E88 Tampermonkey \u4E0B\u8F7D\u6743\u9650",
                not_supported: "\u5F53\u524D\u811A\u672C\u7BA1\u7406\u5668\u4E0D\u652F\u6301\u6B64\u4E0B\u8F7D\u65B9\u5F0F"
              };
              reject(new Error(reasons[error?.error] || "\u6587\u4EF6\u4FDD\u5B58\u5931\u8D25\u6216\u5DF2\u53D6\u6D88\uFF0C\u8BF7\u68C0\u67E5\u6D4F\u89C8\u5668\u4E0B\u8F7D\u5217\u8868"));
            }),
            ontimeout: finish(() => reject(new Error("\u4FDD\u5B58\u6587\u4EF6\u8D85\u65F6\uFF0C\u8BF7\u68C0\u67E5\u6D4F\u89C8\u5668\u4E0B\u8F7D\u5217\u8868")))
          });
        });
        return { confirmed: true };
      } finally {
        view.clearTimeout(timer);
        if (objectUrl2) view.URL.revokeObjectURL(objectUrl2);
      }
    }
    const objectUrl = view.URL.createObjectURL(blob);
    const anchor = document2.createElement("a");
    anchor.hidden = true;
    anchor.download = name;
    anchor.href = objectUrl;
    document2.body.append(anchor);
    try {
      anchor.click();
    } finally {
      anchor.remove();
      view.setTimeout(() => view.URL.revokeObjectURL(objectUrl), 1e4);
    }
    return { confirmed: false };
  }

  // src/site-domains.js
  var AGAGHHH_PRIMARY_DOMAIN_KEY = "x1080x-ex:agaghhh-primary-domain";
  var AGAGHHH_DOMAIN_ALIASES_KEY = "x1080x-ex:agaghhh-domain-aliases";
  var DEFAULT_AGAGHHH_PRIMARY_DOMAIN = "1080xin.com";
  var LEGACY_AGAGHHH_DOMAIN = "agaghhh.cc";
  function parseAgaghhhPrimaryDomain(value) {
    const domains = parseDomainList(value);
    if (domains.length !== 1) return "";
    const host = domains[0];
    if (!/^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(host)) return "";
    return host;
  }
  function getAgaghhhPrimaryDomain() {
    const stored = typeof GM_getValue === "function" ? GM_getValue(AGAGHHH_PRIMARY_DOMAIN_KEY, DEFAULT_AGAGHHH_PRIMARY_DOMAIN) : DEFAULT_AGAGHHH_PRIMARY_DOMAIN;
    return parseAgaghhhPrimaryDomain(stored) || DEFAULT_AGAGHHH_PRIMARY_DOMAIN;
  }
  function getAgaghhhDomains() {
    const stored = typeof GM_getValue === "function" ? GM_getValue(AGAGHHH_DOMAIN_ALIASES_KEY, []) : [];
    const aliases = Array.isArray(stored) ? stored.map(parseAgaghhhPrimaryDomain).filter(Boolean) : [];
    return [.../* @__PURE__ */ new Set([
      getAgaghhhPrimaryDomain(),
      DEFAULT_AGAGHHH_PRIMARY_DOMAIN,
      LEGACY_AGAGHHH_DOMAIN,
      ...aliases
    ])];
  }
  function saveAgaghhhPrimaryDomain(value) {
    const domain = parseAgaghhhPrimaryDomain(value);
    if (!domain || typeof GM_setValue !== "function") return false;
    GM_setValue(AGAGHHH_DOMAIN_ALIASES_KEY, [.../* @__PURE__ */ new Set([...getAgaghhhDomains(), domain])]);
    GM_setValue(AGAGHHH_PRIMARY_DOMAIN_KEY, domain);
    return true;
  }
  function isAgaghhhHost(locationObject = globalThis.location) {
    const host = typeof locationObject === "string" ? locationObject : locationObject?.hostname;
    return isAllowedHost(host, getAgaghhhDomains());
  }
  function getAgaghhhOrigin() {
    return `https://${getAgaghhhPrimaryDomain()}`;
  }
  function toAgaghhhPrimaryUrl(value) {
    try {
      const url = new URL(value);
      if (!/^https?:$/.test(url.protocol) || !isAgaghhhHost(url)) return "";
      return new URL(url.pathname + url.search + url.hash, getAgaghhhOrigin()).href;
    } catch {
      return "";
    }
  }

  // src/clipboard.js
  async function copyTextToClipboard(document2, value, gmSetClipboard = globalThis.GM_setClipboard) {
    const text = String(value ?? "").trim();
    if (!text) throw new Error("\u6CA1\u6709\u8BC6\u522B\u5230\u5F71\u7247\u756A\u53F7\u3002");
    if (typeof gmSetClipboard === "function") {
      await Promise.resolve(gmSetClipboard(text, "text"));
      return text;
    }
    const clipboard = document2?.defaultView?.navigator?.clipboard;
    if (clipboard?.writeText) {
      await clipboard.writeText(text);
      return text;
    }
    if (!document2?.body) throw new Error("\u5F53\u524D\u9875\u9762\u65E0\u6CD5\u8BBF\u95EE\u526A\u5207\u677F\u3002");
    const textarea = document2.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    Object.assign(textarea.style, {
      position: "fixed",
      left: "-9999px",
      top: "0",
      opacity: "0"
    });
    document2.body.append(textarea);
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    const copied = typeof document2.execCommand === "function" && document2.execCommand("copy");
    textarea.remove();
    if (!copied) throw new Error("\u6D4F\u89C8\u5668\u4E0D\u652F\u6301\u81EA\u52A8\u590D\u5236\uFF0C\u8BF7\u624B\u52A8\u590D\u5236\u3002");
    return text;
  }
  function normalizeCodeForClipboard(code) {
    const normalized = String(code ?? "").trim();
    const fc2 = normalized.match(/^FC2(?:[\s_-]*PPV)?[\s_-]*(\d{5,9})$/i);
    return fc2 ? fc2[1] : normalized;
  }
  async function copyCodeWithButtonFeedback(button, document2, code) {
    if (!button) return false;
    const originalText = button.textContent || "\u{1F4CB}";
    const originalTitle = button.title || "\u590D\u5236\u756A\u53F7\u5230\u526A\u5207\u677F";
    button.disabled = true;
    try {
      const copied = await copyTextToClipboard(document2, normalizeCodeForClipboard(code));
      button.textContent = "\u2713";
      button.title = `\u5DF2\u590D\u5236\uFF1A${copied}`;
      return true;
    } catch (error) {
      button.textContent = "!";
      button.title = error?.message || "\u590D\u5236\u756A\u53F7\u5931\u8D25";
      document2?.defaultView?.alert?.(`\u590D\u5236\u756A\u53F7\u5931\u8D25\uFF1A${error?.message || error}`);
      return false;
    } finally {
      document2?.defaultView?.setTimeout?.(() => {
        button.disabled = false;
        button.textContent = originalText;
        button.title = originalTitle;
      }, 1200);
    }
  }

  // src/hdblog-preview-variants.js
  var FOUR_K_PREVIEW_TOKEN_PATTERN = /(?:^|[^a-z0-9])(?:4k(?:\d{2,3}fps)?|2160p|uhd)(?=$|[^a-z0-9])/i;
  function searchablePreviewValue(value) {
    const raw = String(value ?? "").trim();
    if (!raw) return "";
    try {
      const url = new URL(raw, "https://example.invalid/");
      return decodeURIComponent(url.pathname);
    } catch {
      try {
        return decodeURIComponent(raw);
      } catch {
        return raw;
      }
    }
  }
  function isFourKPreviewValue(value) {
    return FOUR_K_PREVIEW_TOKEN_PATTERN.test(searchablePreviewValue(value));
  }
  function isFourKPreviewCandidate(candidate) {
    if (typeof candidate === "string") return isFourKPreviewValue(candidate);
    if (!candidate || typeof candidate !== "object") return false;
    const values = [
      candidate.href,
      candidate.pixhostShowUrl,
      candidate.directUrl,
      candidate.thumbUrl,
      ...Array.isArray(candidate.values) ? candidate.values : []
    ];
    return values.some(isFourKPreviewValue);
  }
  function partitionPreviewCandidates(candidates = []) {
    const standard = [];
    const fourK = [];
    for (const candidate of candidates) {
      (isFourKPreviewCandidate(candidate) ? fourK : standard).push(candidate);
    }
    return { standard, fourK };
  }

  // src/download-guard.js
  var AGAGHHH_DOWNLOAD_GUARD_ENABLED_KEY = "x1080x-ex:agaghhh-download-guard-enabled";
  var HDBLOG_DOWNLOAD_GUARD_ENABLED_KEY = "x1080x-ex:hdblog-download-guard-enabled";
  var activeStates = /* @__PURE__ */ new WeakMap();
  function isDownloadGuardEnabled(key) {
    if (typeof GM_getValue !== "function") return true;
    return GM_getValue(key, true) !== false;
  }
  function beginDownloadGuard(document2 = globalThis.document, { enabled = true, label = "\u2B07 \u4E0B\u8F7D\u4E2D" } = {}) {
    const view = document2?.defaultView || globalThis.window;
    if (!enabled || !document2 || !view?.addEventListener || !view?.removeEventListener) {
      return () => {
      };
    }
    let state = activeStates.get(document2);
    if (!state) {
      state = {
        count: 0,
        originalTitle: "",
        beforeUnload(event) {
          event.preventDefault();
          event.returnValue = "";
          return "";
        }
      };
      activeStates.set(document2, state);
    }
    state.count += 1;
    if (state.count === 1) {
      state.originalTitle = document2.title || "";
      document2.title = state.originalTitle ? `${label} \xB7 ${state.originalTitle}` : label;
      view.addEventListener("beforeunload", state.beforeUnload);
    }
    let ended = false;
    return () => {
      if (ended) return;
      ended = true;
      state.count = Math.max(0, state.count - 1);
      if (state.count !== 0) return;
      view.removeEventListener("beforeunload", state.beforeUnload);
      document2.title = state.originalTitle;
      activeStates.delete(document2);
    };
  }

  // src/preview-gesture.js
  function makePreviewGestureFriendly(image) {
    if (!image) return image;
    image.draggable = false;
    image.setAttribute("draggable", "false");
    image.style.setProperty("-webkit-user-drag", "none", "important");
    const anchor = image.closest?.("a[href]");
    if (anchor) {
      anchor.draggable = false;
      anchor.setAttribute("draggable", "false");
      anchor.style.setProperty("-webkit-user-drag", "none", "important");
    }
    return image;
  }

  // src/javfree.js
  var JAVFREE_ORIGIN = "https://javfree.me";
  var REQUEST_TIMEOUT2 = 3e4;
  var HDBLOG_SECTION_ID = "x1080x-ex-hdblog-javfree-preview";
  var JAVFREE_SETTINGS_PANEL_ID = "x1080x-ex-javfree-settings-panel";
  var JAVFREE_DOWNLOAD_BUTTON_ID = "x1080x-ex-javfree-preview-download";
  var JAVFREE_AGAGHHH_SEARCH_BUTTON_ID = "x1080x-ex-javfree-agaghhh-search";
  var JAVFREE_COPY_CODE_BUTTON_ID = "x1080x-ex-javfree-copy-code";
  var JAVFREE_PREVIEW_ATTR = "data-x1080x-javfree-preview-url";
  var PREVIEW_REFERER_ATTR = "data-x1080x-preview-referer";
  var AGAGHHH_JAVFREE_PREVIEW_FALLBACK_ENABLED_KEY = "x1080x-ex:agaghhh-javfree-preview-fallback-enabled";
  var HDBLOG_JAVFREE_PREVIEW_FALLBACK_ENABLED_KEY = "x1080x-ex:hdblog-javfree-preview-fallback-enabled";
  var HDBLOG_DELETED_JAVFREE_SEARCH_ENABLED_KEY = "x1080x-ex:hdblog-deleted-javfree-search-enabled";
  var JAVFREE_SEARCH_AUTO_REDIRECT_ENABLED_KEY = "x1080x-ex:javfree-search-auto-redirect-enabled";
  var JAVFREE_PREVIEW_DOWNLOAD_ENABLED_KEY = "x1080x-ex:javfree-preview-download-enabled";
  var JAVFREE_AGAGHHH_SEARCH_ENABLED_KEY = "x1080x-ex:javfree-agaghhh-search-enabled";
  var JAVFREE_COPY_CODE_ENABLED_KEY = "x1080x-ex:javfree-copy-code-enabled";
  var IMAGE_EXTENSION_PATTERN2 = /\.(?:jpe?g|png|webp|gif|avif)(?:[?#]|$)/i;
  var HDBLOG_BOUNDARY_PATTERN = /^(?:btfile|katfile|freedl|rapidgator|downloads?(?:\s+links?)?|links?|magnets?(?:\s+links?)?|torrents?(?:\s+links?)?|password|information|filed\s+under|tagged\s+with|leave\s+a\s+reply|comments?|下载(?:链接)?|下載(?:連結)?|磁力(?:链接|連結)?|种子|種子|解压密码|解壓密碼)\b/i;
  function normalizeText(value) {
    return String(value ?? "").replace(/\s+/g, " ").trim();
  }
  function absoluteHttpUrl(value, baseUrl) {
    if (!value || /^(?:data:|blob:|javascript:)/i.test(String(value))) return "";
    try {
      const url = new URL(String(value), baseUrl);
      return /^https?:$/.test(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  }
  function parseHtml(html, baseUrl, hostDocument = globalThis.document) {
    const Parser = hostDocument?.defaultView?.DOMParser || globalThis.DOMParser;
    if (typeof Parser !== "function") return null;
    const parsed = new Parser().parseFromString(String(html || ""), "text/html");
    const base = parsed.createElement("base");
    base.href = baseUrl;
    (parsed.head || parsed.documentElement).prepend(base);
    return parsed;
  }
  function requestText(url, request = globalThis.GM_xmlhttpRequest, referer = "") {
    return new Promise((resolve, reject) => {
      if (typeof request !== "function") {
        reject(new Error("\u5F53\u524D userscript \u7BA1\u7406\u5668\u4E0D\u652F\u6301 GM_xmlhttpRequest"));
        return;
      }
      request({
        method: "GET",
        url,
        responseType: "text",
        timeout: REQUEST_TIMEOUT2,
        headers: {
          Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
          ...referer ? { Referer: referer } : {}
        },
        onload(response) {
          if (response.status < 200 || response.status >= 400) {
            reject(new Error("\u8BF7\u6C42\u5931\u8D25\uFF08HTTP " + (response.status || 0) + "\uFF09"));
            return;
          }
          resolve({
            html: String(response.responseText ?? response.response ?? ""),
            finalUrl: response.finalUrl || response.responseURL || url
          });
        },
        onerror: () => reject(new Error("\u7F51\u7EDC\u8BF7\u6C42\u5931\u8D25")),
        ontimeout: () => reject(new Error("\u7F51\u7EDC\u8BF7\u6C42\u8D85\u65F6"))
      });
    });
  }
  function requestImageBlob(url, referer, request = globalThis.GM_xmlhttpRequest) {
    return new Promise((resolve, reject) => {
      if (typeof request !== "function") {
        reject(new Error("\u5F53\u524D userscript \u7BA1\u7406\u5668\u4E0D\u652F\u6301 GM_xmlhttpRequest"));
        return;
      }
      request({
        method: "GET",
        url,
        responseType: "blob",
        timeout: REQUEST_TIMEOUT2,
        headers: referer ? { Referer: referer } : void 0,
        onload(response) {
          if (response.status < 200 || response.status >= 300 || !response.response) {
            reject(new Error("\u56FE\u7247\u8BF7\u6C42\u5931\u8D25\uFF08HTTP " + (response.status || 0) + "\uFF09"));
            return;
          }
          resolve(response.response);
        },
        onerror: () => reject(new Error("\u56FE\u7247\u8BF7\u6C42\u5931\u8D25")),
        ontimeout: () => reject(new Error("\u56FE\u7247\u8BF7\u6C42\u8D85\u65F6"))
      });
    });
  }
  function readEnabled(key, fallback = true) {
    if (typeof GM_getValue !== "function") return fallback;
    return GM_getValue(key, fallback) !== false;
  }
  function isAgaghhhJavfreePreviewFallbackEnabled() {
    return readEnabled(AGAGHHH_JAVFREE_PREVIEW_FALLBACK_ENABLED_KEY, true);
  }
  function isHdblogJavfreePreviewFallbackEnabled() {
    return readEnabled(HDBLOG_JAVFREE_PREVIEW_FALLBACK_ENABLED_KEY, true);
  }
  function isHdblogDeletedJavfreeSearchEnabled() {
    return readEnabled(HDBLOG_DELETED_JAVFREE_SEARCH_ENABLED_KEY, true);
  }
  function isJavfreeSearchAutoRedirectEnabled() {
    return readEnabled(JAVFREE_SEARCH_AUTO_REDIRECT_ENABLED_KEY, true);
  }
  function isJavfreePreviewDownloadEnabled() {
    return readEnabled(JAVFREE_PREVIEW_DOWNLOAD_ENABLED_KEY, true);
  }
  function isJavfreeAgaghhhSearchEnabled() {
    return readEnabled(JAVFREE_AGAGHHH_SEARCH_ENABLED_KEY, true);
  }
  function isJavfreeCopyCodeEnabled() {
    return readEnabled(JAVFREE_COPY_CODE_ENABLED_KEY, true);
  }
  function isJavfreeHost(locationObject = globalThis.location) {
    const hostname = String(locationObject?.hostname ?? "").toLowerCase().replace(/\.$/, "");
    return hostname === "javfree.me" || hostname.endsWith(".javfree.me");
  }
  function isHdblogHost2(locationObject = globalThis.location) {
    const hostname = String(locationObject?.hostname ?? "").toLowerCase().replace(/\.$/, "");
    return ["javclub.me", "hdblog.me"].some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
  }
  function extractJavfreeVideoCode(value) {
    const source = normalizeText(value).toUpperCase();
    if (!source) return "";
    const fc2 = source.match(/\bFC2[\s_-]*(PPV[\s_-]*)?(\d{5,9})\b/i);
    if (fc2) return "FC2" + (fc2[1] ? "-PPV" : "") + "-" + fc2[2];
    const alphanumericPrefix = source.match(
      /(?:^|[^A-Z0-9])([A-Z][A-Z0-9]{1,11})-(\d{2,8}[A-Z]?)(?:$|[^A-Z0-9])/i
    );
    if (alphanumericPrefix) return alphanumericPrefix[1] + "-" + alphanumericPrefix[2];
    const standard = source.match(
      /(?:^|[^A-Z0-9])([A-Z]{2,12})[\s_-]?(\d{2,8}[A-Z]?)(?:$|[^A-Z0-9])/i
    );
    return standard ? standard[1] + "-" + standard[2] : "";
  }
  function codeTokenMatches(value, code) {
    const target = String(code || "").trim().toUpperCase();
    if (!target) return false;
    const normalized = normalizeText(value).toUpperCase();
    const escaped = target.replace(/[.*+?^$\{\}()|[\]\\]/g, "\\$&");
    return new RegExp("(?:^|[^A-Z0-9])" + escaped + "(?:$|[^A-Z0-9])", "i").test(normalized);
  }
  function javfreeSearchUrl(code) {
    const normalized = String(code || "").trim().toUpperCase();
    return normalized ? JAVFREE_ORIGIN + "/search/" + encodeURIComponent(normalized) : "";
  }
  function isJavfreeArticleUrl(value, baseUrl = JAVFREE_ORIGIN) {
    const href = absoluteHttpUrl(value, baseUrl);
    if (!href) return false;
    try {
      const url = new URL(href);
      return url.origin === JAVFREE_ORIGIN && /^\/\d+\/[^/?#]+\/?$/i.test(url.pathname);
    } catch {
      return false;
    }
  }
  function collectJavfreeSearchResults(document2) {
    if (!document2) return [];
    let anchors = [...document2.querySelectorAll(
      "main#main article .entry-title a[href], main.site-main article .entry-title a[href]"
    )];
    if (!anchors.length) anchors = [...document2.querySelectorAll("article .entry-title a[href]")];
    const seen = /* @__PURE__ */ new Set();
    return anchors.map((anchor) => {
      const url = absoluteHttpUrl(anchor.getAttribute("href"), document2.baseURI || JAVFREE_ORIGIN);
      if (!isJavfreeArticleUrl(url) || seen.has(url)) return null;
      seen.add(url);
      return { title: normalizeText(anchor.textContent), url };
    }).filter(Boolean);
  }
  function chooseJavfreeSearchResult(candidates, code = "") {
    const unique = [...new Map(
      (candidates || []).filter(Boolean).map((candidate) => [candidate.url, candidate])
    ).values()];
    if (unique.length === 1) return unique[0];
    const normalizedCode = String(code || "").trim().toUpperCase();
    if (!normalizedCode) return null;
    const slug = normalizedCode.toLowerCase();
    const slugMatches = unique.filter((candidate) => {
      try {
        return new URL(candidate.url).pathname.split("/").filter(Boolean).at(-1)?.toLowerCase() === slug;
      } catch {
        return false;
      }
    });
    if (slugMatches.length === 1) return slugMatches[0];
    const titleMatches = unique.filter((candidate) => codeTokenMatches(candidate.title, normalizedCode));
    return titleMatches.length === 1 ? titleMatches[0] : null;
  }
  function imageUrlFromElement(document2, image) {
    const candidates = [
      image?.getAttribute("data-original"),
      image?.getAttribute("data-lazy-src"),
      image?.getAttribute("data-src"),
      image?.currentSrc,
      image?.getAttribute("src")
    ];
    for (const candidate of candidates) {
      const url = absoluteHttpUrl(candidate, document2.baseURI || JAVFREE_ORIGIN);
      if (url) return url;
    }
    return "";
  }
  function filenameOf(value) {
    try {
      return decodeURIComponent(new URL(value).pathname.split("/").pop() || "").toUpperCase();
    } catch {
      return "";
    }
  }
  function imageMatchesCode(url, code) {
    const compactCode = String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    const compactFilename = filenameOf(url).replace(/[^A-Z0-9]/g, "");
    return compactCode && compactFilename.includes(compactCode);
  }
  function collectJavfreeArticleImages(document2, code = "") {
    const content = document2?.querySelector(
      "main#main article .entry-content, main.site-main article .entry-content, article .entry-content, .entry-content"
    );
    if (!content) return { coverUrl: "", previewUrl: "", imageUrls: [] };
    const all = [...content.querySelectorAll("img")].map((image) => imageUrlFromElement(document2, image)).filter(Boolean);
    const matching = code ? all.filter((url) => imageMatchesCode(url, code)) : [];
    const imageUrls = matching.length >= 2 ? matching : all;
    if (!imageUrls.length) return { coverUrl: "", previewUrl: "", imageUrls: [] };
    const coverUrl = imageUrls[0] || "";
    const preferred = imageUrls.find((url, index) => index > 0 && /(?:^|[-_])(?:1080p|2160p|4k(?:\d{2,3}fps)?|preview|sample)(?:[-_.]|$)/i.test(filenameOf(url)));
    return {
      coverUrl,
      previewUrl: preferred || imageUrls[1] || "",
      imageUrls
    };
  }
  function javfreeCodeFromDocument(document2, locationObject = document2?.location) {
    const title = document2?.querySelector(
      "main#main article h1.entry-title, article h1.entry-title, h1.entry-title"
    )?.textContent || document2?.title || "";
    const fromTitle = extractJavfreeVideoCode(title);
    if (fromTitle) return fromTitle;
    try {
      const slug = new URL(locationObject?.href || document2?.baseURI || JAVFREE_ORIGIN).pathname.split("/").filter(Boolean).at(-1) || "";
      return extractJavfreeVideoCode(slug);
    } catch {
      return "";
    }
  }
  function buildJavfreeAgaghhhSearchUrl(code) {
    const normalized = String(code || "").trim().toUpperCase();
    if (!normalized) return "";
    const fc2 = normalized.match(/^FC2[-_ ]*(?:PPV[-_ ]*)?(\d{5,9})$/i);
    return `${getAgaghhhOrigin()}/search?q=${encodeURIComponent(fc2 ? fc2[1] : normalized)}`;
  }
  function openJavfreeAgaghhhSearch(document2, code) {
    const url = buildJavfreeAgaghhhSearchUrl(code);
    if (!url) return false;
    if (typeof GM_openInTab === "function") {
      try {
        GM_openInTab(url, { active: true, insert: true, setParent: true });
        return true;
      } catch (error) {
        console.warn("[x1080x-ex] JavFree agaghhh search GM_openInTab failed", {
          url,
          error: error?.message || String(error)
        });
      }
    }
    return Boolean(document2.defaultView?.open?.(url, "_blank"));
  }
  function styleJavfreeActionButton(button) {
    Object.assign(button.style, {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      verticalAlign: "middle",
      margin: "0 0 4px 8px",
      padding: "5px 8px",
      minWidth: "34px",
      border: "1px solid #2878c8",
      borderRadius: "5px",
      color: "#fff",
      background: "#398bd4",
      cursor: "pointer",
      fontSize: "13px",
      fontWeight: "600",
      lineHeight: "20px"
    });
    button.addEventListener("mouseenter", () => {
      if (!button.disabled) button.style.background = "#246eaf";
    });
    button.addEventListener("mouseleave", () => {
      if (!button.disabled) button.style.background = "#398bd4";
    });
  }
  function installJavfreeAgaghhhSearchButton(document2, locationObject) {
    if (!isJavfreeAgaghhhSearchEnabled() || document2.getElementById(JAVFREE_AGAGHHH_SEARCH_BUTTON_ID)) {
      return null;
    }
    let url;
    try {
      url = new URL(locationObject?.href || document2.baseURI);
    } catch {
      return null;
    }
    if (!/^\/\d+\/[^/?#]+\/?$/i.test(url.pathname)) return null;
    const title = document2.querySelector(
      "main#main article h1.entry-title, article h1.entry-title, h1.entry-title"
    );
    const code = javfreeCodeFromDocument(document2, locationObject);
    if (!title || !code) return null;
    const button = document2.createElement("button");
    button.id = JAVFREE_AGAGHHH_SEARCH_BUTTON_ID;
    button.type = "button";
    button.textContent = "\u{1F50D}";
    button.title = "\u6309\u5F53\u524D\u756A\u53F7\u5728 x1080x \u641C\u7D22";
    button.setAttribute("aria-label", "\u5728 x1080x \u641C\u7D22\u5F53\u524D\u756A\u53F7");
    styleJavfreeActionButton(button);
    button.addEventListener("click", () => {
      openJavfreeAgaghhhSearch(document2, javfreeCodeFromDocument(document2, locationObject));
    });
    title.append(button);
    return button;
  }
  function installJavfreeCopyCodeButton(document2, locationObject) {
    if (!isJavfreeCopyCodeEnabled() || document2.getElementById(JAVFREE_COPY_CODE_BUTTON_ID)) {
      return null;
    }
    let url;
    try {
      url = new URL(locationObject?.href || document2.baseURI);
    } catch {
      return null;
    }
    if (!/^\/\d+\/[^/?#]+\/?$/i.test(url.pathname)) return null;
    const title = document2.querySelector(
      "main#main article h1.entry-title, article h1.entry-title, h1.entry-title"
    );
    const code = javfreeCodeFromDocument(document2, locationObject);
    if (!title || !code) return null;
    const button = document2.createElement("button");
    button.id = JAVFREE_COPY_CODE_BUTTON_ID;
    button.type = "button";
    button.textContent = "\u{1F4CB}";
    button.title = "\u590D\u5236\u5F53\u524D\u756A\u53F7\u5230\u526A\u5207\u677F";
    button.setAttribute("aria-label", "\u590D\u5236\u5F53\u524D\u756A\u53F7\u5230\u526A\u5207\u677F");
    styleJavfreeActionButton(button);
    button.addEventListener("click", () => {
      void copyCodeWithButtonFeedback(
        button,
        document2,
        javfreeCodeFromDocument(document2, locationObject)
      );
    });
    title.append(button);
    return button;
  }
  async function fetchJavfreePreviewForCode(code, request = globalThis.GM_xmlhttpRequest, hostDocument = globalThis.document) {
    const normalizedCode = String(code || "").trim().toUpperCase();
    const empty = {
      code: normalizedCode,
      sourceName: "JavFree",
      sourceUrl: "",
      articleUrl: "",
      referer: "",
      imageUrls: []
    };
    if (!normalizedCode) return empty;
    const searchUrl = javfreeSearchUrl(normalizedCode);
    const search = await requestText(searchUrl, request, JAVFREE_ORIGIN + "/");
    let articleUrl = "";
    let articleHtml = "";
    let articleFinalUrl = "";
    if (isJavfreeArticleUrl(search.finalUrl, JAVFREE_ORIGIN)) {
      articleUrl = search.finalUrl;
      articleHtml = search.html;
      articleFinalUrl = search.finalUrl;
    } else {
      const searchDocument = parseHtml(search.html, search.finalUrl || searchUrl, hostDocument);
      const selected = chooseJavfreeSearchResult(
        collectJavfreeSearchResults(searchDocument),
        normalizedCode
      );
      if (!selected) return { ...empty, sourceUrl: searchUrl };
      articleUrl = selected.url;
      const article = await requestText(articleUrl, request, searchUrl);
      articleHtml = article.html;
      articleFinalUrl = article.finalUrl || articleUrl;
    }
    const articleDocument = parseHtml(articleHtml, articleFinalUrl || articleUrl, hostDocument);
    const images = collectJavfreeArticleImages(articleDocument, normalizedCode);
    return {
      code: normalizedCode,
      sourceName: "JavFree",
      sourceUrl: articleUrl,
      articleUrl,
      referer: articleUrl,
      coverUrl: images.coverUrl,
      imageUrls: images.previewUrl ? [images.previewUrl] : []
    };
  }
  function javfreeUniqueSearchTarget(document2, locationObject = document2?.location) {
    if (!document2 || !isJavfreeHost(locationObject)) return "";
    let url;
    try {
      url = new URL(locationObject?.href || document2.baseURI);
    } catch {
      return "";
    }
    if (!/^\/search(?:\/|$)/i.test(url.pathname)) return "";
    const results = collectJavfreeSearchResults(document2);
    return results.length === 1 ? results[0].url : "";
  }
  function extensionFromBlob(blob, url) {
    const type = String(blob?.type || "").toLowerCase();
    if (type.includes("jpeg")) return "jpg";
    if (type.includes("png")) return "png";
    if (type.includes("webp")) return "webp";
    if (type.includes("gif")) return "gif";
    if (type.includes("avif")) return "avif";
    try {
      const match = new URL(url).pathname.match(/\.((?:jpe?g|png|webp|gif|avif))$/i);
      return match?.[1]?.toLowerCase().replace("jpeg", "jpg") || "jpg";
    } catch {
      return "jpg";
    }
  }
  function saveBlob(document2, blob, filename) {
    return saveDownloadBlob(blob, filename, document2, { browserDownload: true });
  }
  async function downloadJavfreePreview(button, document2, locationObject, request) {
    const code = javfreeCodeFromDocument(document2, locationObject);
    const previewUrl = collectJavfreeArticleImages(document2, code).previewUrl;
    if (!code || !previewUrl) return;
    button.disabled = true;
    button.dataset.downloadState = "progress";
    button.style.background = "#398bd4";
    button.textContent = "\u4E0B\u8F7D\u4E2D\u2026";
    try {
      const blob = await requestImageBlob(previewUrl, locationObject?.href || document2.baseURI, request);
      await saveBlob(document2, blob, code + "." + extensionFromBlob(blob, previewUrl));
      button.textContent = "\u2713";
      button.title = "\u5DF2\u53D1\u8D77 Preview \u4E0B\u8F7D\uFF1B\u8BF7\u67E5\u770B\u6D4F\u89C8\u5668\u4E0B\u8F7D\u5217\u8868\uFF08\u5237\u65B0\u9875\u9762\u540E\u6062\u590D\u521D\u59CB\u72B6\u6001\uFF09";
      button.dataset.downloadState = "done";
      button.style.background = "#257b61";
    } catch (error) {
      button.textContent = "\u5931\u8D25";
      button.dataset.downloadState = "error";
      button.title = error?.message || "Preview \u4E0B\u8F7D\u5931\u8D25";
      document2.defaultView?.setTimeout(() => {
        renderDownloadIcon(button);
        button.dataset.downloadState = "idle";
        button.title = "\u4E0B\u8F7D JavFree Preview\uFF0C\u5E76\u6309\u756A\u53F7\u547D\u540D";
        button.style.background = "#398bd4";
      }, 2500);
    } finally {
      button.disabled = false;
    }
  }
  function installJavfreePreviewDownloadButton(document2, locationObject, request) {
    if (!isJavfreePreviewDownloadEnabled() || document2.getElementById(JAVFREE_DOWNLOAD_BUTTON_ID)) {
      return null;
    }
    let url;
    try {
      url = new URL(locationObject?.href || document2.baseURI);
    } catch {
      return null;
    }
    if (!/^\/\d+\/[^/?#]+\/?$/i.test(url.pathname)) return null;
    const title = document2.querySelector("main#main article h1.entry-title, article h1.entry-title, h1.entry-title");
    const code = javfreeCodeFromDocument(document2, locationObject);
    const previewUrl = collectJavfreeArticleImages(document2, code).previewUrl;
    if (!title || !code || !previewUrl) return null;
    const button = document2.createElement("button");
    button.id = JAVFREE_DOWNLOAD_BUTTON_ID;
    button.type = "button";
    renderDownloadIcon(button);
    button.title = "\u4E0B\u8F7D JavFree Preview\uFF0C\u5E76\u6309\u756A\u53F7\u547D\u540D";
    Object.assign(button.style, {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      verticalAlign: "middle",
      margin: "0 0 4px 8px",
      padding: "5px 8px",
      minWidth: "34px",
      border: "1px solid #2878c8",
      borderRadius: "5px",
      color: "#fff",
      background: "#398bd4",
      cursor: "pointer",
      fontSize: "13px",
      fontWeight: "600",
      lineHeight: "20px"
    });
    button.addEventListener("click", () => void downloadJavfreePreview(
      button,
      document2,
      locationObject,
      request
    ));
    title.append(button);
    return button;
  }
  function closeJavfreeSettingsPanel(document2) {
    document2?.getElementById(JAVFREE_SETTINGS_PANEL_ID)?.remove();
  }
  function openJavfreeSettingsPanel(document2 = globalThis.document, { embedded = false, onSaved } = {}) {
    if (!document2?.body) return null;
    closeJavfreeSettingsPanel(document2);
    const overlay = document2.createElement("div");
    overlay.id = JAVFREE_SETTINGS_PANEL_ID;
    Object.assign(overlay.style, {
      position: "fixed",
      inset: "0",
      zIndex: "2147483646",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "20px",
      background: "rgba(0,0,0,.42)",
      boxSizing: "border-box"
    });
    const form = document2.createElement("form");
    Object.assign(form.style, {
      width: "min(480px, 100%)",
      padding: "22px",
      borderRadius: "10px",
      background: "#fff",
      color: "#222",
      boxShadow: "0 18px 60px rgba(0,0,0,.28)",
      boxSizing: "border-box",
      font: '14px/1.5 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    });
    form.innerHTML = `
    <h2 style="margin:0 0 18px;font-size:20px">JavFree \u8BBE\u7F6E</h2>
    <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:13px">
      <input data-setting="search-auto-redirect" type="checkbox" style="margin-top:3px">
      <span><strong>\u641C\u7D22\u5355\u7ED3\u679C\u81EA\u52A8\u8DF3\u8F6C</strong><small style="display:block;margin-top:2px;color:#666">\u641C\u7D22\u9875\u53EA\u6709 1 \u4E2A\u552F\u4E00\u6587\u7AE0\u7ED3\u679C\u65F6\u81EA\u52A8\u8FDB\u5165\u8BE6\u60C5\u9875\u3002</small></span>
    </label>
    <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:13px">
      <input data-setting="agaghhh-search" type="checkbox" style="margin-top:3px">
      <span><strong>x1080x \u641C\u7D22\u6309\u94AE\uFF08\u{1F50D}\uFF09</strong><small style="display:block;margin-top:2px;color:#666">\u8BE6\u60C5\u9875\u8BC6\u522B\u5F53\u524D\u756A\u53F7\uFF0C\u5E76\u5728 x1080x \u7AD9\u70B9\u641C\u7D22\u3002</small></span>
    </label>
    <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:13px">
      <input data-setting="copy-code" type="checkbox" style="margin-top:3px">
      <span><strong>\u590D\u5236\u756A\u53F7\u6309\u94AE\uFF08\u{1F4CB}\uFF09</strong><small style="display:block;margin-top:2px;color:#666">\u8BE6\u60C5\u9875\u6807\u9898\u65C1\u663E\u793A\u590D\u5236\u6309\u94AE\uFF0C\u884C\u4E3A\u4E0E JavClub \u4E00\u81F4\u3002</small></span>
    </label>
    <label style="display:flex;align-items:flex-start;gap:9px">
      <input data-setting="preview-download" type="checkbox" style="margin-top:3px">
      <span><strong>Preview \u4E0B\u8F7D\u6309\u94AE</strong><small style="display:block;margin-top:2px;color:#666">\u8BE6\u60C5\u9875\u6807\u9898\u65C1\u663E\u793A\u4E0B\u8F7D\u6309\u94AE\uFF0C\u53EA\u4E0B\u8F7D\u5C01\u9762\u540E\u7684 Preview\uFF0C\u5E76\u6309\u756A\u53F7\u547D\u540D\u3002</small></span>
    </label>
    <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:18px">
      <button type="button" data-action="cancel" style="padding:7px 14px">\u53D6\u6D88</button>
      <button type="submit" style="padding:7px 16px;font-weight:600">\u4FDD\u5B58</button>
    </div>`;
    organizeSettingsPanel(form, [
      {
        "key": "search",
        "title": "\u641C\u7D22\u529F\u80FD",
        "description": "\u81EA\u52A8\u8DF3\u8F6C\u4E0E\u8DE8\u7AD9\u641C\u7D22",
        "settings": [
          "search-auto-redirect",
          "agaghhh-search"
        ]
      },
      {
        "key": "buttons",
        "title": "\u6587\u7AE0\u64CD\u4F5C",
        "description": "\u5FEB\u901F\u590D\u5236\u756A\u53F7\u53CA\u4E0B\u8F7D\u9884\u89C8\u56FE",
        "settings": [
          "copy-code",
          "preview-download"
        ]
      }
    ]);
    const redirectInput = form.querySelector('[data-setting="search-auto-redirect"]');
    const agaghhhSearchInput = form.querySelector('[data-setting="agaghhh-search"]');
    const copyCodeInput = form.querySelector('[data-setting="copy-code"]');
    const downloadInput = form.querySelector('[data-setting="preview-download"]');
    redirectInput.checked = isJavfreeSearchAutoRedirectEnabled();
    agaghhhSearchInput.checked = isJavfreeAgaghhhSearchEnabled();
    copyCodeInput.checked = isJavfreeCopyCodeEnabled();
    downloadInput.checked = isJavfreePreviewDownloadEnabled();
    form.querySelector('[data-action="cancel"]')?.addEventListener(
      "click",
      () => closeJavfreeSettingsPanel(document2)
    );
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) closeJavfreeSettingsPanel(document2);
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (typeof GM_setValue === "function") {
        GM_setValue(JAVFREE_SEARCH_AUTO_REDIRECT_ENABLED_KEY, redirectInput.checked);
        GM_setValue(JAVFREE_AGAGHHH_SEARCH_ENABLED_KEY, agaghhhSearchInput.checked);
        GM_setValue(JAVFREE_COPY_CODE_ENABLED_KEY, copyCodeInput.checked);
        GM_setValue(JAVFREE_PREVIEW_DOWNLOAD_ENABLED_KEY, downloadInput.checked);
      }
      closeJavfreeSettingsPanel(document2);
      if (typeof onSaved === "function") onSaved();
      else document2.defaultView?.location?.reload?.();
    });
    overlay.append(form);
    if (!embedded) document2.body.append(overlay);
    return overlay;
  }
  function installJavfreeEnhancement(document2 = globalThis.document, locationObject = globalThis.location, request = globalThis.GM_xmlhttpRequest) {
    if (!document2 || !isJavfreeHost(locationObject)) return null;
    if (isJavfreeSearchAutoRedirectEnabled()) {
      const target = javfreeUniqueSearchTarget(document2, locationObject);
      if (target && typeof locationObject?.replace === "function") {
        locationObject.replace(target);
        return { redirectTarget: target, button: null };
      }
    }
    const downloadButton = installJavfreePreviewDownloadButton(document2, locationObject, request);
    const copyButton = installJavfreeCopyCodeButton(document2, locationObject);
    const searchButton = installJavfreeAgaghhhSearchButton(document2, locationObject);
    return {
      redirectTarget: "",
      searchButton,
      copyButton,
      button: downloadButton
    };
  }
  function hdblogCodeFromLocation(document2, locationObject) {
    try {
      const slug = new URL(locationObject?.href || document2?.baseURI || "").pathname.split("/").filter(Boolean).at(-1) || "";
      const slugCode = extractJavfreeVideoCode(slug);
      if (slugCode && !/^ERROR-?404$/i.test(slugCode)) return slugCode;
    } catch {
    }
    const titleCode = extractJavfreeVideoCode(
      document2?.querySelector("h1.entry-title, #genesis-content h1, h1")?.textContent || ""
    );
    return /^ERROR-?404$/i.test(titleCode) ? "" : titleCode;
  }
  function isDeletedHdblogArticlePage(document2, locationObject = document2?.location) {
    if (!document2 || !isHdblogHost2(locationObject)) return false;
    let url;
    try {
      url = new URL(locationObject?.href || document2.baseURI);
    } catch {
      return false;
    }
    if (!/^\/\d+\.html$/i.test(url.pathname) && !/^\/\d+\/[^/?#]+\/?$/i.test(url.pathname)) return false;
    const bodyClass = String(document2.body?.className || "");
    const signalTexts = [
      document2.title,
      document2.querySelector("h1, .entry-title, .page-title")?.textContent
    ].map(normalizeText).filter(Boolean);
    const has404Signal = /(?:^|\s)(?:error404|error-404|not-found)(?:\s|$)/i.test(bodyClass) || signalTexts.some((text) => /(?:\berror[-\s]?404\b|page\s+not\s+found|not\s+found)/i.test(text) || /^404(?:$|\s|[|:–—])/i.test(text));
    if (has404Signal) return true;
    return !document2.querySelector(
      "main#genesis-content article.entry h1.entry-title, article.entry h1.entry-title"
    );
  }
  function openJavfreeSearchTab(document2, code) {
    const url = javfreeSearchUrl(code);
    if (!url) return false;
    const key = "x1080x-ex:hdblog-javfree-opened:" + (document2?.location?.pathname || code);
    try {
      if (document2.defaultView?.sessionStorage?.getItem(key) === "1") return false;
      document2.defaultView?.sessionStorage?.setItem(key, "1");
    } catch {
    }
    if (typeof GM_openInTab === "function") {
      try {
        GM_openInTab(url, { active: true, insert: true, setParent: true });
        return true;
      } catch (error) {
        console.warn("[x1080x-ex] GM_openInTab failed, fallback to window.open", {
          url,
          error: error?.message || String(error)
        });
      }
    }
    const opened = document2.defaultView?.open?.(url, "_blank");
    return Boolean(opened);
  }
  function textNodesUnder(root) {
    const view = root?.ownerDocument?.defaultView;
    const showText = view?.NodeFilter?.SHOW_TEXT ?? 4;
    const walker = root?.ownerDocument?.createTreeWalker?.(root, showText);
    if (!walker) return [];
    const nodes = [];
    let node = walker.nextNode();
    while (node) {
      const parent = node.parentElement;
      if (parent && !parent.closest("script, style, noscript, textarea")) nodes.push(node);
      node = walker.nextNode();
    }
    return nodes;
  }
  function isAfter(reference, node) {
    return Boolean(reference?.compareDocumentPosition(node) & 4);
  }
  function hdblogPreviewRange(document2) {
    const content = document2?.querySelector(
      "main#genesis-content article.entry .entry-content, article.entry .entry-content, .entry-content"
    );
    if (!content) return null;
    const nodes = textNodesUnder(content);
    const marker = nodes.find((node) => /^preview\s*[:：]?$/i.test(normalizeText(node.nodeValue)));
    if (!marker) return null;
    const textBoundary = nodes.find((node) => isAfter(marker, node) && (HDBLOG_BOUNDARY_PATTERN.test(normalizeText(node.nodeValue)) || /^(?:関連作品|関連記事|関連動画)\s*[:：]?$/i.test(normalizeText(node.nodeValue)))) || null;
    const relatedBoundary = [...content.querySelectorAll(".yarpp, .yarpp-related, .related-posts")].find((node) => isAfter(marker, node)) || null;
    const boundary = relatedBoundary && (!textBoundary || isAfter(relatedBoundary, textBoundary)) ? relatedBoundary : textBoundary;
    return { content, marker, boundary };
  }
  function inHdblogPreviewRange(range, node) {
    if (!range || !isAfter(range.marker, node)) return false;
    if (node.closest?.(".yarpp, .yarpp-related, .related-posts")) return false;
    return !range.boundary || !isAfter(range.boundary, node);
  }
  async function hasUsableHdblogPreview(document2, request) {
    const range = hdblogPreviewRange(document2);
    if (!range) return false;
    if ([...range.content.querySelectorAll(
      'img[data-x1080x-preview-large="1"], img[data-x1080x-preview-expanded="1"]'
    )].some((image) => inHdblogPreviewRange(range, image))) {
      return true;
    }
    const anchors = [...range.content.querySelectorAll("a[href]")].filter((anchor) => inHdblogPreviewRange(range, anchor));
    for (const anchor of anchors) {
      const href = absoluteHttpUrl(anchor.getAttribute("href"), document2.baseURI);
      if (!href) continue;
      if (isPixhostShowUrl(href, document2.baseURI)) {
        const thumb = imageUrlFromElement(document2, anchor.querySelector("img"));
        const { timeoutMs, retryCount } = getJavclubPreviewLoadingSettings();
        try {
          if (await resolvePixhostShowUrl(document2, href, thumb, request, timeoutMs, retryCount)) return true;
        } catch {
        }
        continue;
      }
      if (IMAGE_EXTENSION_PATTERN2.test(href)) return true;
    }
    return [...range.content.querySelectorAll("img")].filter((image) => inHdblogPreviewRange(range, image)).some((image) => {
      const anchor = image.closest("a[href]");
      if (anchor && isPixhostShowUrl(anchor.getAttribute("href"), document2.baseURI)) return false;
      return Boolean(imageUrlFromElement(document2, image));
    });
  }
  function renderHdblogJavfreePreview(document2, result) {
    if (!document2 || !result?.imageUrls?.length || document2.getElementById(HDBLOG_SECTION_ID)) {
      return null;
    }
    const content = document2.querySelector(
      "main#genesis-content article.entry .entry-content, article.entry .entry-content, .entry-content"
    );
    if (!content) return null;
    const url = absoluteHttpUrl(result.imageUrls[0], result.articleUrl || JAVFREE_ORIGIN);
    if (!url) return null;
    const section = document2.createElement("section");
    section.id = HDBLOG_SECTION_ID;
    section.style.cssText = "clear:both;margin:24px 0 8px;padding:16px 0 0;border-top:1px solid #ddd";
    const heading = document2.createElement("div");
    heading.style.cssText = "margin:0 0 12px;font-size:15px;font-weight:700;color:#444";
    const source = document2.createElement("a");
    source.href = result.articleUrl || result.sourceUrl || JAVFREE_ORIGIN;
    source.target = "_blank";
    source.rel = "noopener noreferrer";
    source.textContent = "JavFree Preview \xB7 " + (result.code || "");
    source.style.cssText = "color:inherit;text-decoration:none";
    heading.append(source);
    const anchor = document2.createElement("a");
    anchor.href = url;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    anchor.style.cssText = "display:block;clear:both;margin:14px 0;text-align:center";
    const image = document2.createElement("img");
    image.src = url;
    image.alt = ((result.code || "") + " Preview").trim();
    image.loading = "eager";
    image.decoding = "async";
    image.setAttribute(JAVFREE_PREVIEW_ATTR, url);
    image.setAttribute(
      PREVIEW_REFERER_ATTR,
      result.referer || result.articleUrl || JAVFREE_ORIGIN
    );
    image.style.cssText = "display:block;width:auto;height:auto;max-width:100%;margin:0 auto;object-fit:contain";
    anchor.append(image);
    makePreviewGestureFriendly(image);
    section.append(heading, anchor);
    content.append(section);
    return section;
  }
  async function installHdblogJavfreeFallback(document2 = globalThis.document, locationObject = globalThis.location, request = globalThis.GM_xmlhttpRequest) {
    if (!document2 || !isHdblogHost2(locationObject)) return null;
    const code = hdblogCodeFromLocation(document2, locationObject);
    if (!code) return null;
    if (isDeletedHdblogArticlePage(document2, locationObject)) {
      if (isHdblogDeletedJavfreeSearchEnabled()) openJavfreeSearchTab(document2, code);
      return null;
    }
    if (!isHdblogJavfreePreviewFallbackEnabled()) return null;
    if (!document2.querySelector(
      "main#genesis-content article.entry .entry-content, article.entry .entry-content"
    )) {
      return null;
    }
    try {
      if (await hasUsableHdblogPreview(document2, request)) return null;
      return renderHdblogJavfreePreview(
        document2,
        await fetchJavfreePreviewForCode(code, request, document2)
      );
    } catch (error) {
      console.warn("[x1080x-ex] JavFree preview fallback failed on JavClub", {
        code,
        error: error?.message || String(error)
      });
      return null;
    }
  }

  // src/hdblog-article.js
  var HDBLOG_ARTICLE_WIDTH_KEY = "x1080x-ex:hdblog-article-width";
  var HDBLOG_ARTICLE_LAYOUT_ENABLED_KEY = "x1080x-ex:hdblog-article-layout-enabled";
  var HDBLOG_SHOW_DOWNLOAD_AREA_KEY = "x1080x-ex:hdblog-show-download-area";
  var HDBLOG_SHOW_IMAGE_DOWNLOAD_BUTTON_KEY = "x1080x-ex:hdblog-show-image-download-button";
  var HDBLOG_SHOW_CROSS_SEARCH_BUTTON_KEY = "x1080x-ex:hdblog-show-cross-search-button";
  var HDBLOG_SHOW_COPY_CODE_BUTTON_KEY = "x1080x-ex:hdblog-show-copy-code-button";
  var HDBLOG_EXPAND_PREVIEW_IMAGES_KEY = "x1080x-ex:hdblog-expand-preview-images";
  var HDBLOG_BLOCKED_KEYWORDS_KEY = "x1080x-ex:hdblog-blocked-keywords";
  var HDBLOG_SEARCH_FILTER_ENABLED_KEY2 = "x1080x-ex:hdblog-search-filter-enabled";
  var HDBLOG_BROWSE_FILTER_ENABLED_KEY2 = "x1080x-ex:hdblog-browse-filter-enabled";
  var HDBLOG_BATCH_OPEN_ENABLED_KEY = "x1080x-ex:hdblog-batch-open-enabled";
  var HDBLOG_BATCH_OPEN_INTERVAL_MIN_KEY = "x1080x-ex:hdblog-batch-open-interval-min-ms";
  var HDBLOG_BATCH_OPEN_INTERVAL_MAX_KEY = "x1080x-ex:hdblog-batch-open-interval-max-ms";
  var HDBLOG_BATCH_OPEN_HISTORY_ENABLED_KEY = "x1080x-ex:hdblog-batch-open-history-enabled";
  var HDBLOG_BATCH_OPEN_HISTORY_LIMIT_KEY = "x1080x-ex:hdblog-batch-open-history-limit";
  var HDBLOG_BATCH_OPEN_HISTORY_COLOR_KEY = "x1080x-ex:hdblog-batch-open-history-color";
  var HDBLOG_BATCH_OPEN_UNOPENED_ONLY_KEY = "x1080x-ex:hdblog-batch-open-unopened-only";
  var HDBLOG_BATCH_PROGRESS_LOCATOR_ENABLED_KEY = "x1080x-ex:hdblog-batch-progress-locator-enabled";
  var DEFAULT_HDBLOG_BATCH_OPEN_HISTORY_LIMIT = 5e3;
  var DEFAULT_HDBLOG_BATCH_OPEN_HISTORY_COLOR = "#bd10e0";
  var DEFAULT_HDBLOG_BATCH_OPEN_INTERVAL_MIN_MS = 800;
  var DEFAULT_HDBLOG_BATCH_OPEN_INTERVAL_MAX_MS = 1600;
  var DEFAULT_HDBLOG_ARTICLE_WIDTH = 1280;
  var DEFAULT_HDBLOG_BLOCKED_KEYWORDS = "\u30E2\u30B6\u30A4\u30AF\u7834\u58CA";
  var HDBLOG_SETTINGS_PANEL_ID2 = "x1080x-ex-hdblog-settings-panel";
  var DOWNLOAD_HIDDEN_ATTR = "data-x1080x-hdblog-download-hidden";
  var DOWNLOAD_WRAPPER_ATTR = "data-x1080x-hdblog-download-wrapper";
  var DOWNLOAD_SECTION_LABEL_PATTERN = /^(?:bt(?:a)?file|katfile|freedl|rapidgator)\s*[:：]?$/i;
  var PREVIEW_LABEL_PATTERN = /^preview\s*[:：]?$/i;
  var MIN_HDBLOG_ARTICLE_WIDTH = 600;
  var MAX_HDBLOG_ARTICLE_WIDTH = 3e3;
  var LAYOUT_STYLE_ID = "x1080x-ex-hdblog-article-layout";
  var DOWNLOAD_BUTTON_ID = "x1080x-ex-hdblog-image-download";
  var SEARCH_BUTTON_ID = "x1080x-ex-hdblog-agaghhh-search";
  var COPY_BUTTON_ID = "x1080x-ex-hdblog-copy-code";
  var ARTICLE_BODY_CLASS = "x1080x-hdblog-single";
  var REQUEST_TIMEOUT3 = 6e4;
  var PREVIEW_BOUNDARY_PATTERN = /^(?:btfile|katfile|freedl|rapidgator|downloads?(?:\s+links?)?|links?|magnets?(?:\s+links?)?|torrents?(?:\s+links?)?|password|information|filed\s+under|tagged\s+with|leave\s+a\s+reply|comments?)\b/i;
  var PIXHOST_IMAGE_HOST_PATTERN = /^img\d+\.(?:pixhost\.(?:to|cc)|pixho\.st)$/i;
  function normalizeText2(value) {
    return String(value ?? "").replace(/\s+/g, " ").trim();
  }
  function isHdblogHost3(locationObject) {
    const hostname = String(locationObject?.hostname ?? "").toLowerCase().replace(/\.$/, "");
    return ["javclub.me", "hdblog.me"].some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
  }
  function normalizeHdblogArticleWidth(value, fallback = DEFAULT_HDBLOG_ARTICLE_WIDTH) {
    const text = String(value ?? "").trim();
    if (!text) return fallback;
    const parsed = Number.parseInt(text, 10);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.min(MAX_HDBLOG_ARTICLE_WIDTH, Math.max(MIN_HDBLOG_ARTICLE_WIDTH, parsed));
  }
  function articleElement(document2) {
    return document2?.querySelector(
      "main#genesis-content article.entry, main#genesis-content article, article.entry, article.post"
    ) || null;
  }
  function articleTitleElement(document2) {
    const article = articleElement(document2);
    return article?.querySelector(".entry-header .entry-title, h1.entry-title, header h1, h1") || document2?.querySelector("main#genesis-content h1.entry-title, h1.entry-title") || null;
  }
  function articleContentElement(document2) {
    const article = articleElement(document2);
    return article?.querySelector(".entry-content, .post-content, .post-entry, .entry-body") || document2?.querySelector("main#genesis-content .entry-content, .entry-content") || null;
  }
  function isHdblogArticlePage(document2, locationObject = document2?.location) {
    if (!document2 || !isHdblogHost3(locationObject)) return false;
    let url;
    try {
      url = new URL(locationObject?.href || document2.baseURI);
    } catch {
      return false;
    }
    if (url.searchParams.has("s")) return false;
    const title = articleTitleElement(document2);
    const content = articleContentElement(document2);
    if (!title || !content) return false;
    if (title.matches("a[href]") || title.querySelector("a[href]")) return false;
    const bodyClass = document2.body?.className || "";
    return /\bsingle(?:-post)?\b/i.test(bodyClass) || /^\/\d+\.html$/i.test(url.pathname) || /^\/\d+\/[^/?#]+\/?$/i.test(url.pathname) || Boolean(document2.querySelector("article.entry .entry-meta, article.post .entry-meta"));
  }
  function originalHdblogArticleWidth(document2, fallback) {
    const stored = Number(document2?.body?.dataset?.x1080xHdblogOriginalArticleWidth || 0);
    if (Number.isFinite(stored) && stored > 0) return stored;
    const candidates = [
      articleElement(document2),
      document2?.querySelector("main#genesis-content, #genesis-content.content")
    ].filter(Boolean);
    for (const element of candidates) {
      const measured = Number(element.getBoundingClientRect?.().width || 0);
      if (!Number.isFinite(measured) || measured <= 0) continue;
      const rounded = Math.round(measured * 100) / 100;
      if (document2.body?.dataset) {
        document2.body.dataset.x1080xHdblogOriginalArticleWidth = String(rounded);
      }
      return rounded;
    }
    return fallback;
  }
  function applyHdblogArticleLayout(document2, width = DEFAULT_HDBLOG_ARTICLE_WIDTH) {
    if (!document2?.head || !document2.body) return false;
    const safeWidth = normalizeHdblogArticleWidth(width);
    const originalWidth = originalHdblogArticleWidth(document2, safeWidth);
    document2.body.classList.add(ARTICLE_BODY_CLASS);
    let style = document2.getElementById(LAYOUT_STYLE_ID);
    if (!style) {
      style = document2.createElement("style");
      style.id = LAYOUT_STYLE_ID;
      document2.head.append(style);
    }
    style.textContent = `
body.${ARTICLE_BODY_CLASS} {
  --x1080x-hdblog-article-width: ${safeWidth}px;
  --x1080x-hdblog-original-article-width: ${originalWidth}px;
  --x1080x-hdblog-sidebar-width: 300px;
  --x1080x-hdblog-column-gap: 32px;
}
body.${ARTICLE_BODY_CLASS} article.entry > .entry-header,
body.${ARTICLE_BODY_CLASS} article.post > .entry-header {
  padding-bottom: 14px;
  margin-bottom: 18px;
  border-bottom: 1px solid rgba(0, 0, 0, .08);
}
body.${ARTICLE_BODY_CLASS} article.entry .entry-title,
body.${ARTICLE_BODY_CLASS} article.post .entry-title {
  line-height: 1.4;
}
body.${ARTICLE_BODY_CLASS} article.entry .entry-content,
body.${ARTICLE_BODY_CLASS} article.post .entry-content {
  line-height: 1.75;
}
body.${ARTICLE_BODY_CLASS} .site-header .wrap,
body.${ARTICLE_BODY_CLASS} .nav-primary .wrap,
body.${ARTICLE_BODY_CLASS} .site-inner,
body.${ARTICLE_BODY_CLASS} .content-sidebar-wrap {
  box-sizing: border-box !important;
  margin-left: auto !important;
  margin-right: auto !important;
}
body.${ARTICLE_BODY_CLASS} article.entry,
body.${ARTICLE_BODY_CLASS} article.post {
  width: 100% !important;
  max-width: none !important;
  box-sizing: border-box !important;
  margin-left: 0 !important;
  margin-right: 0 !important;
  box-shadow: none !important;
}
body.${ARTICLE_BODY_CLASS} article.entry > .entry-header,
body.${ARTICLE_BODY_CLASS} article.post > .entry-header,
body.${ARTICLE_BODY_CLASS} article.entry > .entry-content,
body.${ARTICLE_BODY_CLASS} article.post > .entry-content,
body.${ARTICLE_BODY_CLASS} article.entry > .entry-footer,
body.${ARTICLE_BODY_CLASS} article.post > .entry-footer,
body.${ARTICLE_BODY_CLASS} main#genesis-content > .entry-comments,
body.${ARTICLE_BODY_CLASS} main#genesis-content > .comment-respond,
body.${ARTICLE_BODY_CLASS} #genesis-content.content > .entry-comments,
body.${ARTICLE_BODY_CLASS} #genesis-content.content > .comment-respond {
  width: min(100%, var(--x1080x-hdblog-original-article-width)) !important;
  max-width: var(--x1080x-hdblog-original-article-width) !important;
  box-sizing: border-box !important;
  margin-left: auto !important;
  margin-right: auto !important;
}
body.${ARTICLE_BODY_CLASS} .nav-primary .genesis-nav-menu {
  display: flex !important;
  flex-wrap: wrap !important;
  width: 100% !important;
  max-width: none !important;
}
body.${ARTICLE_BODY_CLASS} main#genesis-content,
body.${ARTICLE_BODY_CLASS} #genesis-content.content {
  background: #fff !important;
  box-sizing: border-box !important;
}
@media (min-width: 1100px) {
  body.${ARTICLE_BODY_CLASS} .site-header .wrap,
  body.${ARTICLE_BODY_CLASS} .nav-primary .wrap,
  body.${ARTICLE_BODY_CLASS} .site-inner,
  body.${ARTICLE_BODY_CLASS} .content-sidebar-wrap {
    width: min(
      calc(var(--x1080x-hdblog-article-width) + var(--x1080x-hdblog-sidebar-width) + var(--x1080x-hdblog-column-gap)),
      calc(100vw - 40px)
    ) !important;
    max-width: none !important;
  }
  body.${ARTICLE_BODY_CLASS} .content-sidebar-wrap {
    display: grid !important;
    grid-template-columns: minmax(0, var(--x1080x-hdblog-article-width)) var(--x1080x-hdblog-sidebar-width) !important;
    column-gap: var(--x1080x-hdblog-column-gap) !important;
    justify-content: center !important;
    align-items: start !important;
    position: static !important;
    float: none !important;
  }
  body.${ARTICLE_BODY_CLASS} .content-sidebar-wrap::before,
  body.${ARTICLE_BODY_CLASS} .content-sidebar-wrap::after {
    content: none !important;
    display: none !important;
  }
  body.${ARTICLE_BODY_CLASS} main#genesis-content,
  body.${ARTICLE_BODY_CLASS} #genesis-content.content {
    grid-column: 1 !important;
    grid-row: 1 !important;
    width: 100% !important;
    max-width: var(--x1080x-hdblog-article-width) !important;
    min-width: 0 !important;
    justify-self: stretch !important;
    align-self: start !important;
    float: none !important;
    position: static !important;
    left: auto !important;
    right: auto !important;
    transform: none !important;
    margin: 0 !important;
  }
  body.${ARTICLE_BODY_CLASS} .sidebar-primary,
  body.${ARTICLE_BODY_CLASS} aside.sidebar-primary {
    grid-column: 2 !important;
    grid-row: 1 !important;
    width: 100% !important;
    max-width: var(--x1080x-hdblog-sidebar-width) !important;
    min-width: 0 !important;
    justify-self: stretch !important;
    align-self: start !important;
    float: none !important;
    position: static !important;
    left: auto !important;
    right: auto !important;
    transform: none !important;
    margin-left: 0 !important;
    margin-right: 0 !important;
  }
}
@media (max-width: 1099px) {
  body.${ARTICLE_BODY_CLASS} .site-header .wrap,
  body.${ARTICLE_BODY_CLASS} .nav-primary .wrap,
  body.${ARTICLE_BODY_CLASS} .site-inner,
  body.${ARTICLE_BODY_CLASS} .content-sidebar-wrap {
    width: calc(100vw - 24px) !important;
    max-width: none !important;
  }
  body.${ARTICLE_BODY_CLASS} .content-sidebar-wrap {
    display: block !important;
  }
  body.${ARTICLE_BODY_CLASS} main#genesis-content,
  body.${ARTICLE_BODY_CLASS} #genesis-content.content,
  body.${ARTICLE_BODY_CLASS} .sidebar-primary,
  body.${ARTICLE_BODY_CLASS} aside.sidebar-primary {
    grid-column: auto !important;
    grid-row: auto !important;
    width: 100% !important;
    max-width: none !important;
    float: none !important;
    position: static !important;
    left: auto !important;
    right: auto !important;
    transform: none !important;
    margin-left: 0 !important;
    margin-right: 0 !important;
  }
  body.${ARTICLE_BODY_CLASS} .sidebar-primary,
  body.${ARTICLE_BODY_CLASS} aside.sidebar-primary {
    margin-top: 28px !important;
  }
}
`;
    return true;
  }
  function clearHdblogArticleLayout(document2) {
    if (!document2) return false;
    document2.body?.classList.remove(ARTICLE_BODY_CLASS);
    if (document2.body?.dataset) delete document2.body.dataset.x1080xHdblogOriginalArticleWidth;
    document2.getElementById(LAYOUT_STYLE_ID)?.remove();
    return true;
  }
  function extractHdblogVideoCode(value) {
    const source = normalizeText2(value);
    if (!source) return "";
    const uncensored = source.match(/^([A-Z0-9][A-Z0-9.+-]{1,31})\s+(\d{6}[-_]\d{2,4})\b/i);
    if (uncensored) return `${uncensored[1]} ${uncensored[2]}`;
    const text = source.toUpperCase();
    const fc2 = text.match(/\bFC2[\s_-]*(PPV[\s_-]*)?(\d{5,9})\b/i);
    if (fc2) return `FC2${fc2[1] ? "-PPV" : ""}-${fc2[2]}`;
    const alphanumericPrefix = text.match(/\b([A-Z][A-Z0-9]{1,11})-(\d{2,8}[A-Z]?)\b/i);
    const standard = alphanumericPrefix || text.match(/\b([A-Z]{2,12})[\s_-]?(\d{2,8}[A-Z]?)\b/i);
    if (!standard) return "";
    const prefix = standard[1];
    if (["HTTP", "HTTPS", "IMG", "IMAGE", "JPG", "JPEG", "PNG", "WEBP", "ERROR"].includes(prefix)) return "";
    return `${prefix}-${standard[2]}`;
  }
  function extractHdblogArticleCode(document2) {
    try {
      const slug = new URL(document2?.location?.href || document2?.baseURI || "").pathname.split("/").filter(Boolean).at(-1) || "";
      const fromSlug = extractHdblogVideoCode(slug);
      if (fromSlug) return fromSlug;
    } catch {
    }
    const titleText = normalizeText2(articleTitleElement(document2)?.textContent || document2?.title);
    const fromTitle = extractHdblogVideoCode(titleText);
    if (fromTitle) return fromTitle;
    const content = articleContentElement(document2);
    if (!content) return "";
    const text = normalizeText2(content.textContent).slice(0, 5e3);
    const labelled = text.match(/(?:品番|品號|品号|番号|番號|code)\s*[:：]?\s*([A-Z0-9 _-]{4,30})/i);
    return extractHdblogVideoCode(labelled?.[1] || text);
  }
  function hdblogAgaghhhSearchKeyword(code) {
    const source = normalizeText2(code);
    const fc2 = source.match(/^FC2(?:[\s_-]*PPV)?[\s_-]*(\d{5,9})$/i);
    if (fc2) return fc2[1];
    const uncensored = source.match(/^[A-Z0-9][A-Z0-9.+-]{1,31}\s+(\d{6}[-_]\d{2,4})$/i);
    return uncensored?.[1] || source;
  }
  function buildAgaghhhSearchUrl(code) {
    const keyword = hdblogAgaghhhSearchKeyword(code);
    if (!keyword) return "";
    return `${getAgaghhhOrigin()}/search?q=${encodeURIComponent(keyword)}`;
  }
  function openSearchTab(document2, url) {
    if (!url) return;
    if (typeof GM_openInTab === "function") {
      GM_openInTab(url, { active: true, insert: true, setParent: true });
      return;
    }
    document2.defaultView?.open(url, "_blank", "noopener");
  }
  function absoluteHttpUrl2(document2, value) {
    if (!value || /^(?:data:|blob:|javascript:)/i.test(String(value))) return "";
    try {
      const url = new URL(String(value), document2.baseURI);
      return /^https?:$/.test(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  }
  function largestSrcsetUrl(document2, value) {
    const candidates = String(value ?? "").split(",").map((part) => part.trim()).filter(Boolean).map((part, order) => {
      const match = part.match(/^(.*?)\s+(\d+(?:\.\d+)?)(w|x)$/i);
      const rawUrl = match ? match[1] : part.split(/\s+/, 1)[0];
      const amount = match ? Number(match[2]) : order;
      const score = match?.[3]?.toLowerCase() === "x" ? amount * 1e5 : amount;
      const url = absoluteHttpUrl2(document2, rawUrl);
      return url ? { url, score } : null;
    }).filter(Boolean).sort((a, b) => b.score - a.score);
    return candidates[0]?.url || "";
  }
  function thumbnailUrl(document2, image) {
    if (!image) return "";
    const values = [
      image.getAttribute("data-orig-file"),
      image.getAttribute("data-original"),
      image.getAttribute("data-lazy-src"),
      image.getAttribute("data-src"),
      largestSrcsetUrl(document2, image.getAttribute("data-srcset")),
      largestSrcsetUrl(document2, image.getAttribute("data-lazy-srcset")),
      largestSrcsetUrl(document2, image.getAttribute("srcset")),
      image.currentSrc,
      image.getAttribute("src")
    ];
    for (const value of values) {
      const url = absoluteHttpUrl2(document2, value);
      if (url) return url;
    }
    return "";
  }
  function isPixhostImageUrl(value, baseUrl) {
    try {
      const url = new URL(value, baseUrl);
      return PIXHOST_IMAGE_HOST_PATTERN.test(url.hostname) && /^\/images\//i.test(url.pathname);
    } catch {
      return false;
    }
  }
  function displayedPixhostImageUrl(document2, image) {
    if (!image || image.dataset.x1080xPreviewLarge !== "1") return "";
    const anchorHref = absoluteHttpUrl2(document2, image.closest("a[href]")?.getAttribute("href"));
    const candidates = [image.currentSrc, image.getAttribute("src"), anchorHref];
    for (const value of candidates) {
      const url = absoluteHttpUrl2(document2, value);
      if (url && isPixhostImageUrl(url, document2.baseURI)) return url;
    }
    return "";
  }
  function textNodesUnder2(root) {
    const view = root.ownerDocument.defaultView;
    const showText = view?.NodeFilter?.SHOW_TEXT ?? 4;
    const walker = root.ownerDocument.createTreeWalker(root, showText);
    const nodes = [];
    let node = walker.nextNode();
    while (node) {
      const parent = node.parentElement;
      if (parent && !parent.closest("script, style, noscript, textarea")) nodes.push(node);
      node = walker.nextNode();
    }
    return nodes;
  }
  function lowestCommonAncestorWithin(first, second, limit) {
    if (!first || !second || !limit) return null;
    const ancestors = /* @__PURE__ */ new Set();
    let current = first.parentNode;
    while (current) {
      ancestors.add(current);
      if (current === limit) break;
      current = current.parentNode;
    }
    current = second.parentNode;
    while (current) {
      if (ancestors.has(current)) return current;
      if (current === limit) break;
      current = current.parentNode;
    }
    return null;
  }
  function directChildContaining(ancestor, node) {
    let current = node;
    while (current && current.parentNode !== ancestor) current = current.parentNode;
    return current?.parentNode === ancestor ? current : null;
  }
  function markDownloadAreaNode(document2, node) {
    if (!node) return false;
    if (node.nodeType === 1) {
      node.setAttribute(DOWNLOAD_HIDDEN_ATTR, "1");
      node.style.setProperty("display", "none", "important");
      return true;
    }
    if (node.nodeType === 3 && normalizeText2(node.nodeValue)) {
      const wrapper = document2.createElement("span");
      wrapper.setAttribute(DOWNLOAD_HIDDEN_ATTR, "1");
      wrapper.setAttribute(DOWNLOAD_WRAPPER_ATTR, "1");
      wrapper.style.setProperty("display", "none", "important");
      node.parentNode?.insertBefore(wrapper, node);
      wrapper.append(node);
      return true;
    }
    return false;
  }
  function clearHdblogDownloadAreaMarkers(document2) {
    if (!document2) return;
    [...document2.querySelectorAll(`[${DOWNLOAD_HIDDEN_ATTR}="1"]`)].forEach((element) => {
      if (element.getAttribute(DOWNLOAD_WRAPPER_ATTR) === "1") {
        element.replaceWith(...element.childNodes);
        return;
      }
      element.style.removeProperty("display");
      element.removeAttribute(DOWNLOAD_HIDDEN_ATTR);
    });
  }
  function applyHdblogDownloadAreaVisibility(document2, visible = true) {
    if (!document2) return 0;
    clearHdblogDownloadAreaMarkers(document2);
    if (visible) return 0;
    const content = articleContentElement(document2);
    if (!content) return 0;
    const nodes = textNodesUnder2(content);
    const start = nodes.find((node) => DOWNLOAD_SECTION_LABEL_PATTERN.test(normalizeText2(node.nodeValue)));
    if (!start) return 0;
    const preview = nodes.find((node) => isAfter2(start, node) && PREVIEW_LABEL_PATTERN.test(normalizeText2(node.nodeValue)));
    if (!preview) return 0;
    const common = lowestCommonAncestorWithin(start, preview, content);
    if (!common) return 0;
    const first = directChildContaining(common, start);
    const stop = directChildContaining(common, preview);
    if (!first || !stop || first === stop) return 0;
    let hidden = 0;
    let current = first;
    while (current && current !== stop) {
      const next = current.nextSibling;
      if (markDownloadAreaNode(document2, current)) hidden += 1;
      current = next;
    }
    return hidden;
  }
  function isAfter2(reference, node) {
    return Boolean(reference?.compareDocumentPosition(node) & 4);
  }
  function previewRange(content) {
    const nodes = textNodesUnder2(content);
    const marker = nodes.find((node) => /^preview\s*[:：]?$/i.test(normalizeText2(node.nodeValue)));
    if (!marker) return null;
    const boundary = nodes.find((node) => isAfter2(marker, node) && PREVIEW_BOUNDARY_PATTERN.test(normalizeText2(node.nodeValue))) || null;
    return { marker, boundary };
  }
  function inPreviewRange(range, node) {
    if (!range || !isAfter2(range.marker, node)) return false;
    const element = node.nodeType === 1 ? node : node.parentElement;
    if (element?.closest?.('.yarpp, .yarpp-related, .yarpp-custom-thumbnails, .related-posts, [class*="related-posts"]')) return false;
    const content = element?.closest?.(".entry-content");
    const related = content?.querySelector?.('.yarpp, .yarpp-related, .related-posts, [class*="related-posts"]');
    if (related && isAfter2(range.marker, related) && isAfter2(related, node)) return false;
    return !range.boundary || !isAfter2(range.boundary, node);
  }
  function collectHdblogPixhostPreviewImages(document2) {
    const content = articleContentElement(document2);
    if (!content) return [];
    const range = previewRange(content);
    const seen = /* @__PURE__ */ new Set();
    const candidates = [];
    if (range) {
      candidates.push(
        ...[...content.querySelectorAll("a[href]")].filter((anchor) => inPreviewRange(range, anchor)).map((anchor) => {
          const image = anchor.querySelector("img");
          if (!image) return null;
          const href = absoluteHttpUrl2(document2, anchor.getAttribute("href"));
          const pixhostShowUrl = isPixhostShowUrl(href, document2.baseURI) ? href : "";
          const directUrl = displayedPixhostImageUrl(document2, image);
          if (!pixhostShowUrl && !directUrl) return null;
          return {
            image,
            pixhostShowUrl,
            thumbUrl: thumbnailUrl(document2, image),
            directUrl,
            referer: document2.baseURI
          };
        }).filter(Boolean)
      );
    }
    candidates.push(
      ...[...content.querySelectorAll("img[" + JAVFREE_PREVIEW_ATTR + "]")].map((image) => {
        const directUrl = absoluteHttpUrl2(document2, image.getAttribute(JAVFREE_PREVIEW_ATTR));
        if (!directUrl) return null;
        return {
          image,
          pixhostShowUrl: "",
          thumbUrl: directUrl,
          directUrl,
          referer: image.getAttribute(PREVIEW_REFERER_ATTR) || "https://javfree.me/"
        };
      }).filter(Boolean)
    );
    return candidates.filter((candidate) => {
      const key = candidate.pixhostShowUrl || candidate.directUrl;
      return !seen.has(key) && seen.add(key);
    }).slice(0, 24);
  }
  function hdblogImageFilename(code, index, total, extension = "jpg") {
    const safeCode = normalizeText2(code).replace(/[<>:"/\\|?*]/g, "-");
    const safeExtension = String(extension || "jpg").replace(/^\./, "").toLowerCase();
    const suffix = total > 1 ? `-${index + 1}` : "";
    return `${safeCode}${suffix}.${safeExtension || "jpg"}`;
  }
  function extensionFromUrl(value) {
    try {
      const match = new URL(value).pathname.match(/\.((?:jpe?g|png|webp|gif|avif))$/i);
      return match?.[1]?.toLowerCase().replace("jpeg", "jpg") || "";
    } catch {
      return "";
    }
  }
  function extensionFromBlob2(blob, url) {
    const type = String(blob?.type || "").toLowerCase();
    if (type.includes("jpeg")) return "jpg";
    if (type.includes("png")) return "png";
    if (type.includes("webp")) return "webp";
    if (type.includes("gif")) return "gif";
    if (type.includes("avif")) return "avif";
    return extensionFromUrl(url) || "jpg";
  }
  function requestImageBlob2(url, referer, gmRequest2 = globalThis.GM_xmlhttpRequest) {
    return new Promise((resolve, reject) => {
      if (typeof gmRequest2 !== "function") {
        reject(new Error("\u5F53\u524D\u6CB9\u7334\u73AF\u5883\u4E0D\u652F\u6301 GM_xmlhttpRequest\u3002"));
        return;
      }
      gmRequest2({
        method: "GET",
        url,
        responseType: "blob",
        timeout: REQUEST_TIMEOUT3,
        headers: referer ? { Referer: referer } : void 0,
        onload: (response) => {
          if (response.status < 200 || response.status >= 300 || !response.response) {
            reject(new Error(`\u56FE\u7247\u8BF7\u6C42\u5931\u8D25\uFF08HTTP ${response.status || 0}\uFF09`));
            return;
          }
          resolve(response.response);
        },
        onerror: () => reject(new Error("\u56FE\u7247\u8BF7\u6C42\u5931\u8D25\u3002")),
        ontimeout: () => reject(new Error(`\u56FE\u7247\u8BF7\u6C42\u8D85\u65F6\uFF08${REQUEST_TIMEOUT3 / 1e3} \u79D2\uFF09\u3002`))
      });
    });
  }
  function saveBlob2(document2, blob, name) {
    return saveDownloadBlob(blob, name, document2, { browserDownload: true });
  }
  async function resolveCandidateUrl(document2, candidate, gmRequest2) {
    const displayed = displayedPixhostImageUrl(document2, candidate.image);
    if (displayed) return displayed;
    if (!candidate.pixhostShowUrl) return candidate.directUrl;
    return resolvePixhostShowUrl(
      document2,
      candidate.pixhostShowUrl,
      candidate.thumbUrl,
      gmRequest2
    );
  }
  async function downloadHdblogArticleImages(button, document2, locationObject, gmRequest2, initialCandidates = []) {
    const view = document2.defaultView;
    const resetButton = (delay = 3e3) => {
      view?.setTimeout(() => {
        renderDownloadIcon(button);
        button.dataset.downloadState = "idle";
        button.style.background = "#398bd4";
        button.title = "\u4E0B\u8F7D Pixhost Preview \u5927\u56FE\uFF0C\u5E76\u81EA\u52A8\u6309\u5F71\u7247\u756A\u53F7\u91CD\u547D\u540D";
      }, delay);
    };
    const showStatus = (text, detail = "") => {
      button.disabled = false;
      button.textContent = text;
      if (detail) button.title = detail;
      resetButton();
    };
    const code = extractHdblogArticleCode(document2);
    if (!code) {
      showStatus("\u672A\u8BC6\u522B\u756A\u53F7", "\u6CA1\u6709\u8BC6\u522B\u5230\u5F71\u7247\u756A\u53F7\uFF0C\u672A\u5F00\u59CB\u4E0B\u8F7D\u3002");
      return;
    }
    const liveCandidates = collectHdblogPixhostPreviewImages(document2);
    const candidateMap = /* @__PURE__ */ new Map();
    [...initialCandidates, ...liveCandidates].forEach((candidate) => {
      const key = candidate?.pixhostShowUrl || candidate?.directUrl || candidate?.thumbUrl;
      if (key && !candidateMap.has(key)) candidateMap.set(key, candidate);
    });
    const candidates = [...candidateMap.values()];
    if (!candidates.length) {
      showStatus("\u65E0 Preview", "Preview \u533A\u6CA1\u6709\u627E\u5230 Pixhost show \u56FE\u7247\u3002");
      return;
    }
    const { standard, fourK } = partitionPreviewCandidates(candidates);
    const phases = standard.length ? [
      { candidates: standard, label: "\u666E\u901A Preview", fallback: false },
      ...fourK.length ? [{ candidates: fourK, label: "4K Preview", fallback: true }] : []
    ] : [{ candidates: fourK, label: "4K Preview", fallback: false }];
    const endDownloadGuard = beginDownloadGuard(document2, {
      enabled: isDownloadGuardEnabled(HDBLOG_DOWNLOAD_GUARD_ENABLED_KEY)
    });
    button.disabled = true;
    button.dataset.downloadState = "progress";
    button.style.background = "#398bd4";
    const failures = [];
    let skipped = 0;
    let downloaded = 0;
    let usedFourKFallback = false;
    try {
      for (const [phaseIndex, phase] of phases.entries()) {
        const hasFallbackPhase = phaseIndex < phases.length - 1;
        button.textContent = phase.fallback ? "\u56DE\u9000\u89E3\u6790 4K Preview\u2026" : "\u89E3\u6790 Preview\u2026";
        const phaseFailures = [];
        let phaseSkipped = 0;
        const resolved = [];
        const seen = /* @__PURE__ */ new Set();
        for (const candidate of phase.candidates) {
          try {
            const url = await resolveCandidateUrl(document2, candidate, gmRequest2);
            if (!url) {
              if (candidate.pixhostShowUrl) phaseSkipped += 1;
              continue;
            }
            if (!seen.has(url)) {
              seen.add(url);
              resolved.push({ url, candidate });
            }
          } catch (error) {
            phaseFailures.push(error?.message || "Pixhost \u5927\u56FE\u5730\u5740\u89E3\u6790\u5931\u8D25");
          }
        }
        if (!resolved.length) {
          if (hasFallbackPhase) continue;
          skipped += phaseSkipped;
          failures.push(...phaseFailures);
          break;
        }
        let phaseDownloaded = 0;
        const downloadFailures = [];
        let downloadSkipped = 0;
        for (const [index, item] of resolved.entries()) {
          const { url, candidate } = item;
          button.textContent = phase.fallback ? `4K \u56DE\u9000\u4E0B\u8F7D ${index + 1}/${resolved.length}` : `\u4E0B\u8F7D ${index + 1}/${resolved.length}`;
          try {
            const blob = await requestImageBlob2(
              url,
              candidate?.referer || locationObject?.href,
              gmRequest2
            );
            const extension = extensionFromBlob2(blob, url);
            await saveBlob2(
              document2,
              blob,
              hdblogImageFilename(code, downloaded + phaseDownloaded, resolved.length, extension)
            );
            phaseDownloaded += 1;
          } catch (error) {
            const message = error?.message || "\u4E0B\u8F7D\u5931\u8D25";
            const unavailable = Boolean(candidate?.pixhostShowUrl) && /HTTP\s+(?:404|410)\b/i.test(message);
            if (unavailable) {
              downloadSkipped += 1;
              continue;
            }
            downloadFailures.push(`${index + 1}. ${message}`);
          }
        }
        if (phaseDownloaded > 0) {
          downloaded += phaseDownloaded;
          skipped += phaseSkipped + downloadSkipped;
          failures.push(...phaseFailures, ...downloadFailures);
          usedFourKFallback = phase.fallback;
          break;
        }
        if (hasFallbackPhase) continue;
        skipped += phaseSkipped + downloadSkipped;
        failures.push(...phaseFailures, ...downloadFailures);
        break;
      }
      if (!downloaded && isHdblogJavfreePreviewFallbackEnabled()) {
        try {
          button.textContent = "\u5C1D\u8BD5 JavFree Preview\u2026";
          const javfree = await fetchJavfreePreviewForCode(code, gmRequest2, document2);
          const javfreeUrl = javfree.imageUrls?.[0] || "";
          if (javfreeUrl) {
            const blob = await requestImageBlob2(
              javfreeUrl,
              javfree.referer || javfree.articleUrl || "https://javfree.me/",
              gmRequest2
            );
            const extension = extensionFromBlob2(blob, javfreeUrl);
            await saveBlob2(document2, blob, hdblogImageFilename(code, 0, 1, extension));
            downloaded = 1;
            failures.length = 0;
            skipped = 0;
          }
        } catch (error) {
          failures.push("JavFree\uFF1A" + (error?.message || "Preview \u4E0B\u8F7D\u5931\u8D25"));
        }
      }
      if (!downloaded && !failures.length) {
        if (skipped) {
          showStatus("\u5DF2\u8DF3\u8FC7\u5931\u6548 Preview", "Pixhost Preview \u5DF2\u5931\u6548\uFF0C\u672A\u4E0B\u8F7D\u5360\u4F4D\u56FE\u3002");
          return;
        }
        showStatus("\u65E0\u53EF\u4E0B\u8F7D Preview", "JavClub \u4E0E JavFree \u90FD\u6CA1\u6709\u53EF\u4E0B\u8F7D\u7684 Preview\u3002");
        return;
      }
    } catch (error) {
      failures.push(error?.message || "\u4E0B\u8F7D\u5931\u8D25");
    } finally {
      if (button.disabled) {
        button.disabled = false;
        button.textContent = failures.length ? `\u5B8C\u6210\uFF08\u5931\u8D25 ${failures.length}\uFF09` : skipped ? downloaded ? `\u2713 \u5B8C\u6210\uFF08\u8DF3\u8FC7 ${skipped}\uFF09` : "\u5DF2\u8DF3\u8FC7\u5931\u6548 Preview" : "\u2713 \u4E0B\u8F7D\u5B8C\u6210";
        if (failures.length) button.title = failures.join("\uFF1B");
        else if (usedFourKFallback) button.title = "\u666E\u901A Preview \u4E0D\u53EF\u7528\uFF0C\u5DF2\u81EA\u52A8\u56DE\u9000\u4E0B\u8F7D 4K Preview\u3002";
        else if (skipped) button.title = "Pixhost Preview \u5DF2\u5931\u6548\uFF0C\u672A\u4E0B\u8F7D\u5360\u4F4D\u56FE\u3002";
        if (downloaded > 0 && !failures.length) {
          button.dataset.downloadState = "done";
          button.style.background = "#257b61";
        } else {
          resetButton();
        }
      }
      endDownloadGuard();
    }
  }
  function articleActions(document2) {
    let actions = document2.getElementById("x1080x-ex-hdblog-actions");
    if (actions) return actions;
    const title = articleTitleElement(document2);
    const header = title?.closest(".entry-header, header") || title?.parentElement;
    if (!header) return null;
    const meta = header.querySelector(".entry-meta");
    const row = document2.createElement("div");
    row.style.cssText = "display:flex;align-items:center;flex-wrap:wrap;gap:8px;width:100%";
    if (meta) {
      meta.before(row);
      meta.style.margin = "0";
      row.append(meta);
    } else header.append(row);
    actions = document2.createElement("span");
    actions.id = "x1080x-ex-hdblog-actions";
    actions.style.cssText = "display:inline-flex;align-items:center;gap:8px;margin-left:auto;flex-wrap:wrap;justify-content:flex-end";
    row.append(actions);
    return actions;
  }
  function installDownloadButton(document2, locationObject, gmRequest2) {
    if (document2.getElementById(DOWNLOAD_BUTTON_ID)) return;
    const title = articleTitleElement(document2);
    if (!title) return;
    const initialCandidates = collectHdblogPixhostPreviewImages(document2);
    const button = document2.createElement("button");
    button.id = DOWNLOAD_BUTTON_ID;
    button.type = "button";
    renderDownloadIcon(button);
    button.title = "\u4E0B\u8F7D Pixhost Preview \u5927\u56FE\uFF0C\u5E76\u81EA\u52A8\u6309\u5F71\u7247\u756A\u53F7\u91CD\u547D\u540D";
    button.setAttribute("aria-label", "\u4E0B\u8F7D Pixhost Preview \u5927\u56FE");
    Object.assign(button.style, {
      display: "inline-flex",
      alignItems: "center",
      verticalAlign: "middle",
      margin: "0 0 4px 8px",
      padding: "5px 8px",
      minWidth: "34px",
      justifyContent: "center",
      border: "1px solid #2878c8",
      borderRadius: "5px",
      color: "#fff",
      background: "#398bd4",
      cursor: "pointer",
      fontSize: "13px",
      fontWeight: "600",
      lineHeight: "20px"
    });
    button.addEventListener("mouseenter", () => {
      if (!button.disabled && button.dataset.downloadState !== "done") button.style.background = "#246eaf";
    });
    button.addEventListener("mouseleave", () => {
      if (!button.disabled && button.dataset.downloadState !== "done") button.style.background = "#398bd4";
    });
    button.addEventListener("click", () => void downloadHdblogArticleImages(
      button,
      document2,
      locationObject,
      gmRequest2,
      initialCandidates
    ));
    button.style.margin = "0";
    articleActions(document2)?.append(button);
  }
  function installAgaghhhSearchButton(document2) {
    if (document2.getElementById(SEARCH_BUTTON_ID)) return;
    const title = articleTitleElement(document2);
    if (!title) return;
    const searchButton = document2.createElement("button");
    searchButton.id = SEARCH_BUTTON_ID;
    searchButton.type = "button";
    searchButton.textContent = "\u{1F50D}";
    searchButton.title = "\u6309\u5F53\u524D\u756A\u53F7\u5728 x1080x \u641C\u7D22";
    searchButton.setAttribute("aria-label", "\u5728 x1080x \u641C\u7D22\u5F53\u524D\u756A\u53F7");
    Object.assign(searchButton.style, {
      display: "inline-flex",
      alignItems: "center",
      verticalAlign: "middle",
      margin: "0 0 4px 8px",
      padding: "5px 8px",
      minWidth: "34px",
      justifyContent: "center",
      border: "1px solid #2878c8",
      borderRadius: "5px",
      color: "#fff",
      background: "#398bd4",
      cursor: "pointer",
      fontSize: "13px",
      fontWeight: "600",
      lineHeight: "20px"
    });
    searchButton.addEventListener("mouseenter", () => {
      searchButton.style.background = "#246eaf";
    });
    searchButton.addEventListener("mouseleave", () => {
      searchButton.style.background = "#398bd4";
    });
    searchButton.addEventListener("click", () => {
      const url = buildAgaghhhSearchUrl(extractHdblogArticleCode(document2));
      if (!url) {
        document2.defaultView?.alert("\u6CA1\u6709\u8BC6\u522B\u5230\u5F71\u7247\u756A\u53F7\u3002");
        return;
      }
      openSearchTab(document2, url);
    });
    searchButton.style.margin = "0";
    articleActions(document2)?.append(searchButton);
  }
  function installCopyCodeButton(document2) {
    if (document2.getElementById(COPY_BUTTON_ID)) return;
    const code = extractHdblogArticleCode(document2);
    if (!code) return;
    const title = articleTitleElement(document2);
    if (!title) return;
    const downloadButton = document2.getElementById(DOWNLOAD_BUTTON_ID);
    const searchButton = document2.getElementById(SEARCH_BUTTON_ID);
    const button = document2.createElement("button");
    button.id = COPY_BUTTON_ID;
    button.type = "button";
    button.textContent = "\u{1F4CB}";
    button.title = "\u590D\u5236\u5F53\u524D\u756A\u53F7\u5230\u526A\u5207\u677F";
    button.setAttribute("aria-label", "\u590D\u5236\u5F53\u524D\u756A\u53F7\u5230\u526A\u5207\u677F");
    Object.assign(button.style, {
      display: "inline-flex",
      alignItems: "center",
      verticalAlign: "middle",
      margin: "0 0 4px 8px",
      padding: "5px 8px",
      minWidth: "34px",
      justifyContent: "center",
      border: "1px solid #2878c8",
      borderRadius: "5px",
      color: "#fff",
      background: "#398bd4",
      cursor: "pointer",
      fontSize: "13px",
      fontWeight: "600",
      lineHeight: "20px"
    });
    button.addEventListener("mouseenter", () => {
      if (!button.disabled) button.style.background = "#246eaf";
    });
    button.addEventListener("mouseleave", () => {
      if (!button.disabled) button.style.background = "#398bd4";
    });
    button.addEventListener("click", () => {
      void copyCodeWithButtonFeedback(button, document2, extractHdblogArticleCode(document2));
    });
    button.style.margin = "0";
    if (downloadButton) downloadButton.insertAdjacentElement("afterend", button);
    else if (searchButton) searchButton.insertAdjacentElement("beforebegin", button);
    else articleActions(document2)?.append(button);
  }
  function rawStoredWidth() {
    if (typeof GM_getValue !== "function") return "";
    const value = GM_getValue(HDBLOG_ARTICLE_WIDTH_KEY, "");
    return value === null || value === void 0 ? "" : String(value).trim();
  }
  function readStoredWidth() {
    const stored = rawStoredWidth();
    return stored ? normalizeHdblogArticleWidth(stored, DEFAULT_HDBLOG_ARTICLE_WIDTH) : null;
  }
  function isHdblogArticleLayoutEnabled() {
    if (typeof GM_getValue !== "function") return Boolean(rawStoredWidth());
    const stored = GM_getValue(HDBLOG_ARTICLE_LAYOUT_ENABLED_KEY, null);
    if (stored === null || stored === void 0) return Boolean(rawStoredWidth());
    return stored !== false;
  }
  function readDownloadAreaVisible() {
    if (typeof GM_getValue !== "function") return true;
    return GM_getValue(HDBLOG_SHOW_DOWNLOAD_AREA_KEY, true) !== false;
  }
  function readImageDownloadButtonVisible() {
    if (typeof GM_getValue !== "function") return true;
    return GM_getValue(HDBLOG_SHOW_IMAGE_DOWNLOAD_BUTTON_KEY, true) !== false;
  }
  function isHdblogCrossSearchEnabled() {
    if (typeof GM_getValue !== "function") return true;
    return GM_getValue(HDBLOG_SHOW_CROSS_SEARCH_BUTTON_KEY, true) !== false;
  }
  function isHdblogCopyCodeEnabled() {
    if (typeof GM_getValue !== "function") return true;
    return GM_getValue(HDBLOG_SHOW_COPY_CODE_BUTTON_KEY, true) !== false;
  }
  function isHdblogSearchFilterEnabled() {
    if (typeof GM_getValue !== "function") return true;
    return GM_getValue(HDBLOG_SEARCH_FILTER_ENABLED_KEY2, true) !== false;
  }
  function isHdblogBrowseFilterEnabled2() {
    if (typeof GM_getValue !== "function") return false;
    return GM_getValue(HDBLOG_BROWSE_FILTER_ENABLED_KEY2, false) === true;
  }
  function isHdblogBatchOpenEnabled() {
    if (typeof GM_getValue !== "function") return true;
    return GM_getValue(HDBLOG_BATCH_OPEN_ENABLED_KEY, true) !== false;
  }
  function readBatchOpenIntervalMs(key, fallback) {
    if (typeof GM_getValue !== "function") return fallback;
    const numeric = Number(GM_getValue(key, fallback));
    return Number.isFinite(numeric) && numeric >= 100 && numeric <= 6e5 ? Math.round(numeric) : fallback;
  }
  function getHdblogBatchOpenInterval() {
    const delayMin = readBatchOpenIntervalMs(
      HDBLOG_BATCH_OPEN_INTERVAL_MIN_KEY,
      DEFAULT_HDBLOG_BATCH_OPEN_INTERVAL_MIN_MS
    );
    const delayMax = readBatchOpenIntervalMs(
      HDBLOG_BATCH_OPEN_INTERVAL_MAX_KEY,
      DEFAULT_HDBLOG_BATCH_OPEN_INTERVAL_MAX_MS
    );
    if (delayMax < delayMin) {
      return {
        delayMin: DEFAULT_HDBLOG_BATCH_OPEN_INTERVAL_MIN_MS,
        delayMax: DEFAULT_HDBLOG_BATCH_OPEN_INTERVAL_MAX_MS
      };
    }
    return { delayMin, delayMax };
  }
  function isHdblogBatchOpenHistoryEnabled() {
    if (typeof GM_getValue !== "function") return false;
    return GM_getValue(HDBLOG_BATCH_OPEN_HISTORY_ENABLED_KEY, false) === true;
  }
  function isHdblogBatchOpenUnopenedOnlyEnabled() {
    if (typeof GM_getValue !== "function") return false;
    return GM_getValue(HDBLOG_BATCH_OPEN_UNOPENED_ONLY_KEY, false) === true;
  }
  function isHdblogBatchProgressLocatorEnabled() {
    if (typeof GM_getValue !== "function") return true;
    return GM_getValue(HDBLOG_BATCH_PROGRESS_LOCATOR_ENABLED_KEY, true) !== false;
  }
  function getHdblogBatchOpenHistoryLimit() {
    if (typeof GM_getValue !== "function") return DEFAULT_HDBLOG_BATCH_OPEN_HISTORY_LIMIT;
    const numeric = Number(GM_getValue(
      HDBLOG_BATCH_OPEN_HISTORY_LIMIT_KEY,
      DEFAULT_HDBLOG_BATCH_OPEN_HISTORY_LIMIT
    ));
    return Number.isInteger(numeric) && numeric >= 1 && numeric <= 5e4 ? numeric : DEFAULT_HDBLOG_BATCH_OPEN_HISTORY_LIMIT;
  }
  function getHdblogBatchOpenHistoryColor() {
    if (typeof GM_getValue !== "function") return DEFAULT_HDBLOG_BATCH_OPEN_HISTORY_COLOR;
    const value = String(GM_getValue(
      HDBLOG_BATCH_OPEN_HISTORY_COLOR_KEY,
      DEFAULT_HDBLOG_BATCH_OPEN_HISTORY_COLOR
    ) || "").trim();
    return /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : DEFAULT_HDBLOG_BATCH_OPEN_HISTORY_COLOR;
  }
  function isHdblogPreviewExpansionEnabled() {
    if (typeof GM_getValue !== "function") return true;
    return GM_getValue(HDBLOG_EXPAND_PREVIEW_IMAGES_KEY, true) !== false;
  }
  function readBlockedKeywordsText() {
    if (typeof GM_getValue !== "function") return DEFAULT_HDBLOG_BLOCKED_KEYWORDS;
    const stored = GM_getValue(HDBLOG_BLOCKED_KEYWORDS_KEY, null);
    return stored === null || stored === void 0 ? DEFAULT_HDBLOG_BLOCKED_KEYWORDS : String(stored);
  }
  function normalizeBlockedKeywordsText(value) {
    const seen = /* @__PURE__ */ new Set();
    return String(value ?? "").split(/[\r\n,;，；]+/).map((entry) => entry.trim()).filter(Boolean).filter((entry) => {
      const key = entry.normalize("NFKC").toLocaleLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    }).join("\n");
  }
  function closeHdblogSettingsPanel(document2) {
    document2?.getElementById(HDBLOG_SETTINGS_PANEL_ID2)?.remove();
  }
  function openHdblogSettingsPanel(document2 = globalThis.document, { embedded = false, onSaved } = {}) {
    if (!document2?.body) return null;
    closeHdblogSettingsPanel(document2);
    const overlay = document2.createElement("div");
    overlay.id = HDBLOG_SETTINGS_PANEL_ID2;
    Object.assign(overlay.style, {
      position: "fixed",
      inset: "0",
      zIndex: "2147483646",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "20px",
      background: "rgba(0,0,0,.42)",
      boxSizing: "border-box"
    });
    const panel = document2.createElement("form");
    Object.assign(panel.style, {
      width: "min(560px, 100%)",
      maxHeight: "calc(100vh - 40px)",
      overflow: "auto",
      padding: "22px",
      borderRadius: "10px",
      background: "#fff",
      color: "#222",
      boxShadow: "0 18px 60px rgba(0,0,0,.28)",
      boxSizing: "border-box",
      font: '14px/1.5 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    });
    panel.innerHTML = `
    <h2 style="margin:0 0 18px;font-size:20px">JavClub \u8BBE\u7F6E</h2>
    <div style="margin:2px 0 18px;padding:14px 15px;border:1px solid #e3e6ea;border-radius:8px;background:#f8f9fa">
      <div style="font-weight:700;margin-bottom:10px">\u6587\u7AE0\u5E03\u5C40</div>
      <label style="display:flex;align-items:center;gap:9px;margin-bottom:10px">
        <input data-setting="layout-enabled" type="checkbox">
        \u542F\u7528\u6587\u7AE0\u5BBD\u5EA6\u589E\u5F3A
      </label>
      <label data-width-row style="display:block;margin-left:24px">
        <span style="display:block;font-weight:600;margin-bottom:6px">\u6587\u7AE0\u4E3B\u5185\u5BB9\u533A\u5BBD\u5EA6\uFF08px\uFF09</span>
        <input data-setting="width" type="number" min="${MIN_HDBLOG_ARTICLE_WIDTH}" max="${MAX_HDBLOG_ARTICLE_WIDTH}" step="1"
          placeholder="${DEFAULT_HDBLOG_ARTICLE_WIDTH}"
          style="width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #bbb;border-radius:6px">
        <small style="display:block;margin-top:5px;color:#666">\u5173\u95ED\u5F00\u5173\u65F6\u5B8C\u5168\u4F7F\u7528\u7F51\u7AD9\u539F\u59CB\u5E03\u5C40\uFF1B\u5F00\u542F\u540E\u53EA\u6269\u5C55\u767D\u8272\u4E3B\u5185\u5BB9\u533A\u57DF\u3002</small>
      </label>
    </div>
    <div style="margin:2px 0 18px;padding:14px 15px;border:1px solid #e3e6ea;border-radius:8px;background:#f8f9fa">
      <div style="font-weight:700;margin-bottom:10px">\u6587\u7AE0\u9875\u529F\u80FD</div>
      <label style="display:flex;align-items:center;gap:9px;margin-bottom:10px">
        <input data-setting="show-downloads" type="checkbox">
        \u663E\u793A Btfile / katfile / Freedl / Rapidgator \u7F51\u76D8\u4E0B\u8F7D\u533A\u57DF
      </label>
      <label style="display:flex;align-items:center;gap:9px;margin-bottom:6px">
        <input data-setting="show-image-download" type="checkbox">
        \u663E\u793A\u6587\u7AE0\u4FE1\u606F\u680F\u53F3\u4FA7\u7684\u56FE\u7247\u4E0B\u8F7D\u6309\u94AE
      </label>
      <label data-download-guard-row style="display:flex;align-items:flex-start;gap:9px;margin:0 0 10px 24px">
        <input data-setting="download-guard" type="checkbox" style="margin-top:3px">
        <span>\u4E0B\u8F7D\u65F6\u6807\u8BB0\u6807\u7B7E\u9875\u5E76\u5728\u5173\u95ED\u65F6\u63D0\u9192<small style="display:block;margin-top:2px;color:#666">\u4EC5\u4E0B\u8F7D\u8FDB\u884C\u4E2D\u751F\u6548\uFF0C\u5B8C\u6210\u540E\u81EA\u52A8\u6062\u590D\u6807\u7B7E\u6807\u9898\u5E76\u89E3\u9664\u5173\u95ED\u63D0\u793A\u3002</small></span>
      </label>
      <label style="display:flex;align-items:center;gap:9px;margin-bottom:10px">
        <input data-setting="cross-search" type="checkbox">
        \u663E\u793A\u8DE8\u7AD9\u641C\u7D22\u6309\u94AE\uFF08\u{1F50D}\uFF0C\u641C\u7D22 x1080x\uFF09
      </label>
      <label style="display:flex;align-items:center;gap:9px;margin-bottom:10px">
        <input data-setting="copy-code" type="checkbox">
        \u663E\u793A\u590D\u5236\u756A\u53F7\u6309\u94AE\uFF08\u{1F4CB}\uFF09
      </label>
      <label style="display:flex;align-items:center;gap:9px;margin-bottom:6px">
        <input data-setting="expand-preview" type="checkbox">
        \u81EA\u52A8\u5C55\u5F00 Preview \u5927\u56FE\uFF08\u542B Pixhost / refer \u89E3\u6790\uFF09
      </label>
      <div data-preview-loading-row style="margin:0 0 12px 24px">
        <span style="display:block;font-weight:600;margin-bottom:6px">Preview \u8BFB\u53D6\u5931\u8D25\u8BBE\u7F6E</span>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <label style="display:flex;align-items:center;gap:5px">\u8D85\u65F6\u65F6\u95F4\uFF08\u79D2\uFF09
            <input data-setting="javclub-preview-timeout" type="number" min="3" max="120" step="1" aria-label="JavClub Preview \u8D85\u65F6\u65F6\u95F4\uFF08\u79D2\uFF09"
              style="width:76px;padding:6px 8px;border:1px solid #bbb;border-radius:6px">
          </label>
          <label style="display:flex;align-items:center;gap:5px">\u8D85\u65F6\u91CD\u8BD5\u6B21\u6570
            <input data-setting="javclub-preview-retries" type="number" min="0" max="5" step="1" aria-label="JavClub Preview \u91CD\u8BD5\u6B21\u6570"
              style="width:64px;padding:6px 8px;border:1px solid #bbb;border-radius:6px">
          </label>
          <button type="button" data-action="reset-javclub-preview-settings"
            style="padding:6px 10px;appearance:none;background:#fff !important;color:#333 !important;border:1px solid #bbb !important;border-radius:6px;cursor:pointer;font:inherit;line-height:1.4">\u6062\u590D\u9ED8\u8BA4</button>
        </div>
        <small style="display:block;margin-top:5px;color:#666">\u9ED8\u8BA4 30 \u79D2\u3001\u91CD\u8BD5 2 \u6B21\u3002\u9002\u7528\u4E8E\u5F53\u524D JavClub \u6587\u7AE0\u7684 Pixhost / refer Preview \u89E3\u6790\uFF1B\u8D85\u65F6\u6216\u4E34\u65F6\u7F51\u7EDC\u5931\u8D25\u65F6\u91CD\u8BD5\uFF0C\u4E0D\u91CD\u590D\u8BF7\u6C42\u660E\u786E\u5931\u6548\u7684\u56FE\u7247\u3002\u4E0E x1080x \u7684 Preview \u8BBE\u7F6E\u76F8\u4E92\u72EC\u7ACB\u3002</small>
      </div>
      <label style="display:flex;align-items:flex-start;gap:9px;margin:0 0 10px 24px">
        <input data-setting="javfree-preview-fallback" type="checkbox" style="margin-top:3px">
        <span>JavFree Preview \u540E\u5907\u6E90<small style="display:block;margin-top:2px;color:#666">\u5F53\u524D\u6587\u7AE0\u6CA1\u6709\u53EF\u7528 Preview \u6216 Pixhost \u5DF2\u5931\u6548\u65F6\uFF0C\u6309\u756A\u53F7\u4ECE javfree.me \u8865\u5145\u7B2C 2 \u5F20 Preview\u3002</small></span>
      </label>
      <label style="display:flex;align-items:flex-start;gap:9px">
        <input data-setting="deleted-javfree-search" type="checkbox" style="margin-top:3px">
        <span>\u5DF2\u5220\u9664\u6587\u7AE0\u81EA\u52A8\u641C\u7D22 JavFree<small style="display:block;margin-top:2px;color:#666">\u8BBF\u95EE JavClub \u6216\u65E7 HDblog \u5DF2\u5220\u9664\u7684\u5386\u53F2\u6587\u7AE0\u65F6\uFF0C\u81EA\u52A8\u65B0\u5F00\u6807\u7B7E\u641C\u7D22\u540C\u756A\u53F7\u7684 javfree.me\u3002</small></span>
      </label>
    </div>
    <div style="margin:2px 0 18px;padding:14px 15px;border:1px solid #e3e6ea;border-radius:8px;background:#f8f9fa">
      <div style="font-weight:700;margin-bottom:10px">\u641C\u7D22 / \u5217\u8868\u9875\u529F\u80FD</div>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:10px">
        <input data-setting="top-pagination" type="checkbox" style="margin-top:3px">
        <span><strong>\u5728\u5217\u8868\u9876\u90E8\u663E\u793A\u7FFB\u9875\u680F</strong><small style="display:block;margin-top:2px;color:#666">\u590D\u5236\u7F51\u9875\u5E95\u90E8\u7684\u9875\u7801\u5230\u5217\u8868\u9876\u90E8\uFF08\u5206\u7C7B\u3001\u6807\u7B7E\u3001\u641C\u7D22\u548C\u9996\u9875\uFF09\uFF1B\u4FDD\u7559\u539F\u6765\u7684\u5E95\u90E8\u5206\u9875\u3002\u6CA1\u6709\u5206\u9875\u65F6\u4E0D\u4F1A\u65B0\u589E\u3002</small></span>
      </label>
      <label style="display:flex;align-items:center;gap:9px;margin-bottom:6px">
        <input data-setting="batch-open" type="checkbox">
        \u663E\u793A\u201C\u540E\u53F0\u987A\u5E8F\u6253\u5F00\u672C\u9875\u4E3B\u9898\u201D\u6309\u94AE
      </label>
      <div data-batch-open-interval-row style="margin:0 0 10px 24px">
        <span style="display:block;font-weight:600;margin-bottom:6px">\u4E3B\u9898\u6253\u5F00\u95F4\u9694\uFF08\u79D2\uFF09</span>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <input data-setting="batch-open-interval-min" type="number" min="0.1" max="600" step="0.1" aria-label="\u6700\u5C0F\u95F4\u9694"
            style="width:88px;box-sizing:border-box;padding:6px 8px;border:1px solid #bbb;border-radius:6px">
          <span>\u2014</span>
          <input data-setting="batch-open-interval-max" type="number" min="0.1" max="600" step="0.1" aria-label="\u6700\u5927\u95F4\u9694"
            style="width:88px;box-sizing:border-box;padding:6px 8px;border:1px solid #bbb;border-radius:6px">
          <button type="button" data-action="reset-batch-open-interval" style="padding:6px 10px;appearance:none;background:#fff !important;color:#333 !important;border:1px solid #bbb !important;border-radius:6px;cursor:pointer;font:inherit;line-height:1.4">\u6062\u590D\u9ED8\u8BA4</button>
        </div>
        <small style="display:block;margin-top:5px;color:#666">\u6BCF\u4E2A\u4E3B\u9898\u5728\u8BE5\u8303\u56F4\u5185\u968F\u673A\u7B49\u5F85\uFF1B\u9ED8\u8BA4 0.8\u20131.6 \u79D2\u3002\u5B9A\u671F\u957F\u505C\u987F\u89C4\u5219\u4FDD\u6301\u4E0D\u53D8\u3002</small>
      </div>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:8px">
        <input data-setting="batch-open-history" type="checkbox" style="margin-top:3px">
        <span><strong>\u4FDD\u5B58\u6279\u91CF\u6253\u5F00\u8BB0\u5F55</strong><small style="display:block;margin-top:2px;color:#666">\u8BB0\u5F55\u811A\u672C\u6279\u91CF\u6253\u5F00\u8FC7\u7684\u6587\u7AE0\u5E76\u6301\u4E45\u6807\u8BB0\uFF1B\u624B\u52A8\u8BBF\u95EE\u8FC7\u7684\u94FE\u63A5\u4E5F\u4F7F\u7528\u76F8\u540C\u989C\u8272\u663E\u793A\u3002</small></span>
      </label>
      <div data-batch-open-history-row style="margin:0 0 13px 24px">
        <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:10px">
          <input data-setting="batch-open-unopened-only" type="checkbox" style="margin-top:3px">
          <span><strong>\u53EA\u6253\u5F00\u672A\u6253\u5F00\u7684\u4E3B\u9898</strong><small style="display:block;margin-top:2px;color:#666">\u6279\u91CF\u6253\u5F00\u65F6\u8DF3\u8FC7\u5DF2\u7ECF\u4FDD\u5B58\u5728\u201C\u6279\u91CF\u6253\u5F00\u8BB0\u5F55\u201D\u4E2D\u7684\u6587\u7AE0\u3002</small></span>
        </label>
        <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:10px">
          <input data-setting="batch-progress-locator" type="checkbox" style="margin-top:3px">
          <span><strong>\u663E\u793A\u201C\u5B9A\u4F4D\u6D4F\u89C8\u8FDB\u5EA6\u201D\u6309\u94AE</strong><small style="display:block;margin-top:2px;color:#666">\u5728\u6279\u91CF\u6253\u5F00\u6309\u94AE\u65C1\u663E\u793A\u5165\u53E3\uFF0C\u8DF3\u5230\u5DF2\u6253\u5F00\u8BB0\u5F55\u4E0E\u672A\u6253\u5F00\u6587\u7AE0\u76F8\u90BB\u7684\u5206\u9875\u4F4D\u7F6E\u3002</small></span>
        </label>
        <label style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <span style="font-weight:600">\u6700\u591A\u4FDD\u5B58</span>
          <input data-setting="batch-open-history-limit" type="number" min="1" max="50000" step="1" aria-label="\u6279\u91CF\u6253\u5F00\u8BB0\u5F55\u4FDD\u5B58\u6761\u6570"
            style="width:100px;box-sizing:border-box;padding:6px 8px;border:1px solid #bbb;border-radius:6px">
          <span>\u6761</span>
        </label>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px">
          <span style="font-weight:600">\u8BBF\u95EE\u6807\u8BB0\u989C\u8272</span>
          <input data-setting="batch-open-history-color" type="color" aria-label="\u8BBF\u95EE\u6807\u8BB0\u989C\u8272"
            style="width:44px;height:32px;padding:2px;border:1px solid #bbb;border-radius:6px;background:#fff;cursor:pointer">
          <button type="button" data-action="reset-batch-open-history-color"
            style="padding:6px 10px;appearance:none;background:#fff !important;color:#333 !important;border:1px solid #bbb !important;border-radius:6px;cursor:pointer;font:inherit;line-height:1.4">\u8FD8\u539F\u9ED8\u8BA4\u7D2B\u8272</button>
        </div>
        <small style="display:block;margin-top:5px;color:#666">\u9ED8\u8BA4 5000 \u6761\uFF0C\u9ED8\u8BA4\u989C\u8272 #bd10e0\uFF1B\u8D85\u8FC7\u4E0A\u9650\u81EA\u52A8\u5220\u9664\u6700\u65E7\u8BB0\u5F55\u3002</small>
      </div>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:10px">
        <input data-setting="search-filter" type="checkbox" style="margin-top:3px">
        <span><strong>\u641C\u7D22\u7ED3\u679C\u5C4F\u853D\u4E0E\u5355\u7ED3\u679C\u81EA\u52A8\u8DF3\u8F6C</strong><small style="display:block;margin-top:2px;color:#666">\u4EC5\u4F5C\u7528\u4E8E JavClub \u641C\u7D22\u7ED3\u679C\u9875\u3002</small></span>
      </label>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:10px">
        <input data-setting="browse-filter" type="checkbox" style="margin-top:3px">
        <span><strong>\u6B63\u5E38\u6D4F\u89C8\u5173\u952E\u8BCD\u5C4F\u853D</strong><small style="display:block;margin-top:2px;color:#666">\u5728\u9996\u9875\u3001\u5206\u7C7B\u3001\u6807\u7B7E\u548C\u5206\u9875\u7B49\u6587\u7AE0\u5217\u8868\u4E2D\u6309\u76F8\u540C\u5173\u952E\u8BCD\u9690\u85CF\u4E3B\u9898\uFF1B\u4E0D\u5F71\u54CD\u6587\u7AE0\u8BE6\u60C5\u9875\u3002</small></span>
      </label>
      <label data-keywords-row style="display:block;margin-left:24px">
        <span style="display:block;font-weight:600;margin-bottom:6px">\u5C4F\u853D\u5173\u952E\u8BCD\uFF08\u641C\u7D22 / \u6B63\u5E38\u6D4F\u89C8\u5171\u7528\uFF09</span>
        <textarea data-setting="keywords" rows="5" placeholder="\u7559\u7A7A = \u4E0D\u5C4F\u853D"
          style="width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #bbb;border-radius:6px;resize:vertical"></textarea>
        <small style="display:block;margin-top:5px;color:#666">\u6BCF\u884C\u4E00\u4E2A\uFF0C\u4E5F\u53EF\u7528\u9017\u53F7\u6216\u5206\u53F7\u5206\u9694\uFF1B\u641C\u7D22\u4E0E\u6B63\u5E38\u6D4F\u89C8\u5171\u7528\uFF0C\u8BE5\u89C4\u5219\u4E5F\u4F9B x1080x \u7684 JavClub Preview \u641C\u7D22\u590D\u7528\u3002</small>
      </label>
    </div>
    <div style="display:flex;justify-content:flex-end;gap:10px">
      <button type="button" data-action="cancel" style="padding:7px 14px">\u53D6\u6D88</button>
      <button type="submit" style="padding:7px 16px;font-weight:600">\u4FDD\u5B58</button>
    </div>`;
    organizeSettingsPanel(panel, [
      {
        "key": "layout",
        "title": "\u6587\u7AE0\u5E03\u5C40",
        "description": "\u4E3B\u5185\u5BB9\u533A\u663E\u793A\u5BBD\u5EA6\u4E0E\u9875\u9762\u5E03\u5C40",
        "settings": [
          "layout-enabled",
          "width"
        ]
      },
      {
        "key": "download",
        "title": "\u4E0B\u8F7D\u4E0E\u6309\u94AE",
        "description": "\u4E0B\u8F7D\u533A\u57DF\u3001\u56FE\u7247\u4E0B\u8F7D\u548C\u5E38\u7528\u64CD\u4F5C",
        "settings": [
          "show-downloads",
          "show-image-download",
          "download-guard",
          "cross-search",
          "copy-code"
        ]
      },
      {
        "key": "preview",
        "title": "\u9884\u89C8\u4E0E\u4FEE\u590D",
        "description": "\u56FE\u7247\u5C55\u5F00\u4E0E\u5931\u6548\u6587\u7AE0\u7684\u540E\u5907\u641C\u7D22",
        "settings": [
          "expand-preview",
          "javclub-preview-timeout",
          "javclub-preview-retries",
          "javfree-preview-fallback",
          "deleted-javfree-search"
        ]
      },
      {
        "key": "list",
        "title": "\u5217\u8868\u4E0E\u5206\u9875",
        "description": "\u5217\u8868\u9876\u90E8\u7FFB\u9875\u680F",
        "settings": [
          "top-pagination"
        ]
      },
      {
        "key": "batch",
        "title": "\u6279\u91CF\u6253\u5F00",
        "description": "\u540E\u53F0\u987A\u5E8F\u6253\u5F00\u4E3B\u9898\u4E0E\u65F6\u95F4\u95F4\u9694",
        "settings": [
          "batch-open",
          "batch-open-interval-min"
        ]
      },
      {
        "key": "history",
        "title": "\u6D4F\u89C8\u8BB0\u5F55",
        "description": "\u4FDD\u5B58\u5DF2\u8BBF\u95EE\u7684\u4E3B\u9898\u3001\u8FDB\u5EA6\u5B9A\u4F4D\u548C\u989C\u8272\u6807\u8BB0",
        "settings": [
          "batch-open-history",
          "batch-open-unopened-only"
        ]
      },
      {
        "key": "filter",
        "title": "\u5173\u952E\u8BCD\u8FC7\u6EE4",
        "description": "\u641C\u7D22\u9875\u548C\u666E\u901A\u5217\u8868\u9875\u7684\u5173\u952E\u8BCD\u5C4F\u853D",
        "settings": [
          "search-filter",
          "browse-filter",
          "keywords"
        ]
      }
    ]);
    const layoutInput = panel.querySelector('[data-setting="layout-enabled"]');
    const widthInput = panel.querySelector('[data-setting="width"]');
    const downloadsInput = panel.querySelector('[data-setting="show-downloads"]');
    const imageDownloadInput = panel.querySelector('[data-setting="show-image-download"]');
    const downloadGuardInput = panel.querySelector('[data-setting="download-guard"]');
    const crossSearchInput = panel.querySelector('[data-setting="cross-search"]');
    const copyCodeInput = panel.querySelector('[data-setting="copy-code"]');
    const previewInput = panel.querySelector('[data-setting="expand-preview"]');
    const previewTimeoutInput = panel.querySelector('[data-setting="javclub-preview-timeout"]');
    const previewRetriesInput = panel.querySelector('[data-setting="javclub-preview-retries"]');
    const previewResetButton = panel.querySelector('[data-action="reset-javclub-preview-settings"]');
    const javfreePreviewInput = panel.querySelector('[data-setting="javfree-preview-fallback"]');
    const deletedJavfreeSearchInput = panel.querySelector('[data-setting="deleted-javfree-search"]');
    const topPaginationInput = panel.querySelector('[data-setting="top-pagination"]');
    const batchOpenInput = panel.querySelector('[data-setting="batch-open"]');
    const batchIntervalMinInput = panel.querySelector('[data-setting="batch-open-interval-min"]');
    const batchIntervalMaxInput = panel.querySelector('[data-setting="batch-open-interval-max"]');
    const batchIntervalResetButton = panel.querySelector('[data-action="reset-batch-open-interval"]');
    const batchHistoryInput = panel.querySelector('[data-setting="batch-open-history"]');
    const batchUnopenedOnlyInput = panel.querySelector('[data-setting="batch-open-unopened-only"]');
    const batchProgressLocatorInput = panel.querySelector('[data-setting="batch-progress-locator"]');
    const batchHistoryLimitInput = panel.querySelector('[data-setting="batch-open-history-limit"]');
    const batchHistoryColorInput = panel.querySelector('[data-setting="batch-open-history-color"]');
    const batchHistoryColorResetButton = panel.querySelector('[data-action="reset-batch-open-history-color"]');
    const searchFilterInput = panel.querySelector('[data-setting="search-filter"]');
    const browseFilterInput = panel.querySelector('[data-setting="browse-filter"]');
    const keywordsInput = panel.querySelector('[data-setting="keywords"]');
    layoutInput.checked = isHdblogArticleLayoutEnabled();
    widthInput.value = rawStoredWidth() || String(DEFAULT_HDBLOG_ARTICLE_WIDTH);
    downloadsInput.checked = readDownloadAreaVisible();
    imageDownloadInput.checked = readImageDownloadButtonVisible();
    downloadGuardInput.checked = isDownloadGuardEnabled(HDBLOG_DOWNLOAD_GUARD_ENABLED_KEY);
    crossSearchInput.checked = isHdblogCrossSearchEnabled();
    copyCodeInput.checked = isHdblogCopyCodeEnabled();
    previewInput.checked = isHdblogPreviewExpansionEnabled();
    const previewLoadingSettings = getJavclubPreviewLoadingSettings();
    previewTimeoutInput.value = String(previewLoadingSettings.timeoutMs / 1e3);
    previewRetriesInput.value = String(previewLoadingSettings.retryCount);
    javfreePreviewInput.checked = isHdblogJavfreePreviewFallbackEnabled();
    deletedJavfreeSearchInput.checked = isHdblogDeletedJavfreeSearchEnabled();
    topPaginationInput.checked = isJavclubTopPaginationEnabled();
    batchOpenInput.checked = isHdblogBatchOpenEnabled();
    const batchInterval = getHdblogBatchOpenInterval();
    batchIntervalMinInput.value = String(batchInterval.delayMin / 1e3);
    batchIntervalMaxInput.value = String(batchInterval.delayMax / 1e3);
    batchHistoryInput.checked = isHdblogBatchOpenHistoryEnabled();
    batchUnopenedOnlyInput.checked = isHdblogBatchOpenUnopenedOnlyEnabled();
    batchProgressLocatorInput.checked = isHdblogBatchProgressLocatorEnabled();
    batchHistoryLimitInput.value = String(getHdblogBatchOpenHistoryLimit());
    batchHistoryColorInput.value = getHdblogBatchOpenHistoryColor();
    searchFilterInput.checked = isHdblogSearchFilterEnabled();
    browseFilterInput.checked = isHdblogBrowseFilterEnabled2();
    keywordsInput.value = readBlockedKeywordsText();
    const syncDependentFields = () => {
      widthInput.disabled = !layoutInput.checked;
      downloadGuardInput.disabled = !imageDownloadInput.checked;
      keywordsInput.disabled = !searchFilterInput.checked && !browseFilterInput.checked;
      javfreePreviewInput.disabled = !previewInput.checked;
      previewTimeoutInput.disabled = !previewInput.checked;
      previewRetriesInput.disabled = !previewInput.checked;
      previewResetButton.disabled = !previewInput.checked;
      const batchIntervalDisabled = !batchOpenInput.checked;
      batchIntervalMinInput.disabled = batchIntervalDisabled;
      batchIntervalMaxInput.disabled = batchIntervalDisabled;
      batchIntervalResetButton.disabled = batchIntervalDisabled;
      batchHistoryInput.disabled = batchIntervalDisabled;
      batchUnopenedOnlyInput.disabled = batchIntervalDisabled || !batchHistoryInput.checked;
      batchProgressLocatorInput.disabled = batchIntervalDisabled || !batchHistoryInput.checked;
      batchHistoryLimitInput.disabled = batchIntervalDisabled || !batchHistoryInput.checked;
    };
    syncDependentFields();
    layoutInput.addEventListener("change", syncDependentFields);
    imageDownloadInput.addEventListener("change", syncDependentFields);
    searchFilterInput.addEventListener("change", syncDependentFields);
    browseFilterInput.addEventListener("change", syncDependentFields);
    previewInput.addEventListener("change", syncDependentFields);
    batchOpenInput.addEventListener("change", syncDependentFields);
    batchHistoryInput.addEventListener("change", syncDependentFields);
    previewResetButton.addEventListener("click", () => {
      previewTimeoutInput.value = String(DEFAULT_JAVCLUB_PREVIEW_TIMEOUT_MS / 1e3);
      previewRetriesInput.value = String(DEFAULT_JAVCLUB_PREVIEW_RETRIES);
      previewResetButton.blur();
    });
    batchIntervalResetButton.addEventListener("click", () => {
      batchIntervalMinInput.value = String(DEFAULT_HDBLOG_BATCH_OPEN_INTERVAL_MIN_MS / 1e3);
      batchIntervalMaxInput.value = String(DEFAULT_HDBLOG_BATCH_OPEN_INTERVAL_MAX_MS / 1e3);
      batchIntervalResetButton.blur();
    });
    batchHistoryColorResetButton.addEventListener("click", () => {
      batchHistoryColorInput.value = DEFAULT_HDBLOG_BATCH_OPEN_HISTORY_COLOR;
      batchHistoryColorResetButton.blur();
    });
    panel.querySelector('[data-action="cancel"]')?.addEventListener("click", () => closeHdblogSettingsPanel(document2));
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) closeHdblogSettingsPanel(document2);
    });
    panel.addEventListener("submit", (event) => {
      event.preventDefault();
      const widthText = widthInput.value.trim();
      let numeric = DEFAULT_HDBLOG_ARTICLE_WIDTH;
      if (widthText) {
        numeric = Number.parseInt(widthText, 10);
        if (!Number.isFinite(numeric) || numeric < MIN_HDBLOG_ARTICLE_WIDTH || numeric > MAX_HDBLOG_ARTICLE_WIDTH) {
          document2.defaultView?.alert(`\u8BF7\u8F93\u5165 ${MIN_HDBLOG_ARTICLE_WIDTH}-${MAX_HDBLOG_ARTICLE_WIDTH} \u4E4B\u95F4\u7684\u6574\u6570\u3002`);
          widthInput.focus();
          return;
        }
      }
      const previewTimeoutSeconds = Number(previewTimeoutInput.value);
      const previewRetries = Number(previewRetriesInput.value);
      if (!Number.isInteger(previewTimeoutSeconds) || previewTimeoutSeconds < 3 || previewTimeoutSeconds > 120 || !Number.isInteger(previewRetries) || previewRetries < 0 || previewRetries > 5 || !previewTimeoutInput.value.trim() || !previewRetriesInput.value.trim()) {
        document2.defaultView?.alert("JavClub Preview \u8D85\u65F6\u65F6\u95F4\u5FC5\u987B\u4E3A 3\u2013120 \u79D2\u6574\u6570\uFF0C\u8D85\u65F6\u91CD\u8BD5\u6B21\u6570\u5FC5\u987B\u4E3A 0\u20135 \u7684\u6574\u6570\u3002");
        previewTimeoutInput.focus();
        return;
      }
      const batchIntervalMinSeconds = Number(batchIntervalMinInput.value);
      const batchIntervalMaxSeconds = Number(batchIntervalMaxInput.value);
      if (!Number.isFinite(batchIntervalMinSeconds) || !Number.isFinite(batchIntervalMaxSeconds) || batchIntervalMinSeconds < 0.1 || batchIntervalMaxSeconds > 600 || batchIntervalMaxSeconds < batchIntervalMinSeconds) {
        document2.defaultView?.alert("\u6279\u91CF\u6253\u5F00\u4E3B\u9898\u95F4\u9694\u8BF7\u8F93\u5165 0.1\u2013600 \u79D2\uFF0C\u4E14\u6700\u5927\u95F4\u9694\u4E0D\u80FD\u5C0F\u4E8E\u6700\u5C0F\u95F4\u9694\u3002");
        batchIntervalMinInput.focus();
        return;
      }
      const batchHistoryLimit = Number(batchHistoryLimitInput.value);
      if (!Number.isInteger(batchHistoryLimit) || batchHistoryLimit < 1 || batchHistoryLimit > 5e4) {
        document2.defaultView?.alert("\u6279\u91CF\u6253\u5F00\u8BB0\u5F55\u4FDD\u5B58\u6761\u6570\u8BF7\u8F93\u5165 1\u201350000 \u7684\u6574\u6570\u3002");
        batchHistoryLimitInput.focus();
        return;
      }
      const batchIntervalMinMs = Math.round(batchIntervalMinSeconds * 1e3);
      const batchIntervalMaxMs = Math.round(batchIntervalMaxSeconds * 1e3);
      if (typeof GM_setValue === "function") {
        GM_setValue(HDBLOG_ARTICLE_LAYOUT_ENABLED_KEY, layoutInput.checked);
        GM_setValue(HDBLOG_ARTICLE_WIDTH_KEY, numeric);
        GM_setValue(HDBLOG_SHOW_DOWNLOAD_AREA_KEY, downloadsInput.checked);
        GM_setValue(HDBLOG_SHOW_IMAGE_DOWNLOAD_BUTTON_KEY, imageDownloadInput.checked);
        GM_setValue(HDBLOG_DOWNLOAD_GUARD_ENABLED_KEY, downloadGuardInput.checked);
        GM_setValue(HDBLOG_SHOW_CROSS_SEARCH_BUTTON_KEY, crossSearchInput.checked);
        GM_setValue(HDBLOG_SHOW_COPY_CODE_BUTTON_KEY, copyCodeInput.checked);
        GM_setValue(HDBLOG_EXPAND_PREVIEW_IMAGES_KEY, previewInput.checked);
        GM_setValue(JAVCLUB_PREVIEW_TIMEOUT_KEY, previewTimeoutSeconds * 1e3);
        GM_setValue(JAVCLUB_PREVIEW_RETRIES_KEY, previewRetries);
        GM_setValue(HDBLOG_JAVFREE_PREVIEW_FALLBACK_ENABLED_KEY, javfreePreviewInput.checked);
        GM_setValue(HDBLOG_DELETED_JAVFREE_SEARCH_ENABLED_KEY, deletedJavfreeSearchInput.checked);
        GM_setValue(JAVCLUB_TOP_PAGINATION_ENABLED_KEY, topPaginationInput.checked);
        GM_setValue(HDBLOG_BATCH_OPEN_ENABLED_KEY, batchOpenInput.checked);
        GM_setValue(HDBLOG_BATCH_OPEN_INTERVAL_MIN_KEY, batchIntervalMinMs);
        GM_setValue(HDBLOG_BATCH_OPEN_INTERVAL_MAX_KEY, batchIntervalMaxMs);
        GM_setValue(HDBLOG_BATCH_OPEN_HISTORY_ENABLED_KEY, batchHistoryInput.checked);
        GM_setValue(HDBLOG_BATCH_OPEN_UNOPENED_ONLY_KEY, batchUnopenedOnlyInput.checked);
        GM_setValue(HDBLOG_BATCH_PROGRESS_LOCATOR_ENABLED_KEY, batchProgressLocatorInput.checked);
        GM_setValue(HDBLOG_BATCH_OPEN_HISTORY_LIMIT_KEY, batchHistoryLimit);
        GM_setValue(HDBLOG_BATCH_OPEN_HISTORY_COLOR_KEY, batchHistoryColorInput.value);
        GM_setValue(HDBLOG_SEARCH_FILTER_ENABLED_KEY2, searchFilterInput.checked);
        GM_setValue(HDBLOG_BROWSE_FILTER_ENABLED_KEY2, browseFilterInput.checked);
        GM_setValue(HDBLOG_BLOCKED_KEYWORDS_KEY, normalizeBlockedKeywordsText(keywordsInput.value));
      }
      closeHdblogSettingsPanel(document2);
      const view = document2.defaultView;
      if (typeof onSaved === "function") onSaved();
      else if (view?.location?.reload) view.location.reload();
    });
    overlay.append(panel);
    if (!embedded) document2.body.append(overlay);
    return overlay;
  }
  function installHdblogArticleEnhancement(document2 = globalThis.document, locationObject = globalThis.location, gmRequest2 = globalThis.GM_xmlhttpRequest) {
    if (!document2) return;
    if (!isHdblogArticlePage(document2, locationObject)) return;
    const storedWidth = readStoredWidth();
    if (isHdblogArticleLayoutEnabled()) {
      applyHdblogArticleLayout(document2, storedWidth || DEFAULT_HDBLOG_ARTICLE_WIDTH);
    } else {
      clearHdblogArticleLayout(document2);
    }
    applyHdblogDownloadAreaVisibility(document2, readDownloadAreaVisible());
    if (readImageDownloadButtonVisible()) installDownloadButton(document2, locationObject, gmRequest2);
    else document2.getElementById(DOWNLOAD_BUTTON_ID)?.remove();
    if (isHdblogCrossSearchEnabled()) installAgaghhhSearchButton(document2);
    else document2.getElementById(SEARCH_BUTTON_ID)?.remove();
    if (isHdblogCopyCodeEnabled()) installCopyCodeButton(document2);
    else document2.getElementById(COPY_BUTTON_ID)?.remove();
  }

  // src/hdblog-preview.js
  var IMAGE_EXTENSION_PATTERN3 = /\.(?:jpe?g|png|webp|gif|avif)$/i;
  var PREVIEW_BOUNDARY_PATTERN2 = /^(?:downloads?(?:\s+links?)?|links?|magnets?(?:\s+links?)?|torrents?(?:\s+links?)?|password|information|filed\s+under|tagged\s+with|leave\s+a\s+reply|comments?|下载(?:链接)?|下載(?:連結)?|磁力(?:链接|連結)?|种子|種子|解压密码|解壓密碼)\b/i;
  var PREVIEW_VIEWPORT_WIDTH = "min(var(--x1080x-hdblog-article-width, 100%), calc(100vw - 40px))";
  var RELATED_CONTENT_SELECTOR = '.yarpp, .yarpp-related, .yarpp-custom-thumbnails, .related-posts, .related-posts-container, [class*="related-posts"]';
  function normalizeText3(value) {
    return String(value ?? "").replace(/\s+/g, " ").trim();
  }
  function isHdblogHost4(locationObject) {
    const hostname = String(locationObject?.hostname ?? "").toLowerCase().replace(/\.$/, "");
    return ["javclub.me", "hdblog.me"].some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
  }
  function absoluteHttpUrl3(document2, value) {
    if (!value || /^(?:data:|blob:|javascript:)/i.test(value)) return "";
    try {
      const url = new URL(value, document2.baseURI);
      return /^https?:$/.test(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  }
  function pixhostShowHref(document2, anchor) {
    const href = absoluteHttpUrl3(document2, anchor?.getAttribute("href"));
    return href && isPixhostShowUrl(href, document2.baseURI) ? href : "";
  }
  function directImageHref(document2, anchor) {
    const href = absoluteHttpUrl3(document2, anchor?.getAttribute("href"));
    if (!href || isPixhostShowUrl(href, document2.baseURI)) return "";
    try {
      return IMAGE_EXTENSION_PATTERN3.test(new URL(href).pathname) ? href : "";
    } catch {
      return "";
    }
  }
  function wordpressOriginalUrl(document2, value) {
    const href = absoluteHttpUrl3(document2, value);
    if (!href) return "";
    try {
      const url = new URL(href);
      if (!/(?:\/wp-content\/uploads\/|\/uploads\/)/i.test(url.pathname)) return "";
      const originalPath = url.pathname.replace(
        /-\d{2,5}x\d{2,5}(?=\.(?:jpe?g|png|webp|gif|avif)$)/i,
        ""
      );
      if (originalPath === url.pathname) return "";
      url.pathname = originalPath;
      return url.href;
    } catch {
      return "";
    }
  }
  function largestSrcsetUrl2(document2, value) {
    const candidates = String(value ?? "").split(",").map((part) => part.trim()).filter(Boolean).map((part, order) => {
      const match = part.match(/^(.*?)\s+(\d+(?:\.\d+)?)(w|x)$/i);
      const rawUrl = match ? match[1] : part.split(/\s+/, 1)[0];
      const amount = match ? Number(match[2]) : order;
      const score = match?.[3]?.toLowerCase() === "x" ? amount * 1e5 : amount;
      const url = absoluteHttpUrl3(document2, rawUrl);
      return url ? { url, score } : null;
    }).filter(Boolean).sort((a, b) => b.score - a.score);
    return candidates[0]?.url || "";
  }
  function previewThumbnailUrl(document2, image) {
    const candidates = [
      image?.currentSrc,
      image?.getAttribute("src"),
      image?.getAttribute("data-original"),
      image?.getAttribute("data-lazy-src"),
      image?.getAttribute("data-src")
    ];
    for (const candidate of candidates) {
      const url = absoluteHttpUrl3(document2, candidate);
      if (url) return url;
    }
    return "";
  }
  function bestPreviewImageUrl(document2, image) {
    const anchor = image.closest("a[href]");
    if (pixhostShowHref(document2, anchor)) return "";
    const rawCandidates = [
      directImageHref(document2, anchor),
      image.getAttribute("data-orig-file"),
      image.getAttribute("data-original"),
      image.getAttribute("data-lazy-src"),
      image.getAttribute("data-src"),
      image.currentSrc,
      image.getAttribute("src")
    ];
    for (const candidate of rawCandidates) {
      const direct = absoluteHttpUrl3(document2, candidate);
      if (!direct) continue;
      const original = wordpressOriginalUrl(document2, direct);
      if (original) return original;
      if (candidate === rawCandidates[0] || candidate === image.getAttribute("data-orig-file")) {
        return direct;
      }
    }
    const srcsetCandidates = [
      image.getAttribute("data-srcset"),
      image.getAttribute("data-lazy-srcset"),
      image.getAttribute("srcset")
    ];
    for (const value of srcsetCandidates) {
      const url = largestSrcsetUrl2(document2, value);
      if (url) return wordpressOriginalUrl(document2, url) || url;
    }
    for (const candidate of rawCandidates) {
      const url = absoluteHttpUrl3(document2, candidate);
      if (url) return url;
    }
    return "";
  }
  function textNodesUnder3(root) {
    const view = root.ownerDocument.defaultView;
    const walker = root.ownerDocument.createTreeWalker(root, view.NodeFilter.SHOW_TEXT);
    const nodes = [];
    let node = walker.nextNode();
    while (node) {
      const parent = node.parentElement;
      if (parent && !parent.closest("script, style, noscript, textarea")) nodes.push(node);
      node = walker.nextNode();
    }
    return nodes;
  }
  function findPreviewMarker(root) {
    return textNodesUnder3(root).find((node) => /^preview\s*[:：]?$/i.test(normalizeText3(node.nodeValue))) || null;
  }
  function isAfter3(reference, node) {
    return Boolean(reference.compareDocumentPosition(node) & 4);
  }
  function findBoundary(root, marker) {
    const textBoundary = textNodesUnder3(root).find((node) => {
      if (!isAfter3(marker, node)) return false;
      const text = normalizeText3(node.nodeValue);
      return text && (PREVIEW_BOUNDARY_PATTERN2.test(text) || /^(?:関連作品|関連記事|関連動画|Related(?:\s+(?:Posts|Articles|Videos|Works))?)\s*[:：]?$/i.test(text));
    }) || null;
    const relatedBoundary = [...root.querySelectorAll(RELATED_CONTENT_SELECTOR)].find((element) => isAfter3(marker, element)) || null;
    if (relatedBoundary && (!textBoundary || isAfter3(relatedBoundary, textBoundary))) {
      return relatedBoundary;
    }
    return textBoundary;
  }
  function inPreviewRange2(marker, boundary, node) {
    const element = node.nodeType === 1 ? node : node.parentElement;
    if (element?.closest?.(RELATED_CONTENT_SELECTOR)) return false;
    if (!isAfter3(marker, node)) return false;
    return !boundary || !isAfter3(boundary, node);
  }
  function findArticleContent(document2) {
    const article = document2.querySelector(
      "main#genesis-content article.entry, main#genesis-content article, article.entry, article.post, article"
    );
    if (article) {
      return article.querySelector(".entry-content, .post-content, .post-entry, .entry-body") || article;
    }
    return document2.querySelector("main#genesis-content, main, #content") || document2.body;
  }
  function revealPreviewOverflow(image) {
    const document2 = image.ownerDocument;
    const view = document2.defaultView;
    let ancestor = image.parentElement;
    while (ancestor && ancestor !== document2.body && ancestor !== document2.documentElement) {
      try {
        const computed = view?.getComputedStyle?.(ancestor);
        if (computed?.overflow === "hidden" || computed?.overflow === "clip") {
          ancestor.style.setProperty("overflow", "visible", "important");
        }
        if (computed?.overflowX === "hidden" || computed?.overflowX === "clip") {
          ancestor.style.setProperty("overflow-x", "visible", "important");
        }
      } catch {
      }
      ancestor = ancestor.parentElement;
    }
  }
  function styleViewportBleed(element) {
    element.style.setProperty("display", "block", "important");
    element.style.setProperty("float", "none", "important");
    element.style.setProperty("clear", "both", "important");
    element.style.setProperty("box-sizing", "border-box", "important");
    element.style.setProperty("position", "relative", "important");
    element.style.setProperty("left", "50%", "important");
    element.style.setProperty("transform", "translateX(-50%)", "important");
    element.style.setProperty("width", PREVIEW_VIEWPORT_WIDTH, "important");
    element.style.setProperty("max-width", "none", "important");
    element.style.setProperty("margin", "14px 0", "important");
    element.style.setProperty("overflow", "visible", "important");
  }
  function styleExpandedImage(image, fullUrl) {
    if (!fullUrl) return false;
    if (image.dataset.x1080xPreviewLarge === "1" && image.src === fullUrl) {
      makePreviewGestureFriendly(image);
      return false;
    }
    image.src = fullUrl;
    [
      "srcset",
      "sizes",
      "width",
      "height",
      "data-original",
      "data-lazy-src",
      "data-src",
      "data-srcset",
      "data-lazy-srcset"
    ].forEach((attribute) => image.removeAttribute(attribute));
    image.loading = "eager";
    image.decoding = "async";
    image.dataset.x1080xPreviewLarge = "1";
    image.dataset.x1080xPreviewExpanded = "1";
    revealPreviewOverflow(image);
    image.style.setProperty("display", "block", "important");
    image.style.setProperty("float", "none", "important");
    image.style.setProperty("clear", "both", "important");
    image.style.setProperty("width", "auto", "important");
    image.style.setProperty("height", "auto", "important");
    image.style.setProperty("max-height", "none", "important");
    image.style.setProperty("object-fit", "contain", "important");
    const anchor = image.closest("a[href]");
    if (anchor) {
      anchor.href = fullUrl;
      styleViewportBleed(anchor);
      anchor.style.setProperty("text-align", "center", "important");
      image.style.setProperty("max-width", "100%", "important");
      image.style.setProperty("position", "static", "important");
      image.style.setProperty("left", "auto", "important");
      image.style.setProperty("transform", "none", "important");
      image.style.setProperty("margin", "0 auto", "important");
    } else {
      image.style.setProperty("max-width", PREVIEW_VIEWPORT_WIDTH, "important");
      image.style.setProperty("position", "relative", "important");
      image.style.setProperty("left", "50%", "important");
      image.style.setProperty("transform", "translateX(-50%)", "important");
      image.style.setProperty("margin", "14px 0", "important");
    }
    makePreviewGestureFriendly(image);
    return true;
  }
  function previewRange2(document2, locationObject) {
    if (!document2 || !isHdblogHost4(locationObject)) return null;
    const content = findArticleContent(document2);
    if (!content) return null;
    const marker = findPreviewMarker(content);
    if (!marker) return null;
    return { content, marker, boundary: findBoundary(content, marker) };
  }
  function expandHdblogPreviewImages(document2, locationObject = document2?.location) {
    const range = previewRange2(document2, locationObject);
    if (!range) return 0;
    const { content, marker, boundary } = range;
    let expanded = 0;
    const handled = /* @__PURE__ */ new Set();
    [...content.querySelectorAll("a[href]")].filter((anchor) => inPreviewRange2(marker, boundary, anchor)).forEach((anchor) => {
      if (pixhostShowHref(document2, anchor)) return;
      const fullUrl = directImageHref(document2, anchor);
      if (!fullUrl) return;
      let image = anchor.querySelector("img");
      if (!image) {
        image = document2.createElement("img");
        image.alt = normalizeText3(anchor.textContent) || "Preview";
        anchor.replaceChildren(image);
      }
      if (styleExpandedImage(image, wordpressOriginalUrl(document2, fullUrl) || fullUrl)) {
        handled.add(image);
        expanded += 1;
      }
    });
    [...content.querySelectorAll("img")].filter((image) => inPreviewRange2(marker, boundary, image) && !handled.has(image)).forEach((image) => {
      if (styleExpandedImage(image, bestPreviewImageUrl(document2, image))) expanded += 1;
    });
    return expanded;
  }
  async function expandHdblogPixhostPreviewImages(document2, locationObject = document2?.location, gmRequest2 = globalThis.GM_xmlhttpRequest) {
    const range = previewRange2(document2, locationObject);
    if (!range) return 0;
    const { content, marker, boundary } = range;
    const anchors = [...content.querySelectorAll("a[href]")].filter((anchor) => inPreviewRange2(marker, boundary, anchor)).map((anchor) => ({ anchor, showUrl: pixhostShowHref(document2, anchor) })).filter(({ showUrl }) => showUrl);
    const { timeoutMs, retryCount } = getJavclubPreviewLoadingSettings();
    const results = await Promise.all(anchors.map(async ({ anchor, showUrl }) => {
      let image = anchor.querySelector("img");
      const thumbnailUrl2 = previewThumbnailUrl(document2, image);
      const fullUrl = await resolvePixhostShowUrl(
        document2,
        showUrl,
        thumbnailUrl2,
        gmRequest2,
        timeoutMs,
        retryCount
      );
      if (!fullUrl) return false;
      if (!image) {
        image = document2.createElement("img");
        image.alt = normalizeText3(anchor.textContent) || "Preview";
        anchor.replaceChildren(image);
      }
      return styleExpandedImage(image, fullUrl);
    }));
    return results.filter(Boolean).length;
  }
  function installHdblogPreviewImages(document2 = globalThis.document, locationObject = globalThis.location) {
    if (!document2 || !isHdblogHost4(locationObject) || !isHdblogPreviewExpansionEnabled()) return;
    const run = () => {
      if (!isHdblogPreviewExpansionEnabled()) return;
      expandHdblogPreviewImages(document2, locationObject);
      void expandHdblogPixhostPreviewImages(document2, locationObject);
    };
    run();
    const view = document2.defaultView;
    if (!view) return;
    view.setTimeout(run, 400);
    view.setTimeout(run, 1400);
  }

  // src/hdblog-refer.js
  var REQUEST_TIMEOUT4 = 3e4;
  var PREVIEW_BOUNDARY_PATTERN3 = /^(?:downloads?(?:\s+links?)?|links?|magnets?(?:\s+links?)?|torrents?(?:\s+links?)?|password|information|filed\s+under|tagged\s+with|leave\s+a\s+reply|comments?|下载(?:链接)?|下載(?:連結)?|磁力(?:链接|連結)?|种子|種子|解压密码|解壓密碼)\b/i;
  var resolutionCache2 = /* @__PURE__ */ new Map();
  function normalizeText4(value) {
    return String(value ?? "").replace(/\s+/g, " ").trim();
  }
  function isHdblogHostname(hostname) {
    const host = String(hostname ?? "").toLowerCase().replace(/\.$/, "");
    return ["javclub.me", "hdblog.me"].some((domain) => host === domain || host.endsWith(`.${domain}`));
  }
  function absoluteHttpUrl4(value, baseUrl) {
    if (!value || /^(?:data:|blob:|javascript:)/i.test(String(value))) return "";
    try {
      const url = new URL(String(value), baseUrl);
      return /^https?:$/.test(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  }
  function isHdblogReferUrl(value, baseUrl = "https://javclub.me/") {
    const href = absoluteHttpUrl4(value, baseUrl);
    if (!href) return false;
    try {
      const url = new URL(href);
      return isHdblogHostname(url.hostname) && /^\/refer\/[^?#]+/i.test(url.pathname);
    } catch {
      return false;
    }
  }
  function responseHeadersMap(value) {
    const headers = /* @__PURE__ */ new Map();
    String(value ?? "").split(/\r?\n/).forEach((line) => {
      const separator = line.indexOf(":");
      if (separator <= 0) return;
      headers.set(line.slice(0, separator).trim().toLowerCase(), line.slice(separator + 1).trim());
    });
    return headers;
  }
  function htmlRedirectTarget(document2, html, baseUrl) {
    if (!document2 || !html) return "";
    try {
      const parsed = document2.implementation.createHTMLDocument("hdblog-refer");
      parsed.documentElement.innerHTML = String(html);
      const meta = parsed.querySelector("meta[http-equiv]");
      if (meta && /^refresh$/i.test(meta.getAttribute("http-equiv") || "")) {
        const content = meta.getAttribute("content") || "";
        const match = content.match(/(?:^|;)\s*url\s*=\s*["']?([^"']+)\s*$/i);
        const target = absoluteHttpUrl4(match?.[1], baseUrl);
        if (target) return target;
      }
    } catch {
    }
    const scriptMatch = String(html).match(
      /(?:window\.)?location(?:\.href)?\s*=\s*["']([^"']+)["']/i
    );
    return absoluteHttpUrl4(scriptMatch?.[1], baseUrl);
  }
  function targetFromResponse(document2, response, referUrl) {
    const finalUrl = absoluteHttpUrl4(
      response?.finalUrl || response?.responseURL,
      referUrl
    );
    if (finalUrl && finalUrl !== referUrl && !isHdblogReferUrl(finalUrl, referUrl)) {
      return finalUrl;
    }
    const location2 = responseHeadersMap(response?.responseHeaders).get("location");
    const locationUrl = absoluteHttpUrl4(location2, referUrl);
    if (locationUrl && !isHdblogReferUrl(locationUrl, referUrl)) return locationUrl;
    const html = String(response?.responseText ?? response?.response ?? "");
    const htmlTarget = htmlRedirectTarget(document2, html, referUrl);
    return htmlTarget && !isHdblogReferUrl(htmlTarget, referUrl) ? htmlTarget : "";
  }
  function requestReferTarget(document2, referUrl, gmRequest2, referer, timeoutMs = REQUEST_TIMEOUT4) {
    return new Promise((resolve, reject) => {
      if (typeof gmRequest2 !== "function") {
        reject(new Error("\u5F53\u524D userscript \u7BA1\u7406\u5668\u4E0D\u652F\u6301 GM_xmlhttpRequest"));
        return;
      }
      gmRequest2({
        method: "GET",
        url: referUrl,
        responseType: "text",
        timeout: timeoutMs,
        headers: {
          Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
          ...referer ? { Referer: referer } : {}
        },
        onload(response) {
          if (response.status >= 400 || response.status === 0) {
            reject(Object.assign(
              new Error(`JavClub refer \u8BF7\u6C42\u5931\u8D25\uFF08HTTP ${response.status || 0}\uFF09`),
              { status: response.status || 0, retryable: response.status === 0 }
            ));
            return;
          }
          const target = targetFromResponse(document2, response, referUrl);
          if (!target) {
            reject(new Error("JavClub refer \u6CA1\u6709\u8FD4\u56DE\u53EF\u8BC6\u522B\u7684\u8DF3\u8F6C\u5730\u5740"));
            return;
          }
          resolve(target);
        },
        onerror: () => reject(Object.assign(new Error("JavClub refer \u8BF7\u6C42\u53D1\u751F\u7F51\u7EDC\u9519\u8BEF"), { retryable: true })),
        ontimeout: () => reject(Object.assign(new Error("JavClub refer \u8BF7\u6C42\u8D85\u65F6"), { retryable: true }))
      });
    });
  }
  function resolveHdblogReferUrl(document2, referUrl, gmRequest2 = globalThis.GM_xmlhttpRequest, timeoutMs = REQUEST_TIMEOUT4, retryCount = 0) {
    const absoluteReferUrl = absoluteHttpUrl4(referUrl, document2?.baseURI || "https://javclub.me/");
    if (!absoluteReferUrl || !isHdblogReferUrl(absoluteReferUrl, document2?.baseURI)) {
      return Promise.resolve("");
    }
    if (resolutionCache2.has(absoluteReferUrl)) return resolutionCache2.get(absoluteReferUrl);
    const promise = retryJavclubPreviewRequest(
      () => requestReferTarget(
        document2,
        absoluteReferUrl,
        gmRequest2,
        document2?.location?.href,
        timeoutMs
      ),
      retryCount
    ).catch(() => {
      resolutionCache2.delete(absoluteReferUrl);
      return "";
    });
    resolutionCache2.set(absoluteReferUrl, promise);
    return promise;
  }
  function textNodesUnder4(root) {
    const view = root.ownerDocument.defaultView;
    const showText = view?.NodeFilter?.SHOW_TEXT ?? 4;
    const walker = root.ownerDocument.createTreeWalker(root, showText);
    const nodes = [];
    let node = walker.nextNode();
    while (node) {
      const parent = node.parentElement;
      if (parent && !parent.closest("script, style, noscript, textarea")) nodes.push(node);
      node = walker.nextNode();
    }
    return nodes;
  }
  function isAfter4(reference, node) {
    return Boolean(reference?.compareDocumentPosition(node) & 4);
  }
  function findArticleContent2(document2) {
    const article = document2.querySelector(
      "main#genesis-content article.entry, main#genesis-content article, article.entry, article.post, article"
    );
    if (article) {
      return article.querySelector(".entry-content, .post-content, .post-entry, .entry-body") || article;
    }
    return document2.querySelector("main#genesis-content, main, #content") || document2.body;
  }
  function previewRange3(document2, locationObject) {
    if (!document2 || !isHdblogHostname(locationObject?.hostname)) return null;
    const content = findArticleContent2(document2);
    if (!content) return null;
    const nodes = textNodesUnder4(content);
    const marker = nodes.find((node) => /^preview\s*[:：]?$/i.test(normalizeText4(node.nodeValue)));
    if (!marker) return null;
    const textBoundary = nodes.find((node) => isAfter4(marker, node) && (PREVIEW_BOUNDARY_PATTERN3.test(normalizeText4(node.nodeValue)) || /^(?:関連作品|関連記事|関連動画)\s*[:：]?$/i.test(normalizeText4(node.nodeValue)))) || null;
    const relatedBoundary = [...content.querySelectorAll(".yarpp, .yarpp-related, .related-posts")].find((node) => isAfter4(marker, node)) || null;
    const boundary = relatedBoundary && (!textBoundary || isAfter4(relatedBoundary, textBoundary)) ? relatedBoundary : textBoundary;
    return { content, marker, boundary };
  }
  function inPreviewRange3(range, node) {
    if (!range || !isAfter4(range.marker, node)) return false;
    if (node.closest?.(".yarpp, .yarpp-related, .related-posts")) return false;
    return !range.boundary || !isAfter4(range.boundary, node);
  }
  async function resolveHdblogPreviewReferLinks(document2, locationObject = document2?.location, gmRequest2 = globalThis.GM_xmlhttpRequest) {
    const range = previewRange3(document2, locationObject);
    if (!range) return 0;
    const anchors = [...range.content.querySelectorAll("a[href]")].filter((anchor) => inPreviewRange3(range, anchor)).map((anchor) => ({
      anchor,
      referUrl: absoluteHttpUrl4(anchor.getAttribute("href"), document2.baseURI)
    })).filter(({ referUrl }) => isHdblogReferUrl(referUrl, document2.baseURI));
    if (!anchors.length) return 0;
    const { timeoutMs, retryCount } = getJavclubPreviewLoadingSettings();
    const results = await Promise.all(anchors.map(async ({ anchor, referUrl }) => {
      const target = await resolveHdblogReferUrl(document2, referUrl, gmRequest2, timeoutMs, retryCount);
      if (!target) return false;
      anchor.dataset.x1080xHdblogReferUrl = referUrl;
      anchor.href = target;
      return true;
    }));
    const resolved = results.filter(Boolean).length;
    if (resolved) {
      expandHdblogPreviewImages(document2, locationObject);
      await expandHdblogPixhostPreviewImages(document2, locationObject, gmRequest2);
    }
    return resolved;
  }
  function installHdblogReferResolver(document2 = globalThis.document, locationObject = globalThis.location, gmRequest2 = globalThis.GM_xmlhttpRequest) {
    if (!document2 || !isHdblogHostname(locationObject?.hostname) || !isHdblogPreviewExpansionEnabled()) return;
    const run = () => {
      if (!isHdblogPreviewExpansionEnabled()) return;
      void resolveHdblogPreviewReferLinks(document2, locationObject, gmRequest2);
    };
    run();
    const view = document2.defaultView;
    if (!view) return;
    view.setTimeout(run, 500);
    view.setTimeout(run, 1500);
  }

  // src/preview-image-health.js
  var PIXHOST_IMAGE_HOST = /^(?:img\d+|t\d+)\.(?:pixhost\.(?:to|cc|org)|pixho\.st)$/i;
  var IMAGE_CHECK_TIMEOUT = 8e3;
  function isPixhostAssetUrl2(value) {
    try {
      const url = new URL(value);
      return /^https?:$/.test(url.protocol) && PIXHOST_IMAGE_HOST.test(url.hostname) && /^\/(?:images|thumbs)\//i.test(url.pathname);
    } catch {
      return false;
    }
  }
  function isPixhostRemovedPlaceholder(value, width, height) {
    if (!isPixhostAssetUrl2(value)) return false;
    return width >= 240 && width <= 285 && height >= 110 && height <= 155 && width / height >= 1.7 && width / height <= 2.35;
  }
  function checkPixhostPreviewImage(value, document2, timeout = IMAGE_CHECK_TIMEOUT) {
    if (!isPixhostAssetUrl2(value)) return Promise.resolve(true);
    const ImageConstructor = document2?.defaultView?.Image;
    if (typeof ImageConstructor !== "function") return Promise.resolve(true);
    return new Promise((resolve) => {
      const image = new ImageConstructor();
      let settled = false;
      let timer;
      const finish = (valid) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        image.onload = null;
        image.onerror = null;
        resolve(valid);
      };
      image.onload = () => finish(
        image.naturalWidth > 0 && image.naturalHeight > 0 && !isPixhostRemovedPlaceholder(value, image.naturalWidth, image.naturalHeight)
      );
      image.onerror = () => finish(false);
      timer = setTimeout(() => finish(false), timeout);
      image.src = value;
      if (image.complete && image.naturalWidth > 0 && image.naturalHeight > 0) {
        image.onload();
      }
    });
  }
  async function filterPixhostUnavailableImageUrls(result, document2, timeout = IMAGE_CHECK_TIMEOUT) {
    if (!result?.imageUrls?.length) return result;
    const valid = await Promise.all(result.imageUrls.map(
      (url) => checkPixhostPreviewImage(url, document2, timeout)
    ));
    if (valid.every(Boolean)) return result;
    const imageUrls = result.imageUrls.filter((_url, index) => valid[index]);
    console.warn("[x1080x-ex] Pixhost unavailable Preview skipped", {
      code: result.code,
      skipped: result.imageUrls.length - imageUrls.length
    });
    return { ...result, imageUrls };
  }

  // src/agaghhh-preview-official.js
  var AV_WIKI_ORIGIN = "https://av-wiki.net";
  var FANZA_IMAGE_ORIGIN = "https://pics.dmm.co.jp";
  var FANZA_REFERER = "https://www.dmm.co.jp/";
  var MGS_ORIGIN = "https://www.mgstage.com";
  var REQUEST_TIMEOUT5 = 3e4;
  var MAX_PREVIEW_IMAGES = 20;
  var AGAGHHH_OFFICIAL_PREVIEW_FALLBACK_ENABLED_KEY = "x1080x-ex:agaghhh-official-preview-fallback-enabled";
  function normalizeText5(value) {
    return String(value ?? "").replace(/\s+/g, " ").trim();
  }
  function absoluteHttpUrl5(value, baseUrl) {
    if (!value || /^(?:data:|blob:|javascript:)/i.test(String(value))) return "";
    try {
      const url = new URL(String(value), baseUrl);
      return /^https?:$/.test(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  }
  function gmRequest(details, request = globalThis.GM_xmlhttpRequest) {
    return new Promise((resolve, reject) => {
      if (typeof request !== "function") {
        reject(new Error("\u5F53\u524D userscript \u7BA1\u7406\u5668\u4E0D\u652F\u6301 GM_xmlhttpRequest"));
        return;
      }
      request({
        timeout: REQUEST_TIMEOUT5,
        ...details,
        onload: resolve,
        onerror: () => reject(new Error("\u7F51\u7EDC\u8BF7\u6C42\u5931\u8D25")),
        ontimeout: () => reject(new Error("\u7F51\u7EDC\u8BF7\u6C42\u8D85\u65F6"))
      });
    });
  }
  async function requestText2(url, request, options = {}) {
    const response = await gmRequest({
      method: "GET",
      url,
      responseType: "text",
      headers: {
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
        ...options.referer ? { Referer: options.referer } : {},
        ...options.headers || {}
      },
      ...options.cookie ? { cookie: options.cookie } : {}
    }, request);
    if (response.status < 200 || response.status >= 400) {
      throw new Error(`\u8BF7\u6C42\u5931\u8D25\uFF08HTTP ${response.status || 0}\uFF09`);
    }
    return {
      html: String(response.responseText ?? response.response ?? ""),
      finalUrl: response.finalUrl || response.responseURL || url
    };
  }
  async function urlExists(url, request, referer = "") {
    try {
      const response = await gmRequest({
        method: "HEAD",
        url,
        responseType: "text",
        headers: referer ? { Referer: referer } : void 0
      }, request);
      return response.status >= 200 && response.status < 400;
    } catch {
      return false;
    }
  }
  function parseHtml2(html, baseUrl, hostDocument = globalThis.document) {
    const Parser = hostDocument?.defaultView?.DOMParser || globalThis.DOMParser;
    if (typeof Parser !== "function") return null;
    const parsed = new Parser().parseFromString(String(html || ""), "text/html");
    const base = parsed.createElement("base");
    base.href = baseUrl;
    (parsed.head || parsed.documentElement).prepend(base);
    return parsed;
  }
  function codeTokenMatches2(text, code) {
    const target = String(code || "").trim().toUpperCase();
    if (!target) return false;
    const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:^|[^A-Z0-9])${escaped}(?:$|[^A-Z0-9])`, "i").test(normalizeText5(text).toUpperCase());
  }
  function findAvWikiResultUrl(document2, code) {
    if (!document2 || !code) return "";
    const exactPath = `/${String(code).toLowerCase()}/`;
    const anchors = [...document2.querySelectorAll("a[href]")];
    for (const anchor of anchors) {
      const url = absoluteHttpUrl5(anchor.getAttribute("href"), AV_WIKI_ORIGIN);
      if (!url) continue;
      try {
        const parsed = new URL(url);
        if (parsed.origin === AV_WIKI_ORIGIN && parsed.pathname.toLowerCase() === exactPath) return parsed.href;
      } catch {
      }
    }
    for (const anchor of anchors) {
      const article = anchor.closest("article");
      if (!codeTokenMatches2(article?.textContent || anchor.textContent, code)) continue;
      const url = absoluteHttpUrl5(anchor.getAttribute("href"), AV_WIKI_ORIGIN);
      if (!url) continue;
      try {
        const parsed = new URL(url);
        if (parsed.origin === AV_WIKI_ORIGIN && parsed.pathname !== "/") return parsed.href;
      } catch {
      }
    }
    return "";
  }
  function cleanProviderId(value) {
    return normalizeText5(value).replace(/^(?:MGS|FANZA)\s*品番\s*[:：]?\s*/i, "").split(/\s+/, 1)[0].replace(/[，,;；]+$/u, "").trim();
  }
  function labeledValue(document2, labelPattern) {
    if (!document2) return "";
    for (const row of document2.querySelectorAll("tr")) {
      const cells = [...row.querySelectorAll(":scope > th, :scope > td")];
      if (cells.length < 2) continue;
      if (labelPattern.test(normalizeText5(cells[0].textContent))) {
        return cleanProviderId(cells[1].textContent);
      }
    }
    for (const term of document2.querySelectorAll("dt")) {
      if (!labelPattern.test(normalizeText5(term.textContent))) continue;
      return cleanProviderId(term.nextElementSibling?.textContent || "");
    }
    const lines = String(document2.body?.innerText || document2.body?.textContent || "").replace(/\r/g, "").split("\n").map((line) => normalizeText5(line)).filter(Boolean);
    for (let index = 0; index < lines.length; index += 1) {
      if (!labelPattern.test(lines[index])) continue;
      const inline = lines[index].replace(labelPattern, "").replace(/^\s*[:：]\s*/, "");
      if (inline) return cleanProviderId(inline);
      return cleanProviderId(lines[index + 1] || "");
    }
    return "";
  }
  function parseAvWikiProviderIds(document2) {
    return {
      fanzaId: labeledValue(document2, /^FANZA\s*品番\s*[:：]?/i),
      mgsId: labeledValue(document2, /^MGS\s*品番\s*[:：]?/i)
    };
  }
  async function fetchAvWikiProductInfo(code, request, hostDocument) {
    const normalizedCode = String(code || "").trim().toUpperCase();
    if (!normalizedCode) return { code: "", detailUrl: "", fanzaId: "", mgsId: "" };
    const searchUrl = `${AV_WIKI_ORIGIN}/?s=${encodeURIComponent(normalizedCode)}`;
    const search = await requestText2(searchUrl, request, { referer: `${AV_WIKI_ORIGIN}/` });
    const searchDocument = parseHtml2(search.html, search.finalUrl || searchUrl, hostDocument);
    const detailUrl = findAvWikiResultUrl(searchDocument, normalizedCode) || `${AV_WIKI_ORIGIN}/${normalizedCode.toLowerCase()}/`;
    const detail = await requestText2(detailUrl, request, { referer: searchUrl });
    const detailDocument = parseHtml2(detail.html, detail.finalUrl || detailUrl, hostDocument);
    return {
      code: normalizedCode,
      detailUrl,
      ...parseAvWikiProviderIds(detailDocument)
    };
  }
  function fanzaPreviewUrl(fanzaId, index, large = true) {
    const id = String(fanzaId || "").trim();
    if (!id || !Number.isInteger(index) || index < 1) return "";
    const suffix = large ? `jp-${index}.jpg` : `-${index}.jpg`;
    return `${FANZA_IMAGE_ORIGIN}/digital/video/${encodeURIComponent(id)}/${encodeURIComponent(id)}${suffix}`;
  }
  async function fetchFanzaPreviewImages(fanzaId, request = globalThis.GM_xmlhttpRequest) {
    const id = String(fanzaId || "").trim();
    if (!id) return [];
    const urls = [];
    let consecutiveMisses = 0;
    for (let index = 1; index <= MAX_PREVIEW_IMAGES; index += 1) {
      const thumbnail = fanzaPreviewUrl(id, index, false);
      const exists = await urlExists(thumbnail, request, FANZA_REFERER);
      if (exists) {
        urls.push(fanzaPreviewUrl(id, index, true));
        consecutiveMisses = 0;
        continue;
      }
      consecutiveMisses += 1;
      if (urls.length && consecutiveMisses >= 2) break;
      if (!urls.length && index >= 4) break;
    }
    return urls;
  }
  function parseMgsPreviewImages(document2, baseUrl) {
    if (!document2) return [];
    const seen = /* @__PURE__ */ new Set();
    return [...document2.querySelectorAll("a.sample_image[href], .sample_image[href]")].map((element) => absoluteHttpUrl5(element.getAttribute("href"), baseUrl)).filter((url) => url && !seen.has(url) && seen.add(url));
  }
  async function fetchMgsPreviewImages(mgsId, request = globalThis.GM_xmlhttpRequest, hostDocument = globalThis.document) {
    const id = String(mgsId || "").trim();
    if (!id) return { productUrl: "", imageUrls: [] };
    const productUrl = `${MGS_ORIGIN}/product/product_detail/${encodeURIComponent(id)}/`;
    const response = await requestText2(productUrl, request, {
      referer: `${MGS_ORIGIN}/`,
      cookie: "adc=1; coc=1",
      headers: { "Accept-Language": "ja-JP" }
    });
    const document2 = parseHtml2(response.html, response.finalUrl || productUrl, hostDocument);
    return {
      productUrl,
      imageUrls: parseMgsPreviewImages(document2, response.finalUrl || productUrl)
    };
  }
  function isOfficialPreviewFallbackEnabled() {
    if (typeof GM_getValue !== "function") return true;
    return GM_getValue(AGAGHHH_OFFICIAL_PREVIEW_FALLBACK_ENABLED_KEY, true) !== false;
  }
  async function fetchOfficialPreviewFallbackForCode(code, request = globalThis.GM_xmlhttpRequest, hostDocument = globalThis.document) {
    const info = await fetchAvWikiProductInfo(code, request, hostDocument);
    if (!info.code) return { code: "", sourceName: "", sourceUrl: "", referer: "", imageUrls: [] };
    if (info.fanzaId) {
      try {
        const imageUrls = await fetchFanzaPreviewImages(info.fanzaId, request);
        if (imageUrls.length) {
          return {
            code: info.code,
            sourceName: "FANZA",
            sourceUrl: info.detailUrl,
            referer: FANZA_REFERER,
            imageUrls
          };
        }
      } catch (error) {
        console.warn("[x1080x-ex] FANZA preview fallback failed", {
          code: info.code,
          error: error?.message || String(error)
        });
      }
    }
    if (info.mgsId) {
      try {
        const mgs = await fetchMgsPreviewImages(info.mgsId, request, hostDocument);
        if (mgs.imageUrls.length) {
          return {
            code: info.code,
            sourceName: "MGStage",
            sourceUrl: mgs.productUrl || info.detailUrl,
            referer: mgs.productUrl || `${MGS_ORIGIN}/`,
            imageUrls: mgs.imageUrls
          };
        }
      } catch (error) {
        console.warn("[x1080x-ex] MGStage preview fallback failed", {
          code: info.code,
          error: error?.message || String(error)
        });
      }
    }
    return {
      code: info.code,
      sourceName: "",
      sourceUrl: info.detailUrl,
      referer: "",
      imageUrls: []
    };
  }
  function injectOfficialPreviewFallbackSetting(document2 = globalThis.document) {
    const overlay = document2?.getElementById("x1080x-ex-settings-panel");
    const form = overlay?.shadowRoot?.querySelector("form") || overlay?.querySelector("form");
    const master = form?.querySelector('[data-setting="hdblog-preview"]');
    if (!form || !master) return false;
    const masterLabel = master.closest("label");
    const strong = masterLabel?.querySelector("strong");
    const small = masterLabel?.querySelector("small");
    if (strong) strong.textContent = "\u663E\u793A\u5927\u9884\u89C8\u56FE";
    if (small) small.textContent = "\u4F18\u5148\u6309\u756A\u53F7\u641C\u7D22 hdblog\uFF1B\u6CA1\u6709\u53EF\u7528 Preview \u65F6\u4F9D\u6B21\u5C1D\u8BD5 JavFree\uFF0C\u518D\u5C1D\u8BD5\u5B98\u65B9\u540E\u5907\u6E90\u3002";
    let input = form.querySelector('[data-setting="official-preview-fallback"]');
    if (!input) {
      const label = document2.createElement("label");
      label.style.cssText = "display:flex;align-items:flex-start;gap:9px;margin:-3px 0 13px 24px";
      label.innerHTML = `
      <input data-setting="official-preview-fallback" type="checkbox" style="margin-top:3px">
      <span><strong>\u5B98\u65B9\u540E\u5907\u9884\u89C8\u56FE\uFF08FANZA / MGStage\uFF09</strong><small style="display:block;margin-top:2px;color:#666">\u4EC5\u5728 hdblog \u548C JavFree \u90FD\u6CA1\u6709\u53EF\u7528 Preview \u65F6\u542F\u7528\uFF0C\u987A\u5E8F\u4E3A FANZA \u5B98\u65B9\u56FE\u7247 CDN \u2192 MGStage \u5B98\u65B9\u5546\u54C1\u9875\u3002</small></span>`;
      const javfreeLabel = form.querySelector('[data-setting="javfree-preview-fallback"]')?.closest("label");
      (javfreeLabel || masterLabel)?.after(label);
      input = label.querySelector('[data-setting="official-preview-fallback"]');
    }
    input.checked = isOfficialPreviewFallbackEnabled();
    const syncDisabled = () => {
      input.disabled = !master.checked;
    };
    syncDisabled();
    if (master.dataset.x1080xOfficialFallbackBound !== "1") {
      master.dataset.x1080xOfficialFallbackBound = "1";
      master.addEventListener("change", syncDisabled);
    }
    if (form.dataset.x1080xOfficialFallbackBound !== "1") {
      form.dataset.x1080xOfficialFallbackBound = "1";
      form.addEventListener("submit", () => {
        if (typeof GM_setValue === "function") {
          GM_setValue(AGAGHHH_OFFICIAL_PREVIEW_FALLBACK_ENABLED_KEY, input.checked);
        }
      }, true);
    }
    return true;
  }
  function installOfficialPreviewFallbackSetting(document2 = globalThis.document, locationObject = globalThis.location) {
    if (!document2 || !isAgaghhhHost(locationObject)) return null;
    if (injectOfficialPreviewFallbackSetting(document2)) return null;
    const Observer = document2.defaultView?.MutationObserver || globalThis.MutationObserver;
    if (typeof Observer !== "function" || !document2.body) return null;
    const observer = new Observer(() => injectOfficialPreviewFallbackSetting(document2));
    observer.observe(document2.body, { childList: true, subtree: true });
    return observer;
  }

  // src/agaghhh-hdblog-preview.js
  installOfficialPreviewFallbackSetting();
  var HDBLOG_ORIGIN = "https://javclub.me";
  var HDBLOG_BLOCKED_KEYWORDS_KEY2 = "x1080x-ex:hdblog-blocked-keywords";
  var DEFAULT_HDBLOG_BLOCKED_KEYWORDS2 = "\u30E2\u30B6\u30A4\u30AF\u7834\u58CA";
  var HDBLOG_PREVIEW_TIMEOUT_KEY = "x1080x-ex:hdblog-preview-request-timeout-ms";
  var HDBLOG_PREVIEW_RETRIES_KEY = "x1080x-ex:hdblog-preview-retry-count";
  var DEFAULT_HDBLOG_PREVIEW_TIMEOUT_MS = 3e4;
  var DEFAULT_HDBLOG_PREVIEW_RETRIES = 2;
  var REQUEST_TIMEOUT6 = DEFAULT_HDBLOG_PREVIEW_TIMEOUT_MS;
  var previewLookups = /* @__PURE__ */ new WeakMap();
  function getHdblogPreviewLoadingSettings() {
    const read2 = typeof GM_getValue === "function" ? GM_getValue : (_key, fallback) => fallback;
    const timeoutMs = Number(read2(HDBLOG_PREVIEW_TIMEOUT_KEY, DEFAULT_HDBLOG_PREVIEW_TIMEOUT_MS));
    const retries = Number(read2(HDBLOG_PREVIEW_RETRIES_KEY, DEFAULT_HDBLOG_PREVIEW_RETRIES));
    return {
      timeoutMs: Number.isInteger(timeoutMs) && timeoutMs >= 3e3 && timeoutMs <= 12e4 ? timeoutMs : DEFAULT_HDBLOG_PREVIEW_TIMEOUT_MS,
      retryCount: Number.isInteger(retries) && retries >= 0 && retries <= 5 ? retries : DEFAULT_HDBLOG_PREVIEW_RETRIES
    };
  }
  var CONTAINER_ID = "x1080x-ex-agaghhh-hdblog-preview";
  var PREVIEW_IMAGE_ATTR = "data-x1080x-hdblog-preview-url";
  var IMAGE_EXTENSION_PATTERN4 = /\.(?:jpe?g|png|webp|gif|avif)(?:[?#]|$)/i;
  var PREVIEW_BOUNDARY_PATTERN4 = /^(?:btfile|katfile|freedl|rapidgator|downloads?(?:\s+links?)?|links?|magnets?(?:\s+links?)?|torrents?(?:\s+links?)?|password|information|filed\s+under|tagged\s+with|leave\s+a\s+reply|comments?|下载(?:链接)?|下載(?:連結)?|磁力(?:链接|連結)?|种子|種子|解压密码|解壓密碼)\b/i;
  var RELATED_CONTENT_SELECTOR2 = '.yarpp, .yarpp-related, .yarpp-custom-thumbnails, .related-posts, .related-posts-container, [class*="related-posts"]';
  var RELATED_HEADING_PATTERN = /^(?:関連作品|関連記事|関連動画|Related(?:\s+(?:Posts|Articles|Videos|Works))?)\s*[:：]?$/i;
  function normalizeText6(value) {
    return String(value ?? "").replace(/\s+/g, " ").trim();
  }
  function absoluteHttpUrl6(value, baseUrl) {
    if (!value || /^(?:data:|blob:|javascript:)/i.test(String(value))) return "";
    try {
      const url = new URL(String(value), baseUrl);
      return /^https?:$/.test(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  }
  function requestText3(url, gmRequest2, referer = "", timeoutMs = REQUEST_TIMEOUT6) {
    return new Promise((resolve, reject) => {
      if (typeof gmRequest2 !== "function") {
        reject(new Error("\u5F53\u524D userscript \u7BA1\u7406\u5668\u4E0D\u652F\u6301 GM_xmlhttpRequest"));
        return;
      }
      gmRequest2({
        method: "GET",
        url,
        responseType: "text",
        timeout: timeoutMs,
        headers: {
          Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
          ...referer ? { Referer: referer } : {}
        },
        onload(response) {
          if (response.status >= 400 || response.status === 0) {
            const error = new Error(`\u8BF7\u6C42\u5931\u8D25\uFF08HTTP ${response.status || 0}\uFF09`);
            error.status = response.status;
            reject(error);
            return;
          }
          resolve({
            html: String(response.responseText ?? response.response ?? ""),
            finalUrl: response.finalUrl || response.responseURL || url,
            responseHeaders: response.responseHeaders || ""
          });
        },
        onerror: () => reject(new Error("\u7F51\u7EDC\u8BF7\u6C42\u5931\u8D25")),
        ontimeout: () => reject(new Error("\u7F51\u7EDC\u8BF7\u6C42\u8D85\u65F6"))
      });
    });
  }
  function parseHtml3(html, baseUrl, hostDocument = globalThis.document) {
    const Parser = hostDocument?.defaultView?.DOMParser || globalThis.DOMParser;
    if (typeof Parser !== "function") return null;
    const parsed = new Parser().parseFromString(String(html || ""), "text/html");
    const base = parsed.createElement("base");
    base.href = baseUrl;
    (parsed.head || parsed.documentElement).prepend(base);
    return parsed;
  }
  function getHdblogBlockedKeywords() {
    if (typeof GM_getValue === "function" && GM_getValue("x1080x-ex:hdblog-search-filter-enabled", true) === false) return [];
    const stored = typeof GM_getValue === "function" ? GM_getValue(HDBLOG_BLOCKED_KEYWORDS_KEY2, null) : null;
    return parseBlockedKeywords(
      stored === null || stored === void 0 ? DEFAULT_HDBLOG_BLOCKED_KEYWORDS2 : stored
    );
  }
  function codeTokenMatches3(title, code) {
    const normalized = normalizeText6(title).toUpperCase();
    const target = String(code || "").trim().toUpperCase();
    if (!target) return false;
    const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:^|[^A-Z0-9])${escaped}(?:$|[^A-Z0-9])`, "i").test(normalized);
  }
  function chooseHdblogSearchResult(candidates, code, keywords = getHdblogBlockedKeywords()) {
    const { blocked, remaining } = filterSearchCandidates(candidates, keywords);
    if (!remaining.length) return { blocked, remaining, selected: null };
    if (remaining.length === 1) return { blocked, remaining, selected: remaining[0] };
    const slug = String(code || "").trim().toLowerCase();
    const exactSlug = remaining.filter((candidate) => {
      try {
        const parts = new URL(candidate.url).pathname.toLowerCase().split("/").filter(Boolean);
        return parts.at(-1) === slug;
      } catch {
        return false;
      }
    });
    if (exactSlug.length === 1) return { blocked, remaining, selected: exactSlug[0] };
    const exactTitle = remaining.filter((candidate) => codeTokenMatches3(candidate.title, code));
    if (exactTitle.length === 1) return { blocked, remaining, selected: exactTitle[0] };
    if (exactTitle.length > 1) {
      const isWatermarked = (candidate) => /\bwith\s+watermark\b|(?:带|含|有)水印|ウォーターマーク/iu.test(
        candidate.article?.querySelector(".entry-content, .entry-summary")?.textContent || candidate.article?.textContent || candidate.title || ""
      );
      const ranked = [...exactTitle].sort((a, b) => Number(isWatermarked(a)) - Number(isWatermarked(b)));
      return { blocked, remaining, selected: ranked[0], alternates: ranked.slice(1) };
    }
    return { blocked, remaining, selected: null };
  }
  function responseHeader(value, name) {
    const lower = String(name || "").toLowerCase();
    const line = String(value || "").split(/\r?\n/).find((entry) => {
      const separator = entry.indexOf(":");
      return separator > 0 && entry.slice(0, separator).trim().toLowerCase() === lower;
    });
    return line ? line.slice(line.indexOf(":") + 1).trim() : "";
  }
  function redirectFromHtml(html, baseUrl, hostDocument) {
    const parsed = parseHtml3(html, baseUrl, hostDocument);
    const meta = parsed?.querySelector("meta[http-equiv]");
    if (meta && /^refresh$/i.test(meta.getAttribute("http-equiv") || "")) {
      const content = meta.getAttribute("content") || "";
      const match = content.match(/(?:^|;)\s*url\s*=\s*["']?([^"']+)\s*$/i);
      const target = absoluteHttpUrl6(match?.[1], baseUrl);
      if (target) return target;
    }
    const scriptMatch = String(html).match(
      /(?:window\.)?location(?:\.href)?\s*=\s*["']([^"']+)["']/i
    );
    return absoluteHttpUrl6(scriptMatch?.[1], baseUrl);
  }
  async function resolveHdblogReferTarget(document2, referUrl, articleUrl, gmRequest2, timeoutMs = REQUEST_TIMEOUT6) {
    try {
      const response = await requestText3(referUrl, gmRequest2, articleUrl, timeoutMs);
      const finalUrl = absoluteHttpUrl6(response.finalUrl, referUrl);
      if (finalUrl && finalUrl !== referUrl && !isHdblogReferUrl(finalUrl, referUrl)) {
        return finalUrl;
      }
      const location2 = absoluteHttpUrl6(responseHeader(response.responseHeaders, "location"), referUrl);
      if (location2 && !isHdblogReferUrl(location2, referUrl)) return location2;
      const htmlTarget = redirectFromHtml(response.html, referUrl, document2);
      return htmlTarget && !isHdblogReferUrl(htmlTarget, referUrl) ? htmlTarget : "";
    } catch {
      return "";
    }
  }
  function previewThumbnailUrl2(document2, image) {
    const candidates = [
      image?.currentSrc,
      image?.getAttribute("src"),
      image?.getAttribute("data-original"),
      image?.getAttribute("data-lazy-src"),
      image?.getAttribute("data-src")
    ];
    for (const candidate of candidates) {
      const url = absoluteHttpUrl6(candidate, document2.baseURI);
      if (url) return url;
    }
    return "";
  }
  function wordpressOriginalUrl2(value) {
    const href = absoluteHttpUrl6(value, HDBLOG_ORIGIN);
    if (!href) return "";
    try {
      const url = new URL(href);
      if (!/(?:\/wp-content\/uploads\/|\/uploads\/)/i.test(url.pathname)) return "";
      url.pathname = url.pathname.replace(
        /-\d{2,5}x\d{2,5}(?=\.(?:jpe?g|png|webp|gif|avif)$)/i,
        ""
      );
      return url.href;
    } catch {
      return "";
    }
  }
  function largestSrcsetUrl3(document2, value) {
    return String(value ?? "").split(",").map((part) => part.trim()).filter(Boolean).map((part, order) => {
      const match = part.match(/^(.*?)\s+(\d+(?:\.\d+)?)(w|x)$/i);
      const rawUrl = match ? match[1] : part.split(/\s+/, 1)[0];
      const amount = match ? Number(match[2]) : order;
      const score = match?.[3]?.toLowerCase() === "x" ? amount * 1e5 : amount;
      const url = absoluteHttpUrl6(rawUrl, document2.baseURI);
      return url ? { url, score } : null;
    }).filter(Boolean).sort((a, b) => b.score - a.score)[0]?.url || "";
  }
  function pixhostAssetIdentity(value, baseUrl) {
    const href = absoluteHttpUrl6(value, baseUrl);
    if (!href) return "";
    try {
      const url = new URL(href);
      const hostname = url.hostname.toLowerCase().replace(/^www\./, "");
      const isPixhostHost = /^(?:(?:t|img)\d+\.)?(?:pixhost\.(?:to|cc|org)|pixho\.st)$/i.test(hostname);
      if (!isPixhostHost) return "";
      const match = url.pathname.match(/^\/(?:show|images|thumbs)\/(\d+)\/([^/?#]+)$/i);
      if (!match) return "";
      return `pixhost:${match[1]}/${match[2].toLowerCase()}`;
    } catch {
      return "";
    }
  }
  function existingPixhostAssets(content) {
    const identities = /* @__PURE__ */ new Set();
    if (!content) return identities;
    const add = (value) => {
      const identity = pixhostAssetIdentity(value, content.ownerDocument?.baseURI);
      if (identity) identities.add(identity);
    };
    for (const anchor of content.querySelectorAll("a[href]")) add(anchor.getAttribute("href"));
    for (const image of content.querySelectorAll("img")) {
      add(image.currentSrc);
      add(image.getAttribute("src"));
      add(image.getAttribute("data-original"));
      add(image.getAttribute("data-lazy-src"));
      add(image.getAttribute("data-src"));
    }
    return identities;
  }
  function bestImageUrl(document2, image) {
    if (!image) return "";
    const anchorHref = absoluteHttpUrl6(image.closest("a[href]")?.getAttribute("href"), document2.baseURI);
    const directAnchorHref = anchorHref && !isPixhostShowUrl(anchorHref, document2.baseURI) && IMAGE_EXTENSION_PATTERN4.test(anchorHref) ? anchorHref : "";
    const candidates = [
      directAnchorHref,
      image.getAttribute("data-orig-file"),
      image.getAttribute("data-original"),
      image.getAttribute("data-lazy-src"),
      image.getAttribute("data-src"),
      image.currentSrc,
      image.getAttribute("src")
    ];
    for (const candidate of candidates) {
      const url = absoluteHttpUrl6(candidate, document2.baseURI);
      if (!url) continue;
      return wordpressOriginalUrl2(url) || url;
    }
    const srcset = largestSrcsetUrl3(
      document2,
      image.getAttribute("data-srcset") || image.getAttribute("data-lazy-srcset") || image.getAttribute("srcset")
    );
    return wordpressOriginalUrl2(srcset) || srcset;
  }
  function textNodesUnder5(root) {
    const view = root.ownerDocument.defaultView;
    const showText = view?.NodeFilter?.SHOW_TEXT ?? 4;
    const walker = root.ownerDocument.createTreeWalker(root, showText);
    const nodes = [];
    let node = walker.nextNode();
    while (node) {
      const parent = node.parentElement;
      if (parent && !parent.closest("script, style, noscript, textarea")) nodes.push(node);
      node = walker.nextNode();
    }
    return nodes;
  }
  function isAfter5(reference, node) {
    return Boolean(reference?.compareDocumentPosition(node) & 4);
  }
  function previewRange4(document2) {
    const article = document2.querySelector(
      "main#genesis-content article.entry, main#genesis-content article, article.entry, article.post, article"
    );
    const content = article?.querySelector(".entry-content, .post-content, .post-entry, .entry-body") || article || document2.querySelector("main#genesis-content, main, #content") || document2.body;
    if (!content) return null;
    const nodes = textNodesUnder5(content);
    const marker = nodes.find((node) => /^preview\s*[:：]?$/i.test(normalizeText6(node.nodeValue)));
    if (!marker) return null;
    const textBoundary = nodes.find((node) => isAfter5(marker, node) && (PREVIEW_BOUNDARY_PATTERN4.test(normalizeText6(node.nodeValue)) || RELATED_HEADING_PATTERN.test(normalizeText6(node.nodeValue)))) || null;
    const relatedBoundary = [...content.querySelectorAll(RELATED_CONTENT_SELECTOR2)].find((node) => isAfter5(marker, node)) || null;
    const boundary = relatedBoundary && (!textBoundary || isAfter5(relatedBoundary, textBoundary)) ? relatedBoundary : textBoundary;
    return { content, marker, boundary };
  }
  function inPreviewRange4(range, node) {
    if (!range || !isAfter5(range.marker, node)) return false;
    const element = node.nodeType === 1 ? node : node.parentElement;
    if (element?.closest?.(RELATED_CONTENT_SELECTOR2)) return false;
    return !range.boundary || !isAfter5(range.boundary, node);
  }
  async function collectHdblogPreviewImageUrls(document2, articleUrl, gmRequest2, healthDocument = null, timeoutMs = REQUEST_TIMEOUT6) {
    const range = previewRange4(document2);
    if (!range) return [];
    const handledImages = /* @__PURE__ */ new Set();
    const candidates = [];
    for (const anchor of [...range.content.querySelectorAll("a[href]")].filter((node) => inPreviewRange4(range, node))) {
      const image = anchor.querySelector("img");
      if (image) handledImages.add(image);
      candidates.push({
        kind: "anchor",
        anchor,
        image,
        href: absoluteHttpUrl6(anchor.getAttribute("href"), document2.baseURI),
        thumbUrl: previewThumbnailUrl2(document2, image),
        values: [
          image?.getAttribute("src"),
          image?.getAttribute("data-original"),
          image?.getAttribute("data-lazy-src"),
          image?.getAttribute("data-src")
        ]
      });
    }
    for (const image of [...range.content.querySelectorAll("img")].filter((node) => inPreviewRange4(range, node) && !handledImages.has(node))) {
      candidates.push({
        kind: "image",
        image,
        directUrl: bestImageUrl(document2, image),
        values: [
          image.currentSrc,
          image.getAttribute("src"),
          image.getAttribute("data-original"),
          image.getAttribute("data-lazy-src"),
          image.getAttribute("data-src")
        ]
      });
    }
    const resolveCandidates = async (items) => {
      const urls = [];
      const seen = /* @__PURE__ */ new Set();
      const add = (value) => {
        const url = absoluteHttpUrl6(value, articleUrl);
        if (!url) return;
        const key = pixhostAssetIdentity(url, articleUrl) || url;
        if (seen.has(key)) return;
        seen.add(key);
        urls.push(url);
      };
      const resolveOne = async (candidate) => {
        if (candidate.kind === "image") {
          return candidate.directUrl || bestImageUrl(document2, candidate.image);
        }
        let target = candidate.href;
        const image = candidate.image;
        const thumbnail = candidate.thumbUrl;
        if (isHdblogReferUrl(target, document2.baseURI)) {
          target = await resolveHdblogReferTarget(document2, target, articleUrl, gmRequest2, timeoutMs);
        }
        const pixhostShowTarget = target && isPixhostShowUrl(target, document2.baseURI);
        if (pixhostShowTarget) {
          target = await resolvePixhostShowUrl(document2, target, thumbnail, gmRequest2, timeoutMs);
          if (!target) return null;
        }
        if (target && (IMAGE_EXTENSION_PATTERN4.test(target) || /^https?:\/\/img\d+\./i.test(target))) {
          return wordpressOriginalUrl2(target) || target;
        }
        return image ? bestImageUrl(document2, image) : null;
      };
      const resolved = new Array(items.length);
      let next = 0;
      const worker = async () => {
        while (next < items.length) {
          const index = next++;
          resolved[index] = await resolveOne(items[index]);
        }
      };
      await Promise.all(Array.from({ length: Math.min(3, items.length) }, worker));
      resolved.forEach((url) => {
        if (url) add(url);
      });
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
  function hdblogSearchCodeForThreadCode(code) {
    const normalized = String(code || "").trim().toUpperCase();
    const fc2 = normalized.match(/^FC2-(?:PPV-)?(\d{5,9})$/i);
    if (fc2) return fc2[1];
    const uncensored = normalized.match(/^[A-Z0-9]{2,12}-(\d{6}[-_]\d{3,4})$/i);
    return uncensored?.[1] || normalized;
  }
  var ARTICLE_CACHE_KEY = "x1080x-ex:javclub-preview-articles";
  var ARTICLE_TTL = 30 * 60 * 1e3;
  function recentArticles() {
    try {
      const now = Date.now();
      return GM_getValue(ARTICLE_CACHE_KEY, []).filter((entry) => entry && entry.time <= now && now - entry.time < ARTICLE_TTL && typeof entry.url === "string" && entry.url.startsWith(HDBLOG_ORIGIN + "/") && isHdblogArticleUrl(entry.url));
    } catch {
      return [];
    }
  }
  function rememberArticle(key, url) {
    try {
      const entries = recentArticles().filter((entry) => entry.key !== key);
      if (url) entries.unshift({ key, url, time: Date.now() });
      GM_setValue(ARTICLE_CACHE_KEY, entries.slice(0, 40));
    } catch {
    }
  }
  async function fetchHdblogPreviewForCode(code, gmRequest2 = globalThis.GM_xmlhttpRequest, hostDocument = globalThis.document, verifyImages = false, options = {}) {
    const normalizedCode = String(code || "").trim().toUpperCase();
    if (!normalizedCode) return { code: "", articleUrl: "", imageUrls: [], blocked: [], remaining: [] };
    const searchCode = hdblogSearchCodeForThreadCode(normalizedCode);
    const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT6;
    const retryCount = options.retryCount ?? 0;
    const wait = options.wait ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
    const keywords = getHdblogBlockedKeywords();
    const searchUrl = `${HDBLOG_ORIGIN}/?s=${encodeURIComponent(searchCode)}`;
    const cacheKey = JSON.stringify([normalizedCode, keywords]);
    const cached = verifyImages && typeof GM_getValue === "function" && recentArticles().find((entry) => entry.key === cacheKey);
    if (cached) {
      try {
        const response = await requestText3(cached.url, gmRequest2, searchUrl, timeoutMs);
        const article = parseHtml3(response.html, response.finalUrl || cached.url, hostDocument);
        const title = normalizeText6(article?.querySelector("main#genesis-content article.entry h1.entry-title")?.textContent);
        if (codeTokenMatches3(title, searchCode) && chooseHdblogSearchResult([{ title, url: cached.url }], searchCode, keywords).selected) {
          const imageUrls2 = await collectHdblogPreviewImageUrls(article, cached.url, gmRequest2, hostDocument, timeoutMs);
          if (imageUrls2.length) return {
            code: normalizedCode,
            articleUrl: cached.url,
            imageUrls: imageUrls2,
            blocked: [],
            remaining: [{ title, url: cached.url }]
          };
        }
      } catch (error) {
        if (error?.status === 403 || error?.status === 429) throw error;
      }
      rememberArticle(cacheKey, null);
    }
    const searchResponse = await requestText3(searchUrl, gmRequest2, `${HDBLOG_ORIGIN}/`, timeoutMs);
    const searchDocument = parseHtml3(searchResponse.html, searchResponse.finalUrl || searchUrl, hostDocument);
    if (!searchDocument) return { code: normalizedCode, articleUrl: "", imageUrls: [], blocked: [], remaining: [] };
    const candidates = collectHdblogSearchResults(searchDocument);
    if (!candidates.length && isHdblogArticleUrl(searchResponse.finalUrl)) {
      const title = normalizeText6(searchDocument.querySelector("main#genesis-content article.entry h1.entry-title")?.textContent);
      if (title && codeTokenMatches3(title, searchCode)) {
        candidates.push({ url: searchResponse.finalUrl, title });
      }
    }
    const selection = chooseHdblogSearchResult(candidates, searchCode, keywords);
    if (!selection.selected) {
      return { code: normalizedCode, articleUrl: "", imageUrls: [], ...selection };
    }
    const articles = [selection.selected, ...selection.alternates || []].slice(0, 4);
    let articleUrl = articles[0].url;
    let imageUrls = [];
    for (const candidate of articles) {
      articleUrl = candidate.url;
      for (let attempt = 0; attempt <= retryCount; attempt += 1) {
        let shouldRetry = false;
        try {
          let articleDocument = attempt === 0 && articleUrl === searchResponse.finalUrl && previewRange4(searchDocument) ? searchDocument : null;
          if (!articleDocument) {
            const response = await requestText3(articleUrl, gmRequest2, searchUrl, timeoutMs);
            articleDocument = parseHtml3(response.html, response.finalUrl || articleUrl, hostDocument);
          }
          if (!articleDocument || !previewRange4(articleDocument)) break;
          imageUrls = await collectHdblogPreviewImageUrls(
            articleDocument,
            articleUrl,
            gmRequest2,
            verifyImages ? hostDocument : null,
            timeoutMs
          );
          if (imageUrls.length) {
            if (verifyImages && typeof GM_setValue === "function" && codeTokenMatches3(candidate.title, searchCode) && isHdblogArticleUrl(articleUrl)) rememberArticle(cacheKey, articleUrl);
            break;
          }
          shouldRetry = true;
        } catch (error) {
          shouldRetry = true;
          console.warn("[x1080x-ex] matched JavClub article Preview loading failed", {
            code: normalizedCode,
            articleUrl,
            attempt: attempt + 1,
            error: error?.message || String(error)
          });
          if (error?.status === 403 || error?.status === 429) {
            return { code: normalizedCode, articleUrl, imageUrls: [], ...selection };
          }
        }
        if (!shouldRetry || attempt >= retryCount) break;
        await wait(Math.min(500 * (attempt + 1), 2e3));
      }
      if (imageUrls.length) break;
    }
    return { code: normalizedCode, articleUrl, imageUrls, ...selection };
  }
  function threadCode(document2) {
    return parseThreadTitle(getThreadHeadingText(document2)).code;
  }
  function firstPostContent(document2) {
    const firstPost = [...document2.querySelectorAll('#postlist [id^="post_"]')].find((element) => /^post_\d+$/i.test(element.id)) || document2.querySelector("#postlist > div, #postlist") || document2.querySelector("#first-post");
    return firstPost?.querySelector('[id^="postmessage_"], .t_f, .post-text, .post-content') || firstPost || null;
  }
  function isThreadPage(locationObject) {
    try {
      const url = new URL(locationObject?.href || "");
      return /^\/resources\/[a-z0-9]+\/?$/i.test(url.pathname) || url.searchParams.get("mod") === "viewthread" && url.searchParams.has("tid");
    } catch {
      return false;
    }
  }
  function renderAgaghhhHdblogPreview(document2, result) {
    if (!document2 || !result?.imageUrls?.length || document2.getElementById(CONTAINER_ID)) return null;
    const content = firstPostContent(document2);
    if (!content) return null;
    const existingAssets = existingPixhostAssets(content);
    const seenResultAssets = /* @__PURE__ */ new Set();
    const imageUrls = result.imageUrls.filter((value) => {
      const url = absoluteHttpUrl6(value, document2.baseURI);
      if (!url) return false;
      const identity = pixhostAssetIdentity(url, document2.baseURI);
      const key = identity || url;
      if (identity && existingAssets.has(identity)) return false;
      if (seenResultAssets.has(key)) return false;
      seenResultAssets.add(key);
      return true;
    });
    if (!imageUrls.length) return null;
    const section = document2.createElement("section");
    section.id = CONTAINER_ID;
    section.style.cssText = "clear:both;margin:24px 0 8px;padding:16px 0 0;border-top:1px solid #ddd";
    const heading = document2.createElement("div");
    heading.style.cssText = "margin:0 0 12px;font-size:15px;font-weight:700;color:#444";
    const source = document2.createElement("a");
    source.href = result.sourceUrl || result.articleUrl || "#";
    source.target = "_blank";
    source.rel = "noopener noreferrer";
    source.textContent = `${result.sourceName || "JavClub"} Preview \xB7 ${result.code}`;
    source.style.cssText = "color:inherit;text-decoration:none";
    heading.append(source);
    section.append(heading);
    const previewReferer = result.referer || result.articleUrl || result.sourceUrl || "";
    imageUrls.forEach((url, index) => {
      const anchor = document2.createElement("a");
      anchor.href = url;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      anchor.style.cssText = "display:block;clear:both;margin:14px 0;text-align:center";
      const image = document2.createElement("img");
      image.src = url;
      image.alt = `${result.code} Preview ${index + 1}`;
      image.loading = index === 0 ? "eager" : "lazy";
      image.decoding = "async";
      image.setAttribute(PREVIEW_IMAGE_ATTR, url);
      if (previewReferer) image.setAttribute("data-x1080x-preview-referer", previewReferer);
      image.style.cssText = "display:block;width:auto;height:auto;max-width:100%;margin:0 auto;object-fit:contain";
      anchor.append(image);
      makePreviewGestureFriendly(image);
      section.append(anchor);
    });
    content.append(section);
    section.querySelectorAll("img").forEach((image) => {
      void preparePreviewForNativeSave(image);
    });
    return section;
  }
  async function fetchHdblogPreviewWithRetries(code, gmRequest2 = globalThis.GM_xmlhttpRequest, hostDocument = globalThis.document, settings = getHdblogPreviewLoadingSettings()) {
    return fetchHdblogPreviewForCode(
      code,
      gmRequest2,
      hostDocument,
      true,
      {
        timeoutMs: settings.timeoutMs,
        retryCount: settings.retryCount
      }
    );
  }
  function pendingAgaghhhHdblogPreview(document2, pageUrl = document2?.location?.href) {
    const cached = previewLookups.get(document2);
    if (!cached?.promise || !pageUrl || !cached.key.startsWith(`${pageUrl}::`)) return null;
    return cached.promise;
  }
  async function installAgaghhhHdblogPreview(document2 = globalThis.document, locationObject = globalThis.location, gmRequest2 = globalThis.GM_xmlhttpRequest) {
    if (!document2 || !isThreadPage(locationObject) || !isX1080xPreviewEnabled()) return null;
    const code = threadCode(document2);
    if (!code || !firstPostContent(document2)) return null;
    const pageUrl = document2.location?.href || locationObject?.href || "";
    const key = `${pageUrl}::${code}`;
    const section = document2.getElementById(CONTAINER_ID);
    if (section && section.dataset.x1080xPreviewKey === key) return section;
    if (section) section.remove();
    const cached = previewLookups.get(document2);
    if (cached?.key === key) {
      if (cached.promise) return cached.promise;
      const restored = renderAgaghhhHdblogPreview(document2, cached.result);
      if (restored) restored.dataset.x1080xPreviewKey = key;
      return restored;
    }
    const task = (async () => {
      let result = null;
      try {
        result = await fetchHdblogPreviewWithRetries(code, gmRequest2, document2);
      } catch (error) {
        console.warn("[x1080x-ex] JavClub Preview search/loading failed", {
          code,
          error: error?.message || String(error)
        });
      }
      if (!result?.imageUrls?.length && isAgaghhhJavfreePreviewFallbackEnabled()) {
        try {
          result = await fetchJavfreePreviewForCode(code, gmRequest2, document2);
          result = await filterPixhostUnavailableImageUrls(result, document2);
        } catch (error) {
          console.warn("[x1080x-ex] JavFree preview fallback failed", {
            code,
            error: error?.message || String(error)
          });
        }
      }
      if (!result?.imageUrls?.length && isOfficialPreviewFallbackEnabled()) {
        try {
          result = await fetchOfficialPreviewFallbackForCode(code, gmRequest2, document2);
          result = await filterPixhostUnavailableImageUrls(result, document2);
        } catch (error) {
          console.warn("[x1080x-ex] official preview fallback failed", {
            code,
            error: error?.message || String(error)
          });
        }
      }
      if (!isX1080xPreviewEnabled() || (document2.location?.href || locationObject?.href || "") !== pageUrl || threadCode(document2) !== code) return null;
      previewLookups.set(document2, { key, result, promise: null });
      const rendered = renderAgaghhhHdblogPreview(document2, result);
      if (rendered) rendered.dataset.x1080xPreviewKey = key;
      return rendered;
    })();
    previewLookups.set(document2, { key, promise: task, result: null });
    try {
      return await task;
    } finally {
      if (previewLookups.get(document2)?.promise === task) previewLookups.delete(document2);
    }
  }

  // src/batch-progress-locator.js
  function firstBatchListPageUrl(value, kind) {
    const url = new URL(value);
    url.hash = "";
    if (kind === "agaghhh") {
      const forumPath = url.pathname.match(/^(.*\/forum-\d+-)\d+(\.html)$/i);
      if (forumPath) {
        url.pathname = `${forumPath[1]}1${forumPath[2]}`;
      }
      url.searchParams.delete("page");
    } else {
      url.pathname = url.pathname.replace(/\/page\/\d+\/?$/i, "/");
      url.searchParams.delete("paged");
    }
    return url.href;
  }
  function nextBatchListPageUrl(document2, baseUrl = document2?.baseURI) {
    if (!document2) return "";
    const selectors = [
      "#pgt .pg a.nxt[href]",
      ".pg a.nxt[href]",
      "a.nxt[href]",
      ".archive-pagination .pagination-next a[href]",
      ".archive-pagination a.next[href]",
      ".pagination a.next[href]",
      ".pagination a.next.page-numbers[href]",
      ".navigation.pagination a.next[href]",
      ".wp-pagenavi a.nextpostslink[href]",
      ".posts-navigation .nav-previous a[href]",
      ".nav-links .nav-previous a[href]",
      '.archive-pagination a[rel="next"][href]',
      'a[rel="next"][href]'
    ];
    let link = null;
    for (const selector of selectors) {
      link = document2.querySelector(selector);
      if (link) break;
    }
    if (!link) {
      link = [...document2.querySelectorAll(
        ".pg a[href], .archive-pagination a[href], .pagination a[href], .navigation a[href], .wp-pagenavi a[href]"
      )].find((anchor) => /^(?:下一页|下一頁|next(?:\s+page)?|older(?:\s+(?:posts?|entries))?|»|›|→)(?:\s*[»›→])?$/i.test(String(anchor.textContent || "").trim()));
    }
    if (!link) {
      const current = new URL(baseUrl);
      const pageScope = (value) => {
        const url = new URL(value);
        url.hash = "";
        url.pathname = url.pathname.replace(/\/page\/\d+\/?$/i, "/").replace(/(\/forum-\d+-)\d+(\.html)$/i, (_, prefix, suffix) => prefix + "1" + suffix);
        url.searchParams.delete("page");
        url.searchParams.delete("paged");
        url.searchParams.sort();
        return url.href;
      };
      const pageNumber = (url) => Number.parseInt(
        url.searchParams.get("paged") || url.searchParams.get("page") || url.pathname.match(/\/page\/(\d+)\/?$/i)?.[1] || url.pathname.match(/\/forum-\d+-(\d+)\.html$/i)?.[1] || "1",
        10
      );
      const currentNumber = pageNumber(current);
      const candidates = [...document2.querySelectorAll(
        ".pg a[href], .archive-pagination a[href], .pagination a[href], .navigation a[href], .wp-pagenavi a[href], .pager a[href], a.page-numbers[href]"
      )].flatMap((anchor) => {
        try {
          const url = new URL(anchor.getAttribute("href"), baseUrl);
          const number = pageNumber(url);
          return /^https?:$/.test(url.protocol) && pageScope(url.href) === pageScope(current.href) && Number.isInteger(number) && number > currentNumber ? [{ number, url: url.href }] : [];
        } catch {
          return [];
        }
      }).sort((a, b) => a.number - b.number);
      if (candidates.length) return candidates[0].url;
    }
    if (!link) {
      const nextButton = document2.querySelector(
        '.pgt .pg button[aria-label="\u4E0B\u4E00\u9875"], .pg button[aria-label="\u4E0B\u4E00\u9875"], .pg button[aria-label="\u4E0B\u4E00\u9801"]'
      );
      if (!nextButton || nextButton.disabled) return "";
      const url = new URL(baseUrl);
      if (!/^\/boards\/[a-z0-9]+\/?$/i.test(url.pathname)) return "";
      const active = Number.parseInt(document2.querySelector(".pgt .pg strong, .pg strong")?.textContent || "", 10);
      const current = Number.isInteger(active) && active > 0 ? active : Number.parseInt(url.searchParams.get("page") || "1", 10) || 1;
      url.searchParams.set("page", String(current + 1));
      return url.href;
    }
    try {
      const url = new URL(link.getAttribute("href"), baseUrl);
      return /^https?:$/.test(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  }
  function rememberedBatchProgressUrl(map, scope, currentUrl, getScope) {
    if (!map || typeof map !== "object" || !scope || typeof getScope !== "function") return "";
    let current;
    try {
      current = new URL(currentUrl);
    } catch {
      return "";
    }
    const isJavclub = /^(?:javclub\.me|hdblog\.me)$/i.test(current.hostname);
    const keys = [scope];
    try {
      const unnormalized = new URL(scope);
      if (/^\/(?:category|tag)\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\/$/i.test(unnormalized.pathname)) {
        unnormalized.pathname = unnormalized.pathname.replace(/\/$/, "");
        keys.push(unnormalized.href);
      }
    } catch {
    }
    if (isJavclub) {
      for (const key of [...keys]) {
        keys.push(key.replace("://javclub.me/", "://hdblog.me/"));
        keys.push(key.replace("://hdblog.me/", "://javclub.me/"));
      }
    }
    for (const key of new Set(keys)) {
      const saved = map[key];
      if (typeof saved?.url !== "string") continue;
      try {
        const target = new URL(saved.url, currentUrl);
        if (isJavclub && /^(?:javclub\.me|hdblog\.me)$/i.test(target.hostname)) {
          target.hostname = current.hostname;
          target.protocol = current.protocol;
          target.port = current.port;
        }
        if (getScope(target.href) === scope) return target.href;
      } catch {
      }
    }
    return "";
  }
  function inferWordPressArchiveNextUrl(document2, pageUrl) {
    if (!document2?.querySelector("main#genesis-content article.entry .entry-title a[href]")) return "";
    try {
      const url = new URL(pageUrl);
      if (!/^(?:javclub\.me|hdblog\.me)$/i.test(url.hostname)) return "";
      const basePath = url.pathname.replace(/\/page\/\d+\/?$/i, "/");
      if (!/^\/(?:category|tag)\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\/?$/i.test(basePath)) return "";
      const number = Number.parseInt(url.pathname.match(/\/page\/(\d+)\/?$/i)?.[1] || "1", 10);
      if (!Number.isSafeInteger(number) || number < 1) return "";
      url.pathname = basePath.replace(/\/?$/, "/") + "page/" + (number + 1) + "/";
      url.hash = "";
      return url.href;
    } catch {
      return "";
    }
  }
  function inferModernBoardNextUrl(document2, pageUrl) {
    try {
      const url = new URL(pageUrl);
      if (!/^\/boards\/[a-z0-9]+\/?$/i.test(url.pathname)) return "";
      if (!document2?.querySelector('article.thread-row:not(.is-sticky) a.resource-title[href*="/resources/"]')) {
        return "";
      }
      const current = url.searchParams.get("page") || "1";
      if (!/^[1-9]\d{0,5}$/.test(current)) return "";
      const currentPage = Number(current);
      if (!Number.isSafeInteger(currentPage)) return "";
      const nextControl = document2.querySelector(
        '.pg button[aria-label="\u4E0B\u4E00\u9875"], .pg button[aria-label="\u4E0B\u4E00\u9801"], .pg button[aria-label="Next page" i], .pg button[title="\u4E0B\u4E00\u9875"], .pg button[title="Next page" i], .pagination button[aria-label="\u4E0B\u4E00\u9875"], .pagination button[aria-label="Next page" i]'
      );
      if (nextControl && (nextControl.disabled || nextControl.getAttribute("aria-disabled") === "true")) {
        return "";
      }
      url.searchParams.set("page", String(currentPage + 1));
      return url.href;
    } catch {
      return "";
    }
  }
  function parseBatchListPage(html, pageUrl, document2) {
    const Parser = document2?.defaultView?.DOMParser || globalThis.DOMParser;
    if (!Parser) throw new Error("\u6D4F\u89C8\u5668\u4E0D\u652F\u6301\u89E3\u6790\u5206\u9875\u5185\u5BB9");
    const page = new Parser().parseFromString(html, "text/html");
    if (!page.head) throw new Error("\u5206\u9875\u5185\u5BB9\u65E0\u6548");
    const base = page.createElement("base");
    base.href = pageUrl;
    page.head.prepend(base);
    return page;
  }
  async function scanBatchProgressPages({
    startUrl,
    currentUrl,
    currentDocument,
    historyIds,
    loadPage,
    collectThreads,
    getId,
    getIds,
    getScope,
    maxPages = 120,
    onProgress = () => {
    },
    cancelled = () => false
  }) {
    const history = new Set(historyIds);
    if (!history.size) return { status: "no-history", checked: 0 };
    const scope = getScope(startUrl);
    if (!scope) return { status: "invalid-scope", checked: 0 };
    let pageUrl = startUrl;
    let previous = null;
    let checked = 0;
    let visitedFound = false;
    let candidate = null;
    let orderedBoundary = null;
    let arrivedViaInferredLink = false;
    const seen = /* @__PURE__ */ new Set();
    const seenThreadSets = /* @__PURE__ */ new Set();
    while (pageUrl && checked < maxPages) {
      if (cancelled()) return { status: "cancelled", checked };
      const normalized = new URL(pageUrl, startUrl).href;
      if (seen.has(normalized) || getScope(normalized) !== scope) break;
      seen.add(normalized);
      let page;
      if (normalized === currentUrl) {
        page = currentDocument;
      } else {
        let html;
        try {
          html = await loadPage(normalized);
        } catch (error) {
          if (error?.restricted) throw error;
          if (arrivedViaInferredLink && checked > 0) {
            if (candidate) {
              return { ...candidate, inspected: checked, approximate: true };
            }
            if (/\bHTTP\s*(?:404|410)\b/i.test(String(error?.message || error))) {
              return { status: "end", checked, visitedFound };
            }
          }
          throw error;
        }
        if (cancelled()) return { status: "cancelled", checked };
        page = parseBatchListPage(html, normalized, currentDocument);
      }
      const threads = collectThreads(page);
      if (!threads.length) {
        return candidate ? { ...candidate, inspected: checked, approximate: true, unreadablePageUrl: normalized } : { status: "unreadable", checked, pageUrl: normalized };
      }
      const signature = threads.map((thread) => thread.url).join("\n");
      if (seenThreadSets.has(signature)) {
        return candidate ? { ...candidate, inspected: checked, approximate: true } : { status: "end", checked, visitedFound, repeatedPage: true };
      }
      seenThreadSets.add(signature);
      const openedFlags = threads.map((thread) => {
        const ids = typeof getIds === "function" ? getIds(thread) : [getId(thread.url)];
        return Array.isArray(ids) && ids.some((id) => id && history.has(id));
      });
      const opened = openedFlags.filter(Boolean).length;
      const unopened = threads.length - opened;
      visitedFound ||= opened > 0;
      checked += 1;
      onProgress({ checked, opened, unopened, url: normalized });
      const ratio = opened / threads.length;
      if (orderedBoundary) {
        if (ratio >= 0.75) {
          return { ...orderedBoundary, inspected: checked, orderedBoundary: true };
        }
        orderedBoundary = null;
      }
      const firstOpenedIndex = openedFlags.indexOf(true);
      if (!orderedBoundary && firstOpenedIndex > 0 && ratio >= 2 / 3) {
        const olderThreads = openedFlags.slice(firstOpenedIndex);
        const olderOpened = olderThreads.filter(Boolean).length;
        if (olderOpened / olderThreads.length >= 0.8 && openedFlags.at(-1)) {
          orderedBoundary = { status: "found", url: normalized, checked, opened, unopened };
        }
      }
      if (opened && unopened) {
        const strength = Math.min(opened, unopened) / threads.length;
        if (!candidate || strength > candidate.strength) {
          candidate = { status: "found", url: normalized, checked, opened, unopened, strength };
        }
      }
      if (previous) {
        const delta = Math.abs(ratio - previous.ratio);
        if (delta >= 0.5 && orderedBoundary?.url !== normalized) {
          const preferred = previous.opened && previous.unopened ? previous : { url: normalized, checked, opened, unopened };
          return {
            status: "found",
            url: preferred.url,
            checked: preferred.checked,
            opened: preferred.opened,
            unopened: preferred.unopened,
            inspected: checked
          };
        }
      }
      previous = { ratio, url: normalized, checked, opened, unopened };
      let next = nextBatchListPageUrl(page, normalized);
      const inferred = !next;
      if (!next) next = inferModernBoardNextUrl(page, normalized) || inferWordPressArchiveNextUrl(page, normalized);
      if (!next || next === normalized || getScope(next) !== scope || seen.has(next)) {
        return candidate ? { ...candidate, inspected: checked, approximate: true } : { status: "end", checked, visitedFound };
      }
      pageUrl = next;
      arrivedViaInferredLink = inferred;
    }
    if (candidate) return { ...candidate, inspected: checked, approximate: true };
    return { status: checked >= maxPages ? "limit" : "end", checked, visitedFound };
  }

  // src/modern-board-progress-resume.js
  var MODERN_BOARD_RESUME_KEY = "x1080x-ex:modern-board-locator-resume-v1";
  var MODERN_BOARD_RESUME_MAX_HOPS = 12;
  var MODERN_BOARD_RESUME_MAX_AGE_MS = 5 * 60 * 1e3;
  function normalizedBoardScope(value) {
    try {
      const url = new URL(value);
      const match = url.pathname.match(/^\/boards\/([a-z0-9]+)\/?$/i);
      return /^https?:$/.test(url.protocol) && match ? url.origin + "/boards/" + match[1] : "";
    } catch {
      return "";
    }
  }
  function parseModernBoardResume(value, currentUrl, now = Date.now()) {
    let state;
    try {
      state = typeof value === "string" ? JSON.parse(value) : value;
    } catch {
      return null;
    }
    const scope = normalizedBoardScope(currentUrl);
    if (!scope || !state || state.version !== 1 || state.scope !== scope) return null;
    if (!Number.isFinite(state.startedAt) || now < state.startedAt || now - state.startedAt > MODERN_BOARD_RESUME_MAX_AGE_MS) return null;
    if (!Array.isArray(state.visitedUrls) || state.visitedUrls.length < 1 || state.visitedUrls.length > MODERN_BOARD_RESUME_MAX_HOPS || state.visitedUrls.some((url) => normalizedBoardScope(url) !== scope)) return null;
    try {
      if (new URL(state.targetUrl).href !== new URL(currentUrl).href) return null;
    } catch {
      return null;
    }
    return state;
  }
  function nextModernBoardResumeState(currentUrl, targetUrl, previous = null, now = Date.now()) {
    const scope = normalizedBoardScope(currentUrl);
    if (!scope || normalizedBoardScope(targetUrl) !== scope) {
      return { status: "invalid" };
    }
    const current = new URL(currentUrl).href;
    const target = new URL(targetUrl).href;
    if (current === target) return { status: "invalid" };
    const prior = previous?.version === 1 && previous.scope === scope && Number.isFinite(previous.startedAt) && now - previous.startedAt <= MODERN_BOARD_RESUME_MAX_AGE_MS && now >= previous.startedAt && Array.isArray(previous.visitedUrls) ? previous : null;
    const visitedUrls = prior ? prior.visitedUrls : [];
    if (visitedUrls.includes(target) || visitedUrls.length >= MODERN_BOARD_RESUME_MAX_HOPS) {
      return { status: "limit" };
    }
    return {
      status: "ready",
      state: {
        version: 1,
        scope,
        targetUrl: target,
        startedAt: prior?.startedAt || now,
        visitedUrls: [...visitedUrls, target]
      }
    };
  }

  // src/torrent.js
  var TORRENT_SOURCES = Object.freeze([
    (hash) => `https://itorrents.net/torrent/${hash}.torrent`,
    (hash) => `https://torrage.info/torrent.php?h=${hash}`,
    (hash) => `https://itorrents.org/torrent/${hash}.torrent`,
    (hash) => `https://btcache.me/torrent/${hash}`
  ]);
  var CACHE_REQUEST_TIMEOUT_MS = 8e3;
  var BTIH_PATTERN = /urn:btih:([a-f\d]{40}|[a-z2-7]{32})/i;
  var BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  var QB_CONFIG = Object.freeze({
    defaultUrl: "http://127.0.0.1:8080",
    defaultUsername: "admin",
    requestTimeoutMs: 1e4,
    metadataTimeoutMs: 6e4,
    pollIntervalMs: 2e3,
    enabledStorageKey: "x1080x-ex:qb-enabled",
    urlStorageKey: "x1080x-ex:qb-url",
    usernameStorageKey: "x1080x-ex:qb-username",
    passwordStorageKey: "x1080x-ex:qb-password",
    metadataTimeoutStorageKey: "x1080x-ex:qb-metadata-timeout-ms"
  });
  var qbSessionFingerprint = "";
  var qbLoginPromise = null;
  function decodeSafely(value) {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
  function normalizeBtih(rawHash) {
    const hash = String(rawHash ?? "").trim().toUpperCase();
    if (/^[A-F\d]{40}$/.test(hash)) return hash;
    if (!/^[A-Z2-7]{32}$/.test(hash)) return "";
    let bits = "";
    for (const character of hash) {
      bits += BASE32.indexOf(character).toString(2).padStart(5, "0");
    }
    let hex = "";
    for (let index = 0; index < bits.length; index += 8) {
      hex += Number.parseInt(bits.slice(index, index + 8), 2).toString(16).padStart(2, "0");
    }
    return hex.toUpperCase();
  }
  function extractBtih(value) {
    const match = decodeSafely(String(value ?? "")).match(BTIH_PATTERN);
    return match ? normalizeBtih(match[1]) : "";
  }
  function normalizeQbUrl(value) {
    const raw = String(value || "").trim();
    if (!raw) throw new Error("\u8BF7\u8F93\u5165 qBittorrent WebUI \u5730\u5740");
    let url;
    try {
      url = new URL(raw);
    } catch {
      throw new Error("qBittorrent WebUI \u5730\u5740\u683C\u5F0F\u65E0\u6548");
    }
    if (!["http:", "https:"].includes(url.protocol)) {
      throw new Error("qBittorrent WebUI \u5730\u5740\u4EC5\u652F\u6301 http \u6216 https");
    }
    if (url.username || url.password) {
      throw new Error("\u8BF7\u4E0D\u8981\u628A\u7528\u6237\u540D\u6216\u5BC6\u7801\u5199\u5165 WebUI \u5730\u5740");
    }
    if (!url.hostname) throw new Error("qBittorrent WebUI \u5730\u5740\u7F3A\u5C11\u4E3B\u673A\u540D");
    url.search = "";
    url.hash = "";
    url.pathname = url.pathname.replace(/\/+$/, "");
    return url.toString().replace(/\/$/, "");
  }
  function readStoredValue(getValue, key, fallback) {
    if (typeof getValue !== "function") return fallback;
    return getValue(key, fallback);
  }
  function getQbSettings(getValue = globalThis.GM_getValue) {
    const rawTimeout = Number(readStoredValue(
      getValue,
      QB_CONFIG.metadataTimeoutStorageKey,
      QB_CONFIG.metadataTimeoutMs
    ));
    return {
      enabled: readStoredValue(getValue, QB_CONFIG.enabledStorageKey, false) === true,
      url: String(readStoredValue(getValue, QB_CONFIG.urlStorageKey, QB_CONFIG.defaultUrl) || QB_CONFIG.defaultUrl),
      username: String(readStoredValue(getValue, QB_CONFIG.usernameStorageKey, QB_CONFIG.defaultUsername) || QB_CONFIG.defaultUsername),
      password: String(readStoredValue(getValue, QB_CONFIG.passwordStorageKey, "") || ""),
      metadataTimeoutMs: Number.isFinite(rawTimeout) ? Math.min(3e5, Math.max(1e4, Math.round(rawTimeout))) : QB_CONFIG.metadataTimeoutMs
    };
  }
  function normalizeQbSettings(settings) {
    const timeout = Number(settings?.metadataTimeoutMs ?? QB_CONFIG.metadataTimeoutMs);
    if (!Number.isFinite(timeout) || timeout < 1e4 || timeout > 3e5) {
      throw new Error("\u5143\u6570\u636E\u7B49\u5F85\u65F6\u95F4\u9700\u5728 10\uFF5E300 \u79D2\u4E4B\u95F4");
    }
    const username = String(settings?.username || "").trim();
    if (!username) throw new Error("\u8BF7\u8F93\u5165 qBittorrent WebUI \u7528\u6237\u540D");
    return {
      enabled: Boolean(settings?.enabled),
      url: normalizeQbUrl(settings?.url ?? QB_CONFIG.defaultUrl),
      username,
      password: String(settings?.password || ""),
      metadataTimeoutMs: Math.round(timeout)
    };
  }
  function saveQbSettings(settings, setValue = globalThis.GM_setValue) {
    if (typeof setValue !== "function") {
      throw new Error("\u5F53\u524D userscript \u7BA1\u7406\u5668\u4E0D\u652F\u6301\u4FDD\u5B58 qBittorrent \u8BBE\u7F6E");
    }
    const normalized = normalizeQbSettings(settings);
    setValue(QB_CONFIG.enabledStorageKey, normalized.enabled);
    setValue(QB_CONFIG.urlStorageKey, normalized.url);
    setValue(QB_CONFIG.usernameStorageKey, normalized.username);
    setValue(QB_CONFIG.passwordStorageKey, normalized.password);
    setValue(QB_CONFIG.metadataTimeoutStorageKey, normalized.metadataTimeoutMs);
    qbSessionFingerprint = "";
    return normalized;
  }
  function qbEndpoint(path, settings) {
    const base = normalizeQbUrl(settings.url);
    return `${base}${path.startsWith("/") ? path : `/${path}`}`;
  }
  function qbRequestHeaders(settings, headers = {}) {
    const base = normalizeQbUrl(settings.url);
    const url = new URL(base);
    return {
      Origin: url.origin,
      Referer: `${base}/`,
      ...headers
    };
  }
  function qbErrorMessage(response, path) {
    const body = String(response?.responseText || "").trim();
    if (path === "/api/v2/auth/login" && (response?.status === 401 || response?.status === 403)) {
      return "qBittorrent \u767B\u5F55\u5931\u8D25\uFF1B\u8BF7\u68C0\u67E5 WebUI \u7528\u6237\u540D\u548C\u5BC6\u7801";
    }
    if (response?.status === 401 || response?.status === 403) {
      return "qBittorrent \u4F1A\u8BDD\u65E0\u6548\u6216\u8BBF\u95EE\u88AB\u62D2\u7EDD";
    }
    if (response?.status === 404 && path.includes("/torrents/")) {
      return "qBittorrent \u672A\u63D0\u4F9B\u5143\u6570\u636E API\uFF1B\u8BF7\u4F7F\u7528 qBittorrent 5.2.0+ / WebAPI 2.11.9+";
    }
    return `qBittorrent \u8BF7\u6C42\u5931\u8D25\uFF08HTTP ${response?.status ?? "\u672A\u77E5"}\uFF09${body ? `\uFF1A${body}` : ""}`;
  }
  function requestQbRaw(path, {
    method = "GET",
    responseType = "text",
    timeout = QB_CONFIG.requestTimeoutMs,
    allowedStatuses = [200],
    settings,
    headers = {},
    data
  } = {}, gmRequest2 = globalThis.GM_xmlhttpRequest) {
    return new Promise((resolve, reject) => {
      if (typeof gmRequest2 !== "function") {
        reject(new Error("\u5F53\u524D userscript \u7BA1\u7406\u5668\u4E0D\u652F\u6301 GM_xmlhttpRequest"));
        return;
      }
      let url;
      try {
        url = qbEndpoint(path, settings);
      } catch (error) {
        reject(error);
        return;
      }
      gmRequest2({
        method,
        url,
        headers: qbRequestHeaders(settings, headers),
        data,
        responseType,
        timeout,
        anonymous: false,
        onload(response) {
          if (!allowedStatuses.includes(response.status)) {
            const error = new Error(qbErrorMessage(response, path));
            error.status = response.status;
            reject(error);
            return;
          }
          resolve(response);
        },
        onerror: () => reject(new Error("\u65E0\u6CD5\u8FDE\u63A5 qBittorrent\uFF0C\u8BF7\u68C0\u67E5 WebUI \u5730\u5740\u3001\u670D\u52A1\u72B6\u6001\u548C userscript \u8DE8\u57DF\u6743\u9650")),
        ontimeout: () => reject(new Error("\u8FDE\u63A5 qBittorrent \u8D85\u65F6"))
      });
    });
  }
  function qbSettingsFingerprint(settings) {
    return `${normalizeQbUrl(settings.url)}
${settings.username}
${settings.password}`;
  }
  async function loginQb(settings, gmRequest2 = globalThis.GM_xmlhttpRequest, force = false) {
    const normalized = normalizeQbSettings(settings);
    const fingerprint = qbSettingsFingerprint(normalized);
    if (!force && qbSessionFingerprint === fingerprint) return true;
    if (!force && qbLoginPromise) return qbLoginPromise;
    const task = (async () => {
      const response = await requestQbRaw("/api/v2/auth/login", {
        method: "POST",
        responseType: "text",
        settings: normalized,
        allowedStatuses: [200, 204],
        headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" },
        data: new URLSearchParams({
          username: normalized.username,
          password: normalized.password
        }).toString()
      }, gmRequest2);
      const text = String(response.responseText || response.response || "").trim().toLowerCase();
      if (text === "fails.") throw new Error("qBittorrent \u767B\u5F55\u5931\u8D25\uFF1B\u8BF7\u68C0\u67E5 WebUI \u7528\u6237\u540D\u548C\u5BC6\u7801");
      qbSessionFingerprint = fingerprint;
      return true;
    })();
    qbLoginPromise = task;
    try {
      return await task;
    } finally {
      if (qbLoginPromise === task) qbLoginPromise = null;
    }
  }
  async function requestQb(path, options = {}, gmRequest2 = globalThis.GM_xmlhttpRequest) {
    const settings = normalizeQbSettings(options.settings || getQbSettings());
    await loginQb(settings, gmRequest2);
    try {
      return await requestQbRaw(path, { ...options, settings }, gmRequest2);
    } catch (error) {
      if (error?.status !== 401 && error?.status !== 403) throw error;
      qbSessionFingerprint = "";
      await loginQb(settings, gmRequest2, true);
      return requestQbRaw(path, { ...options, settings }, gmRequest2);
    }
  }
  async function testQbConnection(settings = getQbSettings(), gmRequest2 = globalThis.GM_xmlhttpRequest) {
    const normalized = normalizeQbSettings(settings);
    await loginQb(normalized, gmRequest2, true);
    const response = await requestQb("/api/v2/app/version", {
      settings: normalized,
      responseType: "text"
    }, gmRequest2);
    const version = String(response.responseText || response.response || "").trim();
    if (!version) throw new Error("qBittorrent \u5DF2\u54CD\u5E94\uFF0C\u4F46\u672A\u8FD4\u56DE\u7248\u672C\u53F7");
    return { version };
  }
  function parseBencode(input) {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    const decoder = new TextDecoder();
    let offset = 0;
    function parseBytes() {
      const lengthStart = offset;
      while (offset < bytes.length && bytes[offset] >= 48 && bytes[offset] <= 57) offset += 1;
      if (offset === lengthStart || bytes[offset] !== 58) throw new Error("\u65E0\u6548\u7684 bencode \u5B57\u7B26\u4E32");
      const length = Number.parseInt(decoder.decode(bytes.subarray(lengthStart, offset)), 10);
      offset += 1;
      const end = offset + length;
      if (!Number.isSafeInteger(length) || length < 0 || end > bytes.length) {
        throw new Error("bencode \u5B57\u7B26\u4E32\u957F\u5EA6\u8D8A\u754C");
      }
      const value = bytes.subarray(offset, end);
      offset = end;
      return value;
    }
    function parseValue(depth = 0) {
      if (depth > 100 || offset >= bytes.length) throw new Error("\u65E0\u6548\u7684 bencode \u6570\u636E");
      const token = bytes[offset];
      if (token >= 48 && token <= 57) return parseBytes();
      if (token === 105) {
        offset += 1;
        const start = offset;
        while (offset < bytes.length && bytes[offset] !== 101) offset += 1;
        if (offset >= bytes.length) throw new Error("\u672A\u7ED3\u675F\u7684 bencode \u6574\u6570");
        const value = Number.parseInt(decoder.decode(bytes.subarray(start, offset)), 10);
        offset += 1;
        if (!Number.isSafeInteger(value)) throw new Error("\u65E0\u6548\u7684 bencode \u6574\u6570");
        return value;
      }
      if (token === 108) {
        offset += 1;
        const list = [];
        while (offset < bytes.length && bytes[offset] !== 101) list.push(parseValue(depth + 1));
        if (offset >= bytes.length) throw new Error("\u672A\u7ED3\u675F\u7684 bencode \u5217\u8868");
        offset += 1;
        return list;
      }
      if (token === 100) {
        offset += 1;
        const dictionary = /* @__PURE__ */ Object.create(null);
        while (offset < bytes.length && bytes[offset] !== 101) {
          const key = decoder.decode(parseBytes());
          dictionary[key] = parseValue(depth + 1);
        }
        if (offset >= bytes.length) throw new Error("\u672A\u7ED3\u675F\u7684 bencode \u5B57\u5178");
        offset += 1;
        return dictionary;
      }
      throw new Error("\u672A\u77E5\u7684 bencode \u7C7B\u578B");
    }
    const result = parseValue();
    if (offset !== bytes.length) throw new Error("bencode \u6570\u636E\u5C3E\u90E8\u5B58\u5728\u591A\u4F59\u5185\u5BB9");
    return result;
  }
  function parseTorrentName(input) {
    const root = parseBencode(input);
    const rawName = root?.info?.["name.utf-8"] || root?.info?.name;
    if (!(rawName instanceof Uint8Array)) throw new Error("torrent \u4E2D\u7F3A\u5C11 info.name");
    const name = new TextDecoder("utf-8").decode(rawName).replace(/\0/g, "").trim();
    if (!name) throw new Error("torrent \u540D\u79F0\u4E3A\u7A7A");
    return name;
  }
  function extractInfoBytes(input) {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    const decoder = new TextDecoder();
    let offset = 0;
    function skipBytes() {
      const start = offset;
      while (offset < bytes.length && bytes[offset] >= 48 && bytes[offset] <= 57) offset += 1;
      if (offset === start || bytes[offset] !== 58) throw new Error("\u65E0\u6548\u7684 bencode \u5B57\u7B26\u4E32");
      const length = Number.parseInt(decoder.decode(bytes.subarray(start, offset)), 10);
      offset += 1 + length;
      if (!Number.isSafeInteger(length) || length < 0 || offset > bytes.length) {
        throw new Error("bencode \u5B57\u7B26\u4E32\u957F\u5EA6\u8D8A\u754C");
      }
    }
    function skipValue(depth = 0) {
      if (depth > 100 || offset >= bytes.length) throw new Error("\u65E0\u6548\u7684 bencode \u6570\u636E");
      const token = bytes[offset];
      if (token >= 48 && token <= 57) {
        skipBytes();
      } else if (token === 105) {
        offset = bytes.indexOf(101, offset + 1);
        if (offset < 0) throw new Error("\u672A\u7ED3\u675F\u7684 bencode \u6574\u6570");
        offset += 1;
      } else if (token === 108 || token === 100) {
        offset += 1;
        while (offset < bytes.length && bytes[offset] !== 101) {
          if (token === 100) skipBytes();
          skipValue(depth + 1);
        }
        if (offset >= bytes.length) throw new Error("\u672A\u7ED3\u675F\u7684 bencode \u5BB9\u5668");
        offset += 1;
      } else {
        throw new Error("\u672A\u77E5\u7684 bencode \u7C7B\u578B");
      }
    }
    if (bytes[offset] !== 100) throw new Error("torrent \u6839\u8282\u70B9\u4E0D\u662F\u5B57\u5178");
    offset += 1;
    while (offset < bytes.length && bytes[offset] !== 101) {
      const keyStart = offset;
      skipBytes();
      const colon = bytes.indexOf(58, keyStart);
      const key = decoder.decode(bytes.subarray(colon + 1, offset));
      const valueStart = offset;
      skipValue(1);
      if (key === "info") return bytes.subarray(valueStart, offset);
    }
    throw new Error("torrent \u4E2D\u7F3A\u5C11 info \u5B57\u5178");
  }
  function sha1Hex(input) {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    const paddedLength = Math.ceil((bytes.length + 9) / 64) * 64;
    const padded = new Uint8Array(paddedLength);
    padded.set(bytes);
    padded[bytes.length] = 128;
    const view = new DataView(padded.buffer);
    const bitLength = bytes.length * 8;
    view.setUint32(paddedLength - 8, Math.floor(bitLength / 4294967296));
    view.setUint32(paddedLength - 4, bitLength >>> 0);
    let h0 = 1732584193;
    let h1 = 4023233417;
    let h2 = 2562383102;
    let h3 = 271733878;
    let h4 = 3285377520;
    const words = new Uint32Array(80);
    const rotateLeft = (value, bits) => value << bits | value >>> 32 - bits;
    for (let chunk = 0; chunk < paddedLength; chunk += 64) {
      for (let index = 0; index < 16; index += 1) words[index] = view.getUint32(chunk + index * 4);
      for (let index = 16; index < 80; index += 1) {
        words[index] = rotateLeft(
          words[index - 3] ^ words[index - 8] ^ words[index - 14] ^ words[index - 16],
          1
        ) >>> 0;
      }
      let a = h0;
      let b = h1;
      let c = h2;
      let d = h3;
      let e = h4;
      for (let index = 0; index < 80; index += 1) {
        let f;
        let k;
        if (index < 20) {
          f = b & c | ~b & d;
          k = 1518500249;
        } else if (index < 40) {
          f = b ^ c ^ d;
          k = 1859775393;
        } else if (index < 60) {
          f = b & c | b & d | c & d;
          k = 2400959708;
        } else {
          f = b ^ c ^ d;
          k = 3395469782;
        }
        const temporary = rotateLeft(a, 5) + f + e + k + words[index] >>> 0;
        e = d;
        d = c;
        c = rotateLeft(b, 30) >>> 0;
        b = a;
        a = temporary;
      }
      h0 = h0 + a >>> 0;
      h1 = h1 + b >>> 0;
      h2 = h2 + c >>> 0;
      h3 = h3 + d >>> 0;
      h4 = h4 + e >>> 0;
    }
    return [h0, h1, h2, h3, h4].map((value) => value.toString(16).padStart(8, "0")).join("").toUpperCase();
  }
  function verifyTorrentHash(input, expectedHash) {
    const actualHash = sha1Hex(extractInfoBytes(input));
    if (actualHash !== String(expectedHash).toUpperCase()) {
      throw new Error(`torrent infohash \u4E0D\u5339\u914D\uFF08\u671F\u671B ${expectedHash}\uFF0C\u5B9E\u9645 ${actualHash}\uFF09`);
    }
    return true;
  }
  function requestTorrentUrl(url, gmRequest2) {
    return new Promise((resolve, reject) => {
      if (typeof gmRequest2 !== "function") {
        reject(new Error("\u5F53\u524D userscript \u7BA1\u7406\u5668\u4E0D\u652F\u6301 GM_xmlhttpRequest"));
        return;
      }
      gmRequest2({
        method: "GET",
        url,
        responseType: "arraybuffer",
        timeout: CACHE_REQUEST_TIMEOUT_MS,
        anonymous: true,
        onload(response) {
          if (response.status < 200 || response.status >= 300 || !response.response) {
            reject(new Error(`\u4E0B\u8F7D torrent \u5931\u8D25\uFF08HTTP ${response.status}\uFF09`));
            return;
          }
          resolve(new Uint8Array(response.response));
        },
        onerror: () => reject(new Error("\u4E0B\u8F7D torrent \u65F6\u53D1\u751F\u7F51\u7EDC\u9519\u8BEF")),
        ontimeout: () => reject(new Error("\u4E0B\u8F7D torrent \u8D85\u65F6"))
      });
    });
  }
  async function requestTorrentFromCaches(hash, gmRequest2) {
    const errors = [];
    for (const buildUrl of TORRENT_SOURCES) {
      const url = buildUrl(hash);
      try {
        const bytes = await requestTorrentUrl(url, gmRequest2);
        const torrentName = parseTorrentName(bytes);
        verifyTorrentHash(bytes, hash);
        return { bytes, hash, torrentName, sourceUrl: url };
      } catch (error2) {
        errors.push(`${new URL(url).hostname}: ${error2?.message || error2}`);
      }
    }
    const error = new Error(`\u6240\u6709 torrent \u7F13\u5B58\u6E90\u5747\u4E0D\u53EF\u7528\uFF1A${errors.join("\uFF1B")}`);
    error.cacheErrors = errors;
    throw error;
  }
  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
  async function tryExportQbTorrent(hash, settings, gmRequest2 = globalThis.GM_xmlhttpRequest, timeout = QB_CONFIG.requestTimeoutMs) {
    const response = await requestQb(`/api/v2/torrents/export?hash=${encodeURIComponent(hash)}`, {
      settings,
      responseType: "arraybuffer",
      timeout,
      allowedStatuses: [200, 404, 409]
    }, gmRequest2);
    if (response.status !== 200 || !response.response) return null;
    const bytes = new Uint8Array(response.response);
    const torrentName = parseTorrentName(bytes);
    verifyTorrentHash(bytes, hash);
    return { bytes, torrentName };
  }
  async function requestTorrentViaQbittorrent(hash, magnet, settings, gmRequest2) {
    if (!settings.enabled) throw new Error("qBittorrent \u56DE\u9000\u672A\u542F\u7528");
    const normalized = normalizeQbSettings(settings);
    const source = magnet && extractBtih(magnet) === hash.toUpperCase() ? magnet : `magnet:?xt=urn:btih:${hash}`;
    const query = `source=${encodeURIComponent(source)}`;
    const deadline = Date.now() + normalized.metadataTimeoutMs;
    const fetchPath = "/api/v2/torrents/fetchMetadata";
    const savePath = `/api/v2/torrents/saveMetadata?${query}`;
    const sourceUrl = qbEndpoint(fetchPath, normalized);
    const existing = await tryExportQbTorrent(
      hash,
      normalized,
      gmRequest2,
      Math.min(QB_CONFIG.requestTimeoutMs, normalized.metadataTimeoutMs)
    );
    if (existing) return { ...existing, hash, sourceUrl };
    while (Date.now() < deadline) {
      const remaining = Math.max(1e3, deadline - Date.now());
      const response = await requestQb(fetchPath, {
        method: "POST",
        settings: normalized,
        responseType: "text",
        timeout: Math.min(QB_CONFIG.requestTimeoutMs, remaining),
        allowedStatuses: [200, 202],
        headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" },
        data: new URLSearchParams({ source }).toString()
      }, gmRequest2);
      if (response.status === 200) {
        const exported = await tryExportQbTorrent(
          hash,
          normalized,
          gmRequest2,
          Math.min(QB_CONFIG.requestTimeoutMs, remaining)
        );
        if (exported) return { ...exported, hash, sourceUrl };
        const saved = await requestQb(savePath, {
          settings: normalized,
          responseType: "arraybuffer",
          timeout: Math.min(QB_CONFIG.requestTimeoutMs, remaining),
          allowedStatuses: [200, 409]
        }, gmRequest2);
        if (saved.status === 200 && saved.response) {
          const bytes = new Uint8Array(saved.response);
          const torrentName = parseTorrentName(bytes);
          verifyTorrentHash(bytes, hash);
          return { bytes, hash, torrentName, sourceUrl };
        }
      }
      const delay = Math.min(QB_CONFIG.pollIntervalMs, Math.max(0, deadline - Date.now()));
      if (delay > 0) await sleep(delay);
    }
    throw new Error(
      `qBittorrent \u5728 ${Math.round(normalized.metadataTimeoutMs / 1e3)} \u79D2\u5185\u672A\u83B7\u53D6\u5230\u53EF\u5BFC\u51FA\u7684\u5143\u6570\u636E\uFF08\u53EF\u80FD\u6CA1\u6709\u53EF\u7528\u7684 DHT/Peer\uFF09`
    );
  }
  async function requestTorrentBytes(magnet, gmRequest2 = globalThis.GM_xmlhttpRequest, qbSettings = getQbSettings()) {
    const hash = extractBtih(magnet);
    if (!hash) throw new Error("\u78C1\u529B\u94FE\u4E2D\u6CA1\u6709\u6709\u6548\u7684 BTIH");
    let cacheError;
    try {
      return await requestTorrentFromCaches(hash, gmRequest2);
    } catch (error) {
      cacheError = error;
    }
    const settings = normalizeQbSettings(qbSettings);
    if (!settings.enabled) throw cacheError;
    try {
      return await requestTorrentViaQbittorrent(hash, magnet, settings, gmRequest2);
    } catch (qbError) {
      throw new Error(`${cacheError.message}\uFF1BqBittorrent\uFF1A${qbError?.message || qbError}`);
    }
  }

  // src/modern-attachments.js
  var pendingClaims = /* @__PURE__ */ new WeakMap();
  function collectModernNativeAttachments(document2) {
    if (!document2?.querySelector("#first-post")) return [];
    return [...document2.querySelectorAll("#first-post .attachments-section .attachment")].map((element) => {
      const button = element.querySelector(".file-get button:not([disabled])");
      const name = element.querySelector(".file-name")?.getAttribute("title") || element.querySelector(".file-name")?.textContent?.trim() || "";
      if (!button) return null;
      return { name: String(name).trim() || "\u672A\u547D\u540D\u9644\u4EF6", button, slotId: element.getAttribute("data-slot-id") || "" };
    }).filter(Boolean);
  }
  async function prepareModernAttachmentDownload(document2, file, fetchImpl = document2.defaultView.fetch.bind(document2.defaultView)) {
    if (!/^[a-z0-9]+$/i.test(file.slotId || "")) throw new Error("\u7AD9\u5185\u9644\u4EF6\u7F3A\u5C11\u6709\u6548\u7F16\u53F7\uFF0C\u8BF7\u5237\u65B0\u9875\u9762");
    const view = document2.defaultView;
    const origin = view.location.origin;
    const name = buildAttachmentFilename(parseCurrentThreadTitle(document2), file.name);
    const request = async (url, options = {}) => {
      const controller = new view.AbortController();
      const timer = view.setTimeout(() => controller.abort(), 3e4);
      try {
        const response = await fetchImpl(new URL(url, origin).href, {
          ...options,
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal
        });
        if (!response.ok) throw new Error(`\u7AD9\u5185\u9644\u4EF6\u8BF7\u6C42\u5931\u8D25\uFF08HTTP ${response.status}\uFF09\uFF0C\u8BF7\u5237\u65B0\u9875\u9762\u6216\u4F7F\u7528\u7F51\u7AD9\u6309\u94AE\u67E5\u770B\u539F\u56E0`);
        return await response.json();
      } finally {
        view.clearTimeout(timer);
      }
    };
    const quote = await request(`/api/slots/${file.slotId}/preview`);
    if (quote.status === "denied" || quote.file_ready !== true) throw new Error("\u5F53\u524D\u8D26\u53F7\u65E0\u4E0B\u8F7D\u8D44\u683C\u6216\u9644\u4EF6\u6682\u4E0D\u53EF\u7528\uFF0C\u8BF7\u67E5\u770B\u7F51\u7AD9\u63D0\u793A");
    if (quote.payable_points === null || quote.payable_points === void 0 || !/^\d+(?:\.\d+)?$/.test(String(quote.payable_points))) throw new Error("\u65E0\u6CD5\u786E\u8BA4\u9644\u4EF6\u4EF7\u683C\uFF0C\u672A\u7533\u8BF7\u4E0B\u8F7D");
    if (Number(quote.payable_points) > 0) {
      const result = requestModernNativeAttachmentDownload(document2, [file]);
      if (!result.total) throw new Error("\u65E0\u6CD5\u6253\u5F00\u7F51\u7AD9\u7684\u9644\u4EF6\u8D2D\u4E70\u786E\u8BA4");
      return { delegated: true };
    }
    if (!quote.viewer_id || !quote.version_id || quote.price_points === void 0) throw new Error("\u7F51\u7AD9\u4E0B\u8F7D\u62A5\u4EF7\u4FE1\u606F\u4E0D\u5B8C\u6574\uFF0C\u672A\u7533\u8BF7\u4E0B\u8F7D");
    let claims = pendingClaims.get(document2);
    if (!claims) {
      claims = /* @__PURE__ */ new Map();
      pendingClaims.set(document2, claims);
    }
    const quoteKey = JSON.stringify([quote.viewer_id, quote.version_id, quote.price_points, quote.payable_points]);
    let attempt = claims.get(file.slotId);
    if (!attempt || attempt.quoteKey !== quoteKey) {
      attempt = { quoteKey, payload: {
        expected_user_id: quote.viewer_id,
        slot_id: file.slotId,
        expected_version: quote.version_id,
        expected_price: quote.price_points,
        expected_payable: quote.payable_points,
        idempotency_key: view.crypto.randomUUID()
      } };
      claims.set(file.slotId, attempt);
    }
    if (!attempt.receiptId) {
      const csrf = await request("/api/auth/csrf");
      if (!csrf.csrf_token) throw new Error("\u65E0\u6CD5\u53D6\u5F97\u7F51\u7AD9\u7684\u4E0B\u8F7D\u6821\u9A8C\u4FE1\u606F\uFF0C\u8BF7\u5237\u65B0\u9875\u9762");
      const claim = await request("/api/downloads/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRFToken": csrf.csrf_token },
        body: JSON.stringify(attempt.payload)
      });
      if (claim.requires_new_claim) {
        claims.delete(file.slotId);
        throw new Error("\u7F51\u7AD9\u4E0B\u8F7D\u51ED\u8BC1\u5DF2\u8FC7\u671F\uFF0C\u8BF7\u518D\u6B21\u70B9\u51FB\u4E0B\u8F7D");
      }
      if (!/^[a-z0-9-]{1,128}$/i.test(claim.receipt_id || "")) throw new Error("\u7F51\u7AD9\u672A\u8FD4\u56DE\u6709\u6548\u4E0B\u8F7D\u51ED\u8BC1\uFF0C\u672A\u91CD\u590D\u7533\u8BF7");
      attempt.receiptId = claim.receipt_id;
      view.dispatchEvent(new view.Event("memberchanged"));
    }
    return {
      url: new URL(`/api/downloads/file/${attempt.receiptId}`, origin).href,
      name,
      complete: () => claims.delete(file.slotId)
    };
  }
  function requestModernNativeAttachmentDownload(document2, files = collectModernNativeAttachments(document2)) {
    if (!files.length) return { status: "none", total: 0 };
    const triggered = [];
    const failedNames = [];
    for (const file of files) {
      try {
        if (!file.button.isConnected || file.button.disabled) throw new Error("\u9644\u4EF6\u6309\u94AE\u5DF2\u4E0D\u53EF\u7528");
        file.button.click();
        triggered.push(file.name);
      } catch (error) {
        failedNames.push(file.name);
        console.warn("[x1080x-ex] native attachment click failed", {
          name: file.name,
          error: String(error?.message || error)
        });
      }
    }
    return {
      status: triggered.length ? "triggered" : "failed",
      total: triggered.length,
      attempted: files.length,
      failedNames,
      names: triggered
    };
  }

  // src/history-migration.js
  var GENERIC_HISTORY_TITLES = /^(?:404|notfound|pagenotfound|请先登录|請先登入|登录|登錄|歡迎訪問(?:x1080x)?|欢迎访问(?:x1080x)?|請使用下面地址之一訪問論壇|会员方案与点数储值|會員方案與點數儲值)$/i;
  function isUsableHistoryAlias(value) {
    if (typeof value !== "string" || !/^(?:resource|code|title|number):.+/i.test(value)) return false;
    return !value.startsWith("title:") || !GENERIC_HISTORY_TITLES.test(value.slice(6));
  }
  function historyAliasesForTitle(value) {
    const title = String(value ?? "").normalize("NFKC").replace(/\s+/g, " ").trim();
    if (!title) return [];
    const aliases = [];
    const fc2 = title.match(/\b(?:FC2\s*[- ]?\s*PPV\s*[- ]?\s*|FC2\s*[- ]?\s*|FC)(\d+)\b/i);
    if (fc2) aliases.push(`code:FC2-${fc2[1]}`);
    const codeMatches = [...title.matchAll(/\b([A-Z0-9]{2,12}-\d+[A-Z]?)\b/gi)];
    const code = codeMatches.find((match) => /[A-Z]/i.test(match[1].split("-")[0]));
    if (code) {
      const normalizedCode = code[1].toUpperCase();
      if (!aliases.includes(`code:${normalizedCode}`)) aliases.push(`code:${normalizedCode}`);
    }
    if (!aliases.length) {
      const numeric = title.match(/\b(\d{6,})\b/);
      if (numeric) aliases.push(`number:${numeric[1]}`);
    }
    const normalizedTitle = title.toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    if (normalizedTitle.length >= 6) aliases.push(`title:${normalizedTitle}`);
    return [...new Set(aliases)];
  }
  function legacyTidFromHistoryValue(value) {
    if (value && typeof value === "object") return legacyTidFromHistoryValue(value.tid || value.url || value.id || "");
    const raw = String(value ?? "").trim();
    if (/^\d+$/.test(raw)) return raw;
    const pathTid = raw.match(/(?:^|\/)(?:thread|viewthread)[-_](\d+)(?:[-_.]|$)/i);
    if (pathTid) return pathTid[1];
    const match = raw.match(/^(?:tid:|.*[?&]tid=)(\d+)(?:$|[&#])/i);
    if (match) return match[1];
    const direct = raw.match(/^tid:(\d+)$/i);
    return direct?.[1] || "";
  }
  function compatibleHistoryKeys(value) {
    if (typeof value === "string") {
      try {
        value = JSON.parse(value);
      } catch {
        value = [value];
      }
    }
    const entries = Array.isArray(value) ? value : Array.isArray(value?.entries) ? value.entries : [];
    const keys = [];
    for (const entry of entries) {
      const tid = legacyTidFromHistoryValue(entry);
      if (tid) keys.push(`tid:${tid}`);
      if (entry && typeof entry === "object") {
        keys.push(...historyAliasesForTitle(entry.title || ""));
        if (/^[a-z0-9]+$/i.test(entry.resource_id || "")) keys.push(`resource:${entry.resource_id}`);
      }
      const raw = typeof entry === "string" ? entry : entry?.url || "";
      if (isUsableHistoryAlias(raw)) keys.push(raw);
      const resource = raw.match(/\/resources\/([a-z0-9]+)(?:[/?#]|$)/i)?.[1];
      if (resource) keys.push(`resource:${resource}`);
    }
    return [...new Set(keys)];
  }
  function legacyThreadUrl(tid, origin = "https://agaghhh.cc") {
    const id = String(tid ?? "");
    return /^\d+$/.test(id) ? `${origin}/forum.php?mod=viewthread&tid=${id}` : "";
  }
  function extractLegacyHistoryAliases(html, Parser = globalThis.DOMParser) {
    if (typeof Parser !== "function") return [];
    const document2 = new Parser().parseFromString(String(html ?? ""), "text/html");
    const heading = document2.querySelector(
      "#thread_subject, .vwthd h1, h1.ts, .thread-header h1"
    );
    if (!heading) return [];
    const title = getThreadHeadingText(document2) || heading.textContent || "";
    if (/^(?:404|not found|page not found|请先登录|請先登入|登录|登錄|歡迎訪問|欢迎访问|會員方案與點數儲值|会员方案与点数储值)(?:\s*[·|—-]\s*x1080x)?$/i.test(title.trim())) return [];
    return historyAliasesForTitle(title);
  }
  function resolvedLegacyHistoryAliases(state) {
    if (!state?.resolved || typeof state.resolved !== "object") return [];
    return [...new Set(Object.values(state.resolved).flatMap((values) => Array.isArray(values) ? values : []).filter(isUsableHistoryAlias))];
  }
  function migratedVisitKeys(...states) {
    const byTid = /* @__PURE__ */ new Map();
    for (const state of states) {
      for (const [tid, aliases] of Object.entries(state?.resolved ?? {})) {
        if (!/^\d+$/.test(tid) || !Array.isArray(aliases)) continue;
        const keys = byTid.get(tid) ?? /* @__PURE__ */ new Set();
        for (const alias of aliases) if (isUsableHistoryAlias(alias)) keys.add(alias);
        byTid.set(tid, keys);
      }
    }
    const visits = /* @__PURE__ */ new Set();
    for (const keys of byTid.values()) {
      const ids = [...keys].filter((key) => /^resource:[a-z0-9]+$/i.test(key));
      for (const key of ids.length ? ids : keys) visits.add(key);
    }
    return [...visits];
  }

  // src/history-recovery.js
  var HISTORY_RECOVERY_FORMAT = "x1080x-history-recovery-v1";
  var OLD_FORUM_HOSTS = ["agaghhh.cc", "1080xin.com", "1080xin.vip", "x1080x.com"];
  function forumTid(value) {
    try {
      const url = new URL(value);
      if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || !OLD_FORUM_HOSTS.includes(url.hostname.toLowerCase().replace(/^www\./, ""))) return "";
      if (!(/^\/(?:forum|viewthread)\.php$/i.test(url.pathname) && url.searchParams.get("mod") === "viewthread") && !/^\/(?:thread|viewthread)[-_]\d+/i.test(url.pathname)) return "";
      return legacyTidFromHistoryValue(url.href);
    } catch {
      return "";
    }
  }
  function recoveredTitleAliases(value) {
    const title = String(value || "").replace(/\s+/g, " ").trim().replace(/\s*[-|–—]\s*(?:(?:x1080x|agaghhh|1080xin)(?:\.(?:com|cc|vip))?\s*[-|–—]?\s*)?(?:Powered by Discuz!?)?\s*$/i, "").trim();
    const normalized = title.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
    if (/^(?:justamoment|attentionrequiredcloudflare|请稍候|請稍候|稍等片刻|安全验证|安全驗證|正在进行安全验证|正在進行安全驗證|正在加载|正在載入|x1080x(?:com)?|agaghhh(?:cc)?|1080xin(?:com)?)$/.test(normalized)) return [];
    return historyAliasesForTitle(title).filter(isUsableHistoryAlias);
  }
  function buildHistoryRecovery(rows, legacyValue) {
    if (!Array.isArray(rows)) throw new Error("\u5386\u53F2\u8BB0\u5F55\u5FC5\u987B\u662F\u6570\u7EC4");
    const allowed = legacyValue === void 0 ? null : new Set(compatibleHistoryKeys(legacyValue).filter((key) => key.startsWith("tid:")).map((key) => key.slice(4)));
    const entries = /* @__PURE__ */ new Map();
    const ambiguous = /* @__PURE__ */ new Set();
    let ignored = 0;
    for (const row of rows) {
      const tid = forumTid(row?.url);
      const aliases = recoveredTitleAliases(row?.title);
      if (!tid || allowed && !allowed.has(tid) || !aliases.length || row.tid !== void 0 && String(row.tid) !== tid) {
        ignored += 1;
        continue;
      }
      const existing = entries.get(tid);
      const strong = (values) => values.find((value) => value.startsWith("code:FC2-")) || values.find((value) => /^(?:code|number):/.test(value));
      if (existing && strong(existing.aliases) && strong(aliases) && strong(existing.aliases) !== strong(aliases)) {
        ambiguous.add(tid);
      }
      if (!existing || !strong(existing.aliases) && strong(aliases)) entries.set(tid, {
        tid,
        url: row.url,
        title: String(row.title).trim(),
        aliases
      });
    }
    const recoveredEntries = [...entries.values()].filter((entry) => !ambiguous.has(entry.tid)).map(({ tid, url, title }) => ({ tid, url, title }));
    return {
      format: HISTORY_RECOVERY_FORMAT,
      entries: recoveredEntries,
      stats: {
        rows: rows.length,
        ignored,
        ambiguous: ambiguous.size,
        ...allowed ? { legacyCount: allowed.size, remaining: allowed.size - recoveredEntries.length } : {}
      }
    };
  }
  function planHistoryRecovery(payload, legacyValue, previousState = {}, recoveredState = {}) {
    if (payload?.format !== HISTORY_RECOVERY_FORMAT || !Array.isArray(payload.entries)) throw new Error("\u8BF7\u9009\u62E9\u65E7\u8BBA\u575B\u5386\u53F2\u6062\u590D\u5DE5\u5177\u751F\u6210\u7684 JSON \u6587\u4EF6");
    const validated = buildHistoryRecovery(payload.entries, legacyValue);
    const resolved = previousState.resolved && typeof previousState.resolved === "object" && !Array.isArray(previousState.resolved) ? { ...previousState.resolved } : {};
    if (recoveredState?.resolved && typeof recoveredState.resolved === "object") {
      for (const [tid, values] of Object.entries(recoveredState.resolved)) {
        if (!/^\d+$/.test(tid) || !Array.isArray(values)) continue;
        const existing = Array.isArray(resolved[tid]) ? resolved[tid].filter(isUsableHistoryAlias) : [];
        resolved[tid] = [.../* @__PURE__ */ new Set([...existing, ...values.filter(isUsableHistoryAlias)])];
      }
    }
    let changed = 0;
    const aliases = [];
    const recovered = {};
    for (const entry of validated.entries) {
      const existing = Array.isArray(resolved[entry.tid]) ? resolved[entry.tid].filter(isUsableHistoryAlias) : [];
      const added = recoveredTitleAliases(entry.title);
      if (added.some((value) => !existing.includes(value))) changed += 1;
      resolved[entry.tid] = [.../* @__PURE__ */ new Set([...existing, ...added])];
      recovered[entry.tid] = resolved[entry.tid];
      aliases.push(...added);
    }
    return {
      changed,
      matched: validated.entries.length,
      ignored: payload.entries.length - validated.entries.length,
      aliases: [...new Set(aliases)],
      recovered,
      state: { ...previousState, resolverVersion: 2, resolved }
    };
  }

  // src/history-import.js
  var HOST_ID = "x1080x-ex-history-import";
  function showHistoryImportDialog(document2, importFile) {
    const existing = document2.getElementById(HOST_ID);
    if (existing) {
      existing.shadowRoot?.querySelector("input")?.focus();
      return existing;
    }
    const previousFocus = document2.activeElement;
    const host = document2.createElement("div");
    host.id = HOST_ID;
    host.style.setProperty("position", "fixed", "important");
    host.style.setProperty("inset", "0", "important");
    host.style.setProperty("z-index", "2147483647", "important");
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `
    <style>
      :host { color-scheme:light; font:14px/1.6 system-ui,sans-serif; color:#172033; }
      * { box-sizing:border-box; }
      .overlay { display:flex; align-items:center; justify-content:center; width:100%; height:100%; padding:20px; background:#0009; }
      form { width:min(480px,100%); max-height:100%; overflow:auto; padding:24px; border-radius:12px; background:#fff; box-shadow:0 16px 60px #0005; }
      h2 { margin:0 0 12px; font-size:20px; }
      p { margin:0 0 18px; color:#526077; }
      label { display:block; font-weight:600; }
      input { display:block; width:100%; margin:8px 0 16px; padding:10px; border:1px solid #cbd5e1; border-radius:6px; }
      [role=status] { min-height:24px; margin-bottom:18px; white-space:pre-line; overflow-wrap:anywhere; }
      footer { display:flex; justify-content:flex-end; gap:10px; }
      button { padding:8px 18px; border:1px solid #cbd5e1; border-radius:6px; background:#fff; color:#172033; font:inherit; cursor:pointer; }
      button[type=submit] { border-color:#2563eb; background:#2563eb; color:#fff; }
      button:disabled { opacity:.5; cursor:default; }
      :focus-visible { outline:2px solid #2563eb; outline-offset:3px; }
    </style>
    <div class="overlay">
      <form role="dialog" aria-modal="true" aria-labelledby="history-import-title">
        <h2 id="history-import-title">\u5BFC\u5165\u65E7\u8BBA\u575B\u5386\u53F2\u6062\u590D\u6587\u4EF6</h2>
        <p>\u4EC5\u5728\u9700\u8981\u8865\u5145\u65E7\u8BB0\u5F55\u65F6\u4F7F\u7528\u3002\u9009\u62E9\u6062\u590D\u5DE5\u5177\u751F\u6210\u7684 JSON \u6587\u4EF6\uFF0C\u518D\u70B9\u51FB\u201C\u5BFC\u5165\u201D\uFF1B\u539F\u59CB\u65E7\u8BB0\u5F55\u4F1A\u4FDD\u7559\u3002</p>
        <label for="history-import-file">\u9009\u62E9\u6062\u590D\u6587\u4EF6</label>
        <input id="history-import-file" type="file" accept=".json,application/json">
        <div role="status" aria-live="polite">\u5C1A\u672A\u9009\u62E9\u6587\u4EF6\u3002</div>
        <footer><button type="button" data-close>\u5173\u95ED</button><button type="submit" disabled>\u5BFC\u5165</button></footer>
      </form>
    </div>`;
    const form = root.querySelector("form");
    const input = root.querySelector("input");
    const submit = root.querySelector("[type=submit]");
    const status = root.querySelector("[role=status]");
    const close = () => {
      host.remove();
      previousFocus?.focus?.();
    };
    root.querySelector("[data-close]").addEventListener("click", close);
    root.querySelector(".overlay").addEventListener("click", (event) => {
      if (event.target.classList.contains("overlay")) close();
    });
    form.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
      if (event.key === "Tab") {
        const controls = [...form.querySelectorAll("input, button")].filter((control) => !control.disabled);
        const current = root.activeElement;
        if (event.shiftKey && current === controls[0]) {
          event.preventDefault();
          controls.at(-1).focus();
        } else if (!event.shiftKey && current === controls.at(-1)) {
          event.preventDefault();
          controls[0].focus();
        }
      }
    });
    input.addEventListener("change", () => {
      submit.disabled = !input.files?.length;
      status.textContent = input.files?.length ? "\u6587\u4EF6\u5DF2\u9009\u62E9\uFF0C\u70B9\u51FB\u201C\u5BFC\u5165\u201D\u540E\u5904\u7406\u3002" : "\u5C1A\u672A\u9009\u62E9\u6587\u4EF6\u3002";
    });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const file = input.files?.[0];
      if (!file || submit.disabled) return;
      submit.disabled = true;
      input.disabled = true;
      status.textContent = "\u6B63\u5728\u5904\u7406\u6062\u590D\u6587\u4EF6\u2026";
      try {
        if (file.size > 20 * 1024 * 1024) throw new Error("\u6062\u590D\u6587\u4EF6\u8D85\u8FC7 20 MB\uFF0C\u8BF7\u53EA\u5BFC\u51FA\u65E7\u8BBA\u575B\u76F8\u5173\u8BB0\u5F55");
        status.textContent = await importFile(file);
      } catch (error) {
        status.textContent = `\u5BFC\u5165\u5931\u8D25\uFF1A${error?.message || error}`;
        submit.disabled = false;
      } finally {
        input.disabled = false;
      }
    });
    document2.body.append(host);
    input.focus();
    return host;
  }

  // src/image-fallbacks.js
  function alternateImageUrls(value) {
    try {
      const url = new URL(value);
      if (!/^https?:$/.test(url.protocol) || !/(?:^|\.)hxmmdd\.com$/i.test(url.hostname)) return [];
      let alternatePath = "";
      if (url.pathname.includes("/images/pics/")) {
        alternatePath = url.pathname.replace("/images/pics/", "/images-v2/pics/");
      } else if (url.pathname.includes("/images-v2/pics/")) {
        alternatePath = url.pathname.replace("/images-v2/pics/", "/images/pics/");
      }
      if (!alternatePath || alternatePath === url.pathname) return [];
      url.pathname = alternatePath;
      return [url.href];
    } catch {
      return [];
    }
  }

  // src/batch-cf-detection.js
  var BATCH_CF_SESSION_KEY = "x1080x-ex:batch-cf-session-v1";
  var BATCH_CF_EVENT_KEY = "x1080x-ex:batch-cf-detected-v1";
  function isCloudflareChallengePage(document2) {
    if (!document2) return false;
    if (document2.querySelector(
      '#challenge-form, #challenge-stage, #challenge-running, #cf-challenge-running, form[action*="/cdn-cgi/challenge-platform/"], [id^="cf-chl-widget-"]'
    )) return true;
    const body = String(document2.body?.textContent || "").slice(0, 8e3);
    if (/sorry,? you have been blocked/i.test(body) && /(?:why have i been blocked|cloudflare ray id|you are unable to access)/i.test(body)) return true;
    const title = String(document2.title || "").trim();
    const titleSignals = /just a moment|attention required|one more step|请稍候|請稍候|稍等片刻|安全验证|安全驗證/i.test(title);
    if (!titleSignals) return false;
    return /cloudflare|verify (?:you are|that you are) human|checking your browser|checking if the site connection is secure|正在检查|正在檢查|验证您是人类|驗證您是人類|人机验证|人機驗證|请确认您是真人|請確認您是真人/i.test(body) || Boolean(document2.querySelector('iframe[src*="challenges.cloudflare.com"], .cf-turnstile'));
  }
  function sameBatchThread(activeUrl, currentUrl) {
    try {
      const left = new URL(activeUrl);
      const right = new URL(currentUrl);
      if (left.host !== right.host || left.pathname.replace(/\/$/, "") !== right.pathname.replace(/\/$/, "")) return false;
      if (/\/(?:forum|search)\.php$/i.test(left.pathname)) {
        return left.searchParams.get("tid") === right.searchParams.get("tid");
      }
      return true;
    } catch {
      return false;
    }
  }
  function reportBatchCloudflareChallenge(document2, pageUrl, read2 = globalThis.GM_getValue, write = globalThis.GM_setValue, now = Date.now()) {
    if (typeof read2 !== "function" || typeof write !== "function" || !isCloudflareChallengePage(document2)) return false;
    const session = read2(BATCH_CF_SESSION_KEY, null);
    if (!session || !session.id || !Array.isArray(session.urls) || !Number.isFinite(session.updatedAt) || now - session.updatedAt > 12e4 || now < session.updatedAt - 3e4) return false;
    let current;
    try {
      current = new URL(pageUrl);
    } catch {
      return false;
    }
    if (current.hostname.toLowerCase() !== session.host) return false;
    const challengePath = /^\/cdn-cgi\/challenge-platform\//i.test(current.pathname);
    const originalUrl = session.urls.find((url) => sameBatchThread(url, pageUrl)) || challengePath && session.urls.find((url) => sameBatchThread(url, document2.referrer)) || (challengePath ? session.urls.at(-1) : null);
    if (!originalUrl) return false;
    write(BATCH_CF_EVENT_KEY, {
      sessionId: session.id,
      url: originalUrl,
      challengeUrl: pageUrl,
      detectedAt: now
    });
    return true;
  }
  function watchBatchCloudflareChallenge(document2 = globalThis.document, pageUrl = globalThis.location?.href, read2 = globalThis.GM_getValue, write = globalThis.GM_setValue) {
    if (!document2 || typeof read2 !== "function" || typeof write !== "function") return;
    const session = read2(BATCH_CF_SESSION_KEY, null);
    if (!session?.id || !Array.isArray(session.urls)) return;
    let done = false;
    let observer = null;
    let timeoutId = null;
    const check = () => {
      if (done || !reportBatchCloudflareChallenge(document2, pageUrl, read2, write)) return;
      done = true;
      observer?.disconnect();
      if (timeoutId !== null) document2.defaultView?.clearTimeout(timeoutId);
    };
    check();
    if (done) return;
    const View = document2.defaultView;
    if (!View?.MutationObserver || !document2.documentElement) return;
    observer = new View.MutationObserver(check);
    observer.observe(document2.documentElement, { childList: true, subtree: true });
    timeoutId = View.setTimeout(() => {
      done = true;
      observer.disconnect();
    }, 15e3);
  }

  // src/modern-header-actions.js
  var MODERN_RESOURCE_ACTIONS_ID = "x1080x-ex-resource-actions";
  var ACTION_ORDER = [
    "x1080x-ex-download",
    "x1080x-ex-agaghhh-hdblog-search",
    "x1080x-ex-agaghhh-preview-toggle",
    "x1080x-ex-agaghhh-copy-code"
  ];
  function favoriteButton(actions) {
    return [...actions?.querySelectorAll(
      ".button.dock-side, button.dock-side, button[aria-pressed], .dock-side"
    ) || []].find((element) => !element.closest("#" + MODERN_RESOURCE_ACTIONS_ID)) || null;
  }
  function renderModernDownloadButton(button, state = "idle", count = "") {
    const key = `${state}:${count}`;
    if (button.dataset.downloadRender === key && button.querySelector("svg")) return;
    button.dataset.downloadRender = key;
    button.dataset.downloadState = state;
    const svg = button.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "svg");
    for (const [name, value] of Object.entries({ viewBox: "0 0 24 24", width: count ? "13" : "19", height: count ? "13" : "19", fill: "none", stroke: "currentColor", "stroke-width": "1.8", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", "data-icon": state })) svg.setAttribute(name, value);
    const path = button.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", state === "done" ? "m5 12 4 4L19 6" : state === "error" ? "M12 4 2 21h20L12 4m0 6v5m0 3v.1" : DOWNLOAD_ICON_PATH);
    svg.append(path);
    const children = [svg];
    if (count) {
      const badge = button.ownerDocument.createElement("span");
      badge.setAttribute("data-download-count", "");
      badge.textContent = count;
      Object.assign(badge.style, { fontSize: "10px", lineHeight: "12px", fontWeight: "600" });
      children.push(badge);
    }
    button.replaceChildren(...children);
    button.style.background = state === "error" ? "#a96b26" : state === "done" ? "#257b61" : "#398bd4";
  }
  function ensureModernDownloadStatus(document2) {
    const header = document2?.querySelector(".thread-header");
    if (!header) return null;
    const row = header.querySelector(".thread-header-nums") || header;
    const actions = row.querySelector(".thread-header-actions");
    let status = document2.getElementById("x1080x-ex-download-status");
    if (!status) {
      status = document2.createElement("span");
      status.id = "x1080x-ex-download-status";
      status.setAttribute("role", "status");
      Object.assign(status.style, {
        flex: "1 1 0px",
        width: "0",
        minWidth: "0",
        contain: "inline-size",
        fontSize: "12px",
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
        alignSelf: "center"
      });
    }
    if (actions) {
      if (status.parentElement !== row || status.nextElementSibling !== actions) row.insertBefore(status, actions);
    } else if (status.parentElement !== row) row.prepend(status);
    return status;
  }
  function ensureModernResourceActionGroup(document2) {
    const title = document2?.querySelector(".thread-header h1");
    if (!title) return null;
    const actions = title.closest(".thread-header").querySelector(".thread-actions");
    let group = document2.getElementById(MODERN_RESOURCE_ACTIONS_ID);
    if (!group) {
      group = document2.createElement("div");
      group.id = MODERN_RESOURCE_ACTIONS_ID;
      group.setAttribute("role", "group");
      group.setAttribute("aria-label", "\u8D44\u6E90\u5FEB\u6377\u64CD\u4F5C");
      Object.assign(group.style, {
        display: "inline-flex",
        width: "max-content",
        alignSelf: "center",
        justifySelf: "end",
        alignItems: "center",
        justifyContent: "flex-end",
        gap: "8px",
        flex: "0 0 auto",
        minWidth: "0",
        whiteSpace: "nowrap",
        verticalAlign: "middle"
      });
    }
    if (!actions) {
      if (title.nextElementSibling !== group) title.after(group);
      return group;
    }
    const favorite = favoriteButton(actions);
    if (favorite) {
      if (group.parentElement !== actions || group.nextElementSibling !== favorite) {
        actions.insertBefore(group, favorite);
      }
    } else if (group.parentElement !== actions) {
      actions.prepend(group);
    }
    return group;
  }
  function placeModernResourceActionButton(document2, button) {
    if (!button) return false;
    const group = ensureModernResourceActionGroup(document2);
    if (!group) return false;
    const width = button.id === "x1080x-ex-download" ? "44px" : "38px";
    Object.assign(button.style, {
      float: "none",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width,
      minWidth: width,
      maxWidth: width,
      height: "36px",
      minHeight: "36px",
      maxHeight: "36px",
      padding: "0",
      boxSizing: "border-box",
      margin: "0",
      flex: "0 0 auto",
      verticalAlign: "middle"
    });
    const rank = ACTION_ORDER.indexOf(button.id);
    const next = [...group.children].find((candidate) => {
      const candidateRank = ACTION_ORDER.indexOf(candidate.id);
      return rank >= 0 && candidateRank > rank;
    }) || null;
    if (button.parentElement !== group || button.nextElementSibling !== next) {
      group.insertBefore(button, next);
    }
    return true;
  }

  // src/userscript.js
  var STORAGE_KEY2 = "x1080x-ex:domains";
  var HDBLOG_EXPAND_PREVIEW_IMAGES_KEY2 = "x1080x-ex:hdblog-expand-preview-images";
  var AGAGHHH_BATCH_OPEN_ENABLED_KEY = "x1080x-ex:agaghhh-batch-open-enabled";
  var AGAGHHH_DOWNLOAD_ENABLED_KEY = "x1080x-ex:agaghhh-download-enabled";
  var HDBLOG_BATCH_OPEN_ENABLED_KEY2 = "x1080x-ex:hdblog-batch-open-enabled";
  var AGAGHHH_BATCH_OPEN_INTERVAL_MIN_KEY = "x1080x-ex:agaghhh-batch-open-interval-min-ms";
  var AGAGHHH_BATCH_OPEN_INTERVAL_MAX_KEY = "x1080x-ex:agaghhh-batch-open-interval-max-ms";
  var AGAGHHH_BATCH_OPEN_HISTORY_ENABLED_KEY = "x1080x-ex:agaghhh-batch-open-history-enabled";
  var AGAGHHH_BATCH_OPEN_HISTORY_LIMIT_KEY = "x1080x-ex:agaghhh-batch-open-history-limit";
  var AGAGHHH_BATCH_OPEN_HISTORY_KEY = "x1080x-ex:agaghhh-batch-open-history";
  var MODERN_RESOURCE_HISTORY_KEY = "x1080x-ex:1080xin-resource-history";
  var AGAGHHH_HISTORY_ALIASES_KEY = "x1080x-ex:agaghhh-history-title-aliases";
  var AGAGHHH_LEGACY_HISTORY_MIGRATION_KEY = "x1080x-ex:agaghhh-legacy-history-migration-v1";
  var AGAGHHH_HISTORY_RECOVERY_BACKUP_KEY = "x1080x-ex:agaghhh-history-recovery-backup-v1";
  var AGAGHHH_HISTORY_RECOVERED_KEY = "x1080x-ex:agaghhh-history-recovered-titles-v1";
  var LEGACY_HISTORY_AUTO_MIGRATION_LIMIT = 100;
  var LEGACY_HISTORY_MANUAL_MIGRATION_LIMIT = 5e3;
  var legacyHistoryMigrationInProgress = false;
  var legacyHistoryMigrationStartedThisPage = false;
  var AGAGHHH_BATCH_OPEN_HISTORY_COLOR_KEY = "x1080x-ex:agaghhh-batch-open-history-color";
  var AGAGHHH_BATCH_OPEN_UNOPENED_ONLY_KEY = "x1080x-ex:agaghhh-batch-open-unopened-only";
  var AGAGHHH_BATCH_PROGRESS_LOCATOR_ENABLED_KEY = "x1080x-ex:agaghhh-batch-progress-locator-enabled";
  var AGAGHHH_BATCH_PROGRESS_MAP_KEY = "x1080x-ex:agaghhh-batch-progress-map";
  var HDBLOG_BATCH_OPEN_HISTORY_ENABLED_KEY2 = "x1080x-ex:hdblog-batch-open-history-enabled";
  var HDBLOG_BATCH_OPEN_HISTORY_LIMIT_KEY2 = "x1080x-ex:hdblog-batch-open-history-limit";
  var HDBLOG_BATCH_OPEN_HISTORY_KEY = "x1080x-ex:hdblog-batch-open-history";
  var HDBLOG_BATCH_OPEN_HISTORY_COLOR_KEY2 = "x1080x-ex:hdblog-batch-open-history-color";
  var HDBLOG_BATCH_OPEN_UNOPENED_ONLY_KEY2 = "x1080x-ex:hdblog-batch-open-unopened-only";
  var HDBLOG_BATCH_PROGRESS_LOCATOR_ENABLED_KEY2 = "x1080x-ex:hdblog-batch-progress-locator-enabled";
  var HDBLOG_BATCH_PROGRESS_MAP_KEY = "x1080x-ex:hdblog-batch-progress-map";
  var DEFAULT_BATCH_OPEN_HISTORY_LIMIT = 5e3;
  var DEFAULT_BATCH_OPEN_HISTORY_COLOR = "#bd10e0";
  var BATCH_OPEN_HISTORY_ATTR = "data-x1080x-batch-opened";
  var BATCH_OPEN_HISTORY_STYLE_ID = "x1080x-ex-batch-open-history-style";
  var HDBLOG_BATCH_OPEN_INTERVAL_MIN_KEY2 = "x1080x-ex:hdblog-batch-open-interval-min-ms";
  var HDBLOG_BATCH_OPEN_INTERVAL_MAX_KEY2 = "x1080x-ex:hdblog-batch-open-interval-max-ms";
  var DEFAULT_DOMAINS = "1080xin.com\nagaghhh.cc\njavclub.me\nhdblog.me\nfc2cmadb.com";
  var BUTTON_ID = "x1080x-ex-download";
  var BATCH_BUTTON_ID = "x1080x-ex-open-page";
  var BATCH_SPLIT_ID = "x1080x-ex-batch-split";
  var BATCH_MODE_TRIGGER_ID = "x1080x-ex-batch-mode-trigger";
  var BATCH_MODE_MENU_ID = "x1080x-ex-batch-mode-menu";
  var BATCH_COMPACT_STYLE_ID = "x1080x-ex-batch-compact-controls";
  var batchMenuDismissInstalled = /* @__PURE__ */ new WeakSet();
  var BATCH_PROGRESS_BUTTON_ID = "x1080x-ex-batch-progress-locator";
  var BATCH_TOOLBAR_ID = "x1080x-ex-open-page-toolbar";
  var REQUEST_TIMEOUT7 = 6e4;
  var PIXHOST_PLACEHOLDER_MAX_BYTES = 32 * 1024;
  var PREVIEW_IMAGE_URL_ATTR = "data-x1080x-hdblog-preview-url";
  var PREVIEW_REFERER_ATTR2 = "data-x1080x-preview-referer";
  var DEFAULT_OPEN_TIMING = Object.freeze({
    initialMin: 300,
    initialMax: 800,
    delayMin: 1800,
    delayMax: 3500,
    pauseEvery: 8,
    pauseMin: 6e3,
    pauseMax: 1e4
  });
  var HDBLOG_OPEN_TIMING = Object.freeze({
    initialMin: 150,
    initialMax: 400,
    delayMin: 800,
    delayMax: 1600,
    pauseEvery: 10,
    pauseMin: 3e3,
    pauseMax: 5e3
  });
  var batchOpenState = null;
  var batchProgressScanState = null;
  var modernBoardResumeStarted = false;
  function getConfiguredDomains() {
    const stored = typeof GM_getValue === "function" ? GM_getValue(STORAGE_KEY2, null) : null;
    const domains = stored === null || stored === void 0 ? parseDomainList(DEFAULT_DOMAINS) : parseDomainList(stored);
    const isLegacyDefault = domains.length === 1 && domains[0] === LEGACY_AGAGHHH_DOMAIN || domains.length === 2 && domains.includes(LEGACY_AGAGHHH_DOMAIN) && domains.includes("hdblog.me");
    return [.../* @__PURE__ */ new Set([
      ...isLegacyDefault ? parseDomainList(DEFAULT_DOMAINS) : domains,
      ...getAgaghhhDomains(),
      "javclub.me",
      // Always enable the new site even with legacy custom domain settings.
      "hdblog.me"
      // Keep the historical host and saved post IDs compatible.
    ])];
  }
  function saveDomains(domains) {
    GM_setValue(STORAGE_KEY2, domains.join("\n"));
  }
  function registerSettingsMenu() {
    if (window.top !== window.self) return;
    registerSettingsTool("primary-domain", "\u{1F310} \u8BBE\u7F6E x1080x \u4E3B\u7AD9\u57DF\u540D", () => {
      const input = window.prompt(
        "\u8BF7\u8F93\u5165 x1080x \u7AD9\u70B9\u5F53\u524D\u4F7F\u7528\u7684\u57DF\u540D\uFF08\u5982 1080xin.com\uFF09\u3002\u8DE8\u7AD9\u641C\u7D22\u53CA\u6D4F\u89C8\u8FDB\u5EA6\u94FE\u63A5\u5C06\u4F7F\u7528\u8BE5\u5730\u5740\uFF0C\u65E7\u57DF\u540D\u4ECD\u53EF\u8BC6\u522B\uFF1A",
        getAgaghhhPrimaryDomain()
      );
      if (input === null) return;
      const domain = parseAgaghhhPrimaryDomain(input);
      if (!domain) {
        window.alert("\u8BF7\u8F93\u5165\u6709\u6548\u7684\u7AD9\u70B9\u57DF\u540D\uFF0C\u4F8B\u5982 1080xin.com");
        return;
      }
      saveAgaghhhPrimaryDomain(domain);
      window.alert(`x1080x \u7AD9\u70B9\u57DF\u540D\u5DF2\u4FDD\u5B58\uFF1A${domain}
\u5237\u65B0\u9875\u9762\u540E\u751F\u6548\u3002\u539F\u6709\u6D4F\u89C8\u8BB0\u5F55\u5C06\u7EE7\u7EED\u4FDD\u7559\u3002`);
    });
    registerSettingsTool("match-domains", "\u2699\uFE0F \u8BBE\u7F6E\u5339\u914D\u57DF\u540D", () => {
      const current = getConfiguredDomains().join("\n");
      const input = window.prompt(
        "\u8BF7\u8F93\u5165\u5141\u8BB8\u811A\u672C\u8FD0\u884C\u7684\u57DF\u540D\uFF0C\u53EF\u7528\u9017\u53F7\u3001\u7A7A\u683C\u6216\u6362\u884C\u5206\u9694\u3002\u4E5F\u53EF\u4EE5\u7C98\u8D34\u5B8C\u6574\u7F51\u5740\uFF1A",
        current
      );
      if (input === null) return;
      const domains = parseDomainList(input);
      if (!domains.length) {
        window.alert("\u81F3\u5C11\u9700\u8981\u4FDD\u7559\u4E00\u4E2A\u6709\u6548\u57DF\u540D\u3002");
        return;
      }
      saveDomains(domains);
      window.alert(`\u5DF2\u4FDD\u5B58\uFF1A
${domains.join("\n")}

\u5237\u65B0\u9875\u9762\u540E\u751F\u6548\u3002`);
    });
    registerSettingsTool("add-current-domain", "\u2795 \u6DFB\u52A0\u5F53\u524D\u57DF\u540D", () => {
      const domains = getConfiguredDomains();
      if (!isAllowedHost(location.hostname, domains)) {
        domains.push(location.hostname.toLowerCase());
        saveDomains(domains);
      }
      window.alert(`\u5DF2\u6DFB\u52A0 ${location.hostname}\uFF0C\u5237\u65B0\u9875\u9762\u540E\u751F\u6548\u3002`);
    });
    registerSettingsTool("reset-domains", "\u21A9\uFE0F \u91CD\u7F6E\u9ED8\u8BA4\u57DF\u540D", () => {
      saveDomains(parseDomainList(DEFAULT_DOMAINS));
      saveAgaghhhPrimaryDomain(DEFAULT_AGAGHHH_PRIMARY_DOMAIN);
      window.alert(`\u5DF2\u6062\u590D\u9ED8\u8BA4\u57DF\u540D\uFF1A${DEFAULT_DOMAINS}`);
    });
    registerSettingsTool("migrate-history", "\u21AA\uFE0F \u8FC1\u79FB\u65E7\u7248 x1080x \u6D4F\u89C8\u8BB0\u5F55\u5230\u65B0\u7248", () => {
      const legacy = typeof GM_getValue === "function" ? GM_getValue(AGAGHHH_BATCH_OPEN_HISTORY_KEY, []) : [];
      const total = compatibleHistoryKeys(legacy).filter((value) => value.startsWith("tid:")).length;
      if (!total) {
        const aliases = compatibleHistoryKeys(legacy).filter(isUsableHistoryAlias);
        if (aliases.length) {
          saveHistoryAliases(aliases);
          if (isBatchOpenPage()) applyBatchOpenHistory(document);
          window.alert(`\u5DF2\u8F7D\u5165 ${aliases.length} \u9879\u65E7\u7248\u6807\u9898/\u8D44\u6E90\u4FE1\u606F\uFF0C\u65E0\u9700\u901A\u8FC7\u6570\u5B57 TID \u67E5\u8BE2\u3002`);
        } else window.alert("\u6CA1\u6709\u5728\u5F53\u524D\u8FD9\u4EFD\u811A\u672C\u4E2D\u627E\u5230\u65E7\u7248\u8BB0\u5F55\u3002\u8BF7\u5728\u539F\u6765\u7684\u6CB9\u7334\u811A\u672C\u4E2D\u68C0\u67E5\u6216\u5BFC\u51FA\u5B58\u50A8\u6570\u636E\u3002");
        return;
      }
      if (!window.confirm(`\u53D1\u73B0\u7EA6 ${total} \u6761\u65E7\u7248\u8BB0\u5F55\u3002\u811A\u672C\u5C06\u9010\u6761\u8BFB\u53D6\u65E7\u5E16\u6807\u9898\uFF0C\u6309\u756A\u53F7/\u6807\u9898\u5339\u914D\u65B0\u7248\u8D44\u6E90\uFF1B\u8FD9\u53EF\u80FD\u9700\u8981\u51E0\u5206\u949F\uFF0C\u4E0D\u4F1A\u5220\u9664\u65E7\u8BB0\u5F55\u3002\u662F\u5426\u5F00\u59CB\u5B8C\u6574\u8FC1\u79FB\uFF1F`)) return;
      void migrateLegacyHistory({ limit: LEGACY_HISTORY_MANUAL_MIGRATION_LIMIT, force: true }).then((result) => {
        if (isBatchOpenPage()) applyBatchOpenHistory(document);
        window.alert(`\u65E7\u7248\u5386\u53F2\u68C0\u67E5\u7ED3\u675F\u3002
\u672C\u6B21\u68C0\u67E5\uFF1A${result.checked} \u6761
\u65B0\u589E\u5339\u914D\uFF1A${result.matched} \u6761
\u5269\u4F59\u672A\u89E3\u6790\uFF1A${result.unresolved} \u6761
\u65E7\u8BB0\u5F55\u672A\u5220\u9664\u3002${result.unresolved ? "\n\u672A\u89E3\u6790\u8BB0\u5F55\u53EA\u6709\u65E7 TID\uFF0C\u9700\u8981\u53EF\u8BBF\u95EE\u7684\u65E7\u5E16\u6216\u7AD9\u70B9\u65B0\u65E7 ID \u6620\u5C04\u624D\u80FD\u6062\u590D\u3002" : ""}`);
      }).catch((error) => window.alert(`\u8FC1\u79FB\u5931\u8D25\uFF1A${error?.message || error}`));
    });
    registerSettingsTool("inspect-history", "\u{1F9FE} \u68C0\u67E5\u65E7\u7248\u6D4F\u89C8\u8BB0\u5F55", () => {
      const legacy = compatibleHistoryKeys(typeof GM_getValue === "function" ? GM_getValue(AGAGHHH_BATCH_OPEN_HISTORY_KEY, []) : []);
      const modern = compatibleHistoryKeys(typeof GM_getValue === "function" ? GM_getValue(MODERN_RESOURCE_HISTORY_KEY, []) : []);
      const aliases = typeof GM_getValue === "function" ? GM_getValue(AGAGHHH_HISTORY_ALIASES_KEY, []) : [];
      const state = typeof GM_getValue === "function" ? GM_getValue(AGAGHHH_LEGACY_HISTORY_MIGRATION_KEY, {}) : {};
      const recovered = typeof GM_getValue === "function" ? GM_getValue(AGAGHHH_HISTORY_RECOVERED_KEY, {}) : {};
      const tids = legacy.filter((value) => value.startsWith("tid:"));
      const matched = tids.filter((value) => resolvedLegacyHistoryAliases({ resolved: {
        cached: state?.resolved?.[value.slice(4)],
        recovered: recovered?.resolved?.[value.slice(4)]
      } }).length > 0).length;
      window.alert(`\u65E7\u7248\u6570\u5B57 TID\uFF1A${tids.length} \u6761
\u5DF2\u53D6\u5F97\u5BF9\u5E94\u4FE1\u606F\uFF1A${matched} \u6761
\u4ECD\u7F3A\u5BF9\u5E94\u4FE1\u606F\uFF1A${tids.length - matched} \u6761
\u65E7\u8BB0\u5F55\u4E2D\u7684\u6807\u9898/\u8D44\u6E90\u4FE1\u606F\uFF1A${legacy.filter(isUsableHistoryAlias).length} \u9879
\u5171\u4EAB\u6807\u9898/\u756A\u53F7\u7D22\u5F15\uFF1A${Array.isArray(aliases) ? aliases.length : 0} \u9879
\u65B0\u7248\u8D44\u6E90\u8BB0\u5F55\uFF1A${modern.filter((value) => value.startsWith("resource:")).length} \u6761

\u65E7 TID \u6570\u91CF\u5927\u4E8E 0 \u8868\u793A\u6570\u636E\u5DF2\u8BFB\u5230\uFF1B\u4ECD\u7F3A\u5BF9\u5E94\u4FE1\u606F\u7684\u8BB0\u5F55\u65E0\u6CD5\u4EC5\u51ED\u7F16\u53F7\u5224\u65AD\u65B0\u7248\u5E16\u5B50\u662F\u5426\u6D4F\u89C8\u8FC7\u3002\u82E5\u65E7 TID \u4E3A 0\uFF0C\u8BF7\u5728\u539F\u6765\u90A3\u4EFD\u6CB9\u7334\u811A\u672C\u4E2D\u68C0\u67E5\u6216\u5BFC\u51FA\u5B58\u50A8\u6570\u636E\u3002`);
    });
    registerSettingsTool("import-history", "\u{1F4E5} \u5BFC\u5165\u65E7\u8BBA\u575B\u5386\u53F2\u6062\u590D\u6587\u4EF6", () => {
      showHistoryImportDialog(document, async (file) => {
        const payload = JSON.parse((await file.text()).replace(/^\uFEFF/, ""));
        const legacy = GM_getValue(AGAGHHH_BATCH_OPEN_HISTORY_KEY, []);
        const state = GM_getValue(AGAGHHH_LEGACY_HISTORY_MIGRATION_KEY, {});
        const recovered = GM_getValue(AGAGHHH_HISTORY_RECOVERED_KEY, {});
        const plan = planHistoryRecovery(payload, legacy, state, recovered);
        if (!plan.matched) {
          return "\u6062\u590D\u6587\u4EF6\u4E2D\u6CA1\u6709\u5339\u914D\u5F53\u524D\u65E7 TID \u7684\u6709\u6548\u5E16\u5B50\u6807\u9898\uFF0C\u539F\u8BB0\u5F55\u672A\u4FEE\u6539\u3002";
        }
        GM_setValue(AGAGHHH_HISTORY_RECOVERY_BACKUP_KEY, {
          migration: state,
          recovered,
          aliases: GM_getValue(AGAGHHH_HISTORY_ALIASES_KEY, []),
          recoveredAt: Date.now()
        });
        GM_setValue(AGAGHHH_HISTORY_RECOVERED_KEY, { resolved: { ...recovered?.resolved, ...plan.recovered } });
        GM_setValue(AGAGHHH_LEGACY_HISTORY_MIGRATION_KEY, plan.state);
        saveHistoryAliases(plan.aliases);
        if (isBatchOpenPage() && isBatchOpenHistoryEnabled()) {
          applyBatchOpenHistory(document);
          const button = document.getElementById(BATCH_BUTTON_ID);
          if (button && !batchOpenState) setBatchButtonIdle(button, collectBatchOpenThreads(document).length);
          refreshBatchProgressLocatorButton();
        }
        return `\u5DF2\u5339\u914D ${plan.matched} \u6761\u65E7 TID\uFF0C\u672C\u6B21\u8865\u5145 ${plan.changed} \u6761\u5BF9\u5E94\u4FE1\u606F\u3002
\u5FFD\u7565\u4E0D\u5339\u914D\u8BB0\u5F55\uFF1A${plan.ignored} \u6761\u3002
\u539F\u59CB\u65E7 TID \u5DF2\u4FDD\u7559\uFF0C\u5BFC\u5165\u524D\u7684\u6620\u5C04\u548C\u7D22\u5F15\u5DF2\u53E6\u884C\u5907\u4EFD\u3002`;
      });
    });
  }
  function currentHost() {
    return String(location.hostname || "").toLowerCase().replace(/\.$/, "");
  }
  function isBatchOpenEnabledForCurrentHost() {
    if (typeof GM_getValue !== "function") return true;
    const host = currentHost();
    if (isAgaghhhHost(host)) {
      return GM_getValue(AGAGHHH_BATCH_OPEN_ENABLED_KEY, true) !== false;
    }
    if (["javclub.me", "hdblog.me"].some((domain) => host === domain || host.endsWith(`.${domain}`))) {
      return GM_getValue(HDBLOG_BATCH_OPEN_ENABLED_KEY2, true) !== false;
    }
    return true;
  }
  function batchOpenHistoryConfig() {
    const host = currentHost();
    if (isAgaghhhHost(host)) {
      const modern = host !== LEGACY_AGAGHHH_DOMAIN && !/^\/(?:forum|search)\.php$/i.test(location.pathname);
      return {
        enabledKey: AGAGHHH_BATCH_OPEN_HISTORY_ENABLED_KEY,
        limitKey: AGAGHHH_BATCH_OPEN_HISTORY_LIMIT_KEY,
        historyKey: modern ? MODERN_RESOURCE_HISTORY_KEY : AGAGHHH_BATCH_OPEN_HISTORY_KEY,
        modern,
        colorKey: AGAGHHH_BATCH_OPEN_HISTORY_COLOR_KEY,
        unopenedOnlyKey: AGAGHHH_BATCH_OPEN_UNOPENED_ONLY_KEY,
        progressLocatorEnabledKey: AGAGHHH_BATCH_PROGRESS_LOCATOR_ENABLED_KEY,
        progressMapKey: AGAGHHH_BATCH_PROGRESS_MAP_KEY,
        kind: "agaghhh"
      };
    }
    if (["javclub.me", "hdblog.me"].some((domain) => host === domain || host.endsWith(`.${domain}`))) {
      return {
        enabledKey: HDBLOG_BATCH_OPEN_HISTORY_ENABLED_KEY2,
        limitKey: HDBLOG_BATCH_OPEN_HISTORY_LIMIT_KEY2,
        historyKey: HDBLOG_BATCH_OPEN_HISTORY_KEY,
        colorKey: HDBLOG_BATCH_OPEN_HISTORY_COLOR_KEY2,
        unopenedOnlyKey: HDBLOG_BATCH_OPEN_UNOPENED_ONLY_KEY2,
        progressLocatorEnabledKey: HDBLOG_BATCH_PROGRESS_LOCATOR_ENABLED_KEY2,
        progressMapKey: HDBLOG_BATCH_PROGRESS_MAP_KEY,
        kind: "hdblog"
      };
    }
    return null;
  }
  function isBatchOpenHistoryEnabled() {
    const config = batchOpenHistoryConfig();
    if (!config || typeof GM_getValue !== "function") return false;
    return GM_getValue(config.enabledKey, false) === true;
  }
  function isBatchOpenUnopenedOnlyEnabled() {
    const config = batchOpenHistoryConfig();
    if (!config || typeof GM_getValue !== "function" || !isBatchOpenHistoryEnabled()) return false;
    return GM_getValue(config.unopenedOnlyKey, false) === true;
  }
  function isBatchProgressLocatorEnabled() {
    const config = batchOpenHistoryConfig();
    if (!config || typeof GM_getValue !== "function" || !isBatchOpenHistoryEnabled()) return false;
    return GM_getValue(config.progressLocatorEnabledKey, true) !== false;
  }
  function batchOpenHistoryLimit() {
    const config = batchOpenHistoryConfig();
    if (!config || typeof GM_getValue !== "function") return DEFAULT_BATCH_OPEN_HISTORY_LIMIT;
    const numeric = Number(GM_getValue(config.limitKey, DEFAULT_BATCH_OPEN_HISTORY_LIMIT));
    return Number.isInteger(numeric) && numeric >= 1 && numeric <= 5e4 ? numeric : DEFAULT_BATCH_OPEN_HISTORY_LIMIT;
  }
  function batchOpenHistoryColor() {
    const config = batchOpenHistoryConfig();
    if (!config || typeof GM_getValue !== "function") return DEFAULT_BATCH_OPEN_HISTORY_COLOR;
    const value = String(GM_getValue(config.colorKey, DEFAULT_BATCH_OPEN_HISTORY_COLOR) || "").trim();
    return /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : DEFAULT_BATCH_OPEN_HISTORY_COLOR;
  }
  function batchOpenHistoryId(value) {
    const config = batchOpenHistoryConfig();
    if (!config) return "";
    try {
      const url = new URL(value, location.href);
      if (config.kind === "agaghhh") {
        const resourceId = url.pathname.match(/^\/resources\/([a-z0-9]+)\/?$/i)?.[1];
        if (resourceId) return `resource:${resourceId}`;
        const queryTid = url.searchParams.get("mod") === "viewthread" ? url.searchParams.get("tid") : "";
        if (queryTid && /^\d+$/.test(queryTid)) return `tid:${queryTid}`;
        const pathMatch = url.pathname.match(/(?:thread|viewthread)[-_](\d+)/i);
        return pathMatch ? `tid:${pathMatch[1]}` : "";
      }
      const postId = wordpressPostIdFromUrl(url.href);
      if (postId) return `post:${postId}`;
      return `url:${url.pathname}${url.search}`;
    } catch {
      return "";
    }
  }
  var JAVCLUB_VISIT_LEDGER_PREFIX = "x1080x-ex:hdblog-visited-id-v2:";
  var JAVCLUB_VISIT_LEDGER_REVISION = "x1080x-ex:hdblog-visited-id-v2-revision";
  function javclubVisitMarkerKey(id) {
    return /^post:\d+$/.test(id) ? JAVCLUB_VISIT_LEDGER_PREFIX + id : "";
  }
  function listJavclubVisitMarkers() {
    if (typeof GM_listValues !== "function") return [];
    try {
      return GM_listValues().filter((key) => key.startsWith(JAVCLUB_VISIT_LEDGER_PREFIX)).map((key) => key.slice(JAVCLUB_VISIT_LEDGER_PREFIX.length)).filter((id) => /^post:\d+$/.test(id));
    } catch {
      return [];
    }
  }
  function rememberJavclubVisitMarker(id) {
    const key = javclubVisitMarkerKey(id);
    if (!key || typeof GM_setValue !== "function") return;
    GM_setValue(key, Date.now());
    GM_setValue(JAVCLUB_VISIT_LEDGER_REVISION, `${id}:${Date.now()}:${Math.random()}`);
  }
  function forgetJavclubVisitMarker(id) {
    const key = javclubVisitMarkerKey(id);
    if (key && typeof GM_deleteValue === "function") {
      GM_deleteValue(key);
      GM_setValue(JAVCLUB_VISIT_LEDGER_REVISION, `removed:${id}:${Date.now()}`);
    }
  }
  function listDurableVisitMarkers() {
    if (typeof GM_listValues !== "function") return [];
    try {
      return listedDurableVisitIds(GM_listValues());
    } catch {
      return [];
    }
  }
  function rememberDurableVisitMarker(id) {
    const key = durableVisitMarkerKey(id);
    if (!key || typeof GM_setValue !== "function") return false;
    GM_setValue(key, Date.now());
    GM_setValue(HISTORY_LEDGER_REVISION_KEY, `${id}:${Date.now()}:${Math.random()}`);
    return true;
  }
  function forgetDurableVisitMarker(id) {
    const key = durableVisitMarkerKey(id);
    if (!key || typeof GM_deleteValue !== "function") return;
    GM_deleteValue(key);
    GM_setValue(HISTORY_LEDGER_REVISION_KEY, `removed:${id}:${Date.now()}`);
  }
  function batchThreadHistoryKeys(thread) {
    if (!thread) return [];
    const id = batchOpenHistoryId(thread.url);
    if (id.startsWith("tid:")) return [id];
    const titles = [thread.link?.textContent, thread.link?.getAttribute("title")].filter((value) => typeof value === "string" && value.trim());
    return [...new Set([id, ...titles.flatMap(historyAliasesForTitle)].filter(Boolean))];
  }
  function isBatchThreadVisited(thread, history = new Set(readBatchOpenHistory())) {
    return batchThreadHistoryKeys(thread).some((key) => history.has(key) || Boolean(durableVisitMarkerKey(key)) && typeof GM_getValue === "function" && GM_getValue(durableVisitMarkerKey(key), null) !== null || batchOpenHistoryConfig()?.kind === "hdblog" && Boolean(javclubVisitMarkerKey(key)) && typeof GM_getValue === "function" && GM_getValue(javclubVisitMarkerKey(key), null) !== null);
  }
  function readBatchOpenHistory() {
    const config = batchOpenHistoryConfig();
    if (!config || typeof GM_getValue !== "function") return [];
    const rawStored = GM_getValue(config.historyKey, []);
    const stored = config.kind === "agaghhh" ? compatibleHistoryKeys(rawStored) : readRecentHistoryArray(rawStored);
    const legacy = config.modern ? compatibleHistoryKeys(GM_getValue(AGAGHHH_BATCH_OPEN_HISTORY_KEY, [])) : [];
    const aliases = config.kind === "agaghhh" ? GM_getValue(AGAGHHH_HISTORY_ALIASES_KEY, []) : [];
    const resolvedAliases = config.modern ? migratedVisitKeys(
      GM_getValue(AGAGHHH_LEGACY_HISTORY_MIGRATION_KEY, {}),
      GM_getValue(AGAGHHH_HISTORY_RECOVERED_KEY, {})
    ) : [];
    const independentVisits = listDurableVisitMarkers().filter((id) => config.kind === "hdblog" ? /^(?:post:\d+|url:\/)/.test(id) : config.modern ? /^resource:[a-z0-9]+$/i.test(id) : /^tid:\d+$/.test(id));
    const values = [
      ...stored.filter((value) => !config.modern || /^resource:/i.test(value)),
      ...independentVisits,
      ...config.kind === "hdblog" ? listJavclubVisitMarkers() : [],
      ...legacy.filter((value) => /^resource:/i.test(value)),
      ...Array.isArray(aliases) ? aliases.filter((value) => /^resource:/i.test(value)) : [],
      ...resolvedAliases
    ];
    return [...new Set(values.filter((value) => typeof value === "string" && (!/^(?:code|title|number):/i.test(value) || isUsableHistoryAlias(value)) && (config.modern ? /^resource:[a-z0-9]+$/i.test(value) || /^(?:code|title|number):/i.test(value) : /^(?:tid|post):\d+$/.test(value) || /^resource:[a-z0-9]+$/i.test(value) || /^url:\//.test(value) || /^(?:code|title|number):/i.test(value))))];
  }
  function saveHistoryAliases(aliases) {
    if (typeof GM_getValue !== "function" || typeof GM_setValue !== "function") return 0;
    const existing = GM_getValue(AGAGHHH_HISTORY_ALIASES_KEY, []);
    const merged = [...new Set([
      ...Array.isArray(existing) ? existing : [],
      ...Array.isArray(aliases) ? aliases : []
    ].filter(isUsableHistoryAlias))].slice(-2e4);
    GM_setValue(AGAGHHH_HISTORY_ALIASES_KEY, merged);
    return merged.length;
  }
  async function requestLegacyHistoryAliases(tid) {
    const urls = [...new Set([
      legacyThreadUrl(tid, `https://${getAgaghhhPrimaryDomain()}`),
      legacyThreadUrl(tid)
    ].filter(Boolean))];
    for (const url of urls) {
      const result = await new Promise((resolve) => {
        if (typeof GM_xmlhttpRequest !== "function") {
          resolve([]);
          return;
        }
        GM_xmlhttpRequest({
          method: "GET",
          url,
          timeout: 15e3,
          onload: (response) => {
            const aliases = response.status >= 200 && response.status < 400 ? extractLegacyHistoryAliases(
              response.responseText || "",
              document.defaultView?.DOMParser || globalThis.DOMParser
            ) : [];
            const finalUrl = response.finalUrl || response.responseURL || "";
            try {
              const resourceId = new URL(finalUrl, url).pathname.match(/^\/resources\/([a-z0-9]+)\/?$/i)?.[1];
              if (resourceId && response.status >= 200 && response.status < 400 && isAgaghhhHost(new URL(finalUrl, url).hostname)) aliases.unshift(`resource:${resourceId}`);
            } catch {
            }
            resolve([...new Set(aliases)]);
          },
          onerror: () => resolve([]),
          ontimeout: () => resolve([])
        });
      });
      if (result.length) return result;
    }
    return [];
  }
  async function migrateLegacyHistory({ limit = LEGACY_HISTORY_AUTO_MIGRATION_LIMIT, force = false } = {}) {
    if (legacyHistoryMigrationInProgress) {
      return { checked: 0, matched: 0, unresolved: 0, busy: true };
    }
    if (typeof GM_getValue !== "function" || typeof GM_setValue !== "function" || typeof GM_xmlhttpRequest !== "function") {
      return { checked: 0, matched: 0, unresolved: 0, unsupported: true };
    }
    const legacy = GM_getValue(AGAGHHH_BATCH_OPEN_HISTORY_KEY, []);
    const legacyKeys = compatibleHistoryKeys(legacy);
    saveHistoryAliases(legacyKeys.filter(isUsableHistoryAlias));
    const tids = [...new Set([
      ...legacyKeys.map(legacyTidFromHistoryValue),
      ...listDurableVisitMarkers().filter((id) => /^tid:\d+$/.test(id)).map((id) => id.slice(4))
    ].filter(Boolean))];
    const state = GM_getValue(AGAGHHH_LEGACY_HISTORY_MIGRATION_KEY, {});
    const attemptedAt = state?.resolverVersion === 2 && state?.attemptedAt && typeof state.attemptedAt === "object" ? { ...state.attemptedAt } : {};
    const resolved = state?.resolved && typeof state.resolved === "object" ? { ...state.resolved } : {};
    const recovered = GM_getValue(AGAGHHH_HISTORY_RECOVERED_KEY, {});
    if (recovered?.resolved && typeof recovered.resolved === "object") {
      for (const [tid, values] of Object.entries(recovered.resolved)) {
        if (!Array.isArray(values)) continue;
        resolved[tid] = [.../* @__PURE__ */ new Set([...Array.isArray(resolved[tid]) ? resolved[tid] : [], ...values.filter(isUsableHistoryAlias)])];
      }
    }
    for (const [tid, aliases] of Object.entries(resolved)) {
      const valid = Array.isArray(aliases) ? aliases.filter(isUsableHistoryAlias) : [];
      if (valid.length) resolved[tid] = valid;
      else delete resolved[tid];
    }
    const now = Date.now();
    saveHistoryAliases(resolvedLegacyHistoryAliases(state));
    const pending = tids.slice().reverse().filter((tid) => !Array.isArray(resolved[tid]) && (force || !attemptedAt[tid] || now - Number(attemptedAt[tid]) > 7 * 24 * 60 * 60 * 1e3)).slice(0, Math.max(0, Number(limit) || 0));
    if (!pending.length) {
      return {
        checked: 0,
        matched: 0,
        unresolved: tids.filter((tid) => !Array.isArray(resolved[tid])).length
      };
    }
    legacyHistoryMigrationInProgress = true;
    let matched = 0;
    try {
      for (let offset = 0; offset < pending.length; offset += 4) {
        const batch = pending.slice(offset, offset + 4);
        const results = await Promise.all(batch.map(async (tid) => ({
          tid,
          aliases: await requestLegacyHistoryAliases(tid)
        })));
        const latestState = GM_getValue(AGAGHHH_LEGACY_HISTORY_MIGRATION_KEY, {});
        if (latestState?.resolved && typeof latestState.resolved === "object") {
          for (const [tid, values] of Object.entries(latestState.resolved)) {
            if (!Array.isArray(values)) continue;
            const valid = values.filter(isUsableHistoryAlias);
            if (valid.length) resolved[tid] = [.../* @__PURE__ */ new Set([...resolved[tid] || [], ...valid])];
          }
        }
        if (latestState?.attemptedAt && typeof latestState.attemptedAt === "object") Object.assign(attemptedAt, latestState.attemptedAt);
        for (const result of results) {
          attemptedAt[result.tid] = Date.now();
          if (result.aliases.length) {
            resolved[result.tid] = [.../* @__PURE__ */ new Set([...resolved[result.tid] || [], ...result.aliases])];
            saveHistoryAliases(result.aliases);
            matched += 1;
          }
        }
        GM_setValue(AGAGHHH_LEGACY_HISTORY_MIGRATION_KEY, { ...latestState, resolverVersion: 2, attemptedAt, resolved });
        if (offset + 4 < pending.length) {
          await new Promise((resolve) => window.setTimeout(resolve, 180));
        }
      }
      return {
        checked: pending.length,
        matched,
        unresolved: tids.filter((tid) => !Array.isArray(resolved[tid])).length
      };
    } finally {
      legacyHistoryMigrationInProgress = false;
    }
  }
  function batchProgressScopeKey(value = location.href) {
    const config = batchOpenHistoryConfig();
    if (!config) return "";
    try {
      const url = new URL(value, location.href);
      url.hash = "";
      if (config.kind === "agaghhh" && /^\/boards\/[a-z0-9]+\/?$/i.test(url.pathname)) {
        url.searchParams.delete("page");
        url.searchParams.delete("view");
        url.searchParams.sort();
        return `https://${LEGACY_AGAGHHH_DOMAIN}${url.pathname}${url.search}`;
      }
      if (config.kind === "agaghhh") {
        const fid = url.searchParams.get("fid") || url.pathname.match(/forum[-_](\d+)(?:[-_]\d+)?(?:\.html)?/i)?.[1] || "";
        const legacyOrigin = `https://${LEGACY_AGAGHHH_DOMAIN}`;
        if (fid) return `${legacyOrigin}/forum:${fid}`;
        url.searchParams.delete("page");
        url.searchParams.sort();
        return legacyOrigin + url.pathname + url.search;
      }
      url.searchParams.delete("paged");
      url.pathname = url.pathname.replace(/\/page\/\d+\/?$/i, "/");
      if (/^\/(?:category|tag)\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\/?$/i.test(url.pathname)) {
        url.pathname = url.pathname.replace(/\/+$/, "") + "/";
      }
      url.searchParams.sort();
      return url.href;
    } catch {
      return "";
    }
  }
  function readBatchProgressMap() {
    const config = batchOpenHistoryConfig();
    if (!config || typeof GM_getValue !== "function") return {};
    const stored = GM_getValue(config.progressMapKey, {});
    return stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  }
  function batchProgressTarget() {
    const scope = batchProgressScopeKey();
    if (!scope) return "";
    const saved = rememberedBatchProgressUrl(readBatchProgressMap(), scope, location.href, batchProgressScopeKey);
    return batchOpenHistoryConfig()?.kind === "agaghhh" ? toAgaghhhPrimaryUrl(saved) : saved;
  }
  function startAutomaticLegacyHistoryMigration() {
    if (legacyHistoryMigrationStartedThisPage || !isAgaghhhHost(location) || currentHost() === LEGACY_AGAGHHH_DOMAIN || !/^\/boards\/[a-z0-9]+\/?$/i.test(location.pathname) || !isBatchOpenHistoryEnabled()) return;
    legacyHistoryMigrationStartedThisPage = true;
    void migrateLegacyHistory({ limit: LEGACY_HISTORY_AUTO_MIGRATION_LIMIT }).then((result) => {
      if (result.matched > 0 && isBatchOpenPage()) {
        applyBatchOpenHistory(document);
        const button = document.getElementById(BATCH_BUTTON_ID);
        if (button && !batchOpenState) setBatchButtonIdle(button, collectBatchOpenThreads(document).length);
        refreshBatchProgressLocatorButton();
      }
    }).catch((error) => console.warn("[x1080x-ex] legacy history migration failed", error));
  }
  function nextBatchListPageUrl2(document2) {
    return nextBatchListPageUrl(document2, document2?.baseURI);
  }
  function rememberBatchProgressTarget(url) {
    const config = batchOpenHistoryConfig();
    const scope = batchProgressScopeKey();
    if (!config || !scope || !url || !isBatchProgressLocatorEnabled() || typeof GM_setValue !== "function") return false;
    const map = readBatchProgressMap();
    map[scope] = { url, updatedAt: Date.now() };
    const entries = Object.entries(map).sort((left, right) => Number(right[1]?.updatedAt || 0) - Number(left[1]?.updatedAt || 0)).slice(0, 100);
    GM_setValue(config.progressMapKey, Object.fromEntries(entries));
    refreshBatchProgressLocatorButton();
    return true;
  }
  function rememberBatchProgressForCurrentPage(document2, completed) {
    const target = completed ? nextBatchListPageUrl2(document2) || location.href : location.href;
    return rememberBatchProgressTarget(target);
  }
  function collectBatchOpenThreads(document2, unopenedOnly = isBatchOpenUnopenedOnlyEnabled()) {
    const threads = collectForumThreadLinks(document2);
    if (!unopenedOnly) return threads;
    const history = new Set(readBatchOpenHistory());
    return threads.filter((thread) => !isBatchThreadVisited(thread, history));
  }
  function rememberBatchOpenedThread(url, titleText = "") {
    const config = batchOpenHistoryConfig();
    if (!config || !isBatchOpenHistoryEnabled() || typeof GM_setValue !== "function") return false;
    const id = batchOpenHistoryId(url);
    if (!id) return false;
    rememberDurableVisitMarker(id);
    if (config.kind === "hdblog") rememberJavclubVisitMarker(id);
    const rawStored = GM_getValue(config.historyKey, []);
    const stored = config.kind === "agaghhh" ? compatibleHistoryKeys(rawStored) : readRecentHistoryArray(rawStored);
    const history = (Array.isArray(stored) ? stored : []).filter((item) => item !== id);
    history.push(id);
    const limit = batchOpenHistoryLimit();
    for (const evicted of history.slice(0, Math.max(0, history.length - limit))) {
      rememberDurableVisitMarker(evicted);
    }
    GM_setValue(config.historyKey, history.slice(-limit));
    if (config.modern) return true;
    let title = titleText;
    try {
      if (!title && new URL(url, location.href).href === location.href) {
        title = getThreadHeadingText(document);
      }
    } catch {
    }
    if (config.kind === "agaghhh") saveHistoryAliases(historyAliasesForTitle(title));
    return true;
  }
  function applyBatchOpenHistory(document2) {
    const config = batchOpenHistoryConfig();
    if (!document2 || !config) return 0;
    let style = document2.getElementById(BATCH_OPEN_HISTORY_STYLE_ID);
    if (!style) {
      style = document2.createElement("style");
      style.id = BATCH_OPEN_HISTORY_STYLE_ID;
      (document2.head || document2.documentElement).append(style);
    }
    const css = `a:visited, a[${BATCH_OPEN_HISTORY_ATTR}="1"] { color: ${batchOpenHistoryColor()} !important; }
.thread-list .resource-title:visited, .thread-list .resource-title[${BATCH_OPEN_HISTORY_ATTR}="1"],
.thread-list .resource-title:visited *, .thread-list .resource-title[${BATCH_OPEN_HISTORY_ATTR}="1"] * { color: ${batchOpenHistoryColor()} !important; }
main#genesis-content article.entry .entry-title a:visited,
main#genesis-content article.entry .entry-title a[${BATCH_OPEN_HISTORY_ATTR}="1"],
main#genesis-content article.entry .entry-title a:visited *,
main#genesis-content article.entry .entry-title a[${BATCH_OPEN_HISTORY_ATTR}="1"] * { color: ${batchOpenHistoryColor()} !important; }`;
    if (style.textContent !== css) style.textContent = css;
    document2.querySelectorAll(`a[${BATCH_OPEN_HISTORY_ATTR}="1"]`).forEach((link) => link.removeAttribute(BATCH_OPEN_HISTORY_ATTR));
    if (!isBatchOpenHistoryEnabled()) return 0;
    const history = new Set(readBatchOpenHistory());
    let marked = 0;
    collectForumThreadLinks(document2).forEach((thread) => {
      if (!isBatchThreadVisited(thread, history)) return;
      thread.link.setAttribute(BATCH_OPEN_HISTORY_ATTR, "1");
      marked += 1;
    });
    return marked;
  }
  function installBatchHistoryRefresh(document2) {
    if (document2.documentElement?.dataset.x1080xBatchHistoryRefresh) return;
    const config = batchOpenHistoryConfig();
    if (!config || !isBatchOpenPage()) return;
    document2.documentElement.dataset.x1080xBatchHistoryRefresh = "1";
    let pending = null;
    const refresh = () => {
      if (pending !== null) return;
      pending = window.setTimeout(() => {
        pending = null;
        if (!document2.documentElement?.isConnected) return;
        applyBatchOpenHistory(document2);
        if (!batchOpenState) {
          const button = document2.getElementById(BATCH_BUTTON_ID);
          if (button) setBatchButtonIdle(button, collectBatchOpenThreads(document2).length);
        }
      }, 80);
    };
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    document2.addEventListener("visibilitychange", () => {
      if (!document2.hidden) refresh();
    });
    if (typeof GM_addValueChangeListener === "function") {
      const watchedKeys = [config.historyKey, HISTORY_LEDGER_REVISION_KEY];
      if (config.kind === "hdblog") watchedKeys.push(JAVCLUB_VISIT_LEDGER_REVISION);
      if (config.modern) watchedKeys.push(
        AGAGHHH_BATCH_OPEN_HISTORY_KEY,
        AGAGHHH_HISTORY_ALIASES_KEY,
        AGAGHHH_LEGACY_HISTORY_MIGRATION_KEY,
        AGAGHHH_HISTORY_RECOVERED_KEY
      );
      for (const key of watchedKeys) GM_addValueChangeListener(key, refresh);
    }
  }
  function isThreadPage2() {
    const url = new URL(location.href);
    return /^\/resources\/[a-z0-9]+\/?$/i.test(url.pathname) || url.searchParams.get("mod") === "viewthread" && url.searchParams.has("tid") || /(?:thread|viewthread)[-_]\d+/i.test(url.pathname);
  }
  function isForumDisplayPage() {
    const url = new URL(location.href);
    return url.searchParams.get("mod") === "forumdisplay" || /forum[-_]\d+/i.test(url.pathname) || /^\/boards\/[a-z0-9]+\/?$/i.test(url.pathname);
  }
  function isBatchOpenPage() {
    return isForumDisplayPage() || Boolean(document.querySelector("main#genesis-content article.entry .entry-title a[href]"));
  }
  function normalizedLabel(value) {
    return String(value ?? "").replace(/\s+/g, " ").trim();
  }
  function isFollowing(reference, element) {
    return Boolean(reference.compareDocumentPosition(element) & 4);
  }
  function isHdblogPreviewBoundary(element) {
    if (!element || element.querySelector("img")) return false;
    const text = normalizedLabel(element.textContent);
    return /^(?:downloads?(?: links?)?|links?|magnets?(?: links?)?|torrents?(?: links?)?|password|info(?:rmation)?|下载(?:链接)?|下載(?:連結)?|磁力(?:链接|連結)?|种子|種子|解压密码|解壓密碼)\s*[:：]?$/i.test(text);
  }
  function largestSrcsetUrl4(document2, value) {
    const candidates = String(value ?? "").split(",").map((part) => part.trim()).filter(Boolean).map((part, order) => {
      const [url, descriptor = ""] = part.split(/\s+/, 2);
      const match = descriptor.match(/^(\d+(?:\.\d+)?)(w|x)$/i);
      let score = order;
      if (match) {
        const amount = Number(match[1]);
        score = match[2].toLowerCase() === "w" ? amount : amount * 1e5;
      }
      try {
        return { url: new URL(url, document2.baseURI).href, score };
      } catch {
        return null;
      }
    }).filter(Boolean).sort((a, b) => b.score - a.score);
    return candidates[0]?.url || "";
  }
  function directImageHref2(document2, anchor) {
    const href = anchor?.getAttribute("href");
    if (!href) return "";
    try {
      const url = new URL(href, document2.baseURI);
      if (!/^https?:$/.test(url.protocol)) return "";
      return /\.(?:jpe?g|png|webp|gif|avif)$/i.test(url.pathname) ? url.href : "";
    } catch {
      return "";
    }
  }
  function hdblogPreviewImageUrl(document2, image, forcedUrl = "") {
    const anchor = image.closest("a[href]");
    const candidates = [
      forcedUrl,
      directImageHref2(document2, anchor),
      image.getAttribute("data-original"),
      image.getAttribute("data-lazy-src"),
      image.getAttribute("data-src"),
      largestSrcsetUrl4(document2, image.getAttribute("data-srcset")),
      largestSrcsetUrl4(document2, image.getAttribute("srcset")),
      image.currentSrc,
      image.getAttribute("src")
    ];
    for (const candidate of candidates) {
      if (!candidate || /^(?:data:|blob:|javascript:)/i.test(candidate)) continue;
      try {
        const url = new URL(candidate, document2.baseURI);
        if (/^https?:$/.test(url.protocol)) return url.href;
      } catch {
      }
    }
    return "";
  }
  function styleHdblogPreviewImage(image, fullUrl) {
    if (!fullUrl) return false;
    image.src = fullUrl;
    [
      "srcset",
      "sizes",
      "width",
      "height",
      "data-original",
      "data-lazy-src",
      "data-src",
      "data-srcset",
      "data-lazy-srcset"
    ].forEach((attribute) => image.removeAttribute(attribute));
    image.loading = "eager";
    image.dataset.x1080xPreviewExpanded = "1";
    image.style.setProperty("display", "block", "important");
    image.style.setProperty("width", "100%", "important");
    image.style.setProperty("max-width", "100%", "important");
    image.style.setProperty("height", "auto", "important");
    image.style.setProperty("max-height", "none", "important");
    image.style.setProperty("object-fit", "contain", "important");
    image.style.setProperty("margin", "12px auto", "important");
    makePreviewGestureFriendly(image);
    return true;
  }
  function expandHdblogPreviewImages2() {
    if (!isAllowedHost(location.hostname, ["javclub.me", "hdblog.me"])) return 0;
    const content = document.querySelector(
      "main#genesis-content article.entry .entry-content, article.entry .entry-content, .entry-content"
    );
    if (!content) return 0;
    const markers = [...content.querySelectorAll("p, strong, b, h1, h2, h3, h4, h5, h6")];
    const marker = markers.find((element) => /^preview\s*[:：]?$/i.test(normalizedLabel(element.textContent)));
    if (!marker) return 0;
    const boundary = markers.find((element) => isFollowing(marker, element) && isHdblogPreviewBoundary(element));
    const related = [...content.querySelectorAll('.yarpp, .yarpp-related, .related-posts, [class*="related-posts"]')].find((element) => isFollowing(marker, element));
    const isInPreviewRange = (element) => isFollowing(marker, element) && (!boundary || !isFollowing(boundary, element)) && (!related || !isFollowing(related, element)) && !element.closest('.yarpp, .yarpp-related, .yarpp-custom-thumbnails, .related-posts, [class*="related-posts"]');
    let expanded = 0;
    const handledImages = /* @__PURE__ */ new Set();
    const anchors = [...content.querySelectorAll("a[href]")].filter(isInPreviewRange);
    anchors.forEach((anchor) => {
      const fullUrl = directImageHref2(document, anchor);
      if (!fullUrl) return;
      let image = anchor.querySelector("img");
      if (!image) {
        image = document.createElement("img");
        image.alt = normalizedLabel(anchor.textContent) || "Preview";
        anchor.replaceChildren(image);
      }
      if (styleHdblogPreviewImage(image, fullUrl)) {
        anchor.href = fullUrl;
        anchor.style.setProperty("display", "block", "important");
        anchor.style.setProperty("max-width", "100%", "important");
        handledImages.add(image);
        expanded += 1;
      }
    });
    [...content.querySelectorAll("img")].filter((image) => isInPreviewRange(image) && !handledImages.has(image)).forEach((image) => {
      const fullUrl = hdblogPreviewImageUrl(document, image);
      if (!styleHdblogPreviewImage(image, fullUrl)) return;
      const anchor = image.closest("a[href]");
      if (anchor && content.contains(anchor)) {
        const directUrl = directImageHref2(document, anchor);
        if (directUrl) anchor.href = directUrl;
        anchor.style.setProperty("display", "block", "important");
        anchor.style.setProperty("max-width", "100%", "important");
      }
      expanded += 1;
    });
    return expanded;
  }
  function readBatchOpenIntervalMs2(key, fallback) {
    if (typeof GM_getValue !== "function") return fallback;
    const numeric = Number(GM_getValue(key, fallback));
    return Number.isFinite(numeric) && numeric >= 100 && numeric <= 6e5 ? Math.round(numeric) : fallback;
  }
  function batchOpenTiming() {
    const isHdblog = isAllowedHost(location.hostname, ["javclub.me", "hdblog.me"]);
    const timing = isHdblog ? HDBLOG_OPEN_TIMING : DEFAULT_OPEN_TIMING;
    const minKey = isHdblog ? HDBLOG_BATCH_OPEN_INTERVAL_MIN_KEY2 : AGAGHHH_BATCH_OPEN_INTERVAL_MIN_KEY;
    const maxKey = isHdblog ? HDBLOG_BATCH_OPEN_INTERVAL_MAX_KEY2 : AGAGHHH_BATCH_OPEN_INTERVAL_MAX_KEY;
    const delayMin = readBatchOpenIntervalMs2(minKey, timing.delayMin);
    const delayMax = readBatchOpenIntervalMs2(maxKey, timing.delayMax);
    if (delayMax < delayMin) return timing;
    return { ...timing, delayMin, delayMax };
  }
  function randomDelay(minimum, maximum) {
    return Math.round(minimum + Math.random() * (maximum - minimum));
  }
  function waitForBatchDelay(milliseconds, state) {
    return new Promise((resolve) => {
      state.finishDelay = resolve;
      state.timeoutId = window.setTimeout(() => {
        state.timeoutId = null;
        state.finishDelay = null;
        resolve();
      }, milliseconds);
    });
  }
  function cancelBatchOpen() {
    if (!batchOpenState) return;
    batchOpenState.cancelled = true;
    if (batchOpenState.timeoutId !== null) {
      window.clearTimeout(batchOpenState.timeoutId);
      batchOpenState.timeoutId = null;
    }
    batchOpenState.finishDelay?.();
    batchOpenState.finishDelay = null;
  }
  function ensureBatchCompactStyles(document2) {
    if (document2.getElementById(BATCH_COMPACT_STYLE_ID)) return;
    const style = document2.createElement("style");
    style.id = BATCH_COMPACT_STYLE_ID;
    style.textContent = `
    /* One palette and one hover target for both halves of the split button. */
    #${BATCH_SPLIT_ID} {
      --x1080x-batch-bg:#398bd4;
      --x1080x-batch-hover:#287dc4;
      --x1080x-batch-border:#2878c8;
      border-radius:6px;
      box-shadow:0 1px 3px rgba(0,0,0,.16);
      transition:box-shadow .22s ease;
    }
    #${BATCH_SPLIT_ID}[data-x1080x-state="running"] {
      --x1080x-batch-bg:#b84b4b;
      --x1080x-batch-hover:#a43e3e;
      --x1080x-batch-border:#9e4141;
    }
    #${BATCH_SPLIT_ID}[data-x1080x-state="warning"] {
      --x1080x-batch-bg:#b36b22;
      --x1080x-batch-hover:#9a581b;
      --x1080x-batch-border:#94591c;
    }
    #${BATCH_SPLIT_ID}:hover { box-shadow:0 2px 8px rgba(0,0,0,.2); }
    #${BATCH_SPLIT_ID} > #${BATCH_BUTTON_ID},
    #${BATCH_SPLIT_ID} > #${BATCH_MODE_TRIGGER_ID} {
      background:var(--x1080x-batch-bg) !important;
      border-color:var(--x1080x-batch-border) !important;
      color:#fff !important;
      transition:background-color .22s ease,border-color .22s ease,box-shadow .22s ease;
    }
    #${BATCH_SPLIT_ID}:hover > #${BATCH_BUTTON_ID},
    #${BATCH_SPLIT_ID}:hover > #${BATCH_MODE_TRIGGER_ID} {
      background:var(--x1080x-batch-hover) !important;
    }
    #${BATCH_SPLIT_ID} > #${BATCH_MODE_TRIGGER_ID} {
      border-left:1px solid rgba(255,255,255,.28) !important;
    }
    #${BATCH_SPLIT_ID} > #${BATCH_MODE_TRIGGER_ID}:disabled {
      opacity:1;
      cursor:default !important;
    }
    /* Do not draw the browser/site focus frame around just one half. */
    #${BATCH_SPLIT_ID} > button:focus,
    #${BATCH_SPLIT_ID} > button:focus-visible {
      outline:none !important;
      box-shadow:none !important;
    }
    /* Keyboard focus belongs to the combined control, not its two pieces. */
    #${BATCH_SPLIT_ID}:has(> button:focus-visible) {
      outline:2px solid rgba(255,255,255,.92);
      outline-offset:2px;
    }
    /* Older engines still get one continuous focus frame. */
    @supports not selector(:has(> button:focus-visible)) {
      #${BATCH_SPLIT_ID}:focus-within {
        outline:2px solid rgba(255,255,255,.92);
        outline-offset:2px;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      #${BATCH_SPLIT_ID}, #${BATCH_SPLIT_ID} > button { transition:none; }
    }
    #${BATCH_BUTTON_ID}[data-x1080x-compact],
    #${BATCH_PROGRESS_BUTTON_ID}[data-x1080x-compact] {
      display:inline-flex;align-items:center;justify-content:center;
      vertical-align:middle;gap:0;
    }
    #${BATCH_BUTTON_ID}[data-x1080x-compact] svg,
    #${BATCH_PROGRESS_BUTTON_ID}[data-x1080x-compact] svg {
      display:block;width:18px;height:18px;flex:none;
      fill:none;stroke:currentColor;stroke-width:2;
      stroke-linecap:round;stroke-linejoin:round;
    }
    #${BATCH_BUTTON_ID}[data-x1080x-compact]::after {
      content:attr(data-x1080x-count);font-size:13px;line-height:20px;
      font-weight:600;font-variant-numeric:tabular-nums;
      padding-left:5px;white-space:nowrap;
    }
    #${BATCH_BUTTON_ID}[data-x1080x-count=""]::after { content:none; }
    #${BATCH_BUTTON_ID}[data-x1080x-compact] .x1080x-visually-hidden,
    #${BATCH_PROGRESS_BUTTON_ID}[data-x1080x-compact] .x1080x-visually-hidden {
      position:absolute !important;width:1px !important;height:1px !important;
      padding:0 !important;margin:-1px !important;overflow:hidden !important;
      clip:rect(0,0,0,0) !important;white-space:nowrap !important;
      border:0 !important;
    }
  `;
    (document2.head || document2.documentElement).append(style);
  }
  function renderCompactBatchControl(button, kind, label, count = "", tooltip = label) {
    const doc = button.ownerDocument;
    ensureBatchCompactStyles(doc);
    if (button.dataset.x1080xCompact !== kind || !button.querySelector("svg[data-x1080x-icon]")) {
      const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("data-x1080x-icon", kind);
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("focusable", "false");
      svg.innerHTML = kind === "batch" ? '<rect x="8" y="4" width="12" height="12" rx="2"/><rect x="4" y="8" width="12" height="12" rx="2"/>' : '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>';
      const hidden2 = doc.createElement("span");
      hidden2.className = "x1080x-visually-hidden";
      hidden2.setAttribute("data-x1080x-label", "");
      button.replaceChildren(svg, hidden2);
      button.dataset.x1080xCompact = kind;
    }
    const hidden = button.querySelector("[data-x1080x-label]");
    if (hidden.textContent !== label) hidden.textContent = label;
    if (button.getAttribute("data-x1080x-count") !== String(count)) {
      button.setAttribute("data-x1080x-count", String(count));
    }
    if (button.title !== tooltip) button.title = tooltip;
    if (button.getAttribute("aria-label") !== tooltip) button.setAttribute("aria-label", tooltip);
  }
  function updateBatchModeMenu(document2) {
    const menu = document2.getElementById(BATCH_MODE_MENU_ID);
    if (!menu) return;
    const threads = collectForumThreadLinks(document2);
    const history = new Set(readBatchOpenHistory());
    const unreadCount = threads.filter((thread) => !isBatchThreadVisited(thread, history)).length;
    const canSkipRead = isBatchOpenHistoryEnabled();
    const selected = isBatchOpenUnopenedOnlyEnabled();
    for (const entry of menu.querySelectorAll("button[data-batch-mode]")) {
      const unreadOnly = entry.dataset.batchMode === "unread";
      const disabled = unreadOnly && !canSkipRead;
      entry.disabled = disabled || Boolean(batchOpenState);
      entry.textContent = `${selected === unreadOnly ? "\u2713 " : ""}${unreadOnly ? "\u4EC5\u6253\u5F00\u672A\u6D4F\u89C8" : "\u6253\u5F00\u672C\u9875\u5168\u90E8"}\uFF08${unreadOnly ? unreadCount : threads.length}\uFF09`;
      entry.title = disabled ? "\u8BF7\u5148\u5728\u8BBE\u7F6E\u4E2D\u5F00\u542F\u300C\u4FDD\u5B58\u6279\u91CF\u6253\u5F00\u8BB0\u5F55\u300D" : "\u9009\u62E9\u6B64\u6A21\u5F0F\u5E76\u7ACB\u5373\u5F00\u59CB\u6279\u91CF\u6253\u5F00";
      entry.setAttribute("aria-checked", String(selected === unreadOnly));
      entry.style.opacity = disabled ? "0.5" : "1";
      entry.style.cursor = disabled ? "not-allowed" : "pointer";
    }
  }
  function closeBatchModeMenu(document2) {
    const menu = document2.getElementById(BATCH_MODE_MENU_ID);
    const trigger = document2.getElementById(BATCH_MODE_TRIGGER_ID);
    if (menu) menu.hidden = true;
    trigger?.setAttribute("aria-expanded", "false");
  }
  function setBatchOpenMode(unreadOnly) {
    const config = batchOpenHistoryConfig();
    if (!config || typeof GM_setValue !== "function") return false;
    if (unreadOnly && !isBatchOpenHistoryEnabled()) return false;
    GM_setValue(config.unopenedOnlyKey, unreadOnly);
    return true;
  }
  function installBatchModeMenuDismiss(document2) {
    if (batchMenuDismissInstalled.has(document2)) return;
    batchMenuDismissInstalled.add(document2);
    document2.addEventListener("click", (event) => {
      const wrapper = document2.getElementById(BATCH_SPLIT_ID);
      if (wrapper && !wrapper.contains(event.target)) closeBatchModeMenu(document2);
    });
    document2.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeBatchModeMenu(document2);
    });
  }
  function setBatchControlState(button, state) {
    const split = button.ownerDocument.getElementById(BATCH_SPLIT_ID);
    if (split && split.dataset.x1080xState !== state) {
      split.dataset.x1080xState = state;
    }
  }
  function setBatchButtonIdle(button, count) {
    const unopenedOnly = isBatchOpenUnopenedOnlyEnabled();
    const label = unopenedOnly ? `\u6279\u91CF\u6253\u5F00\u672A\u6D4F\u89C8\uFF08${count}\uFF09` : `\u6279\u91CF\u6253\u5F00\u672C\u9875\uFF08${count}\uFF09`;
    const tooltip = unopenedOnly ? `${label}
\u5F53\u524D\u6A21\u5F0F\uFF1A\u4EC5\u6253\u5F00\u672A\u6D4F\u89C8\u3002\u6309\u5217\u8868\u987A\u5E8F\u540E\u53F0\u6253\u5F00\uFF0C\u6309\u811A\u672C\u6D4F\u89C8\u8BB0\u5F55\u8DF3\u8FC7\u5DF2\u8BBF\u95EE\u4E3B\u9898\u3002
\u968F\u673A\u95F4\u9694\u3001\u5B9A\u671F\u505C\u987F\uFF1B\u518D\u6B21\u70B9\u51FB\u53EF\u505C\u6B62\u3002\u65C1\u8FB9\u7684 \u25BE \u53EF\u5207\u6362\u4E3A\u6253\u5F00\u5168\u90E8\u3002` : `${label}
\u5F53\u524D\u6A21\u5F0F\uFF1A\u6253\u5F00\u672C\u9875\u5168\u90E8\uFF0C\u5305\u62EC\u5DF2\u6709\u6D4F\u89C8\u8BB0\u5F55\u7684\u4E3B\u9898\u3002
\u6309\u5217\u8868\u987A\u5E8F\u540E\u53F0\u6253\u5F00\uFF0C\u968F\u673A\u95F4\u9694\u3001\u5B9A\u671F\u505C\u987F\uFF1B\u518D\u6B21\u70B9\u51FB\u53EF\u505C\u6B62\u3002\u65C1\u8FB9\u7684 \u25BE \u53EF\u5207\u6362\u4EC5\u672A\u6D4F\u89C8\u3002`;
    renderCompactBatchControl(button, "batch", label, count, tooltip);
    setBatchControlState(button, "idle");
    const dropdown = button.ownerDocument.getElementById(BATCH_MODE_TRIGGER_ID);
    if (dropdown) dropdown.disabled = false;
    updateBatchModeMenu(document);
  }
  async function openCurrentPageThreads(button) {
    if (batchOpenState) {
      cancelBatchOpen();
      return;
    }
    const threads = collectBatchOpenThreads(document);
    if (!threads.length) {
      window.alert(isBatchOpenUnopenedOnlyEnabled() ? "\u5F53\u524D\u9875\u9762\u6CA1\u6709\u672A\u6253\u5F00\u7684\u4E3B\u9898\u3002" : "\u5F53\u524D\u9875\u9762\u6CA1\u6709\u627E\u5230\u53EF\u6253\u5F00\u7684\u666E\u901A\u4E3B\u9898\u3002");
      return;
    }
    const state = {
      cancelled: false,
      finishDelay: null,
      timeoutId: null,
      sessionId: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      openedUrls: [],
      previousHistory: new Set(readBatchOpenHistory()),
      cfChallenge: null
    };
    batchOpenState = state;
    closeBatchModeMenu(document);
    const dropdown = document.getElementById(BATCH_MODE_TRIGGER_ID);
    if (dropdown) dropdown.disabled = true;
    updateBatchModeMenu(document);
    rememberBatchProgressForCurrentPage(document, false);
    const failures = [];
    let opened = 0;
    const timing = batchOpenTiming();
    const endBatchOpenGuard = beginDownloadGuard(document, {
      enabled: true,
      label: "\u2197 \u6279\u91CF\u6253\u5F00\u4E2D"
    });
    setBatchControlState(button, "running");
    const onCloudflare = (event) => {
      if (!event || event.sessionId !== state.sessionId || state.cfChallenge) return;
      state.cfChallenge = event;
      const historyId = batchOpenHistoryId(event.url);
      if (historyId && !state.previousHistory.has(historyId)) {
        const config = batchOpenHistoryConfig();
        forgetDurableVisitMarker(historyId);
        if (config?.kind === "hdblog") forgetJavclubVisitMarker(historyId);
        if (config && typeof GM_getValue === "function" && typeof GM_setValue === "function") {
          const raw = GM_getValue(config.historyKey, []);
          if (Array.isArray(raw)) {
            GM_setValue(config.historyKey, raw.filter((entry) => entry !== historyId));
            applyBatchOpenHistory(document);
          }
        }
      }
      cancelBatchOpen();
      renderCompactBatchControl(
        button,
        "batch",
        "\u68C0\u6D4B\u5230 Cloudflare \u9A8C\u8BC1\uFF0C\u5DF2\u505C\u6B62",
        `${opened}/${threads.length}`,
        `\u68C0\u6D4B\u5230 Cloudflare \u4EBA\u673A\u9A8C\u8BC1\uFF0C\u5DF2\u505C\u6B62\u7EE7\u7EED\u6253\u5F00\u3002
\u5DF2\u6253\u5F00 ${opened}/${threads.length} \u4E2A\u4E3B\u9898\uFF0C\u8BF7\u5148\u624B\u52A8\u5B8C\u6210\u9A8C\u8BC1\u3002`
      );
      setBatchControlState(button, "warning");
    };
    const checkCloudflare = () => {
      if (typeof GM_getValue === "function") {
        onCloudflare(GM_getValue(BATCH_CF_EVENT_KEY, null));
      }
    };
    const listenerId = typeof GM_addValueChangeListener === "function" ? GM_addValueChangeListener(BATCH_CF_EVENT_KEY, (_key, _old, value) => onCloudflare(value)) : null;
    try {
      await waitForBatchDelay(randomDelay(timing.initialMin, timing.initialMax), state);
      for (const [index, thread] of threads.entries()) {
        checkCloudflare();
        if (state.cancelled) break;
        renderCompactBatchControl(
          button,
          "batch",
          `\u505C\u6B62\u540E\u53F0\u6253\u5F00\uFF08${opened}/${threads.length}\uFF09`,
          `${opened}/${threads.length}`,
          `\u6B63\u5728\u6279\u91CF\u6253\u5F00\uFF1A${opened}/${threads.length}\u3002
\u5F53\u524D\u6A21\u5F0F\uFF1A${isBatchOpenUnopenedOnlyEnabled() ? "\u4EC5\u6253\u5F00\u672A\u6D4F\u89C8" : "\u6253\u5F00\u672C\u9875\u5168\u90E8"}\u3002
\u70B9\u51FB\u4E3B\u6309\u94AE\u53EF\u505C\u6B62\u540E\u7EED\u4E3B\u9898\u6253\u5F00\u3002`
        );
        try {
          state.openedUrls.push(thread.url);
          if (typeof GM_setValue === "function") {
            GM_setValue(BATCH_CF_SESSION_KEY, {
              id: state.sessionId,
              host: currentHost(),
              updatedAt: Date.now(),
              urls: state.openedUrls.slice(-30)
            });
          }
          GM_openInTab(thread.url, {
            active: false,
            insert: false,
            setParent: true
          });
          if (rememberBatchOpenedThread(thread.url, thread.link?.textContent || "")) applyBatchOpenHistory(document);
          opened += 1;
        } catch (error) {
          failures.push(`${index + 1}. ${redactDiagnostic(error?.message || error || "\u6253\u5F00\u5931\u8D25")}`);
        }
        checkCloudflare();
        if (index === threads.length - 1 || state.cancelled) break;
        const completedCount = index + 1;
        const isLongPause = completedCount % timing.pauseEvery === 0;
        const delay = isLongPause ? randomDelay(timing.pauseMin, timing.pauseMax) : randomDelay(timing.delayMin, timing.delayMax);
        renderCompactBatchControl(
          button,
          "batch",
          `${isLongPause ? "\u505C\u987F" : "\u7B49\u5F85"} ${Math.ceil(delay / 1e3)} \u79D2\uFF08${opened}/${threads.length}\uFF09`,
          `${opened}/${threads.length}`,
          `\u6279\u91CF\u6253\u5F00\u5DF2\u5B8C\u6210 ${opened}/${threads.length}\u3002
${isLongPause ? "\u5B9A\u671F\u957F\u505C\u987F" : "\u7B49\u5F85\u4E0B\u4E00\u4E3B\u9898"}\uFF1A\u7EA6 ${Math.ceil(delay / 1e3)} \u79D2\u3002
\u70B9\u51FB\u4E3B\u6309\u94AE\u53EF\u505C\u6B62\u3002`
        );
        await waitForBatchDelay(delay, state);
        checkCloudflare();
      }
    } finally {
      if (listenerId !== null && typeof GM_removeValueChangeListener === "function") {
        GM_removeValueChangeListener(listenerId);
      }
      if (typeof GM_getValue === "function" && typeof GM_setValue === "function" && GM_getValue(BATCH_CF_SESSION_KEY, null)?.id === state.sessionId) {
        GM_setValue(BATCH_CF_SESSION_KEY, null);
      }
      endBatchOpenGuard();
      const wasCancelled = state.cancelled;
      const completedPage = !wasCancelled && failures.length === 0 && opened === threads.length;
      rememberBatchProgressForCurrentPage(document, completedPage);
      batchOpenState = null;
      if (dropdown) dropdown.disabled = false;
      updateBatchModeMenu(document);
      const finalLabel = state.cfChallenge ? `CF \u9A8C\u8BC1\uFF0C\u5DF2\u505C\u6B62\uFF08${opened}/${threads.length}\uFF09` : wasCancelled ? `\u5DF2\u505C\u6B62\uFF08\u5DF2\u6253\u5F00 ${opened}/${threads.length}\uFF09` : failures.length ? `\u5B8C\u6210\uFF08\u6253\u5F00 ${opened}\uFF0C\u5931\u8D25 ${failures.length}\uFF09` : `\u2713 \u5DF2\u6309\u987A\u5E8F\u6253\u5F00 ${opened} \u4E2A\u4E3B\u9898`;
      renderCompactBatchControl(
        button,
        "batch",
        finalLabel,
        `${opened}/${threads.length}`,
        `${finalLabel}
${state.cfChallenge ? "\u8BF7\u624B\u52A8\u5B8C\u6210 Cloudflare \u9A8C\u8BC1\u3002" : failures.length ? "\u8BF7\u67E5\u770B\u5931\u8D25\u63D0\u793A\u3002" : "\u53EF\u4EE5\u7EE7\u7EED\u4F7F\u7528\u6279\u91CF\u6253\u5F00\u6A21\u5F0F\u83DC\u5355\u3002"}`
      );
      setBatchControlState(button, failures.length || state.cfChallenge ? "warning" : "idle");
      window.setTimeout(() => {
        if (!batchOpenState) {
          setBatchButtonIdle(button, collectBatchOpenThreads(document).length);
        }
      }, 3e3);
    }
    if (state.cfChallenge) {
      window.alert(
        `\u6279\u91CF\u6253\u5F00\u5DF2\u81EA\u52A8\u505C\u6B62\uFF1A\u68C0\u6D4B\u5230 Cloudflare \u4EBA\u673A\u9A8C\u8BC1\u3002

\u9A8C\u8BC1\u9875\uFF1A${state.cfChallenge.url}
\u5DF2\u6253\u5F00 ${opened}/${threads.length} \u4E2A\u4E3B\u9898\u3002

\u8BF7\u5207\u6362\u5230\u9A8C\u8BC1\u6807\u7B7E\u9875\uFF0C\u624B\u52A8\u5B8C\u6210\u9A8C\u8BC1\u540E\uFF0C\u518D\u56DE\u5217\u8868\u91CD\u65B0\u70B9\u51FB\u6279\u91CF\u6253\u5F00\u3002`
      );
    }
    if (failures.length) {
      window.alert(`\u4EE5\u4E0B\u4E3B\u9898\u6253\u5F00\u5931\u8D25\uFF1A

${failures.join("\n")}`);
    }
  }
  function parseResponseHeaders(value) {
    const headers = /* @__PURE__ */ new Map();
    String(value ?? "").split(/\r?\n/).forEach((line) => {
      const separator = line.indexOf(":");
      if (separator <= 0) return;
      headers.set(line.slice(0, separator).trim().toLowerCase(), line.slice(separator + 1).trim());
    });
    return headers;
  }
  function redactDiagnostic(value) {
    return String(value ?? "").replace(/(\/api\/downloads\/file\/)[a-z0-9-]+/gi, "$1[\u5DF2\u8131\u654F]").replace(/((?:cookie|authorization|token|auth|sid)=)[^;\s&]+/gi, "$1[\u5DF2\u8131\u654F]").replace(/([?&](?:token|auth|sid|key)=)[^&#\s]+/gi, "$1[\u5DF2\u8131\u654F]");
  }
  function safeErrorDetails(error) {
    if (!error || typeof error !== "object") {
      return { error: redactDiagnostic(error || "unknown_error"), details: "" };
    }
    const details = Object.fromEntries(
      Object.entries(error).filter(([key]) => !/(?:cookie|authorization|requestHeaders)/i.test(key)).map(([key, value]) => [
        key,
        typeof value === "object" ? redactDiagnostic(JSON.stringify(value)) : redactDiagnostic(value)
      ])
    );
    if (error.name && !details.name) details.name = redactDiagnostic(error.name);
    if (error.message && !details.message) details.message = redactDiagnostic(error.message);
    return details;
  }
  function finalUrlType(finalUrl) {
    try {
      return new URL(finalUrl, location.href).origin === location.origin ? "\u540C\u7AD9\u5730\u5740" : "\u8DE8\u7AD9\u5730\u5740";
    } catch {
      return "\u672A\u77E5\u5730\u5740";
    }
  }
  function responseFailure(response, reason) {
    const finalUrl = response.finalUrl || response.responseURL || location.href;
    const headers = parseResponseHeaders(response.responseHeaders);
    const contentType = headers.get("content-type") || response.response?.type || "\u672A\u77E5\u7C7B\u578B";
    return new Error(
      `HTTP ${response.status || 0}\uFF1B\u6700\u7EC8\u5730\u5740\uFF1A${finalUrlType(finalUrl)} ${redactDiagnostic(finalUrl)}\uFF1BContent-Type\uFF1A${contentType}\uFF1B\u539F\u56E0\uFF1A${reason}`
    );
  }
  async function blobPrefix(blob) {
    const prefix = blob.slice(0, 1024);
    if (typeof prefix.text === "function") return prefix.text();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ""));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(prefix);
    });
  }
  async function validateResponse(response) {
    if (response.status < 200 || response.status >= 300) {
      throw responseFailure(response, "\u670D\u52A1\u5668\u6CA1\u6709\u8FD4\u56DE\u6210\u529F\u72B6\u6001\uFF0C\u8BF7\u786E\u8BA4\u767B\u5F55\u3001\u9644\u4EF6\u6743\u9650\u548C\u5E16\u5B50\u662F\u5426\u4ECD\u53EF\u8BBF\u95EE");
    }
    const blob = response.response;
    if (!blob || typeof blob.size !== "number" || typeof blob.slice !== "function") {
      throw responseFailure(response, "\u54CD\u5E94\u4E0D\u662F\u53EF\u4FDD\u5B58\u7684\u4E8C\u8FDB\u5236 Blob");
    }
    const headers = parseResponseHeaders(response.responseHeaders);
    const contentType = headers.get("content-type") || blob.type || "";
    const prefix = await blobPrefix(blob);
    const looksLikeHtml = /text\/html|application\/xhtml\+xml/i.test(contentType) || /^\s*(?:<!doctype\s+html|<html\b)/i.test(prefix);
    if (looksLikeHtml) {
      let reason = "\u670D\u52A1\u5668\u8FD4\u56DE HTML \u9875\u9762\uFF0C\u672A\u4FDD\u5B58\uFF0C\u907F\u514D\u628A\u767B\u5F55\u9875\u6216\u9519\u8BEF\u9875\u4F2A\u88C5\u6210\u9644\u4EF6";
      if (/(?:login|登录|登錄|請先登入|请先登录)/i.test(prefix)) {
        reason = "\u670D\u52A1\u5668\u8FD4\u56DE\u767B\u5F55\u9875\uFF0C\u8BF7\u5237\u65B0\u5E16\u5B50\u5E76\u786E\u8BA4 Tampermonkey \u8BF7\u6C42\u643A\u5E26\u5F53\u524D\u767B\u5F55\u72B6\u6001";
      } else if (/(?:permission|权限|權限|无权|無權|附件不存在|附件不存在)/i.test(prefix)) {
        reason = "\u670D\u52A1\u5668\u8FD4\u56DE\u6743\u9650\u6216\u9644\u4EF6\u9519\u8BEF\u9875\uFF0C\u8BF7\u786E\u8BA4\u8D26\u53F7\u6709\u4E0B\u8F7D\u6743\u9650\u4E14\u9644\u4EF6\u4ECD\u5B58\u5728";
      } else if (/(?:cloudflare|cf-chl|captcha|验证|驗證)/i.test(prefix)) {
        reason = "\u670D\u52A1\u5668\u8FD4\u56DE\u6D4F\u89C8\u5668\u9A8C\u8BC1\u9875\uFF0C\u8BF7\u5148\u5728\u5F53\u524D\u9875\u9762\u5B8C\u6210\u9A8C\u8BC1\u540E\u91CD\u8BD5";
      }
      throw responseFailure(response, reason);
    }
    if (blob.size === 0) throw responseFailure(response, "\u54CD\u5E94\u5927\u5C0F\u4E3A 0\uFF0C\u672A\u4FDD\u5B58\u7A7A\u6587\u4EF6");
    return {
      blob,
      status: response.status,
      finalUrl: response.finalUrl || response.responseURL || location.href,
      contentType: contentType || "application/octet-stream"
    };
  }
  async function requestBlobWithPageFetch(job) {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT7);
    try {
      const response = await window.fetch(job.url, {
        method: "GET",
        credentials: "include",
        redirect: "follow",
        signal: controller.signal
      });
      const blob = await response.blob();
      const responseHeaders = [];
      response.headers.forEach((value, key) => responseHeaders.push(`${key}: ${value}`));
      return validateResponse({
        status: response.status,
        finalUrl: response.url,
        responseHeaders: responseHeaders.join("\r\n"),
        response: blob
      });
    } catch (error) {
      if (error?.name === "AbortError") {
        throw new Error(`\u7F51\u7EDC\u8BF7\u6C42\u8D85\u65F6\uFF08${REQUEST_TIMEOUT7 / 1e3} \u79D2\uFF09`);
      }
      const details = safeErrorDetails(error);
      console.error("[x1080x-ex] page fetch failed", details);
      throw new Error(
        `\u9875\u9762\u540C\u6E90\u8BF7\u6C42\u5931\u8D25\uFF1Aerror=${details.name || details.error || "fetch_failed"}\uFF1Bdetails=${details.message || details.details || "\u65E0\u8BE6\u7EC6\u4FE1\u606F"}`
      );
    } finally {
      window.clearTimeout(timeoutId);
    }
  }
  function previewRefererForJob(job) {
    if (job.kind !== "image") return "";
    let target = "";
    try {
      target = new URL(job.url, location.href).href;
    } catch {
      return "";
    }
    const image = [...document.querySelectorAll(`img[${PREVIEW_IMAGE_URL_ATTR}]`)].find((candidate) => {
      try {
        return new URL(candidate.getAttribute(PREVIEW_IMAGE_URL_ATTR), location.href).href === target;
      } catch {
        return false;
      }
    });
    if (!image) return "";
    return image.getAttribute(PREVIEW_REFERER_ATTR2) || image.closest("section")?.querySelector("a[href]")?.href || "";
  }
  function requestBlobWithGmXhrOnce(job, referer) {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: "GET",
        url: job.url,
        responseType: "blob",
        timeout: REQUEST_TIMEOUT7,
        // Omitting the header lets the manager supply its default page Referer.
        // An explicit empty value is needed for images marked no-referrer.
        headers: { Referer: referer },
        onload: (response) => {
          validateResponse(response).then(resolve, reject);
        },
        onerror: (error) => {
          const details = safeErrorDetails(error);
          reject(new Error(
            `\u7F51\u7EDC\u8BF7\u6C42\u5931\u8D25\uFF1Aerror=${details.error || "unknown_error"}\uFF1Bdetails=${details.details || details.message || "\u65E0\u8BE6\u7EC6\u4FE1\u606F"}`
          ));
        },
        ontimeout: () => reject(new Error(`\u7F51\u7EDC\u8BF7\u6C42\u8D85\u65F6\uFF08${REQUEST_TIMEOUT7 / 1e3} \u79D2\uFF09`))
      });
    });
  }
  function imageRefererPolicyForJob(job) {
    if (job.kind !== "image") return null;
    let target;
    try {
      target = new URL(job.url, location.href);
    } catch {
      return null;
    }
    const image = [...document.querySelectorAll("img")].find((candidate) => {
      const values = [
        candidate.currentSrc,
        candidate.getAttribute("src"),
        candidate.getAttribute("data-src"),
        candidate.getAttribute("data-original")
      ];
      return values.some((value) => {
        if (!value) return false;
        try {
          return new URL(value, location.href).href === target.href;
        } catch {
          return false;
        }
      });
    });
    if (!image) return null;
    const policy = String(
      image.getAttribute("referrerpolicy") || document.referrerPolicy || "strict-origin-when-cross-origin"
    ).trim().toLowerCase();
    const crossOrigin = target.origin !== location.origin;
    const origin = `${location.origin}/`;
    const downgrade = location.protocol === "https:" && target.protocol === "http:";
    if (policy === "no-referrer" || policy === "same-origin" && crossOrigin || downgrade && ["strict-origin", "strict-origin-when-cross-origin", "no-referrer-when-downgrade"].includes(policy)) {
      return { matched: true, referers: [""] };
    }
    if (policy === "origin" || policy === "strict-origin") {
      return { matched: true, referers: [origin, ""] };
    }
    if (policy === "strict-origin-when-cross-origin") {
      return { matched: true, referers: crossOrigin ? [origin, ""] : [location.href, ""] };
    }
    if (policy === "unsafe-url" || policy === "no-referrer-when-downgrade") {
      return { matched: true, referers: [location.href, ""] };
    }
    return { matched: true, referers: crossOrigin ? [origin, ""] : [location.href, ""] };
  }
  async function requestBlobWithGmXhr(job) {
    const sourceReferer = previewRefererForJob(job);
    const imageReferer = imageRefererPolicyForJob({ ...job, url: job.sourceUrl || job.url });
    const referers = sourceReferer ? [sourceReferer, "", location.href] : imageReferer ? imageReferer.referers : [location.href, ""];
    let lastError = null;
    for (const referer of [...new Set(referers)]) {
      try {
        return await requestBlobWithGmXhrOnce(job, referer);
      } catch (error) {
        lastError = error;
      }
    }
    console.error("[x1080x-ex] GM_xmlhttpRequest failed after referer retries", safeErrorDetails(lastError));
    throw lastError || new Error("\u7F51\u7EDC\u8BF7\u6C42\u5931\u8D25");
  }
  function requestBlob(job) {
    const url = new URL(job.url, location.href);
    if (job.kind === "attachment" && url.origin === location.origin) {
      return requestBlobWithPageFetch(job);
    }
    return requestBlobWithGmXhr(job);
  }
  async function requestImageBlobWithFallbacks(job) {
    const candidates = [];
    for (const value of [job.url, ...Array.isArray(job.fallbackUrls) ? job.fallbackUrls : []]) {
      if (!value) continue;
      for (const candidate of [value, ...alternateImageUrls(value)]) {
        if (!candidates.includes(candidate)) candidates.push(candidate);
      }
    }
    let lastError = null;
    let allNotFound = candidates.length > 0;
    for (const url of candidates) {
      try {
        return await requestBlob({ ...job, sourceUrl: job.url, url });
      } catch (error) {
        lastError = error;
        if (!/HTTP (?:404|410)\b/i.test(String(error?.message || error))) allNotFound = false;
        console.warn("[x1080x-ex] image source failed; trying fallback", {
          name: job.name,
          url: redactDiagnostic(url),
          error: redactDiagnostic(error?.message || error)
        });
      }
    }
    if (allNotFound) return null;
    throw lastError || new Error("\u6CA1\u6709\u53EF\u7528\u7684\u56FE\u7247\u5730\u5740");
  }
  function isLikelyUnavailablePixhostPreview(job, blob) {
    if (!blob || typeof blob.size !== "number") return false;
    const isPixhostPreview = Boolean(
      job?.pixhostPreview || job?.pixhostThumbUrl || job?.pixhostShowUrl
    );
    return isPixhostPreview && blob.size > 0 && blob.size <= PIXHOST_PLACEHOLDER_MAX_BYTES;
  }
  async function download(job, { deferImageSave = false } = {}) {
    if (job.kind === "torrent") {
      const result2 = await requestTorrentBytes(job.url);
      const saved = await saveDownloadBlob(new Blob([result2.bytes], { type: "application/x-bittorrent" }), job.name, document, { browserDownload: true });
      console.info("[x1080x-ex] integrated torrent download", {
        name: job.name,
        hash: result2.hash,
        torrentName: result2.torrentName,
        source: new URL(result2.sourceUrl).hostname,
        size: result2.bytes.byteLength
      });
      return { skipped: false, ...saved };
    }
    let downloadJob = job;
    if (job.kind === "image" && job.pixhostShowUrl) {
      const resolvedUrl = await resolvePixhostShowUrl(
        document,
        job.pixhostShowUrl,
        job.pixhostThumbUrl || job.url,
        globalThis.GM_xmlhttpRequest
      );
      if (!resolvedUrl) {
        console.info("[x1080x-ex] skipped unavailable Pixhost image", {
          name: job.name,
          showUrl: job.pixhostShowUrl
        });
        return { skipped: true, reason: "Pixhost Preview \u5DF2\u5931\u6548" };
      }
      downloadJob = { ...job, url: resolvedUrl };
    } else if (job.kind === "image" && job.pixhostThumbUrl) {
      console.info("[x1080x-ex] skipped standalone Pixhost thumbnail", {
        name: job.name,
        thumbnailUrl: job.pixhostThumbUrl
      });
      return { skipped: true, reason: "Pixhost \u7F29\u7565\u56FE\u672A\u627E\u5230\u53EF\u9A8C\u8BC1\u7684\u5927\u56FE\u5730\u5740" };
    }
    const result = job.kind === "image" ? await requestImageBlobWithFallbacks(downloadJob) : await requestBlob(downloadJob);
    if (!result && job.kind === "image") {
      console.info("[x1080x-ex] skipped image after all source paths returned 404/410", {
        name: job.name,
        url: redactDiagnostic(downloadJob.url)
      });
      return { skipped: true, reason: "\u56FE\u7247\u6E90\u5DF2\u5931\u6548\uFF08HTTP 404/410\uFF09" };
    }
    console.info("[x1080x-ex] response", {
      kind: job.kind,
      name: job.name,
      status: result.status,
      finalUrl: redactDiagnostic(result.finalUrl),
      contentType: result.contentType,
      size: result.blob.size
    });
    if (job.kind === "image" && isLikelyUnavailablePixhostPreview(job, result.blob)) {
      console.info("[x1080x-ex] skipped likely unavailable Pixhost preview blob", {
        name: job.name,
        size: result.blob.size,
        url: redactDiagnostic(downloadJob.url)
      });
      return { skipped: true, reason: "Pixhost Preview \u5DF2\u5931\u6548" };
    }
    if (job.kind === "image" && deferImageSave) {
      return { skipped: false, blob: result.blob, name: job.name };
    }
    return { skipped: false, ...await saveDownloadBlob(result.blob, job.name) };
  }
  var activeDownloadState = null;
  var successfulDownloadStatuses = /* @__PURE__ */ new Map();
  var downloadPageKey = () => `${location.pathname}${location.search}`;
  function restoreSuccessfulDownloadStatus(button) {
    if (!button || activeDownloadState) return;
    const key = downloadPageKey();
    const stored = successfulDownloadStatuses.get(key);
    if (stored) {
      setDownloadStatus(button, stored.text, stored.label);
    } else if (button.dataset.downloadPageKey && button.dataset.downloadPageKey !== key) {
      if (/^\/resources\/[a-z0-9]+\/?$/i.test(location.pathname)) renderModernDownloadButton(button);
      else renderDownloadIcon(button);
      button.style.background = "#398bd4";
      button.dataset.downloadState = "idle";
      button.setAttribute("aria-label", "\u4E0B\u8F7D\u8D44\u6E90");
    }
    button.dataset.downloadPageKey = key;
  }
  function setDownloadStatus(button, text, label = text) {
    if (activeDownloadState?.button === button) {
      Object.assign(activeDownloadState, { text, label });
      if (activeDownloadState.pathname !== location.pathname) return;
      button = document.getElementById(BUTTON_ID) || button;
    }
    button.title = text;
    button.setAttribute("aria-label", text);
    const state = label.startsWith("\u4E0B\u8F7D\u4E2D") ? "progress" : label.startsWith("\u26A0") ? "error" : label.startsWith("\u2713") ? "done" : "idle";
    if (!/^\/resources\/[a-z0-9]+\/?$/i.test(location.pathname)) {
      const display = state === "done" && !text.startsWith("\u5DF2\u8DF3\u8FC7\u5931\u6548 Preview") || state === "error" ? label : text;
      if (button.textContent !== display) button.textContent = display;
      button.dataset.downloadState = state;
      button.style.background = state === "done" ? "#257b61" : state === "error" ? "#a96b26" : "#398bd4";
      return;
    }
    const count = text.match(/(?:处理中|已处理) (\d+\/\d+)/)?.[1] || "";
    renderModernDownloadButton(button, state, count);
    button.setAttribute("aria-label", `${label}\uFF1A${text}`);
    const status = ensureModernDownloadStatus(document);
    if (status) {
      if (status.textContent !== text) status.textContent = text;
      status.title = text;
    }
  }
  var downloadResetTimers = /* @__PURE__ */ new WeakMap();
  async function downloadAll(button) {
    if (button.disabled || activeDownloadState) return;
    const pendingPreview = isAgaghhhHost(location) && isX1080xPreviewEnabled() ? pendingAgaghhhHdblogPreview(document) : null;
    if (pendingPreview) {
      const downloadPath = location.pathname;
      activeDownloadState = { button, pathname: downloadPath, text: "", label: "" };
      button.disabled = true;
      const endPreparationGuard = beginDownloadGuard(document, {
        enabled: isDownloadGuardEnabled(AGAGHHH_DOWNLOAD_GUARD_ENABLED_KEY)
      });
      try {
        setDownloadStatus(button, "\u6B63\u5728\u7B49\u5F85 Preview \u52A0\u8F7D\u5B8C\u6210\uFF0C\u518D\u7EDF\u8BA1\u4E0B\u8F7D\u6587\u4EF6\u2026", "\u4E0B\u8F7D\u4E2D \xB7 Preview");
        await pendingPreview;
      } catch (error) {
        console.warn("[x1080x-ex] Preview lookup failed before download snapshot", {
          error: redactDiagnostic(error?.message || error)
        });
      } finally {
        endPreparationGuard();
        activeDownloadState = null;
        button.disabled = false;
        const visible = document.getElementById(BUTTON_ID);
        if (visible && location.pathname === downloadPath) visible.disabled = false;
      }
      if (location.pathname !== downloadPath) return;
    }
    const jobs = buildDownloadJobs(document);
    const nativeFiles = collectModernNativeAttachments(document);
    const fc2Id = isAgaghhhHost(location) && isFc2AttachmentActressEnabled() ? fc2AttachmentWorkId(parseThreadTitle(getThreadHeadingText(document)).code) : "";
    let actressLookup;
    const nameAttachment = async (name) => {
      if (!fc2Id || !isFc2NamedAttachment(name)) return name;
      actressLookup ??= lookupFc2AttachmentActresses(fc2Id);
      return addFc2ActressSuffix(name, await actressLookup);
    };
    const totalTasks = jobs.length + nativeFiles.length;
    if (!totalTasks) {
      window.alert("\u4E3B\u697C\u4E2D\u6CA1\u6709\u627E\u5230\u9644\u4EF6\u3001\u78C1\u529B\u94FE\u6216\u53EF\u4E0B\u8F7D\u56FE\u7247\u3002");
      return;
    }
    window.clearTimeout(downloadResetTimers.get(button));
    successfulDownloadStatuses.delete(downloadPageKey());
    activeDownloadState = { button, pathname: location.pathname, text: "", label: "" };
    const endDownloadGuard = beginDownloadGuard(document, {
      enabled: isDownloadGuardEnabled(AGAGHHH_DOWNLOAD_GUARD_ENABLED_KEY)
    });
    button.disabled = true;
    const failures = [];
    const pendingImages = [];
    let skipped = 0;
    let processed = 0;
    let saved = 0;
    let started = 0;
    const recordSave = (result) => {
      if (result?.confirmed) saved += 1;
      else started += 1;
    };
    const progress = () => setDownloadStatus(button, `\u5904\u7406\u4E2D ${processed}/${totalTasks} \xB7 \u5DF2\u4FDD\u5B58 ${saved}${started ? ` \xB7 \u5DF2\u53D1\u8D77 ${started}` : ""}`, `\u4E0B\u8F7D\u4E2D ${processed}/${totalTasks}`);
    try {
      const nativeResult = { total: 0 };
      progress();
      for (const file of nativeFiles) {
        try {
          const attachment = await prepareModernAttachmentDownload(document, file);
          if (attachment.delegated) nativeResult.total += 1;
          else {
            const result = await requestBlobWithPageFetch(attachment);
            if (/(?:application\/json|text\/html)/i.test(result.contentType)) throw new Error("\u7F51\u7AD9\u8FD4\u56DE\u4E86\u9519\u8BEF\u4FE1\u606F\uFF0C\u672A\u4FDD\u5B58\u4E3A\u9644\u4EF6");
            if (/\.zip$/i.test(attachment.name) && !/^PK(?:\x03\x04|\x05\x06|\x07\x08)/.test(await blobPrefix(result.blob))) throw new Error("\u7F51\u7AD9\u54CD\u5E94\u4E0D\u662F\u6709\u6548 ZIP\uFF0C\u672A\u4FDD\u5B58\u9519\u8BEF\u9875");
            const name = await nameAttachment(attachment.name);
            recordSave(await saveDownloadBlob(result.blob, name, document, { browserDownload: true }));
            attachment.complete();
          }
        } catch (error) {
          failures.push(`${file.name}\uFF1A${redactDiagnostic(error?.message || "\u7AD9\u5185\u9644\u4EF6\u4E0B\u8F7D\u5931\u8D25")}`);
        }
        processed += 1;
        progress();
      }
      console.info("[x1080x-ex] environment", {
        downloadMode: typeof GM_info === "object" ? GM_info.downloadMode : void 0,
        scriptHandler: typeof GM_info === "object" ? GM_info.scriptHandler : void 0,
        version: typeof GM_info === "object" ? GM_info.version : void 0
      });
      for (const job of jobs) {
        try {
          const name = job.kind === "image" ? job.name : await nameAttachment(job.name);
          const result = await download({ ...job, name }, { deferImageSave: job.kind === "image" });
          if (result?.skipped) {
            skipped += 1;
          } else if (job.kind === "image" && result?.blob) {
            pendingImages.push(result);
            continue;
          } else {
            recordSave(result);
          }
        } catch (error) {
          failures.push(`${job.name}\uFF1A${redactDiagnostic(error?.message || error?.error || "\u672A\u77E5\u9519\u8BEF")}`);
        }
        processed += 1;
        progress();
      }
      for (const { blob, name } of pendingImages) {
        const finalName = pendingImages.length === 1 ? name.replace(/ A(?=\.[^.]+$)/i, "") : name;
        try {
          recordSave(await saveDownloadBlob(blob, finalName, document, { browserDownload: true }));
        } catch (error) {
          failures.push(`${finalName}\uFF1A${redactDiagnostic(error?.message || "\u4FDD\u5B58\u5931\u8D25")}`);
        }
        processed += 1;
        progress();
      }
      const summary = [`\u5DF2\u5904\u7406 ${processed}/${totalTasks}`, `\u5DF2\u4FDD\u5B58 ${saved}`];
      if (started) summary.push(`\u5DF2\u53D1\u8D77 ${started}\uFF08\u8BF7\u67E5\u770B\u6D4F\u89C8\u5668\u4E0B\u8F7D\u5217\u8868\uFF09`);
      if (skipped) summary.push(`\u8DF3\u8FC7 ${skipped}`);
      if (failures.length) summary.push(`\u5931\u8D25 ${failures.length}`);
      if (nativeResult.total) summary.push(`\u7AD9\u5185\u9644\u4EF6\u5DF2\u8BF7\u6C42 ${nativeResult.total}\uFF08\u7ED3\u679C\u8BF7\u67E5\u770B\u7F51\u7AD9\u63D0\u793A\uFF09`);
      const modern = /^\/resources\/[a-z0-9]+\/?$/i.test(location.pathname);
      const hasSuccessfulSave = saved + started > 0;
      const completedLabel = failures.length ? `\u26A0 \u5931\u8D25 ${failures.length}` : hasSuccessfulSave ? `\u2713 \u5DF2\u5904\u7406 ${processed}/${totalTasks}` : skipped ? "\u5DF2\u8DF3\u8FC7\u5931\u6548 Preview" : nativeResult.total ? "\u5DF2\u4EA4\u7ED9\u7F51\u7AD9\u5904\u7406" : "\u26A0 \u6CA1\u6709\u6210\u529F\u4E0B\u8F7D\u6587\u4EF6";
      const statusText = !modern && skipped && !failures.length ? skipped === 1 ? "\u5DF2\u8DF3\u8FC7\u5931\u6548 Preview" : `\u5DF2\u8DF3\u8FC7\u5931\u6548 Preview \xD7${skipped}` : summary.join(" \xB7 ");
      setDownloadStatus(button, statusText, completedLabel);
      const visibleButton = activeDownloadState.pathname === location.pathname ? document.getElementById(BUTTON_ID) || button : button;
      if (!failures.length && hasSuccessfulSave) {
        successfulDownloadStatuses.set(downloadPageKey(), { text: statusText, label: completedLabel });
      } else {
        downloadResetTimers.set(visibleButton, window.setTimeout(() => {
          if (modern) renderModernDownloadButton(visibleButton);
          else renderDownloadIcon(visibleButton);
          visibleButton.style.background = "#398bd4";
          visibleButton.dataset.downloadState = "idle";
          visibleButton.setAttribute("aria-label", "\u4E0B\u8F7D\u8D44\u6E90");
        }, 2500));
      }
      if (failures.length) {
        window.alert(`\u4EE5\u4E0B\u6587\u4EF6\u4E0B\u8F7D\u5931\u8D25\uFF1A

${failures.join("\n")}

\u53EF\u68C0\u67E5\u767B\u5F55\u72B6\u6001\u6216\u6D4F\u89C8\u5668\u4E0B\u8F7D\u6743\u9650\u540E\u91CD\u8BD5\u3002`);
      }
    } finally {
      button.disabled = false;
      if (activeDownloadState.pathname === location.pathname) {
        const visibleButton = document.getElementById(BUTTON_ID);
        if (visibleButton) visibleButton.disabled = false;
      }
      activeDownloadState = null;
      endDownloadGuard();
    }
  }
  function addDownloadButton() {
    if (isAgaghhhHost(location) && typeof GM_getValue === "function" && GM_getValue(AGAGHHH_DOWNLOAD_ENABLED_KEY, true) === false) return;
    const modern = /^\/resources\/[a-z0-9]+\/?$/i.test(location.pathname);
    const title = document.querySelector(modern ? ".thread-header h1" : "#thread_subject");
    const actionGroup = modern ? ensureModernResourceActionGroup(document) : null;
    if (modern) ensureModernDownloadStatus(document);
    const host = modern ? actionGroup || title?.closest(".thread-header") : title?.closest(".vwthd, .ts") || title?.parentElement;
    if (!title || !host) return;
    let button = document.getElementById(BUTTON_ID);
    if (button) {
      if (activeDownloadState?.pathname === location.pathname) {
        button.disabled = true;
        setDownloadStatus(activeDownloadState.button, activeDownloadState.text, activeDownloadState.label);
      }
      if (modern) {
        if (!placeModernResourceActionButton(document, button) && title.nextElementSibling !== button) title.after(button);
      }
      restoreSuccessfulDownloadStatus(button);
      return;
    }
    button = document.createElement("button");
    button.id = BUTTON_ID;
    button.type = "button";
    renderDownloadIcon(button);
    if (modern) renderModernDownloadButton(button);
    button.setAttribute("aria-label", "\u4E0B\u8F7D\u8D44\u6E90");
    button.title = modern ? "\u4E0B\u8F7D\u4E3B\u697C\u56FE\u7247\u3001\u9884\u89C8\u548C\u79CD\u5B50\uFF1B\u514D\u8D39/\u989D\u5EA6\u9644\u4EF6\u6309\u5E16\u5B50\u6807\u9898\u547D\u540D\uFF0C\u4ED8\u8D39\u9644\u4EF6\u7531\u7F51\u7AD9\u786E\u8BA4" : "\u4E0B\u8F7D\u4E3B\u697C\u9644\u4EF6\u3001\u6B63\u6587\u5927\u56FE\u548C\u78C1\u529B\u94FE\u79CD\u5B50\uFF1B\u666E\u901A\u5E16\u5B50\u53D6\u6700\u5927\u56FE\uFF0CFC2 \u5E16\u5B50\u53D6\u5168\u90E8\u5927\u56FE";
    Object.assign(button.style, {
      float: modern ? "none" : "right",
      display: modern ? "inline-flex" : "",
      alignItems: modern ? "center" : "",
      justifyContent: modern ? "center" : "",
      width: modern ? "max-content" : "",
      position: "relative",
      zIndex: "20",
      margin: modern ? "0" : "0 8px 6px 6px",
      padding: "7px 13px",
      border: "1px solid #2878c8",
      borderRadius: "5px",
      color: "#fff",
      background: "#398bd4",
      cursor: "pointer",
      fontSize: "14px",
      lineHeight: "20px",
      ...modern ? { height: "36px", padding: "0", flexDirection: "column", gap: "0", borderRadius: "7px", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" } : {}
    });
    button.addEventListener("mouseenter", () => {
      if (!button.disabled && (!button.dataset.downloadState || button.dataset.downloadState === "idle")) button.style.background = "#246eaf";
    });
    button.addEventListener("mouseleave", () => {
      if (!button.disabled && (!button.dataset.downloadState || button.dataset.downloadState === "idle")) button.style.background = "#398bd4";
    });
    button.addEventListener("click", () => void downloadAll(button));
    if (modern && !placeModernResourceActionButton(document, button)) title.after(button);
    else if (!modern) host.prepend(button);
    restoreSuccessfulDownloadStatus(button);
  }
  function refreshBatchProgressLocatorButton(button = document.getElementById(BATCH_PROGRESS_BUTTON_ID)) {
    if (!button || batchProgressScanState) return;
    const historyCount = readBatchOpenHistory().length;
    const tooltip = historyCount ? `\u5B9A\u4F4D\u6D4F\u89C8\u8FDB\u5EA6
\u8DE8\u9875\u5BFB\u627E\u5DF2\u6D4F\u89C8\u4E0E\u672A\u6D4F\u89C8\u4E3B\u9898\u7684\u76F8\u90BB\u4F4D\u7F6E\uFF0C\u627E\u5230\u540E\u8DF3\u8F6C\u6216\u6EDA\u52A8\u5B9A\u4F4D\u3002
\u73B0\u6709 ${historyCount} \u6761\u811A\u672C\u8BB0\u5F55\uFF0C\u67E5\u627E\u8FC7\u7A0B\u4E2D\u518D\u6B21\u70B9\u51FB\u53EF\u505C\u6B62\u3002` : "\u5B9A\u4F4D\u6D4F\u89C8\u8FDB\u5EA6\n\u76EE\u524D\u6CA1\u6709\u811A\u672C\u6D4F\u89C8\u8BB0\u5F55\uFF0C\u8BF7\u5148\u5728\u8BBE\u7F6E\u4E2D\u5F00\u542F\u201C\u4FDD\u5B58\u6279\u91CF\u6253\u5F00\u8BB0\u5F55\u201D\u3002\n\u6D4F\u89C8\u5668\u81EA\u5DF1\u7684 :visited \u8BB0\u5F55\u4E0D\u80FD\u81EA\u52A8\u8BFB\u53D6\u3002";
    renderCompactBatchControl(button, "locator", "\u5B9A\u4F4D\u6D4F\u89C8\u8FDB\u5EA6", "", tooltip);
    button.style.background = "#6d7d87";
  }
  function rejectRestrictedBatchResponse(status, html = "", challengeHeader = "") {
    const challenged = /\bchallenge\b/i.test(challengeHeader) || html && isCloudflareChallengePage(new window.DOMParser().parseFromString(html, "text/html"));
    if (status === 403 || status === 429 || challenged) {
      throw Object.assign(new Error(challenged ? "\u7F51\u7AD9\u8981\u6C42\u9A8C\u8BC1\uFF0C\u5DF2\u505C\u6B62\u5B9A\u4F4D\u6D4F\u89C8\u8FDB\u5EA6" : `HTTP ${status}\uFF1A\u7F51\u7AD9\u9650\u5236\u8BBF\u95EE\uFF0C\u5DF2\u505C\u6B62\u5B9A\u4F4D\u6D4F\u89C8\u8FDB\u5EA6`), { restricted: true });
    }
  }
  async function requestBatchListPageHtml(url) {
    let lastError = null;
    if (typeof window.fetch === "function") {
      try {
        const response = await window.fetch(url, { credentials: "include" });
        rejectRestrictedBatchResponse(response.status, "", response.headers?.get?.("cf-mitigated"));
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const html = await response.text();
        rejectRestrictedBatchResponse(response.status, html);
        return html;
      } catch (error) {
        if (error?.restricted) throw error;
        lastError = error;
      }
    }
    if (typeof GM_xmlhttpRequest !== "function") {
      throw lastError || new Error("\u7F3A\u5C11\u53EF\u7528\u7684\u5206\u9875\u8BFB\u53D6\u63A5\u53E3");
    }
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: "GET",
        url,
        timeout: 15e3,
        onload: (response) => {
          try {
            const challengeHeader = String(response.responseHeaders || "").match(/^cf-mitigated:\s*([^\r\n]+)/im)?.[1];
            rejectRestrictedBatchResponse(response.status, response.responseText || "", challengeHeader);
            if (response.status < 200 || response.status >= 400) reject(new Error(`HTTP ${response.status}`));
            else resolve(response.responseText || "");
          } catch (error) {
            reject(error);
          }
        },
        ontimeout: () => reject(new Error("\u8BFB\u53D6\u5206\u9875\u8D85\u65F6")),
        onerror: (error) => reject(new Error(error?.error || "\u65E0\u6CD5\u8BFB\u53D6\u5206\u9875"))
      });
    });
  }
  function clearPendingModernBoardResume() {
    try {
      window.sessionStorage?.removeItem(MODERN_BOARD_RESUME_KEY);
    } catch {
    }
  }
  function readPendingModernBoardResume() {
    try {
      const raw = window.sessionStorage?.getItem(MODERN_BOARD_RESUME_KEY);
      if (!raw) return null;
      const state = parseModernBoardResume(raw, location.href);
      if (!state) clearPendingModernBoardResume();
      return state;
    } catch {
      return null;
    }
  }
  function resumeModernBoardProgressIfReady() {
    if (modernBoardResumeStarted || batchProgressScanState) return false;
    if (!/^\/boards\/[a-z0-9]+\/?$/i.test(location.pathname)) return false;
    if (!readPendingModernBoardResume()) return false;
    const button = document.getElementById(BATCH_PROGRESS_BUTTON_ID);
    if (!button || !collectForumThreadLinks(document).length) return false;
    modernBoardResumeStarted = true;
    void locateCurrentBatchProgress(button, { resumed: true });
    return true;
  }
  async function locateCurrentBatchProgress(button, { resumed = false } = {}) {
    if (batchProgressScanState) {
      batchProgressScanState.cancelled = true;
      clearPendingModernBoardResume();
      renderCompactBatchControl(
        button,
        "locator",
        "\u6B63\u5728\u505C\u6B62\u67E5\u627E\u2026",
        "",
        "\u5B9A\u4F4D\u6D4F\u89C8\u8FDB\u5EA6\uFF1A\u6B63\u5728\u505C\u6B62\u8DE8\u9875\u67E5\u627E\u2026"
      );
      return;
    }
    if (!isBatchProgressLocatorEnabled()) return;
    const historyIds = readBatchOpenHistory();
    if (!historyIds.length) {
      window.alert("\u6CA1\u6709\u53EF\u7528\u7684\u811A\u672C\u6253\u5F00\u8BB0\u5F55\u3002\u8BF7\u5148\u5F00\u542F\u201C\u4FDD\u5B58\u6279\u91CF\u6253\u5F00\u8BB0\u5F55\u201D\u5E76\u4F7F\u7528\u6279\u91CF\u6253\u5F00\uFF1BChrome \u7684 :visited \u7D2B\u8272\u94FE\u63A5\u65E0\u6CD5\u7531\u811A\u672C\u8BFB\u53D6\u3002");
      return;
    }
    const scan = { cancelled: false };
    let handedOffToHydratedPage = false;
    const pendingResume = resumed ? readPendingModernBoardResume() : null;
    batchProgressScanState = scan;
    button.style.background = "#b36b22";
    renderCompactBatchControl(
      button,
      "locator",
      "\u6B63\u5728\u67E5\u627E\u5206\u9875\uFF08\u518D\u6B21\u70B9\u51FB\u505C\u6B62\uFF09",
      "",
      `\u5B9A\u4F4D\u6D4F\u89C8\u8FDB\u5EA6\uFF1A\u6B63\u5728\u8DE8\u9875\u67E5\u627E\uFF08\u5171\u6709 ${historyIds.length} \u6761\u5386\u53F2\u8BB0\u5F55\uFF09\u3002
\u518D\u6B21\u70B9\u51FB\u53EF\u505C\u6B62\u3002`
    );
    try {
      const config = batchOpenHistoryConfig();
      const firstUrl = firstBatchListPageUrl(location.href, config.kind);
      const rememberedUrl = batchProgressTarget();
      const matchingSavedProgress = rememberedUrl && batchProgressScopeKey(rememberedUrl) === batchProgressScopeKey(firstUrl) && rememberedUrl !== firstUrl ? rememberedUrl : "";
      let savedPageReadable = false;
      const onLaterJavclubPage = config.kind === "hdblog" && /^\/(?:category|tag)\/.+\/page\/\d+\/?$/i.test(location.pathname);
      const onLaterModernBoardPage = config.kind === "agaghhh" && /^\/boards\/[a-z0-9]+\/?$/i.test(location.pathname) && /^[2-9]\d*$/.test(new URL(location.href).searchParams.get("page") || "");
      const currentPageStart = onLaterJavclubPage || onLaterModernBoardPage ? location.href : firstUrl;
      const plans = [
        { startUrl: currentPageStart, maxPages: 120, saved: false },
        ...!resumed && currentPageStart !== firstUrl ? [{ startUrl: firstUrl, maxPages: 120, saved: false }] : [],
        ...!resumed && matchingSavedProgress ? [{ startUrl: matchingSavedProgress, maxPages: 8, saved: true }] : []
      ];
      let result = null;
      let firstUnreadable = null;
      for (const plan of plans) {
        const attempt = await scanBatchProgressPages({
          startUrl: plan.startUrl,
          currentUrl: location.href,
          currentDocument: document,
          historyIds,
          loadPage: requestBatchListPageHtml,
          collectThreads: collectForumThreadLinks,
          getId: batchOpenHistoryId,
          getIds: batchThreadHistoryKeys,
          getScope: batchProgressScopeKey,
          maxPages: plan.maxPages,
          onProgress: ({ checked, opened, unopened }) => {
            if (plan.saved) savedPageReadable = true;
            renderCompactBatchControl(
              button,
              "locator",
              `\u505C\u6B62\u67E5\u627E \xB7 \u5DF2\u67E5 ${checked} \u9875\uFF08\u5DF2\u5F00 ${opened} / \u672A\u5F00 ${unopened}\uFF09`,
              "",
              `\u5B9A\u4F4D\u6D4F\u89C8\u8FDB\u5EA6\uFF1A\u6B63\u5728${plan.saved ? "\u68C0\u67E5\u4FDD\u5B58\u8FDB\u5EA6\u9644\u8FD1" : "\u4ECE\u7B2C\u4E00\u9875"}\u67E5\u627E\uFF0C\u5DF2\u67E5 ${checked} \u9875\u3002
\u8BE5\u9875\u5DF2\u6D4F\u89C8 ${opened} \u6761\uFF0C\u672A\u6D4F\u89C8 ${unopened} \u6761\u3002
\u518D\u6B21\u70B9\u51FB\u53EF\u505C\u6B62\u3002`
            );
          },
          cancelled: () => scan.cancelled
        });
        if (scan.cancelled || attempt.status === "cancelled") return;
        result = attempt;
        if (attempt.status === "unreadable" && !firstUnreadable) firstUnreadable = attempt;
        if (attempt.status === "found") break;
      }
      if (firstUnreadable && result?.status !== "found" && config.modern) {
        result = firstUnreadable;
      }
      if (!result) return;
      if (scan.cancelled || result.status === "cancelled") return;
      if (result.status === "found") {
        renderCompactBatchControl(
          button,
          "locator",
          "\u5DF2\u5B9A\u4F4D\u5230\u5386\u53F2\u5019\u9009",
          "",
          result.approximate ? "\u5DF2\u627E\u5230\u5305\u542B\u5DF2\u6D4F\u89C8\u4E0E\u672A\u6D4F\u89C8\u4E3B\u9898\u7684\u53C2\u8003\u9875\uFF1B\u540E\u7EED\u5206\u9875\u672A\u80FD\u5B8C\u6210\u9A8C\u8BC1\uFF0C\u8BF7\u6838\u5BF9\u5B9E\u9645\u4EA4\u754C\u3002" : "\u5DF2\u627E\u5230\u5DF2\u6D4F\u89C8\u4E0E\u672A\u6D4F\u89C8\u4E3B\u9898\u7684\u76F8\u90BB\u5206\u9875\uFF0C\u6B63\u5728\u8DF3\u8F6C\u6216\u6EDA\u52A8\u5B9A\u4F4D\u3002"
        );
        rememberBatchProgressTarget(result.url);
        if (result.url !== location.href) window.location.assign(result.url);
        else {
          const history = new Set(historyIds);
          const firstUnopened = collectForumThreadLinks(document).find((thread) => !isBatchThreadVisited(thread, history));
          firstUnopened?.link?.scrollIntoView?.({ behavior: "smooth", block: "center" });
        }
        return;
      }
      if (matchingSavedProgress && savedPageReadable && ["end", "limit"].includes(result.status)) {
        window.alert("\u672A\u627E\u5230\u7CBE\u786E\u7684\u5DF2\u6D4F\u89C8/\u672A\u6D4F\u89C8\u4EA4\u754C\uFF0C\u5C06\u8F6C\u5230\u672C\u680F\u76EE\u4FDD\u5B58\u7684\u4E0A\u6B21\u6279\u91CF\u6253\u5F00\u8FDB\u5EA6\u3002\n\u8FD9\u662F\u8FDB\u5EA6\u53C2\u8003\u70B9\uFF0C\u4E0D\u4E00\u5B9A\u662F\u5B9E\u9645\u4EA4\u754C\u9875\u3002");
        rememberBatchProgressTarget(matchingSavedProgress);
        if (matchingSavedProgress !== location.href) window.location.assign(matchingSavedProgress);
        else collectForumThreadLinks(document).find((thread) => !isBatchThreadVisited(thread, new Set(historyIds)))?.link?.scrollIntoView?.({ behavior: "smooth", block: "center" });
        return;
      }
      if (result.status === "unreadable") {
        if (config.modern && /^\/boards\/[a-z0-9]+\/?$/i.test(location.pathname)) {
          const next = nextModernBoardResumeState(location.href, result.pageUrl, pendingResume);
          if (next.status === "ready") {
            try {
              window.sessionStorage?.setItem(MODERN_BOARD_RESUME_KEY, JSON.stringify(next.state));
              handedOffToHydratedPage = true;
              renderCompactBatchControl(
                button,
                "locator",
                "\u6B63\u5728\u6253\u5F00\u52A8\u6001\u5206\u9875\u2026",
                "",
                "\u540E\u53F0\u672A\u80FD\u89E3\u6790\u8BE5\u5206\u9875\u3002\u5C06\u7531\u6D4F\u89C8\u5668\u6B63\u5E38\u6253\u5F00\u76EE\u6807\u9875\uFF0C\u7B49\u5F85\u771F\u5B9E\u4E3B\u9898\u5217\u8868\u52A0\u8F7D\u540E\u7EE7\u7EED\u5B9A\u4F4D\u3002"
              );
              window.location.assign(next.state.targetUrl);
              return;
            } catch {
              handedOffToHydratedPage = false;
              clearPendingModernBoardResume();
            }
          } else if (next.status === "limit") {
            window.alert("\u5DF2\u8FBE\u5230\u52A8\u6001\u5206\u9875\u6062\u590D\u7684\u5B89\u5168\u4E0A\u9650\uFF0812\u9875\uFF09\u3002\u5B9A\u4F4D\u5DF2\u505C\u6B62\uFF0C\u907F\u514D\u81EA\u52A8\u8DF3\u9875\u5FAA\u73AF\u3002\u53EF\u4EE5\u4ECE\u66F4\u63A5\u8FD1\u6D4F\u89C8\u8FDB\u5EA6\u7684\u5206\u9875\u91CD\u65B0\u5F00\u59CB\u3002");
            return;
          }
        }
        window.alert(`\u7B2C ${result.checked + 1} \u9875\u672A\u8BFB\u53D6\u5230\u4E3B\u9898\uFF08\u53EF\u80FD\u662F\u7F51\u7AD9\u4EC5\u8FD4\u56DE\u52A8\u6001\u9875\u9762\u6846\u67B6\uFF0C\u6216\u9700\u8981\u767B\u5F55/\u9A8C\u8BC1\uFF09\uFF0C\u65E0\u6CD5\u7EE7\u7EED\u540E\u53F0\u626B\u63CF\u3002
${result.pageUrl}`);
      } else if (result.status === "limit") {
        window.alert("\u5DF2\u8FDE\u7EED\u68C0\u67E5 120 \u9875\uFF0C\u4ECD\u672A\u627E\u5230\u5DF2\u6253\u5F00\u4E0E\u672A\u6253\u5F00\u4E3B\u9898\u7684\u4EA4\u754C\u5904\u3002\u53EF\u4EE5\u5728\u66F4\u63A5\u8FD1\u5386\u53F2\u8FDB\u5EA6\u7684\u5206\u9875\u518D\u6B21\u5B9A\u4F4D\u3002");
      } else if (result.status === "end") {
        window.alert(result.visitedFound ? `\u5DF2\u68C0\u67E5 ${result.checked} \u9875\uFF0C\u6709\u90E8\u5206\u5DF2\u6D4F\u89C8\u4E3B\u9898\uFF0C\u4F46\u6CA1\u6709\u660E\u786E\u7684\u5DF2\u6D4F\u89C8/\u672A\u6D4F\u89C8\u4EA4\u754C\u3002` : `\u5DF2\u68C0\u67E5 ${result.checked} \u9875\uFF0C\u672C\u680F\u76EE\u672A\u5339\u914D\u5230\u811A\u672C\u4FDD\u5B58\u7684\u6D4F\u89C8\u8BB0\u5F55\uFF08\u73B0\u6709 ${historyIds.length} \u6761\uFF09\u3002
\u8BF7\u786E\u8BA4\u5F53\u524D\u680F\u76EE\u5305\u542B\u4EE5\u524D\u8BBF\u95EE\u7684\u4E3B\u9898\uFF1B\u82E5\u53EA\u68C0\u67E5\u4E86 1 \u9875\uFF0C\u53EF\u80FD\u662F\u5206\u9875\u94FE\u63A5\u5C1A\u65E0\u6CD5\u8BC6\u522B\u3002`);
      } else {
        window.alert("\u65E0\u6CD5\u8BC6\u522B\u5F53\u524D\u5217\u8868\u7684\u5206\u9875\u4F4D\u7F6E\u3002");
      }
    } catch (error) {
      if (!scan.cancelled) {
        window.alert(`\u5B9A\u4F4D\u6D4F\u89C8\u8FDB\u5EA6\u5931\u8D25\uFF1A${error?.message || error}\u3002\u8BF7\u786E\u8BA4\u4E24\u4E2A\u7AD9\u70B9\u5DF2\u767B\u5F55\u4E14\u5206\u9875\u53EF\u4EE5\u6B63\u5E38\u6253\u5F00\u3002`);
      }
    } finally {
      if (!handedOffToHydratedPage) clearPendingModernBoardResume();
      if (batchProgressScanState === scan) batchProgressScanState = null;
      refreshBatchProgressLocatorButton(button);
    }
  }
  function addBatchProgressLocatorButton(host, prependButton = false) {
    if (!host || document.getElementById(BATCH_PROGRESS_BUTTON_ID)) return;
    if (!isBatchProgressLocatorEnabled()) return;
    const button = document.createElement("button");
    button.id = BATCH_PROGRESS_BUTTON_ID;
    button.type = "button";
    Object.assign(button.style, {
      float: "right",
      position: "relative",
      zIndex: "20",
      margin: "0 8px 6px 0",
      padding: "7px 10px",
      border: "1px solid #5f6f7a",
      borderRadius: "5px",
      color: "#fff",
      background: "#6d7d87",
      cursor: "pointer",
      fontSize: "14px",
      lineHeight: "20px"
    });
    button.addEventListener("mouseenter", () => {
      if (!batchProgressScanState) button.style.background = "#56656e";
    });
    button.addEventListener("mouseleave", () => {
      if (!batchProgressScanState) button.style.background = "#6d7d87";
    });
    button.addEventListener("click", () => {
      if (!batchProgressScanState && !modernBoardResumeStarted && readPendingModernBoardResume()) {
        clearPendingModernBoardResume();
        refreshBatchProgressLocatorButton(button);
        return;
      }
      void locateCurrentBatchProgress(button);
    });
    refreshBatchProgressLocatorButton(button);
    const batchWrapper = document.getElementById(BATCH_SPLIT_ID);
    const isJavclubToolbar = isAllowedHost(location.hostname, ["javclub.me", "hdblog.me"]);
    if (isJavclubToolbar && batchWrapper?.parentElement === host) {
      button.style.float = "none";
      button.style.margin = "0";
      batchWrapper.after(button);
    } else if (prependButton) {
      if (batchWrapper?.parentElement === host) batchWrapper.after(button);
      else host.prepend(button);
    } else {
      host.append(button);
    }
  }
  function addBatchOpenButton() {
    if (document.getElementById(BATCH_BUTTON_ID)) return;
    const threads = collectForumThreadLinks(document);
    const isJavclubToolbar = isAllowedHost(location.hostname, ["javclub.me", "hdblog.me"]);
    let prependButton = false;
    let host = document.querySelector("#pgt") || document.querySelector("#threadlist .th") || document.querySelector("#threadlist");
    if (isJavclubToolbar && document.querySelector(".nav-primary .wrap .genesis-nav-menu")) {
      const navWrap = document.querySelector(".nav-primary .wrap");
      host = document.getElementById(BATCH_TOOLBAR_ID);
      if (!host) {
        host = document.createElement("div");
        host.id = BATCH_TOOLBAR_ID;
        navWrap.append(host);
      }
      if (!navWrap.style.position) navWrap.style.position = "relative";
      Object.assign(host.style, {
        position: "absolute",
        right: "14px",
        top: "50%",
        transform: "translateY(-50%)",
        zIndex: "50",
        display: "flex",
        alignItems: "center",
        justifyContent: "flex-end",
        gap: "8px",
        whiteSpace: "nowrap"
      });
      ensureBatchCompactStyles(document);
    }
    if (!host && isAgaghhhHost(location) && /^\/boards\/[a-z0-9]+\/?$/i.test(location.pathname)) {
      const pagination = document.querySelector(".thread-list .pgt");
      if (pagination) {
        host = document.getElementById(BATCH_TOOLBAR_ID);
        if (!host) {
          host = document.createElement("div");
          host.id = BATCH_TOOLBAR_ID;
          Object.assign(host.style, {
            display: "flex",
            justifyContent: "flex-end",
            flexWrap: "wrap",
            gap: "8px",
            padding: "8px 0",
            minHeight: "42px"
          });
          pagination.before(host);
        }
      }
    }
    if (!host) {
      host = document.querySelector("main#genesis-content .archive-description");
      if (host) {
        prependButton = true;
      } else {
        const firstArticle = document.querySelector("main#genesis-content article.entry");
        if (firstArticle) {
          host = document.createElement("div");
          host.id = BATCH_TOOLBAR_ID;
          Object.assign(host.style, {
            minHeight: "42px",
            margin: "0 0 16px",
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            gap: "8px"
          });
          firstArticle.before(host);
        }
      }
    }
    if (!threads.length || !host) return;
    if (isJavclubToolbar) {
      Object.assign(host.style, { display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", justifyContent: "flex-end" });
    }
    const split = document.createElement("div");
    split.id = BATCH_SPLIT_ID;
    Object.assign(split.style, {
      display: "inline-flex",
      alignItems: "stretch",
      position: "relative",
      zIndex: "20",
      float: isJavclubToolbar ? "none" : "right",
      margin: isJavclubToolbar ? "0" : prependButton ? "0 0 0 12px" : "0 8px 6px 12px",
      whiteSpace: "nowrap"
    });
    const button = document.createElement("button");
    button.id = BATCH_BUTTON_ID;
    button.type = "button";
    Object.assign(button.style, {
      margin: "0",
      padding: "7px 10px",
      border: "1px solid #2878c8",
      borderRadius: "5px 0 0 5px",
      color: "#fff",
      cursor: "pointer",
      fontSize: "14px",
      lineHeight: "20px"
    });
    const trigger = document.createElement("button");
    trigger.id = BATCH_MODE_TRIGGER_ID;
    trigger.type = "button";
    trigger.setAttribute("aria-haspopup", "menu");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-controls", BATCH_MODE_MENU_ID);
    trigger.setAttribute("aria-label", "\u9009\u62E9\u6279\u91CF\u6253\u5F00\u6A21\u5F0F");
    trigger.title = "\u9009\u62E9\u6279\u91CF\u6253\u5F00\u6A21\u5F0F\n\u4EC5\u6253\u5F00\u672A\u6D4F\u89C8\uFF1A\u8DF3\u8FC7\u811A\u672C\u8BB0\u5F55\u4E2D\u5DF2\u8BBF\u95EE\u7684\u4E3B\u9898\u3002\n\u6253\u5F00\u672C\u9875\u5168\u90E8\uFF1A\u5FFD\u7565\u6D4F\u89C8\u5386\u53F2\uFF0C\u9010\u4E2A\u6253\u5F00\u672C\u9875\u5168\u90E8\u4E3B\u9898\u3002\n\u9009\u62E9\u540E\u7ACB\u5373\u5F00\u59CB\u5E76\u8BB0\u4F4F\u6A21\u5F0F\u3002";
    trigger.textContent = "\u25BE";
    Object.assign(trigger.style, {
      padding: "7px 9px",
      border: "1px solid #2878c8",
      borderLeft: "1px solid rgba(255,255,255,.28)",
      borderRadius: "0 5px 5px 0",
      color: "#fff",
      cursor: "pointer",
      fontSize: "15px",
      lineHeight: "20px"
    });
    const menu = document.createElement("div");
    menu.id = BATCH_MODE_MENU_ID;
    menu.setAttribute("role", "menu");
    menu.hidden = true;
    Object.assign(menu.style, {
      position: "absolute",
      top: "calc(100% + 5px)",
      right: "0",
      minWidth: "228px",
      padding: "6px",
      background: "#171d27",
      border: "1px solid #3b4656",
      borderRadius: "7px",
      boxShadow: "0 8px 24px rgba(0,0,0,.35)",
      zIndex: "9999"
    });
    for (const [key, unreadOnly] of [["unread", true], ["all", false]]) {
      const entry = document.createElement("button");
      entry.type = "button";
      entry.dataset.batchMode = key;
      entry.setAttribute("role", "menuitemradio");
      Object.assign(entry.style, {
        display: "block",
        width: "100%",
        padding: "9px 11px",
        border: "0",
        borderRadius: "4px",
        color: "#fff",
        background: "transparent",
        fontSize: "13px",
        textAlign: "left",
        whiteSpace: "nowrap"
      });
      entry.addEventListener("mouseenter", () => {
        if (!entry.disabled) entry.style.background = "#324253";
      });
      entry.addEventListener("mouseleave", () => {
        entry.style.background = "transparent";
      });
      entry.addEventListener("click", () => {
        closeBatchModeMenu(document);
        if (batchOpenState || !setBatchOpenMode(unreadOnly)) return;
        setBatchButtonIdle(button, collectBatchOpenThreads(document).length);
        void openCurrentPageThreads(button);
      });
      menu.append(entry);
    }
    trigger.addEventListener("click", () => {
      if (batchOpenState) return;
      updateBatchModeMenu(document);
      menu.hidden = !menu.hidden;
      trigger.setAttribute("aria-expanded", String(!menu.hidden));
    });
    button.addEventListener("click", () => void openCurrentPageThreads(button));
    split.append(button, trigger, menu);
    if (prependButton) host.prepend(split);
    else host.append(split);
    installBatchModeMenuDismiss(document);
    setBatchButtonIdle(button, collectBatchOpenThreads(document).length);
    addBatchProgressLocatorButton(host, prependButton);
  }
  function observeModernBoard() {
    if (!isAgaghhhHost(location) || currentHost() === LEGACY_AGAGHHH_DOMAIN) return;
    if (!document.body || typeof window.MutationObserver !== "function") return;
    let timer = null;
    let previousUrl = location.href;
    let previousHistoryTitle = "";
    const rememberCurrentThread = () => {
      if (!isThreadPage2() || !isBatchOpenHistoryEnabled() || isCloudflareChallengePage(document)) return;
      if (!document.querySelector(".thread-header h1, #first-post, #thread_subject")) return;
      const title = getThreadHeadingText(document);
      const key = `${location.href}
${title}`;
      if (key === previousHistoryTitle) return;
      if (rememberBatchOpenedThread(location.href, title)) previousHistoryTitle = key;
    };
    const detectRouteChange = () => {
      if (location.href === previousUrl) return false;
      previousUrl = location.href;
      rememberCurrentThread();
      if (isThreadPage2() && (typeof GM_getValue !== "function" || GM_getValue(AGAGHHH_DOWNLOAD_ENABLED_KEY, true) !== false)) addDownloadButton();
      window.dispatchEvent(new window.Event("x1080x-ex:routechange"));
      return true;
    };
    const refresh = () => {
      timer = null;
      if (isThreadPage2()) {
        rememberCurrentThread();
        if (typeof GM_getValue !== "function" || GM_getValue(AGAGHHH_DOWNLOAD_ENABLED_KEY, true) !== false) addDownloadButton();
        return;
      }
      if (!/^\/boards\/[a-z0-9]+\/?$/i.test(location.pathname)) return;
      startAutomaticLegacyHistoryMigration();
      applyBatchOpenHistory(document);
      if (isBatchOpenEnabledForCurrentHost()) {
        addBatchOpenButton();
        const button = document.getElementById(BATCH_BUTTON_ID);
        if (button && !batchOpenState) {
          setBatchButtonIdle(button, collectBatchOpenThreads(document).length);
        }
      }
      resumeModernBoardProgressIfReady();
    };
    const schedule = () => {
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(refresh, 120);
    };
    const observer = new window.MutationObserver((mutations) => {
      if (detectRouteChange()) {
        schedule();
        return;
      }
      if (isThreadPage2()) {
        rememberCurrentThread();
        if (typeof GM_getValue !== "function" || GM_getValue(AGAGHHH_DOWNLOAD_ENABLED_KEY, true) !== false) addDownloadButton();
        return;
      }
      if (!/^\/boards\/[a-z0-9]+\/?$/i.test(location.pathname)) return;
      if (!mutations.some((mutation) => mutation.target?.matches?.(".thread-list, .thread-row, .thread-line, .pgt") || [...mutation.addedNodes].some((node) => node.nodeType === 1 && (node.matches?.(".thread-list, .thread-row, .resource-title, .pgt") || node.querySelector?.(".thread-list, .thread-row, .resource-title, .pgt"))))) return;
      schedule();
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    window.addEventListener("popstate", () => {
      detectRouteChange();
      schedule();
    });
    for (const method of ["pushState", "replaceState"]) {
      const original = window.history[method];
      if (typeof original !== "function") continue;
      window.history[method] = function(...args) {
        const result = original.apply(this, args);
        if (detectRouteChange()) schedule();
        return result;
      };
    }
  }
  function observeJavclubListing() {
    if (!isAllowedHost(location.hostname, ["javclub.me", "hdblog.me"]) || isHdblogArticleUrl(location.href) || !document.body || typeof window.MutationObserver !== "function") return;
    let timer = null;
    const refresh = () => {
      timer = null;
      if (!isBatchOpenPage()) return;
      applyBatchOpenHistory(document);
      if (isBatchOpenEnabledForCurrentHost()) addBatchOpenButton();
      installBatchHistoryRefresh(document);
      const button = document.getElementById(BATCH_BUTTON_ID);
      if (button && !batchOpenState) setBatchButtonIdle(button, collectBatchOpenThreads(document).length);
    };
    const observer = new window.MutationObserver((mutations) => {
      const hasNewEntries = mutations.some((mutation) => [...mutation.addedNodes].some((node) => {
        if (node.nodeType !== 1) return false;
        return node.matches?.("main#genesis-content, article.entry, article.entry .entry-title, article.entry .entry-title a[href]") || Boolean(node.querySelector?.("main#genesis-content article.entry .entry-title a[href], article.entry .entry-title a[href]"));
      }));
      if (!hasNewEntries) return;
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(refresh, 100);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }
  registerSettingsMenu();
  if (isAllowedHost(location.hostname, getConfiguredDomains())) {
    watchBatchCloudflareChallenge(document, location.href);
    if (!isCloudflareChallengePage(document)) {
      const expandHdblogPreview = typeof GM_getValue !== "function" || GM_getValue(HDBLOG_EXPAND_PREVIEW_IMAGES_KEY2, true) !== false;
      if (expandHdblogPreview) expandHdblogPreviewImages2();
      if (isThreadPage2()) {
        if (isAgaghhhHost(location) && isBatchOpenHistoryEnabled() && (!/^\/resources\/[a-z0-9]+\/?$/i.test(location.pathname) || document.querySelector(".thread-header h1, #first-post"))) {
          rememberBatchOpenedThread(location.href);
        }
        addDownloadButton();
      }
      if (isHdblogArticleUrl(location.href) && isBatchOpenHistoryEnabled()) {
        rememberBatchOpenedThread(location.href);
      }
      installJavclubTopPagination(document, location);
      if (isBatchOpenPage()) {
        applyBatchOpenHistory(document);
        if (isBatchOpenEnabledForCurrentHost()) addBatchOpenButton();
        installBatchHistoryRefresh(document);
      }
      startAutomaticLegacyHistoryMigration();
      observeModernBoard();
      observeJavclubListing();
      if (/^\/boards\/[a-z0-9]+\/?$/i.test(location.pathname) && readPendingModernBoardResume()) {
        resumeModernBoardProgressIfReady();
        window.setTimeout(() => {
          if (!modernBoardResumeStarted && readPendingModernBoardResume()) {
            clearPendingModernBoardResume();
            window.alert("\u6D4F\u89C8\u5668\u5DF2\u6253\u5F00\u8BE5\u5206\u9875\uFF0C\u4F46 15 \u79D2\u5185\u4ECD\u672A\u663E\u793A\u53EF\u8BC6\u522B\u7684\u4E3B\u9898\u3002\u81EA\u52A8\u5B9A\u4F4D\u5DF2\u505C\u6B62\uFF0C\u8BF7\u68C0\u67E5\u767B\u5F55\u6216\u7F51\u7AD9\u9A8C\u8BC1\u3002");
          }
        }, 15e3);
      }
    }
  }

  // src/agaghhh-enhancement.js
  var AGAGHHH_BATCH_OPEN_ENABLED_KEY2 = "x1080x-ex:agaghhh-batch-open-enabled";
  var AGAGHHH_BATCH_OPEN_INTERVAL_MIN_KEY2 = "x1080x-ex:agaghhh-batch-open-interval-min-ms";
  var AGAGHHH_BATCH_OPEN_INTERVAL_MAX_KEY2 = "x1080x-ex:agaghhh-batch-open-interval-max-ms";
  var AGAGHHH_BATCH_OPEN_HISTORY_ENABLED_KEY2 = "x1080x-ex:agaghhh-batch-open-history-enabled";
  var AGAGHHH_BATCH_OPEN_HISTORY_LIMIT_KEY2 = "x1080x-ex:agaghhh-batch-open-history-limit";
  var AGAGHHH_BATCH_OPEN_HISTORY_COLOR_KEY2 = "x1080x-ex:agaghhh-batch-open-history-color";
  var AGAGHHH_BATCH_OPEN_UNOPENED_ONLY_KEY2 = "x1080x-ex:agaghhh-batch-open-unopened-only";
  var AGAGHHH_BATCH_PROGRESS_LOCATOR_ENABLED_KEY2 = "x1080x-ex:agaghhh-batch-progress-locator-enabled";
  var DEFAULT_AGAGHHH_BATCH_OPEN_HISTORY_LIMIT = 5e3;
  var DEFAULT_AGAGHHH_BATCH_OPEN_HISTORY_COLOR = "#bd10e0";
  var DEFAULT_AGAGHHH_BATCH_OPEN_INTERVAL_MIN_MS = 1800;
  var DEFAULT_AGAGHHH_BATCH_OPEN_INTERVAL_MAX_MS = 3500;
  var AGAGHHH_DOWNLOAD_ENABLED_KEY2 = "x1080x-ex:agaghhh-download-enabled";
  var AGAGHHH_CROSS_SEARCH_ENABLED_KEY = "x1080x-ex:agaghhh-cross-search-enabled";
  var AGAGHHH_COPY_CODE_ENABLED_KEY = "x1080x-ex:agaghhh-copy-code-enabled";
  var AGAGHHH_SEARCH_AUTO_REDIRECT_ENABLED_KEY = "x1080x-ex:agaghhh-search-auto-redirect-enabled";
  var AGAGHHH_SEARCH_FILTER_ENABLED_KEY = "x1080x-ex:agaghhh-search-filter-enabled";
  var AGAGHHH_BLOCKED_KEYWORDS_KEY = "x1080x-ex:agaghhh-blocked-keywords";
  var DEFAULT_AGAGHHH_BLOCKED_KEYWORDS = "\u65E0\u7801\u7834\u89E3\n\u7121\u78BC\u7834\u89E3";
  var AGAGHHH_REAL_ACTRESS_ENABLED_KEY = "x1080x-ex:agaghhh-real-actress-enabled";
  var AGAGHHH_HDBLOG_PREVIEW_ENABLED_KEY = "x1080x-ex:agaghhh-hdblog-preview-enabled";
  var LEGACY_AGAGHHH_ENHANCEMENT_ENABLED_KEY = "x1080x-ex:agaghhh-enhancement-enabled";
  var SETTINGS_PANEL_ID = "x1080x-ex-settings-panel";
  var DOWNLOAD_BUTTON_ID2 = "x1080x-ex-download";
  var SEARCH_BUTTON_ID2 = "x1080x-ex-agaghhh-hdblog-search";
  var COPY_BUTTON_ID2 = "x1080x-ex-agaghhh-copy-code";
  var PREVIEW_TOGGLE_BUTTON_ID = "x1080x-ex-agaghhh-preview-toggle";
  var BATCH_BUTTON_ID2 = "x1080x-ex-open-page";
  var BATCH_PROGRESS_BUTTON_ID2 = "x1080x-ex-batch-progress-locator";
  var BATCH_TOOLBAR_ID2 = "x1080x-ex-open-page-toolbar";
  var AV_WIKI_ORIGIN2 = "https://av-wiki.net";
  var AV_WIKI_TIMEOUT = 2e4;
  var REAL_ACTRESS_BOUND_ATTR = "data-x1080x-real-actress-bound";
  var REAL_ACTRESS_BYPASS_ATTR = "data-x1080x-real-actress-bypass";
  function normalizeText7(value) {
    return String(value ?? "").replace(/\s+/g, " ").trim();
  }
  function legacyDefault() {
    if (typeof GM_getValue !== "function") return true;
    return GM_getValue(LEGACY_AGAGHHH_ENHANCEMENT_ENABLED_KEY, true) !== false;
  }
  function readBooleanSetting(key) {
    if (typeof GM_getValue !== "function") return true;
    const stored = GM_getValue(key, null);
    if (stored === null || stored === void 0) return legacyDefault();
    return stored !== false;
  }
  function isAgaghhhBatchOpenEnabled() {
    return readBooleanSetting(AGAGHHH_BATCH_OPEN_ENABLED_KEY2);
  }
  function readBatchOpenIntervalMs3(key, fallback) {
    if (typeof GM_getValue !== "function") return fallback;
    const numeric = Number(GM_getValue(key, fallback));
    return Number.isFinite(numeric) && numeric >= 100 && numeric <= 6e5 ? Math.round(numeric) : fallback;
  }
  function getAgaghhhBatchOpenInterval() {
    const delayMin = readBatchOpenIntervalMs3(
      AGAGHHH_BATCH_OPEN_INTERVAL_MIN_KEY2,
      DEFAULT_AGAGHHH_BATCH_OPEN_INTERVAL_MIN_MS
    );
    const delayMax = readBatchOpenIntervalMs3(
      AGAGHHH_BATCH_OPEN_INTERVAL_MAX_KEY2,
      DEFAULT_AGAGHHH_BATCH_OPEN_INTERVAL_MAX_MS
    );
    if (delayMax < delayMin) {
      return {
        delayMin: DEFAULT_AGAGHHH_BATCH_OPEN_INTERVAL_MIN_MS,
        delayMax: DEFAULT_AGAGHHH_BATCH_OPEN_INTERVAL_MAX_MS
      };
    }
    return { delayMin, delayMax };
  }
  function isAgaghhhBatchOpenHistoryEnabled() {
    if (typeof GM_getValue !== "function") return false;
    return GM_getValue(AGAGHHH_BATCH_OPEN_HISTORY_ENABLED_KEY2, false) === true;
  }
  function isAgaghhhBatchOpenUnopenedOnlyEnabled() {
    if (typeof GM_getValue !== "function") return false;
    return GM_getValue(AGAGHHH_BATCH_OPEN_UNOPENED_ONLY_KEY2, false) === true;
  }
  function isAgaghhhBatchProgressLocatorEnabled() {
    if (typeof GM_getValue !== "function") return true;
    return GM_getValue(AGAGHHH_BATCH_PROGRESS_LOCATOR_ENABLED_KEY2, true) !== false;
  }
  function getAgaghhhBatchOpenHistoryLimit() {
    if (typeof GM_getValue !== "function") return DEFAULT_AGAGHHH_BATCH_OPEN_HISTORY_LIMIT;
    const numeric = Number(GM_getValue(
      AGAGHHH_BATCH_OPEN_HISTORY_LIMIT_KEY2,
      DEFAULT_AGAGHHH_BATCH_OPEN_HISTORY_LIMIT
    ));
    return Number.isInteger(numeric) && numeric >= 1 && numeric <= 5e4 ? numeric : DEFAULT_AGAGHHH_BATCH_OPEN_HISTORY_LIMIT;
  }
  function getAgaghhhBatchOpenHistoryColor() {
    if (typeof GM_getValue !== "function") return DEFAULT_AGAGHHH_BATCH_OPEN_HISTORY_COLOR;
    const value = String(GM_getValue(
      AGAGHHH_BATCH_OPEN_HISTORY_COLOR_KEY2,
      DEFAULT_AGAGHHH_BATCH_OPEN_HISTORY_COLOR
    ) || "").trim();
    return /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : DEFAULT_AGAGHHH_BATCH_OPEN_HISTORY_COLOR;
  }
  function isAgaghhhDownloadEnabled() {
    return readBooleanSetting(AGAGHHH_DOWNLOAD_ENABLED_KEY2);
  }
  function isAgaghhhCrossSearchEnabled() {
    return readBooleanSetting(AGAGHHH_CROSS_SEARCH_ENABLED_KEY);
  }
  function isAgaghhhCopyCodeEnabled() {
    return readBooleanSetting(AGAGHHH_COPY_CODE_ENABLED_KEY);
  }
  function isAgaghhhSearchAutoRedirectEnabled() {
    return readBooleanSetting(AGAGHHH_SEARCH_AUTO_REDIRECT_ENABLED_KEY);
  }
  function isAgaghhhSearchFilterEnabled() {
    if (typeof GM_getValue !== "function") return true;
    return GM_getValue(AGAGHHH_SEARCH_FILTER_ENABLED_KEY, true) !== false;
  }
  function normalizeSearchFilterText(value) {
    return String(value ?? "").normalize("NFKC").replace(/\s+/g, " ").trim().toLocaleLowerCase();
  }
  function parseAgaghhhBlockedKeywords(value) {
    const seen = /* @__PURE__ */ new Set();
    const keywords = [];
    String(value ?? "").split(/[\r\n,;，；]+/).map((entry) => entry.trim()).filter(Boolean).forEach((entry) => {
      const normalized = normalizeSearchFilterText(entry);
      if (!normalized || seen.has(normalized)) return;
      seen.add(normalized);
      keywords.push(entry);
    });
    return keywords;
  }
  function getAgaghhhBlockedKeywordsText() {
    if (typeof GM_getValue !== "function") return DEFAULT_AGAGHHH_BLOCKED_KEYWORDS;
    const stored = GM_getValue(AGAGHHH_BLOCKED_KEYWORDS_KEY, null);
    return stored === null || stored === void 0 ? DEFAULT_AGAGHHH_BLOCKED_KEYWORDS : String(stored);
  }
  function normalizeAgaghhhBlockedKeywordsText(value) {
    return parseAgaghhhBlockedKeywords(value).join("\n");
  }
  function isAgaghhhRealActressEnabled() {
    return readBooleanSetting(AGAGHHH_REAL_ACTRESS_ENABLED_KEY);
  }
  function isAgaghhhHdblogPreviewEnabled() {
    return isX1080xPreviewEnabled();
  }
  function isAgaghhhForumSearchPage(locationObject = globalThis.location) {
    if (!isAgaghhhHost(locationObject)) return false;
    let url;
    try {
      url = new URL(locationObject?.href || "");
    } catch {
      return false;
    }
    if (/^\/search\/?$/.test(url.pathname)) {
      return Boolean(normalizeText7(url.searchParams.get("q"))) && (url.searchParams.get("page") ?? "1") === "1";
    }
    if (!/\/search\.php$/i.test(url.pathname) || url.searchParams.get("mod") !== "forum") return false;
    const hasSearch = normalizeText7(url.searchParams.get("srchtxt")) || url.searchParams.has("searchid");
    if (!hasSearch) return false;
    const page = Number.parseInt(url.searchParams.get("page") || "1", 10);
    return !Number.isFinite(page) || page <= 1;
  }
  function isAgaghhhThreadResultUrl(value, baseUrl) {
    try {
      const url = new URL(value, baseUrl);
      if (!isAgaghhhHost({ hostname: url.hostname })) return false;
      return url.searchParams.get("mod") === "viewthread" && url.searchParams.has("tid") || /(?:thread|viewthread)[-_]\d+/i.test(url.pathname);
    } catch {
      return false;
    }
  }
  function collectAgaghhhSearchResults(document2) {
    if (!document2) return [];
    const baseUrl = document2.baseURI || "https://agaghhh.cc/";
    return [...document2.querySelectorAll("#ct .slst li.pbw")].map((element) => {
      const link = element.querySelector(
        'h3.xs3 a[href*="mod=viewthread"][href*="tid="], h3 a[href*="viewthread"], a[href*="mod=viewthread"][href*="tid="]'
      );
      if (!link) return null;
      let url = "";
      try {
        url = new URL(link.getAttribute("href"), baseUrl).href;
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
        title: normalizeText7(link.textContent),
        forum: normalizeText7(forumLink?.textContent),
        text: normalizeText7(element.textContent)
      };
    }).filter(Boolean);
  }
  function isAgaghhhSearchResultBlocked(candidate, keywords) {
    const haystack = normalizeSearchFilterText(
      [candidate?.title, candidate?.forum, candidate?.text].filter(Boolean).join(" ")
    );
    return (keywords || []).some((keyword) => {
      const normalizedKeyword = normalizeSearchFilterText(keyword);
      return normalizedKeyword && haystack.includes(normalizedKeyword);
    });
  }
  function filterAgaghhhSearchResults(document2, keywords) {
    const candidates = collectAgaghhhSearchResults(document2);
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
  function modernSearchUrls(document2) {
    const root = document2.querySelector("#main-content, main");
    if (!root) return [];
    const results = /* @__PURE__ */ new Map();
    for (const link of root.querySelectorAll(
      'article.thread-row a.resource-title[href], .search-results a[href*="/resources/"], .search-result a[href*="/resources/"]'
    )) {
      if (link.closest("nav, aside, footer, .is-sticky, .related, .recommendations, [hidden]")) continue;
      try {
        const url = new URL(link.getAttribute("href"), document2.baseURI);
        const id = url.pathname.match(/^\/resources\/([a-z0-9]+)\/?$/i)?.[1];
        if (id && url.origin === document2.location.origin && !results.has(id)) results.set(id, url.href);
      } catch {
      }
    }
    return [...results.values()];
  }
  function collectAgaghhhSearchResultUrls(document2) {
    if (!document2) return [];
    if (/^\/search\/?$/.test(document2.location?.pathname)) return modernSearchUrls(document2);
    const seen = /* @__PURE__ */ new Set();
    const anchors = document2.querySelectorAll(
      '#ct .slst a[href], #threadlist a.xst[href], #threadlist a[href*="mod=viewthread"][href*="tid="]'
    );
    return [...anchors].map((anchor) => {
      try {
        return new URL(anchor.getAttribute("href"), document2.baseURI).href;
      } catch {
        return "";
      }
    }).filter((url) => url && isAgaghhhThreadResultUrl(url, document2.baseURI)).filter((url) => !seen.has(url) && seen.add(url));
  }
  function findAgaghhhSingleSearchResultUrl(document2 = globalThis.document, locationObject = globalThis.location) {
    if (!document2 || !isAgaghhhForumSearchPage(locationObject)) return "";
    if (/^\/search\/?$/.test(document2.location?.pathname) && document2.querySelector("#main-content, main")?.querySelector(
      '[aria-busy="true"], a[rel="next"], a[href*="/search?"][href*="page=2"], .pagination a, .pg .pg-n, .pg button:not([disabled])'
    )) return "";
    const results = collectAgaghhhSearchResultUrls(document2);
    return results.length === 1 ? results[0] : "";
  }
  function installAgaghhhSearchAutoRedirect(document2 = globalThis.document, locationObject = globalThis.location) {
    if (!isAgaghhhSearchAutoRedirectEnabled()) return "";
    const target = findAgaghhhSingleSearchResultUrl(document2, locationObject);
    if (!target) return "";
    if (typeof locationObject?.assign === "function") locationObject.assign(target);
    else if (locationObject && "href" in locationObject) locationObject.href = target;
    return target;
  }
  function firstPostContent2(document2) {
    const firstPost = [...document2.querySelectorAll('#postlist [id^="post_"]')].find((element) => /^post_\d+$/i.test(element.id)) || document2.querySelector("#postlist > div, #postlist") || document2.querySelector("#first-post");
    return firstPost?.querySelector('[id^="postmessage_"], .t_f, .post-text') || firstPost || null;
  }
  function extractThreadPerformerField(document2) {
    const content = firstPostContent2(document2);
    if (!content) return { found: false, value: "" };
    for (const source of [content.textContent, content.innerText]) {
      const raw = String(source || "").replace(/\r/g, "");
      const lines = raw.split("\n").map((line) => line.trim());
      for (let index = 0; index < lines.length; index += 1) {
        const match = lines[index].match(/^(?:出演者|演员|演員)\s*[:：]\s*(.*)$/i);
        if (!match) continue;
        const inlineValue = normalizeText7(match[1]);
        if (inlineValue) return { found: true, value: inlineValue };
        const nextLine = normalizeText7(lines[index + 1] || "");
        if (nextLine && !/^[^:：]{1,14}\s*[:：]/u.test(nextLine)) {
          return { found: true, value: nextLine };
        }
        return { found: true, value: "" };
      }
      const flattened = normalizeText7(raw);
      const inline = flattened.match(
        /(?:^|\s)(?:出演者|演员|演員)\s*[:：]\s*(.*?)(?=\s*(?:監督|メーカー|レーベル|ジャンル|品番|配信開始日|商品発売日|収録時間|発売日|导演|導演|片商|系列)\s*[:：]|$)/iu
      );
      if (inline) return { found: true, value: normalizeText7(inline[1]) };
    }
    return { found: false, value: "" };
  }
  function nodeActressText(node) {
    if (!node) return "";
    const anchors = [...node.querySelectorAll?.("a") || []].map((anchor) => normalizeText7(anchor.textContent)).filter(Boolean).filter((text) => !/^(?:FANZA|ソクミル|DUGA|続きを読む)$/i.test(text));
    if (anchors.length) return [...new Set(anchors)].join(" ");
    return normalizeText7(node.textContent).replace(/^AV女優名\s*[:：]?\s*/i, "").replace(/\s+(?:メーカー品番|FANZA品番|SOKMIL品番|DUGA品番|配信開始日)\b.*$/i, "").trim();
  }
  function scopeForCode(document2, code) {
    const upperCode = String(code || "").toUpperCase();
    const articles = [...document2.querySelectorAll("article")];
    return articles.find((article) => normalizeText7(article.textContent).toUpperCase().includes(upperCode)) || document2.body || document2.documentElement;
  }
  function parseAvWikiActressesFromDocument(document2, code = "") {
    if (!document2) return "";
    const scope = scopeForCode(document2, code);
    if (!scope) return "";
    for (const row of scope.querySelectorAll("tr")) {
      const cells = [...row.querySelectorAll(":scope > th, :scope > td")];
      if (cells.length < 2) continue;
      if (/^AV女優名\s*[:：]?$/i.test(normalizeText7(cells[0].textContent))) {
        return nodeActressText(cells[1]);
      }
    }
    for (const term of scope.querySelectorAll("dt")) {
      if (!/^AV女優名\s*[:：]?$/i.test(normalizeText7(term.textContent))) continue;
      const value = term.nextElementSibling;
      const text2 = nodeActressText(value);
      if (text2) return text2;
    }
    const labels = [...scope.querySelectorAll("strong, b, span, div, p, li")].filter((element) => /^AV女優名\s*[:：]?$/i.test(normalizeText7(element.textContent)));
    for (const label of labels) {
      const candidates = [
        label.nextElementSibling,
        label.parentElement?.nextElementSibling,
        label.parentElement?.querySelector(":scope > *:not(strong):not(b):not(span)")
      ];
      for (const candidate of candidates) {
        const text2 = nodeActressText(candidate);
        if (text2) return text2;
      }
    }
    const text = String(scope.innerText || scope.textContent || "").replace(/\r/g, "");
    const lines = text.split("\n").map((line) => normalizeText7(line)).filter(Boolean);
    const labelIndex = lines.findIndex((line) => /^AV女優名\s*[:：]?$/i.test(line));
    if (labelIndex >= 0) return normalizeText7(lines[labelIndex + 1] || "");
    const inline = lines.find((line) => /^AV女優名\s*[:：]/i.test(line));
    return inline ? normalizeText7(inline.replace(/^AV女優名\s*[:：]\s*/i, "")) : "";
  }
  function findAvWikiResultUrl2(document2, code) {
    if (!document2 || !code) return "";
    const targetCode = String(code).toUpperCase();
    const targetPath = `/${String(code).toLowerCase()}/`;
    const anchors = [...document2.querySelectorAll("a[href]")];
    for (const anchor of anchors) {
      try {
        const url = new URL(anchor.getAttribute("href"), AV_WIKI_ORIGIN2);
        if (url.origin !== AV_WIKI_ORIGIN2) continue;
        if (url.pathname.toLowerCase() === targetPath) return url.href;
      } catch {
      }
    }
    for (const anchor of anchors) {
      const article = anchor.closest("article");
      const text = normalizeText7(article?.textContent || anchor.textContent).toUpperCase();
      if (!text.includes(targetCode)) continue;
      try {
        const url = new URL(anchor.getAttribute("href"), AV_WIKI_ORIGIN2);
        if (url.origin === AV_WIKI_ORIGIN2 && url.pathname !== "/") return url.href;
      } catch {
      }
    }
    return "";
  }
  function requestHtml(url, gmRequest2 = globalThis.GM_xmlhttpRequest) {
    return new Promise((resolve, reject) => {
      if (typeof gmRequest2 !== "function") {
        reject(new Error("\u5F53\u524D\u6CB9\u7334\u73AF\u5883\u4E0D\u652F\u6301 GM_xmlhttpRequest\u3002"));
        return;
      }
      gmRequest2({
        method: "GET",
        url,
        responseType: "text",
        timeout: AV_WIKI_TIMEOUT,
        headers: {
          Accept: "text/html,application/xhtml+xml",
          Referer: `${AV_WIKI_ORIGIN2}/`
        },
        onload: (response) => {
          if (response.status < 200 || response.status >= 300) {
            reject(new Error(`av-wiki \u8BF7\u6C42\u5931\u8D25\uFF08HTTP ${response.status || 0}\uFF09`));
            return;
          }
          resolve(String(response.responseText || response.response || ""));
        },
        onerror: () => reject(new Error("av-wiki \u7F51\u7EDC\u8BF7\u6C42\u5931\u8D25\u3002")),
        ontimeout: () => reject(new Error(`av-wiki \u8BF7\u6C42\u8D85\u65F6\uFF08${AV_WIKI_TIMEOUT / 1e3} \u79D2\uFF09\u3002`))
      });
    });
  }
  function parseHtml4(html, document2 = globalThis.document) {
    const Parser = document2?.defaultView?.DOMParser || globalThis.DOMParser;
    if (typeof Parser !== "function") return null;
    return new Parser().parseFromString(String(html || ""), "text/html");
  }
  async function fetchRealActressFromAvWiki(code, gmRequest2 = globalThis.GM_xmlhttpRequest, document2 = globalThis.document) {
    const normalizedCode = String(code || "").trim().toUpperCase();
    if (!normalizedCode) return "";
    const detailUrl = `${AV_WIKI_ORIGIN2}/${normalizedCode.toLowerCase()}/`;
    let directError = null;
    try {
      const detailDocument = parseHtml4(await requestHtml(detailUrl, gmRequest2), document2);
      const actress = parseAvWikiActressesFromDocument(detailDocument, normalizedCode);
      if (actress) return actress;
    } catch (error) {
      directError = error;
    }
    try {
      const searchUrl = `${AV_WIKI_ORIGIN2}/?s=${encodeURIComponent(normalizedCode)}`;
      const searchDocument = parseHtml4(await requestHtml(searchUrl, gmRequest2), document2);
      if (!searchDocument) return "";
      const fromSearch = parseAvWikiActressesFromDocument(searchDocument, normalizedCode);
      if (fromSearch) return fromSearch;
      const matchingUrl = findAvWikiResultUrl2(searchDocument, normalizedCode);
      if (!matchingUrl || matchingUrl === detailUrl) return "";
      const matchingDocument = parseHtml4(await requestHtml(matchingUrl, gmRequest2), document2);
      return parseAvWikiActressesFromDocument(matchingDocument, normalizedCode);
    } catch (error) {
      if (directError) throw directError;
      throw error;
    }
  }
  function threadTitleElement(document2) {
    return document2.querySelector("#thread_subject, .thread-header h1") || document2.querySelector("h1.ts, .vwthd h1, h1");
  }
  function threadCode2(document2) {
    return parseThreadTitle(getThreadHeadingText(document2)).code;
  }
  function buildHdblogSearchUrlForThreadCode(code) {
    const keyword = hdblogSearchCodeForThreadCode(code);
    return keyword ? `https://javclub.me/?s=${encodeURIComponent(keyword)}` : "";
  }
  function openSearchTab2(document2, url) {
    if (!url) return;
    if (typeof GM_openInTab === "function") {
      GM_openInTab(url, { active: true, insert: true, setParent: true });
      return;
    }
    document2.defaultView?.open(url, "_blank", "noopener");
  }
  function isModernResourceDetailPage(document2) {
    const pathname = document2?.defaultView?.location?.pathname || "";
    return /^\/resources\/[a-z0-9]+\/?$/i.test(pathname);
  }
  function installHdblogSearchButton(document2) {
    const code = threadCode2(document2);
    if (!code) return;
    let button = document2.getElementById(SEARCH_BUTTON_ID2);
    const created = !button;
    if (!button) {
      button = document2.createElement("button");
      button.id = SEARCH_BUTTON_ID2;
      button.type = "button";
      button.textContent = "\u{1F50D}";
      button.title = "\u6309\u5F53\u524D\u756A\u53F7\u5728 JavClub \u641C\u7D22";
      button.setAttribute("aria-label", "\u5728 JavClub \u641C\u7D22\u5F53\u524D\u756A\u53F7");
      Object.assign(button.style, {
        float: "right",
        position: "relative",
        zIndex: "20",
        margin: "0 0 6px 6px",
        padding: "7px 10px",
        minWidth: "38px",
        border: "1px solid #2878c8",
        borderRadius: "5px",
        color: "#fff",
        background: "#398bd4",
        cursor: "pointer",
        fontSize: "14px",
        lineHeight: "20px"
      });
      button.addEventListener("mouseenter", () => {
        button.style.background = "#246eaf";
      });
      button.addEventListener("mouseleave", () => {
        button.style.background = "#398bd4";
      });
      button.addEventListener("click", () => {
        const url = buildHdblogSearchUrlForThreadCode(threadCode2(document2));
        if (!url) {
          document2.defaultView?.alert("\u6CA1\u6709\u8BC6\u522B\u5230\u5F71\u7247\u756A\u53F7\u3002");
          return;
        }
        openSearchTab2(document2, url);
      });
    }
    if (isModernResourceDetailPage(document2)) {
      placeModernResourceActionButton(document2, button);
      return;
    }
    if (!created) return;
    const downloadButton = document2.getElementById(DOWNLOAD_BUTTON_ID2);
    const title = threadTitleElement(document2);
    const host = downloadButton?.parentElement || title?.closest(".vwthd, .ts") || title?.parentElement;
    if (!host) return;
    if (downloadButton) downloadButton.insertAdjacentElement("afterend", button);
    else host.prepend(button);
  }
  function updatePreviewToggleButton(button) {
    const enabled = isX1080xPreviewEnabled();
    if (button.dataset.previewEnabled === String(enabled)) return;
    button.dataset.previewEnabled = String(enabled);
    button.textContent = enabled ? "\u{1F441}\uFE0F" : "\u{1F648}";
    button.title = enabled ? "\u5173\u95ED Preview\uFF08\u6279\u91CF\u4E0B\u8F7D\u8DF3\u8FC7 Preview \u56FE\u7247\uFF09" : "\u5F00\u542F Preview\uFF08\u6279\u91CF\u4E0B\u8F7D\u5305\u542B Preview \u56FE\u7247\uFF09";
    button.setAttribute("aria-label", button.title);
    button.setAttribute("aria-pressed", String(enabled));
    button.style.background = enabled ? "#398bd4" : "#667085";
    button.style.borderColor = enabled ? "#2878c8" : "#667085";
  }
  function installPreviewToggleButton(document2, gmRequest2 = globalThis.GM_xmlhttpRequest) {
    if (!threadCode2(document2)) return;
    let button = document2.getElementById(PREVIEW_TOGGLE_BUTTON_ID);
    const created = !button;
    if (!button) {
      button = document2.createElement("button");
      button.id = PREVIEW_TOGGLE_BUTTON_ID;
      button.type = "button";
      Object.assign(button.style, {
        float: "right",
        position: "relative",
        zIndex: "20",
        margin: "0 0 6px 6px",
        padding: "7px 10px",
        minWidth: "38px",
        border: "1px solid #2878c8",
        borderRadius: "5px",
        color: "#fff",
        cursor: "pointer",
        fontSize: "14px",
        lineHeight: "20px"
      });
      button.addEventListener("mouseenter", () => {
        button.style.filter = "brightness(0.88)";
      });
      button.addEventListener("mouseleave", () => {
        button.style.filter = "";
      });
      button.addEventListener("click", () => {
        const enabled = !isX1080xPreviewEnabled();
        if (!setX1080xPreviewEnabled(enabled)) {
          document2.defaultView?.alert?.("\u65E0\u6CD5\u4FDD\u5B58 Preview \u5F00\u5173\u72B6\u6001\uFF0C\u8BF7\u68C0\u67E5\u811A\u672C\u7BA1\u7406\u5668\u3002");
          return;
        }
        updatePreviewToggleButton(button);
        if (!enabled) {
          document2.getElementById("x1080x-ex-agaghhh-hdblog-preview")?.remove();
        } else {
          void installAgaghhhHdblogPreview(document2, document2.location, gmRequest2);
        }
      });
    }
    updatePreviewToggleButton(button);
    if (isModernResourceDetailPage(document2)) {
      placeModernResourceActionButton(document2, button);
      return;
    }
    if (!created) return;
    const searchButton = document2.getElementById(SEARCH_BUTTON_ID2);
    const title = threadTitleElement(document2);
    const host = searchButton?.parentElement || title?.closest(".vwthd, .ts") || title?.parentElement;
    if (!host) return;
    if (searchButton) searchButton.insertAdjacentElement("afterend", button);
    else host.prepend(button);
  }
  function installCopyCodeButton2(document2) {
    const code = threadCode2(document2);
    if (!code) return;
    let button = document2.getElementById(COPY_BUTTON_ID2);
    const created = !button;
    if (!button) {
      button = document2.createElement("button");
      button.id = COPY_BUTTON_ID2;
      button.type = "button";
      button.textContent = "\u{1F4CB}";
      button.title = "\u590D\u5236\u5F53\u524D\u756A\u53F7\u5230\u526A\u5207\u677F";
      button.setAttribute("aria-label", "\u590D\u5236\u5F53\u524D\u756A\u53F7\u5230\u526A\u5207\u677F");
      Object.assign(button.style, {
        float: "right",
        position: "relative",
        zIndex: "20",
        margin: "0 0 6px 6px",
        padding: "7px 10px",
        minWidth: "38px",
        border: "1px solid #2878c8",
        borderRadius: "5px",
        color: "#fff",
        background: "#398bd4",
        cursor: "pointer",
        fontSize: "14px",
        lineHeight: "20px"
      });
      button.addEventListener("mouseenter", () => {
        if (!button.disabled) button.style.background = "#246eaf";
      });
      button.addEventListener("mouseleave", () => {
        if (!button.disabled) button.style.background = "#398bd4";
      });
      button.addEventListener("click", () => {
        void copyCodeWithButtonFeedback(button, document2, threadCode2(document2));
      });
    }
    if (isModernResourceDetailPage(document2)) {
      placeModernResourceActionButton(document2, button);
      return;
    }
    if (!created) return;
    const downloadButton = document2.getElementById(DOWNLOAD_BUTTON_ID2);
    const searchButton = document2.getElementById(SEARCH_BUTTON_ID2);
    const title = threadTitleElement(document2);
    const host = downloadButton?.parentElement || searchButton?.parentElement || title?.closest(".vwthd, .ts") || title?.parentElement;
    if (!host) return;
    const previewButton = document2.getElementById(PREVIEW_TOGGLE_BUTTON_ID);
    if (previewButton) previewButton.insertAdjacentElement("afterend", button);
    else if (searchButton) searchButton.insertAdjacentElement("afterend", button);
    else if (downloadButton) downloadButton.insertAdjacentElement("afterend", button);
    else host.prepend(button);
  }
  var modernActionObservers = /* @__PURE__ */ new WeakMap();
  function isInternalPreviewMutation(mutation) {
    const selectors = "#x1080x-ex-resource-actions, #x1080x-ex-agaghhh-hdblog-preview";
    if (mutation.target?.nodeType === 1 && mutation.target.closest?.(selectors)) return true;
    const nodes = [...mutation.addedNodes, ...mutation.removedNodes];
    return nodes.length > 0 && nodes.every((node) => node.nodeType === 1 && (node.matches?.(selectors) || node.closest?.(selectors)));
  }
  function refreshModernResourceActionButtons(document2, gmRequest2 = globalThis.GM_xmlhttpRequest) {
    if (!isModernResourceDetailPage(document2) || !document2.querySelector(".thread-header h1")) return;
    const downloadButton = document2.getElementById(DOWNLOAD_BUTTON_ID2);
    if (downloadButton) {
      placeModernResourceActionButton(document2, downloadButton);
      if (isAgaghhhDownloadEnabled() && isAgaghhhRealActressEnabled()) {
        bindRealActressDownload(document2, gmRequest2);
      }
    }
    if (isAgaghhhCrossSearchEnabled()) installHdblogSearchButton(document2);
    else document2.getElementById(SEARCH_BUTTON_ID2)?.remove();
    installPreviewToggleButton(document2, gmRequest2);
    if (isAgaghhhCopyCodeEnabled()) installCopyCodeButton2(document2);
    else document2.getElementById(COPY_BUTTON_ID2)?.remove();
  }
  function observeModernResourceActionButtons(document2, gmRequest2, locationObject) {
    if (!document2?.body || modernActionObservers.has(document2)) return;
    const Observer = document2.defaultView?.MutationObserver;
    if (typeof Observer !== "function") return;
    let redirectTimer;
    const observer = new Observer((mutations) => {
      if (mutations.every(isInternalPreviewMutation)) return;
      if (/^\/search\/?$/.test(locationObject.pathname)) {
        clearTimeout(redirectTimer);
        if (isAgaghhhSearchAutoRedirectEnabled() && isAgaghhhForumSearchPage(locationObject)) {
          redirectTimer = setTimeout(() => {
            if (installAgaghhhSearchAutoRedirect(document2, locationObject)) observer.disconnect();
          }, 180);
        }
        return;
      }
      refreshModernResourceActionButtons(document2, gmRequest2);
      if (isAgaghhhHdblogPreviewEnabled()) {
        void installAgaghhhHdblogPreview(document2, document2.location, gmRequest2);
      }
    });
    observer.observe(document2.body, { childList: true, subtree: true });
    modernActionObservers.set(document2, observer);
  }
  function bindRealActressDownload(document2, gmRequest2) {
    const button = document2.getElementById(DOWNLOAD_BUTTON_ID2);
    if (!button || button.getAttribute(REAL_ACTRESS_BOUND_ATTR) === "1") return;
    button.setAttribute(REAL_ACTRESS_BOUND_ATTR, "1");
    button.addEventListener("click", async (event) => {
      if (button.getAttribute(REAL_ACTRESS_BYPASS_ATTR) === "1") {
        button.removeAttribute(REAL_ACTRESS_BYPASS_ATTR);
        return;
      }
      const performer = extractThreadPerformerField(document2);
      if (!performer.found || performer.value) return;
      const code = threadCode2(document2);
      if (!code || getResolvedThreadActress(document2, code)) return;
      if (fc2AttachmentWorkId(code) && isFc2AttachmentActressEnabled()) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const originalNodes = [...button.childNodes];
      button.disabled = true;
      button.textContent = "\u67E5\u6F14\u5458\u2026";
      let actress = "";
      try {
        actress = await fetchRealActressFromAvWiki(code, gmRequest2, document2);
      } catch (error) {
        console.warn("[x1080x-ex] av-wiki actress lookup failed", {
          code,
          error: error?.message || String(error)
        });
      }
      button.replaceChildren(...originalNodes);
      button.disabled = false;
      if (actress) {
        setResolvedThreadActress(document2, code, actress);
        console.info("[x1080x-ex] real actress resolved", { code, actress });
      }
      const currentButton = document2.getElementById(DOWNLOAD_BUTTON_ID2) || button;
      currentButton.setAttribute(REAL_ACTRESS_BYPASS_ATTR, "1");
      currentButton.click();
    }, true);
  }
  function closeX1080xSettingsPanel(document2) {
    document2?.getElementById(SETTINGS_PANEL_ID)?.remove();
  }
  function openX1080xSettingsPanel(document2 = globalThis.document, { embedded = false, onSaved } = {}) {
    if (!document2?.body) return null;
    closeX1080xSettingsPanel(document2);
    const host = document2.createElement("div");
    host.id = SETTINGS_PANEL_ID;
    host.setAttribute("data-x1080x-settings-host", "1");
    const root = typeof host.attachShadow === "function" ? host.attachShadow({ mode: "open" }) : host;
    const overlay = document2.createElement("div");
    Object.assign(overlay.style, {
      position: "fixed",
      inset: "0",
      zIndex: "2147483646",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "20px",
      background: "rgba(0,0,0,.42)",
      boxSizing: "border-box"
    });
    const panel = document2.createElement("form");
    Object.assign(panel.style, {
      width: "min(520px, 100%)",
      maxHeight: "calc(100vh - 40px)",
      overflow: "auto",
      padding: "22px",
      borderRadius: "10px",
      background: "#fff",
      color: "#222",
      boxShadow: "0 18px 60px rgba(0,0,0,.28)",
      boxSizing: "border-box",
      font: '14px/1.5 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    });
    panel.innerHTML = `
    <h2 style="margin:0 0 18px;font-size:20px">x1080x \u8BBE\u7F6E</h2>
    <div style="margin:2px 0 18px;padding:14px 15px;border:1px solid #e3e6ea;border-radius:8px;background:#f8f9fa">
      <div style="font-weight:700;margin-bottom:11px">x1080x \u589E\u5F3A\u529F\u80FD</div>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:8px">
        <input data-setting="batch-open" type="checkbox" style="margin-top:3px">
        <span><strong>\u6279\u91CF\u6253\u5F00\u5E16\u5B50\u529F\u80FD</strong><small style="display:block;margin-top:2px;color:#666">\u5728\u5217\u8868\u9875\u663E\u793A\u201C\u540E\u53F0\u987A\u5E8F\u6253\u5F00\u672C\u9875\u4E3B\u9898\u201D\u6309\u94AE\u3002</small></span>
      </label>
      <div data-batch-open-interval-row style="margin:0 0 13px 24px">
        <span style="display:block;font-weight:600;margin-bottom:6px">\u4E3B\u9898\u6253\u5F00\u95F4\u9694\uFF08\u79D2\uFF09</span>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <input data-setting="batch-open-interval-min" type="number" min="0.1" max="600" step="0.1" aria-label="\u6700\u5C0F\u95F4\u9694"
            style="width:88px;box-sizing:border-box;padding:6px 8px;border:1px solid #bbb;border-radius:6px">
          <span>\u2014</span>
          <input data-setting="batch-open-interval-max" type="number" min="0.1" max="600" step="0.1" aria-label="\u6700\u5927\u95F4\u9694"
            style="width:88px;box-sizing:border-box;padding:6px 8px;border:1px solid #bbb;border-radius:6px">
          <button type="button" data-action="reset-batch-open-interval" style="padding:6px 10px;appearance:none;background:#fff !important;color:#333 !important;border:1px solid #bbb !important;border-radius:6px;cursor:pointer;font:inherit;line-height:1.4">\u6062\u590D\u9ED8\u8BA4</button>
        </div>
        <small style="display:block;margin-top:5px;color:#666">\u6BCF\u4E2A\u4E3B\u9898\u5728\u8BE5\u8303\u56F4\u5185\u968F\u673A\u7B49\u5F85\uFF1B\u9ED8\u8BA4 1.8\u20133.5 \u79D2\u3002\u5B9A\u671F\u957F\u505C\u987F\u89C4\u5219\u4FDD\u6301\u4E0D\u53D8\u3002</small>
      </div>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:8px">
        <input data-setting="batch-open-history" type="checkbox" style="margin-top:3px">
        <span><strong>\u4FDD\u5B58\u6279\u91CF\u6253\u5F00\u8BB0\u5F55</strong><small style="display:block;margin-top:2px;color:#666">\u8BB0\u5F55\u811A\u672C\u6279\u91CF\u6253\u5F00\u8FC7\u7684\u4E3B\u9898\u5E76\u6301\u4E45\u6807\u8BB0\uFF1B\u624B\u52A8\u8BBF\u95EE\u8FC7\u7684\u94FE\u63A5\u4E5F\u4F7F\u7528\u76F8\u540C\u989C\u8272\u663E\u793A\u3002</small></span>
      </label>
      <div data-batch-open-history-row style="margin:0 0 13px 24px">
        <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:10px">
          <input data-setting="batch-open-unopened-only" type="checkbox" style="margin-top:3px">
          <span><strong>\u6279\u91CF\u53EA\u6253\u5F00\u672A\u6253\u5F00\u4E3B\u9898</strong><small style="display:block;margin-top:2px;color:#666">\u5F00\u542F\u540E\uFF0C\u6279\u91CF\u6253\u5F00\u65F6\u8DF3\u8FC7\u5DF2\u7ECF\u4FDD\u5B58\u5728\u201C\u6279\u91CF\u6253\u5F00\u8BB0\u5F55\u201D\u4E2D\u7684\u4E3B\u9898\u3002</small></span>
        </label>
        <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:10px">
          <input data-setting="batch-progress-locator" type="checkbox" style="margin-top:3px">
          <span><strong>\u663E\u793A\u201C\u5B9A\u4F4D\u6D4F\u89C8\u8FDB\u5EA6\u201D\u6309\u94AE</strong><small style="display:block;margin-top:2px;color:#666">\u5728\u6279\u91CF\u6253\u5F00\u6309\u94AE\u65C1\u663E\u793A\u5165\u53E3\uFF0C\u8DF3\u5230\u5DF2\u6253\u5F00\u8BB0\u5F55\u4E0E\u672A\u6253\u5F00\u4E3B\u9898\u76F8\u90BB\u7684\u5206\u9875\u4F4D\u7F6E\u3002</small></span>
        </label>
        <label style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <span style="font-weight:600">\u6700\u591A\u4FDD\u5B58</span>
          <input data-setting="batch-open-history-limit" type="number" min="1" max="50000" step="1" aria-label="\u6279\u91CF\u6253\u5F00\u8BB0\u5F55\u4FDD\u5B58\u6761\u6570"
            style="width:100px;box-sizing:border-box;padding:6px 8px;border:1px solid #bbb;border-radius:6px">
          <span>\u6761</span>
        </label>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px">
          <span style="font-weight:600">\u8BBF\u95EE\u6807\u8BB0\u989C\u8272</span>
          <input data-setting="batch-open-history-color" type="color" aria-label="\u6279\u91CF\u6253\u5F00\u8BB0\u5F55\u6807\u8BB0\u989C\u8272"
            style="width:44px;height:32px;padding:2px;border:1px solid #bbb;border-radius:6px;background:#fff;cursor:pointer">
          <button type="button" data-action="reset-batch-open-history-color"
            style="padding:6px 10px;appearance:none;background:#fff !important;color:#333 !important;border:1px solid #bbb !important;border-radius:6px;cursor:pointer;font:inherit;line-height:1.4">\u8FD8\u539F\u9ED8\u8BA4\u7D2B\u8272</button>
        </div>
        <small style="display:block;margin-top:5px;color:#666">\u9ED8\u8BA4 5000 \u6761\uFF1B\u8D85\u8FC7\u4E0A\u9650\u540E\u81EA\u52A8\u5220\u9664\u6700\u65E7\u8BB0\u5F55\u3002\u9ED8\u8BA4\u6807\u8BB0\u989C\u8272\u4E3A #bd10e0\u3002\u5173\u95ED\u6B64\u529F\u80FD\u4E0D\u4F1A\u5220\u9664\u5DF2\u7ECF\u4FDD\u5B58\u7684\u8BB0\u5F55\u3002</small>
      </div>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:6px">
        <input data-setting="search-filter" type="checkbox" style="margin-top:3px">
        <span><strong>\u641C\u7D22\u7ED3\u679C\u5C4F\u853D</strong><small style="display:block;margin-top:2px;color:#666">\u5728\u8BBA\u575B\u641C\u7D22\u9875\u6309\u5173\u952E\u8BCD\u9690\u85CF\u7ED3\u679C\uFF1B\u5339\u914D\u6807\u9898\u3001\u6458\u8981\u6216\u6240\u5C5E\u7248\u5757\u3002</small></span>
      </label>
      <label data-search-filter-keywords-row style="display:block;margin:0 0 13px 24px">
        <span style="display:block;font-weight:600;margin-bottom:6px">\u641C\u7D22\u7ED3\u679C\u5C4F\u853D\u5173\u952E\u8BCD</span>
        <textarea data-setting="blocked-keywords" rows="4" placeholder="\u6BCF\u884C\u4E00\u4E2A\u5173\u952E\u8BCD\uFF0C\u4E5F\u652F\u6301\u9017\u53F7\u5206\u9694"
          style="width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #bbb;border-radius:6px;resize:vertical"></textarea>
        <small style="display:block;margin-top:5px;color:#666">\u9ED8\u8BA4\u5C4F\u853D\u201C\u65E0\u7801\u7834\u89E3 / \u7121\u78BC\u7834\u89E3\u201D\uFF1B\u53EF\u81EA\u884C\u589E\u5220\u3002\u5173\u95ED\u4E0A\u65B9\u5F00\u5173\u540E\u4E0D\u505A\u4EFB\u4F55\u5C4F\u853D\u3002</small>
      </label>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:6px">
        <input data-setting="download" type="checkbox" style="margin-top:3px">
        <span><strong>\u4E0B\u8F7D\u589E\u5F3A</strong><small style="display:block;margin-top:2px;color:#666">\u5728\u5E16\u5B50\u9875\u663E\u793A\u4E0B\u8F7D\u6309\u94AE\uFF0C\u5E76\u4F7F\u7528\u73B0\u6709\u9644\u4EF6\u3001\u56FE\u7247\u3001\u79CD\u5B50\u4E0B\u8F7D\u4E0E\u81EA\u52A8\u547D\u540D\u903B\u8F91\u3002</small></span>
      </label>
      <label data-download-guard-row style="display:flex;align-items:flex-start;gap:9px;margin:0 0 13px 24px">
        <input data-setting="download-guard" type="checkbox" style="margin-top:3px">
        <span><strong>\u4E0B\u8F7D\u65F6\u4FDD\u62A4\u6807\u7B7E\u9875</strong><small style="display:block;margin-top:2px;color:#666">\u4E0B\u8F7D\u4E2D\u5728\u6807\u7B7E\u6807\u9898\u663E\u793A\u201C\u2B07 \u4E0B\u8F7D\u4E2D\u201D\uFF0C\u5173\u95ED\u6807\u7B7E\u9875\u65F6\u7531\u6D4F\u89C8\u5668\u5F39\u51FA\u786E\u8BA4\u63D0\u793A\u3002</small></span>
      </label>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:8px">
        <input data-setting="cross-search" type="checkbox" style="margin-top:3px">
        <span><strong>\u8DE8\u7AD9\u641C\u7D22\u6309\u94AE\uFF08\u{1F50D}\uFF09</strong><small style="display:block;margin-top:2px;color:#666">\u5728\u5E16\u5B50\u6807\u9898\u65C1\u663E\u793A\u641C\u7D22\u6309\u94AE\uFF0C\u8BC6\u522B\u756A\u53F7\u540E\u76F4\u63A5\u6253\u5F00 JavClub \u641C\u7D22\uFF1B\u53EF\u72EC\u7ACB\u4E8E\u4E0B\u8F7D\u589E\u5F3A\u4F7F\u7528\u3002</small></span>
      </label>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:13px">
        <input data-setting="copy-code" type="checkbox" style="margin-top:3px">
        <span><strong>\u590D\u5236\u756A\u53F7\u6309\u94AE\uFF08\u{1F4CB}\uFF09</strong><small style="display:block;margin-top:2px;color:#666">\u4E00\u952E\u590D\u5236\u5F53\u524D\u756A\u53F7\uFF1BFC2 \u4F5C\u54C1\u53EA\u590D\u5236\u6570\u5B57\u3002\u8BE6\u60C5\u9875\u9884\u89C8\u5F00\u5173\u4F4D\u4E8E\u5927\u641C\u7D22\u4E0E\u590D\u5236\u6309\u94AE\u4E4B\u95F4\u3002</small></span>
      </label>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:13px">
        <input data-setting="search-auto-redirect" type="checkbox" style="margin-top:3px">
        <span><strong>\u641C\u7D22\u5355\u7ED3\u679C\u81EA\u52A8\u8DF3\u8F6C</strong><small style="display:block;margin-top:2px;color:#666">x1080x \u8BBA\u575B\u641C\u7D22\u7B2C\u4E00\u9875\u53EA\u6709 1 \u4E2A\u552F\u4E00\u4E3B\u9898\u65F6\uFF0C\u81EA\u52A8\u8FDB\u5165\u8BE5\u4E3B\u9898\uFF1B0 \u4E2A\u6216\u591A\u4E2A\u7ED3\u679C\u4E0D\u8DF3\u8F6C\u3002</small></span>
      </label>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:13px">
        <input data-setting="hdblog-preview" type="checkbox" style="margin-top:3px">
        <span><strong>\u663E\u793A JavClub \u5927\u9884\u89C8\u56FE</strong><small style="display:block;margin-top:2px;color:#666">\u4E0E\u8BE6\u60C5\u9875 \u{1F441}\uFE0F\uFF0F\u{1F648} \u6309\u94AE\u5171\u7528\u72B6\u6001\u3002\u5173\u95ED\u540E\u9690\u85CF Preview\uFF0C\u4E14\u6279\u91CF\u4E0B\u8F7D\u4E0D\u5305\u542B\u8FD9\u4E9B Preview \u56FE\u7247\uFF1B\u539F\u5E16\u5C01\u9762\u53CA\u9644\u4EF6\u4E0D\u53D7\u5F71\u54CD\u3002</small></span>
      </label>
      <div data-hdblog-preview-load-settings style="margin:0 0 13px 24px">
        <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">
          <label style="display:flex;align-items:center;gap:6px">
            <span>\u8D85\u65F6\u65F6\u95F4\uFF08\u79D2\uFF09</span>
            <input data-setting="hdblog-preview-timeout" type="number" min="3" max="120" step="1"
              style="width:78px;box-sizing:border-box;padding:6px 8px;border:1px solid #bbb;border-radius:6px">
          </label>
          <label style="display:flex;align-items:center;gap:6px">
            <span>\u5931\u8D25\u91CD\u8BD5\u6B21\u6570</span>
            <input data-setting="hdblog-preview-retries" type="number" min="0" max="5" step="1"
              style="width:65px;box-sizing:border-box;padding:6px 8px;border:1px solid #bbb;border-radius:6px">
          </label>
          <button type="button" data-action="reset-hdblog-preview-settings"
            style="padding:6px 10px;appearance:none;background:#fff !important;color:#333 !important;border:1px solid #bbb !important;border-radius:6px;cursor:pointer;font:inherit;line-height:1.4">\u6062\u590D\u9ED8\u8BA4</button>
        </div>
        <small style="display:block;margin-top:5px;color:#666">\u9ED8\u8BA4 30 \u79D2\u3001\u91CD\u8BD5 2 \u6B21\u3002\u4EC5\u5728 JavClub \u641C\u7D22\u5230\u5339\u914D\u6587\u7AE0\uFF0C\u4E14\u6587\u7AE0\u52A0\u8F7D\u5931\u8D25\u6216 Preview \u5DF2\u5B58\u5728\u4F46\u52A0\u8F7D\u5931\u8D25\u65F6\u624D\u91CD\u8BD5\uFF1B\u6CA1\u6709\u5339\u914D\u6587\u7AE0\u6216\u6587\u7AE0\u6CA1\u6709 Preview \u65F6\u76F4\u63A5\u4F7F\u7528\u540E\u5907\u6E90\u3002</small>
      </div>
      <label style="display:flex;align-items:flex-start;gap:9px;margin:-5px 0 13px 24px">
        <input data-setting="javfree-preview-fallback" type="checkbox" style="margin-top:3px">
        <span><strong>JavFree Preview \u540E\u5907\u6E90</strong><small style="display:block;margin-top:2px;color:#666">JavClub \u6CA1\u6709\u53EF\u7528 Preview \u65F6\uFF0C\u518D\u641C\u7D22 javfree.me\uFF0C\u5E76\u53EA\u53D6\u5C01\u9762\u540E\u7684\u7B2C 1 \u5F20 Preview\u3002</small></span>
      </label>
      <label style="display:flex;align-items:flex-start;gap:9px">
        <input data-setting="real-actress" type="checkbox" style="margin-top:3px">
        <span><strong>\u67E5\u771F\u5B9E\u6F14\u5458\u4FE1\u606F</strong><small style="display:block;margin-top:2px;color:#666">\u4EC5\u5F53\u5E16\u5B50\u201C\u51FA\u6F14\u8005\u201D\u4E3A\u7A7A\u4E14\u542F\u7528\u4E86\u4E0B\u8F7D\u589E\u5F3A\u65F6\uFF0C\u901A\u8FC7 av-wiki \u67E5\u8BE2\u6F14\u5458\u5E76\u8FFD\u52A0\u5230\u9644\u4EF6\u6587\u4EF6\u540D\u3002</small></span>
      </label>
      <div style="margin:13px 0">
        <label style="display:flex;align-items:flex-start;gap:9px">
          <input data-setting="fc2-attachment-actress" type="checkbox" style="margin-top:3px">
          <span><strong>FC2 \u9644\u4EF6\u6587\u4EF6\u540D\u52A0\u6F14\u5458</strong><small style="display:block;margin-top:2px;color:#666">\u9700\u542F\u7528\u4E0B\u8F7D\u589E\u5F3A\u3002\u70B9\u51FB\u811A\u672C\u7684\u300C\u4E0B\u8F7D\u8D44\u6E90\u300D\u65F6\u5148\u67E5 FC2DB\uFF0C\u518D\u67E5 FC2CMADB\uFF0C\u4E3A .torrent\u3001.rar \u548C .zip \u52A0\u4E0A [\u6F14\u5458\u540D] \u6216 [\u672A\u77E5\u6F14\u5458]\u3002</small></span>
        </label>
        <div data-fc2-cookie-fields style="margin:10px 0 0 24px">
          <small style="display:block;color:#666">Cookie \u53EF\u9009\u3002\u767B\u5F55\u5BF9\u5E94\u7F51\u7AD9\u540E\uFF0C\u53EF\u590D\u5236\u4F5C\u54C1\u9875\u8BF7\u6C42\u7684 Cookie \u503C\uFF08name=value; name2=value2\uFF09\u3002\u6BCF\u7EC4 Cookie \u53EA\u7528\u4E8E\u5BF9\u5E94\u7F51\u7AD9\u3002</small>
        </div>
      </div>
    </div>
    <div style="display:flex;justify-content:flex-end;gap:10px">
      <button type="button" data-action="cancel" style="padding:7px 14px">\u53D6\u6D88</button>
      <button type="submit" style="padding:7px 16px;font-weight:600">\u4FDD\u5B58</button>
    </div>`;
    organizeSettingsPanel(panel, [
      {
        "key": "batch",
        "title": "\u6279\u91CF\u6253\u5F00",
        "description": "\u6279\u91CF\u6253\u5F00\u5E16\u5B50\u53CA\u6253\u5F00\u95F4\u9694\u8BBE\u7F6E",
        "settings": [
          "batch-open",
          "batch-open-interval-min"
        ]
      },
      {
        "key": "history",
        "title": "\u6D4F\u89C8\u8BB0\u5F55",
        "description": "\u5DF2\u6253\u5F00\u6807\u8BB0\u3001\u8DF3\u8FC7\u5DF2\u8BFB\u4E3B\u9898\u548C\u6D4F\u89C8\u8FDB\u5EA6",
        "settings": [
          "batch-open-history",
          "batch-open-unopened-only"
        ]
      },
      {
        "key": "filter",
        "title": "\u641C\u7D22\u4E0E\u8FC7\u6EE4",
        "description": "\u641C\u7D22\u7ED3\u679C\u8FC7\u6EE4\u3001\u5355\u7ED3\u679C\u81EA\u52A8\u8DF3\u8F6C",
        "settings": [
          "search-filter",
          "blocked-keywords",
          "search-auto-redirect"
        ]
      },
      {
        "key": "download",
        "title": "\u4E0B\u8F7D\u4E0E\u6309\u94AE",
        "description": "\u4E0B\u8F7D\u589E\u5F3A\u3001\u6807\u7B7E\u4FDD\u62A4\u53CA\u6807\u9898\u5FEB\u6377\u64CD\u4F5C",
        "settings": [
          "download",
          "download-guard",
          "cross-search",
          "copy-code"
        ]
      },
      {
        "key": "preview",
        "title": "\u9884\u89C8\u4E0E\u6F14\u5458",
        "description": "\u9884\u89C8\u56FE\u540E\u5907\u6E90\u548C\u6F14\u5458\u4FE1\u606F\u8865\u5168",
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
    const fc2CookieFields = panel.querySelector("[data-fc2-cookie-fields]");
    const fc2Cookies = FC2_ACTRESS_SOURCES.map(({ host: host2, cookieKey }) => {
      const row = document2.createElement("div");
      row.style.cssText = "display:flex;align-items:end;gap:8px;margin-top:8px";
      const label = document2.createElement("label");
      label.style.cssText = "flex:1;min-width:0";
      label.textContent = host2 + " Cookie";
      const input = document2.createElement("input");
      input.type = "password";
      input.autocomplete = "off";
      input.dataset.setting = host2.replace(/\..*$/, "") + "-cookie";
      input.style.cssText = "display:block;width:100%;box-sizing:border-box;padding:6px 8px;border:1px solid #bbb;border-radius:6px";
      const stored = typeof GM_getValue === "function" && Boolean(GM_getValue(cookieKey, ""));
      input.placeholder = stored ? "\u5DF2\u4FDD\u5B58\uFF0C\u8F93\u5165\u53EF\u66FF\u6362" : "\u53EF\u7559\u7A7A";
      const clear = document2.createElement("button");
      clear.type = "button";
      clear.dataset.action = "reset-fc2-cookie";
      clear.textContent = "\u6E05\u9664";
      clear.setAttribute("aria-label", "\u6E05\u9664 " + host2 + " Cookie");
      clear.style.cssText = "padding:6px 10px";
      const field = { cookieKey, input, clear, cleared: false };
      clear.addEventListener("click", () => {
        field.cleared = true;
        input.value = "";
        input.placeholder = "\u4FDD\u5B58\u540E\u6E05\u9664";
      });
      label.append(input);
      row.append(label, clear);
      fc2CookieFields.append(row);
      return field;
    });
    batchInput.checked = isAgaghhhBatchOpenEnabled();
    const batchInterval = getAgaghhhBatchOpenInterval();
    batchIntervalMinInput.value = String(batchInterval.delayMin / 1e3);
    batchIntervalMaxInput.value = String(batchInterval.delayMax / 1e3);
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
    previewTimeoutInput.value = String(previewLoading.timeoutMs / 1e3);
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
    batchInput.addEventListener("change", () => {
      syncBatchIntervalFields();
      syncBatchHistoryFields();
    });
    batchHistoryInput.addEventListener("change", syncBatchHistoryFields);
    downloadInput.addEventListener("change", syncDownloadGuardField);
    fc2ActressInput.addEventListener("change", syncDownloadGuardField);
    previewInput.addEventListener("change", syncPreviewFallbackFields);
    previewResetButton.addEventListener("click", () => {
      previewTimeoutInput.value = String(DEFAULT_HDBLOG_PREVIEW_TIMEOUT_MS / 1e3);
      previewRetriesInput.value = String(DEFAULT_HDBLOG_PREVIEW_RETRIES);
      previewResetButton.blur();
    });
    searchFilterInput.addEventListener("change", syncSearchFilterFields);
    batchIntervalResetButton.addEventListener("click", () => {
      batchIntervalMinInput.value = String(DEFAULT_AGAGHHH_BATCH_OPEN_INTERVAL_MIN_MS / 1e3);
      batchIntervalMaxInput.value = String(DEFAULT_AGAGHHH_BATCH_OPEN_INTERVAL_MAX_MS / 1e3);
      batchIntervalResetButton.blur();
    });
    batchHistoryColorResetButton.addEventListener("click", () => {
      batchHistoryColorInput.value = DEFAULT_AGAGHHH_BATCH_OPEN_HISTORY_COLOR;
      batchHistoryColorResetButton.blur();
    });
    panel.querySelector('[data-action="cancel"]')?.addEventListener("click", () => closeX1080xSettingsPanel(document2));
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) closeX1080xSettingsPanel(document2);
    });
    panel.addEventListener("submit", (event) => {
      event.preventDefault();
      const batchIntervalMinSeconds = Number(batchIntervalMinInput.value);
      const batchIntervalMaxSeconds = Number(batchIntervalMaxInput.value);
      if (!Number.isFinite(batchIntervalMinSeconds) || !Number.isFinite(batchIntervalMaxSeconds) || batchIntervalMinSeconds < 0.1 || batchIntervalMaxSeconds > 600 || batchIntervalMaxSeconds < batchIntervalMinSeconds) {
        document2.defaultView?.alert("\u6279\u91CF\u6253\u5F00\u4E3B\u9898\u95F4\u9694\u8BF7\u8F93\u5165 0.1\u2013600 \u79D2\uFF0C\u4E14\u6700\u5927\u95F4\u9694\u4E0D\u80FD\u5C0F\u4E8E\u6700\u5C0F\u95F4\u9694\u3002");
        batchIntervalMinInput.focus();
        return;
      }
      const previewTimeoutSeconds = Number(previewTimeoutInput.value);
      const previewRetries = Number(previewRetriesInput.value);
      if (!Number.isInteger(previewTimeoutSeconds) || previewTimeoutSeconds < 3 || previewTimeoutSeconds > 120 || !Number.isInteger(previewRetries) || previewRetries < 0 || previewRetries > 5) {
        document2.defaultView?.alert("JavClub Preview \u8D85\u65F6\u65F6\u95F4\u5FC5\u987B\u4E3A 3\u2013120 \u79D2\u6574\u6570\uFF0C\u5931\u8D25\u91CD\u8BD5\u6B21\u6570\u5FC5\u987B\u4E3A 0\u20135 \u7684\u6574\u6570\u3002");
        previewTimeoutInput.focus();
        return;
      }
      const batchHistoryLimit = Number(batchHistoryLimitInput.value);
      if (!Number.isInteger(batchHistoryLimit) || batchHistoryLimit < 1 || batchHistoryLimit > 5e4) {
        document2.defaultView?.alert("\u6279\u91CF\u6253\u5F00\u8BB0\u5F55\u4FDD\u5B58\u6761\u6570\u8BF7\u8F93\u5165 1\u201350000 \u7684\u6574\u6570\u3002");
        batchHistoryLimitInput.focus();
        return;
      }
      const batchIntervalMinMs = Math.round(batchIntervalMinSeconds * 1e3);
      const batchIntervalMaxMs = Math.round(batchIntervalMaxSeconds * 1e3);
      if (typeof GM_setValue === "function") {
        GM_setValue(AGAGHHH_BATCH_OPEN_ENABLED_KEY2, batchInput.checked);
        GM_setValue(AGAGHHH_BATCH_OPEN_INTERVAL_MIN_KEY2, batchIntervalMinMs);
        GM_setValue(AGAGHHH_BATCH_OPEN_INTERVAL_MAX_KEY2, batchIntervalMaxMs);
        GM_setValue(AGAGHHH_BATCH_OPEN_HISTORY_ENABLED_KEY2, batchHistoryInput.checked);
        GM_setValue(AGAGHHH_BATCH_OPEN_UNOPENED_ONLY_KEY2, batchUnopenedOnlyInput.checked);
        GM_setValue(AGAGHHH_BATCH_PROGRESS_LOCATOR_ENABLED_KEY2, batchProgressLocatorInput.checked);
        GM_setValue(AGAGHHH_BATCH_OPEN_HISTORY_LIMIT_KEY2, batchHistoryLimit);
        GM_setValue(AGAGHHH_BATCH_OPEN_HISTORY_COLOR_KEY2, batchHistoryColorInput.value);
        GM_setValue(AGAGHHH_DOWNLOAD_ENABLED_KEY2, downloadInput.checked);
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
        GM_setValue(HDBLOG_PREVIEW_TIMEOUT_KEY, previewTimeoutSeconds * 1e3);
        GM_setValue(HDBLOG_PREVIEW_RETRIES_KEY, previewRetries);
        GM_setValue(AGAGHHH_JAVFREE_PREVIEW_FALLBACK_ENABLED_KEY, javfreePreviewInput.checked);
        GM_setValue(AGAGHHH_REAL_ACTRESS_ENABLED_KEY, actressInput.checked);
        GM_setValue(FC2_ATTACHMENT_ACTRESS_KEY, fc2ActressInput.checked);
        for (const { cookieKey, input, cleared } of fc2Cookies) {
          const cookie = normalizeFc2Cookie(input.value);
          if (cookie || cleared) GM_setValue(cookieKey, cookie);
        }
      }
      closeX1080xSettingsPanel(document2);
      const view = document2.defaultView;
      if (typeof onSaved === "function") onSaved();
      else if (view?.location?.reload) view.location.reload();
    });
    overlay.append(panel);
    root.append(overlay);
    if (!embedded) document2.body.append(host);
    return overlay;
  }
  function installAgaghhhEnhancement(document2 = globalThis.document, locationObject = globalThis.location, gmRequest2 = globalThis.GM_xmlhttpRequest) {
    if (!document2 || !isAgaghhhHost(locationObject)) return;
    if (isAgaghhhForumSearchPage(locationObject) && isAgaghhhSearchFilterEnabled()) {
      filterAgaghhhSearchResults(document2, getAgaghhhBlockedKeywords());
    }
    if (installAgaghhhSearchAutoRedirect(document2, locationObject)) return;
    if (!isAgaghhhBatchOpenEnabled()) {
      document2.getElementById(BATCH_BUTTON_ID2)?.remove();
      document2.getElementById(BATCH_PROGRESS_BUTTON_ID2)?.remove();
      document2.getElementById(BATCH_TOOLBAR_ID2)?.remove();
    } else if (!isAgaghhhBatchOpenHistoryEnabled() || !isAgaghhhBatchProgressLocatorEnabled()) {
      document2.getElementById(BATCH_PROGRESS_BUTTON_ID2)?.remove();
    }
    if (isAgaghhhHdblogPreviewEnabled()) {
      void installAgaghhhHdblogPreview(document2, locationObject, gmRequest2);
    }
    const downloadEnabled = isAgaghhhDownloadEnabled();
    if (!downloadEnabled) document2.getElementById(DOWNLOAD_BUTTON_ID2)?.remove();
    if (isAgaghhhCrossSearchEnabled()) installHdblogSearchButton(document2);
    else document2.getElementById(SEARCH_BUTTON_ID2)?.remove();
    installPreviewToggleButton(document2, gmRequest2);
    if (isAgaghhhCopyCodeEnabled()) installCopyCodeButton2(document2);
    else document2.getElementById(COPY_BUTTON_ID2)?.remove();
    if (downloadEnabled && isAgaghhhRealActressEnabled()) bindRealActressDownload(document2, gmRequest2);
    refreshModernResourceActionButtons(document2, gmRequest2);
    observeModernResourceActionButtons(document2, gmRequest2, locationObject);
  }

  // src/sehuatang-download.js
  function requestSehuatangBlob(document2, url) {
    const view = document2.defaultView;
    if (typeof GM_xmlhttpRequest === "function") {
      return new Promise((resolve, reject) => {
        let settled = false;
        let request;
        const timeoutError = () => new Error("\u8BFB\u53D6\u9644\u4EF6\u8D85\u65F6");
        const finish = (fn, value) => {
          if (settled) return;
          settled = true;
          view.clearTimeout(timer);
          fn(value);
        };
        const timeout = 2e4;
        const timer = view.setTimeout(() => {
          finish(reject, timeoutError());
          request?.abort?.();
        }, timeout);
        try {
          request = GM_xmlhttpRequest({
            method: "GET",
            url,
            responseType: "blob",
            timeout,
            anonymous: false,
            // Use the forum tab's cookie context in Tampermonkey's background request.
            // The partition option takes effect in fetch mode on Chromium.
            fetch: true,
            cookiePartition: { topLevelSite: document2.location.origin },
            // Discuz may check the referring thread. Never transmit cookies or
            // authentication tokens manually.
            headers: { Referer: document2.location.href },
            onload: (result) => {
              if (result.status < 200 || result.status >= 300) {
                finish(reject, new Error("\u7F51\u7AD9\u8FD4\u56DE HTTP " + result.status));
                return;
              }
              const match = /^content-type:\s*([^\r\n]+)/im.exec(result.responseHeaders || "");
              finish(resolve, { blob: result.response, type: match?.[1] || "" });
            },
            onerror: (error) => finish(reject, new Error("\u811A\u672C\u7BA1\u7406\u5668\u8BF7\u6C42\u9644\u4EF6\u5931\u8D25\uFF1A" + (error?.error || error?.message || "\u7F51\u7EDC\u6216\u7F51\u7AD9\u9650\u5236"))),
            ontimeout: () => finish(reject, timeoutError()),
            onabort: () => finish(reject, new Error("\u9644\u4EF6\u8BF7\u6C42\u5DF2\u53D6\u6D88"))
          });
        } catch (error) {
          finish(reject, error);
        }
      });
    }
    if (typeof view?.fetch !== "function") {
      throw new Error("\u5F53\u524D\u811A\u672C\u7BA1\u7406\u5668\u4E0D\u652F\u6301\u9644\u4EF6\u8BFB\u53D6");
    }
    return view.fetch(url, {
      method: "GET",
      credentials: "include",
      redirect: "follow",
      cache: "no-store"
    }).then(async (response) => {
      if (!response.ok) throw new Error("\u7F51\u7AD9\u8FD4\u56DE HTTP " + response.status);
      return { blob: await response.blob(), type: response.headers?.get?.("content-type") || "" };
    });
  }
  async function downloadSehuatangNamedTxtBlob(document2, link, filename) {
    const view = document2?.defaultView;
    const url = new URL(link?.getAttribute("href") || "", document2?.baseURI);
    if (url.origin !== document2?.location?.origin || !/\.txt$/i.test(filename)) {
      throw new Error("\u9644\u4EF6\u6765\u6E90\u6216\u76EE\u6807\u6587\u4EF6\u540D\u65E0\u6548");
    }
    const { blob, type } = await requestSehuatangBlob(document2, url.href);
    if (/(?:text\/html|application\/(?:json|xml|xhtml\+xml))/i.test(type)) {
      throw new Error("\u7F51\u7AD9\u8FD4\u56DE\u4E86\u7F51\u9875\u6216\u9A8C\u8BC1\u63D0\u793A\uFF0C\u800C\u975E\u9644\u4EF6");
    }
    if (!blob || typeof blob.size !== "number" || typeof blob.slice !== "function" || blob.size === 0) {
      throw new Error("\u672A\u83B7\u53D6\u5230\u6709\u6548\u7684\u9644\u4EF6\u5185\u5BB9");
    }
    const slice = blob.slice(0, 1024);
    let prefix;
    if (typeof slice.text === "function") prefix = await slice.text();
    else if (typeof view?.FileReader === "function") {
      prefix = await new Promise((resolve, reject) => {
        const reader = new view.FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("\u65E0\u6CD5\u8BFB\u53D6\u9644\u4EF6\u5185\u5BB9"));
        reader.readAsText(slice);
      });
    } else throw new Error("\u65E0\u6CD5\u6821\u9A8C\u9644\u4EF6\u5185\u5BB9");
    if (/^\s*(?:<!doctype\s+html|<html\b|<head\b|<body\b|<script\b|<form\b)/i.test(prefix)) {
      throw new Error("\u7F51\u7AD9\u8FD4\u56DE\u4E86\u767B\u5F55\u6216\u6743\u9650\u9875\u9762\uFF0C\u800C\u975E TXT \u9644\u4EF6");
    }
    return saveDownloadBlob(blob, filename, document2, { browserDownload: true });
  }

  // src/sehuatang.js
  var PREFIX = "x1080x-ex:sehuatang-";
  var SHT_ATTACHMENTS_ENABLED_KEY = PREFIX + "attachments-enabled";
  var SHT_DOWNLOAD_ENABLED_KEY = PREFIX + "attachment-download-enabled";
  var SHT_ED2K_EXPORT_ENABLED_KEY = PREFIX + "ed2k-export-enabled";
  var SHT_RENAME_TXT_ENABLED_KEY = PREFIX + "rename-txt-by-title-enabled";
  var SHT_REPLY_ENABLED_KEY = PREFIX + "quick-reply-enabled";
  var SHT_HIDDEN_NOTICE_ENABLED_KEY = PREFIX + "reply-hidden-notice-enabled";
  var SHT_REPLY_PHRASE_KEY = PREFIX + "reply-phrase";
  var SHT_POSITION_KEY = PREFIX + "toolbar-position";
  var DEFAULT_SHT_REPLY_PHRASE = "\u611F\u8C22\u697C\u4E3B\u5206\u4EAB\uFF0C\u8F9B\u82E6\u4E86\uFF01";
  var TOOLBAR_ID = "x1080x-ex-sehuatang-toolbar";
  var PANEL_ID = "x1080x-ex-sehuatang-settings";
  var LOCATE_HASH = "#x1080x-ex-locate-attachments";
  var DOWNLOAD_HASH = "#x1080x-ex-download-attachments";
  function read(key, fallback) {
    return typeof GM_getValue === "function" ? GM_getValue(key, fallback) : fallback;
  }
  function save(key, value) {
    if (typeof GM_setValue === "function") GM_setValue(key, value);
  }
  function isSehuatangHost(location2 = globalThis.location) {
    return /^(www\.)?sehuatang\.org$/i.test(location2?.hostname || "");
  }
  function getSehuatangSettings() {
    const phrase = read(SHT_REPLY_PHRASE_KEY, DEFAULT_SHT_REPLY_PHRASE);
    return {
      attachments: read(SHT_ATTACHMENTS_ENABLED_KEY, true) !== false,
      download: read(SHT_DOWNLOAD_ENABLED_KEY, true) !== false,
      ed2kExport: read(SHT_ED2K_EXPORT_ENABLED_KEY, true) !== false,
      renameText: read(SHT_RENAME_TXT_ENABLED_KEY, true) !== false,
      reply: read(SHT_REPLY_ENABLED_KEY, true) !== false,
      hiddenNotice: read(SHT_HIDDEN_NOTICE_ENABLED_KEY, true) !== false,
      phrase: typeof phrase === "string" ? phrase : DEFAULT_SHT_REPLY_PHRASE
    };
  }
  function isThread(location2) {
    return /^\/thread-\d+-\d+-\d+\.html$/i.test(location2.pathname) || location2.pathname.endsWith("/forum.php") && new URLSearchParams(location2.search).get("mod") === "viewthread" && /^\d+$/.test(new URLSearchParams(location2.search).get("tid") || "");
  }
  function originalPost(document2) {
    const floor = [...document2.querySelectorAll('#postlist [id^="postnum"]')].find((node) => /^(楼主|樓主|1\s*#|1\s*楼)$/.test(node.textContent.trim()));
    const id = floor?.id.replace(/^postnum/, "");
    return id ? document2.getElementById("post_" + id) || document2.getElementById("pid" + id) : null;
  }
  function hasSehuatangReplyHiddenContent(document2) {
    const post = originalPost(document2);
    if (!post) return false;
    const body = post.querySelector('[id^="postmessage_"]');
    return [...body?.querySelectorAll(".locked") || []].some((node) => {
      if (node.closest('.quote, blockquote, .tip, [id$="_menu"]')) return false;
      const text = node.textContent.replace(/\s+/g, "");
      if (!/[隐隱]藏/.test(text) || !/回[复覆復]/.test(text)) return false;
      for (let element = node; element && post.contains(element); element = element.parentElement) {
        const style = document2.defaultView?.getComputedStyle(element);
        if (element.hidden || style?.display === "none" || style?.visibility === "hidden") return false;
      }
      return true;
    });
  }
  var ED2K_EXPORT_SELECTOR = "[data-x1080x-ed2k-export]";
  var ed2kDownloadStates = /* @__PURE__ */ new WeakMap();
  var ed2kControls = /* @__PURE__ */ new WeakMap();
  var ed2kPending = /* @__PURE__ */ new WeakSet();
  function extractEd2kLinks(text) {
    const links = String(text || "").match(/ed2k:\/\/\|file\|[^|\r\n]+\|\d+\|[a-f0-9]{32}\|\//gi) || [];
    const seen = /* @__PURE__ */ new Set();
    return links.filter((link) => {
      const parts = link.split("|");
      const key = parts[3] + ":" + parts[4].toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  function isVisibleResourceNode(node, body) {
    if (node.closest('.quote, blockquote, .locked, .tip, [id$="_menu"], [hidden]')) return false;
    for (let el = node; el && body.contains(el); el = el.parentElement) {
      const style = node.ownerDocument.defaultView?.getComputedStyle(el);
      if (style?.display === "none" || style?.visibility === "hidden") return false;
    }
    return true;
  }
  function collectSehuatangEd2kBlocks(document2) {
    const body = originalPost(document2)?.querySelector('[id^="postmessage_"]');
    if (!body) return [];
    const blocks = [...body.querySelectorAll(".blockcode, pre")].filter((node) => !node.parentElement?.closest(".blockcode, pre") && isVisibleResourceNode(node, body));
    return blocks.flatMap((block) => {
      const rows = [...block.querySelectorAll("li")];
      const nodes = rows.length ? rows : [block];
      const text = nodes.filter((node) => isVisibleResourceNode(node, body)).map((node) => {
        const walker = document2.createTreeWalker(node, 4);
        const chunks = [];
        while (walker.nextNode()) {
          const parent = walker.currentNode.parentElement;
          if (parent && !parent.closest(ED2K_EXPORT_SELECTOR) && !parent.closest("script, style, em") && isVisibleResourceNode(parent, body)) {
            chunks.push(walker.currentNode.nodeValue);
          }
        }
        const hrefs = [...node.querySelectorAll('a[href^="ed2k:" i]')].filter((anchor) => isVisibleResourceNode(anchor, body)).map((anchor) => anchor.getAttribute("href"));
        return [chunks.join(""), ...hrefs].join("\n");
      }).join("\n");
      const links = extractEd2kLinks(text);
      return links.length ? [{ block, links }] : [];
    });
  }
  function createEd2kControl(document2, block, count, floating = false) {
    const button = document2.createElement("button");
    button.type = "button";
    const kind = floating ? "floating" : "inline";
    if (floating) button.dataset.action = "download-ed2k";
    else {
      button.dataset.x1080xEd2kExport = "1";
      button.style.cssText = "display:inline-flex!important;align-items:center;margin:4px 8px;padding:4px 10px;border:1px solid #cbd5e1;border-radius:6px;background:#f8fafc;color:#2563eb;font:inherit;cursor:pointer;vertical-align:middle;position:relative";
    }
    const controls = ed2kControls.get(block) || {};
    ed2kControls.set(block, controls);
    const paint = (error = "") => {
      const state = ed2kDownloadStates.get(block);
      const pending = ed2kPending.has(block);
      button.disabled = pending;
      button.dataset.downloadState = state || "idle";
      button.textContent = pending ? "\u6B63\u5728\u4E0B\u8F7D\u2026" : state === "saved" ? "\u2713 \u5DF2\u4E0B\u8F7D TXT" : state === "started" ? "\u2713 \u5DF2\u53D1\u8D77\u4E0B\u8F7D" : error ? "\u4E0B\u8F7D\u5931\u8D25\uFF0C\u70B9\u51FB\u91CD\u8BD5" : floating ? "\u4E0B\u8F7D ED2K TXT\uFF08" + count + " \u6761\uFF09" : "\u4E0B\u8F7D TXT";
      button.title = error || (state === "saved" ? "\u5DF2\u786E\u8BA4\u4E0B\u8F7D" : state === "started" ? "\u5DF2\u63D0\u4EA4\u4E0B\u8F7D\uFF0C\u8BF7\u67E5\u770B\u6D4F\u89C8\u5668\u4E0B\u8F7D\u5217\u8868" : "\u5BFC\u51FA\u5F53\u524D\u8D44\u6E90\u533A\u5757\u7684 ED2K \u94FE\u63A5");
      button.style.background = state ? "#dcfce7" : "#f8fafc";
      button.style.color = state ? "#166534" : "#2563eb";
    };
    controls[kind] = { button, paint };
    const sync = (error) => Object.values(controls).forEach((control) => control.paint(error));
    paint();
    button.addEventListener("click", async () => {
      if (!getSehuatangSettings().ed2kExport || ed2kPending.has(block)) return;
      const current = collectSehuatangEd2kBlocks(document2);
      const entry = current.find((item) => item.block === block);
      if (!entry) return;
      const name = sehuatangAttachmentDownloadName(document2, "ED2K.txt", true);
      const ordinal = current.indexOf(entry) + 1;
      const filename = current.length > 1 ? name.replace(/\.txt$/i, " (" + ordinal + ").txt") : name;
      ed2kPending.add(block);
      sync();
      let error = "";
      try {
        const blob = new document2.defaultView.Blob([entry.links.join("\r\n") + "\r\n"], { type: "text/plain;charset=utf-8" });
        const result = await saveDownloadBlob(blob, filename, document2, { browserDownload: true });
        ed2kDownloadStates.set(block, result.confirmed ? "saved" : "started");
      } catch (cause) {
        error = "\u4E0B\u8F7D\u5931\u8D25\uFF1A" + (cause?.message || String(cause));
      } finally {
        ed2kPending.delete(block);
        sync(error);
      }
    });
    return button;
  }
  function installSehuatangEd2kExport(document2) {
    if (!getSehuatangSettings().ed2kExport) {
      document2.querySelectorAll(ED2K_EXPORT_SELECTOR).forEach((button) => button.remove());
      return [];
    }
    const blocks = collectSehuatangEd2kBlocks(document2);
    const active = new Set(blocks.map(({ block }) => block));
    document2.querySelectorAll(ED2K_EXPORT_SELECTOR).forEach((button) => {
      if (!active.has(button.closest(".blockcode, pre") || button.previousElementSibling)) button.remove();
    });
    blocks.forEach(({ block, links }) => {
      let button = block.querySelector(ED2K_EXPORT_SELECTOR);
      if (!button && block.nextElementSibling?.matches(ED2K_EXPORT_SELECTOR)) button = block.nextElementSibling;
      if (button) return;
      button = createEd2kControl(document2, block, links.length);
      const copy = block.querySelector('em, [onclick*="copycode"], [onclick*="copyCode"]');
      if (copy) copy.after(button);
      else if (block.matches("pre")) block.after(button);
      else block.append(button);
    });
    return blocks;
  }
  function collectSehuatangAttachments(document2) {
    const post = originalPost(document2);
    if (!post) return [];
    const seen = /* @__PURE__ */ new Set();
    return [...post.querySelectorAll("a[href]")].flatMap((link) => {
      if (link.querySelector("img") || link.closest('[id$="_menu"], .tip, .pattimg')) return [];
      let url;
      try {
        url = new URL(link.getAttribute("href"), document2.baseURI);
      } catch {
        return [];
      }
      const aid = url.searchParams.get("aid");
      if (url.origin !== document2.location.origin || !aid || !(url.pathname.endsWith("/attachment.php") || url.pathname.endsWith("/forum.php") && url.searchParams.get("mod") === "attachment") || seen.has(aid)) return [];
      seen.add(aid);
      return [{ link, name: link.textContent.trim() || "\u9644\u4EF6 " + seen.size }];
    });
  }
  function sehuatangFirstPageUrl(location2, action = "locate") {
    const url = new URL(location2.href);
    url.pathname = url.pathname.replace(/^(\/thread-\d+)-\d+-(\d+\.html)$/i, "$1-1-$2");
    for (const key of ["page", "authorid", "ordertype", "pid", "goto"]) url.searchParams.delete(key);
    if (url.pathname.endsWith("/forum.php")) url.searchParams.set("page", "1");
    url.hash = action === "download" ? DOWNLOAD_HASH : LOCATE_HASH;
    return url.href;
  }
  function createSehuatangButton(document2, text, action) {
    const node = document2.createElement("button");
    node.type = "button";
    node.textContent = text;
    node.dataset.action = action;
    return node;
  }
  function focusAttachment(link) {
    link.scrollIntoView?.({ behavior: "smooth", block: "center" });
    link.focus({ preventScroll: true });
    link.animate?.([
      { outline: "4px solid #f59e0b", backgroundColor: "#fef3c7" },
      { outline: "4px solid #f59e0b", backgroundColor: "#fef3c7", offset: 0.8 },
      { outline: "0 solid transparent", backgroundColor: "transparent" }
    ], { duration: 2500 });
  }
  function sehuatangAttachmentDownloadName(document2, filename, enabled = getSehuatangSettings().renameText) {
    const original = String(filename || "").trim();
    if (!enabled || !/\.txt$/i.test(original) || /(?:目录(?:树)?|目錄(?:樹)?|清单|清單|文件列表|readme|file[\s_-]*list)/iu.test(original)) return original;
    const heading = String(document2?.querySelector("#thread_subject")?.textContent || "").trim();
    if (!heading) return original;
    const title = heading.replace(/^(?:【[^】]*(?:ED2K|整理)[^】]*】\s*)+/iu, "").trim();
    if (!title) return original;
    const replacements = {
      "\\": "\uFF3C",
      "/": "\uFF0F",
      ":": "\uFF1A",
      "*": "\uFF0A",
      "?": "\uFF1F",
      '"': "\uFF02",
      "<": "\u3008",
      ">": "\u3009",
      "|": "\uFF5C"
    };
    const safeTitle = title.replace(/[\\/:*?"<>|]/g, (char) => replacements[char]).replace(/[\x00-\x1f\x7f]/g, " ").replace(/\s+/g, " ").replace(/[.\s]+$/g, "").slice(0, 180).replace(/[.\s]+$/g, "");
    return safeTitle ? safeTitle + ".txt" : original;
  }
  function downloadSehuatangAttachment(document2, link) {
    if (!getSehuatangSettings().download) {
      return "\u9644\u4EF6\u4E0B\u8F7D\u5DF2\u5173\u95ED\uFF0C\u8BF7\u5728\u300C\u2699\uFE0F 98\u5802\u8BBE\u7F6E\u300D\u4E2D\u5F00\u542F\u3002";
    }
    const file = collectSehuatangAttachments(document2).find((entry) => entry.link === link);
    if (!file) {
      return "\u9644\u4EF6\u94FE\u63A5\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9\u697C\u4E3B\u9644\u4EF6\u3002";
    }
    const suggested = sehuatangAttachmentDownloadName(document2, file.name);
    const originalDownload = link.getAttribute("download");
    link.setAttribute("download", suggested);
    try {
      link.click();
    } finally {
      if (originalDownload === null) link.removeAttribute("download");
      else link.setAttribute("download", originalDownload);
    }
    return "\u5DF2\u89E6\u53D1\u7F51\u7AD9\u540E\u53F0\u9644\u4EF6\u4E0B\u8F7D\uFF0C\u8BF7\u67E5\u770B\u6D4F\u89C8\u5668\u4E0B\u8F7D\u5217\u8868\uFF08\u670D\u52A1\u5668\u53EF\u80FD\u4F7F\u7528\u539F\u6587\u4EF6\u540D\uFF09\u3002";
  }
  function submitSehuatangQuickReply(document2, phrase) {
    const editor = document2.getElementById("fastpostmessage");
    const submit = document2.getElementById("fastpostsubmit");
    const form = document2.getElementById("fastpostform");
    if (!editor || !submit || !form?.contains(editor) || !form.contains(submit) || editor.disabled || editor.readOnly || submit.disabled) {
      document2.getElementById("f_pst")?.scrollIntoView?.({ block: "center" });
      return { submitted: false, message: "\u5FEB\u6377\u56DE\u590D\u4E0D\u53EF\u7528\uFF0C\u8BF7\u5148\u767B\u5F55\u6216\u67E5\u770B\u7F51\u7AD9\u7684\u56DE\u590D\u6743\u9650\u63D0\u793A\u3002" };
    }
    const text = String(phrase || "").trim();
    if (!text) return { submitted: false, message: "\u8BF7\u5148\u5728\u300C\u2699\uFE0F 98\u5802\u8BBE\u7F6E\u300D\u4E2D\u586B\u5199\u56DE\u590D\u77ED\u8BED\u3002" };
    if (editor.value.trim()) {
      editor.scrollIntoView?.({ block: "center" });
      editor.focus({ preventScroll: true });
      return { submitted: false, message: "\u56DE\u590D\u6846\u5DF2\u6709\u8349\u7A3F\uFF0C\u5DF2\u4FDD\u7559\uFF1B\u8BF7\u5728\u539F\u56DE\u590D\u6846\u68C0\u67E5\u5E76\u53D1\u8868\u3002" };
    }
    const view = document2.defaultView;
    editor.value = text;
    editor.dispatchEvent(new view.Event("input", { bubbles: true }));
    editor.dispatchEvent(new view.Event("change", { bubbles: true }));
    form.scrollIntoView?.({ behavior: "smooth", block: "center" });
    submit.dispatchEvent(new view.MouseEvent("mouseover", { bubbles: true }));
    submit.click();
    return { submitted: true, message: "\u5DF2\u4EA4\u7ED9\u7F51\u7AD9\u53D1\u8868\uFF0C\u8BF7\u67E5\u770B\u539F\u751F\u56DE\u590D\u7ED3\u679C\uFF1B\u5982\u9700\u9A8C\u8BC1\u7801\u8BF7\u624B\u52A8\u5B8C\u6210\u3002" };
  }
  function openSehuatangSettings(document2 = globalThis.document, { embedded = false, onSaved } = {}) {
    if (!document2?.body) return null;
    document2.getElementById(PANEL_ID)?.remove();
    const settings = getSehuatangSettings();
    const overlay = document2.createElement("div");
    overlay.id = PANEL_ID;
    Object.assign(overlay.style, {
      position: "fixed",
      inset: "0",
      zIndex: "2147483646",
      display: "grid",
      placeItems: "center",
      padding: "16px",
      background: "#0006"
    });
    const form = document2.createElement("form");
    Object.assign(form.style, {
      width: "min(440px, 100%)",
      maxHeight: "85vh",
      overflow: "auto",
      padding: "24px",
      boxSizing: "border-box",
      background: "#fff",
      color: "#222",
      borderRadius: "12px",
      font: "14px/1.7 system-ui, sans-serif"
    });
    form.innerHTML = `
    <h2 style="margin:0 0 18px;font-size:20px">98\u5802\u8BBE\u7F6E</h2>
    <div>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:12px">
        <input type="checkbox" data-setting="attachments" style="margin-top:3px">
        <span><strong>\u9644\u4EF6\u5B9A\u4F4D\u56FE\u6807</strong><small style="display:block;color:#64748b;margin-top:3px">\u5728\u697C\u4E3B\u9644\u4EF6\u65C1\u663E\u793A\u5B9A\u4F4D\u6309\u94AE\uFF0C\u70B9\u51FB\u8DF3\u5230\u5BF9\u5E94\u9644\u4EF6\u3002</small></span>
      </label>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:12px">
        <input type="checkbox" data-setting="download" style="margin-top:3px">
        <span><strong>\u9644\u4EF6\u4E0B\u8F7D\u56FE\u6807</strong><small style="display:block;color:#64748b;margin-top:3px">\u4E3B\u8981 TXT \u901A\u8FC7\u811A\u672C\u7BA1\u7406\u5668\u8BFB\u53D6 Blob \u5E76\u6309\u6807\u9898\u4E0B\u8F7D\uFF1B\u5176\u4ED6\u9644\u4EF6\u4ECD\u6CBF\u7528\u7F51\u7AD9\u539F\u751F\u4E0B\u8F7D\uFF0C\u6743\u9650\u89C4\u5219\u4E0D\u53D8\u3002</small></span>
      </label>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:12px">
        <input type="checkbox" data-setting="rename-text" style="margin-top:3px">
        <span><strong>\u4E0B\u8F7D TXT \u9644\u4EF6\u6309\u5E16\u5B50\u6807\u9898\u547D\u540D</strong><small style="display:block;color:#64748b;margin-top:3px">\u9ED8\u8BA4\u5F00\u542F\u3002\u4E3B\u8981 TXT \u4F18\u5148\u901A\u8FC7\u811A\u672C\u7BA1\u7406\u5668\u8BFB\u53D6 Blob \u5E76\u6309\u5E16\u5B50\u6807\u9898\u4E0B\u8F7D\uFF0C\u65E0\u9700\u9009\u62E9 Chrome \u4E0B\u8F7D\u6587\u4EF6\u5939\uFF1B\u76EE\u5F55\u3001\u6E05\u5355\u53CA ZIP \u4FDD\u6301\u539F\u540D\u548C\u539F\u751F\u4E0B\u8F7D\u65B9\u5F0F\u3002\u8BFB\u53D6\u5931\u8D25\u540E\uFF0C\u672C\u9875\u518D\u6B21\u4E0B\u8F7D\u8BE5\u9644\u4EF6\u65F6\u4F7F\u7528\u7F51\u7AD9\u539F\u751F\u4E0B\u8F7D\u3002</small></span>
      </label>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:12px">
        <input type="checkbox" data-setting="ed2k-export" style="margin-top:3px">
        <span><strong>ED2K \u8D44\u6E90\u94FE\u63A5\u5BFC\u51FA TXT</strong><small style="display:block;color:#64748b;margin-top:3px">\u697C\u4E3B\u53EF\u89C1\u8D44\u6E90\u4EE3\u7801\u533A\u65C1\u6DFB\u52A0\u4E0B\u8F7D\u6309\u94AE\uFF0C\u6309\u5E16\u5B50\u6807\u9898\u4FDD\u5B58\u5408\u6CD5\u6388\u6743\u94FE\u63A5\uFF0C\u4E0D\u4E0B\u8F7D\u5B9E\u9645\u8D44\u6E90\u3002</small></span>
      </label>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:12px">
        <input type="checkbox" data-setting="hidden-notice" style="margin-top:3px">
        <span><strong>\u56DE\u590D\u540E\u53EF\u89C1\u5185\u5BB9\u63D0\u793A</strong><small style="display:block;color:#64748b;margin-top:3px">\u63D0\u793A\u697C\u4E3B\u56DE\u590D\u540E\u53EF\u89C1\u7684\u5185\u5BB9\uFF0C\u4E0D\u4F1A\u81EA\u52A8\u7ED5\u8FC7\u9650\u5236\u3002</small></span>
      </label>
    </div>
    <div>
      <label style="display:flex;align-items:flex-start;gap:9px;margin-bottom:12px">
        <input type="checkbox" data-setting="reply" style="margin-top:3px">
        <span><strong>\u5FEB\u6377\u56DE\u590D\u6309\u94AE</strong><small style="display:block;color:#64748b;margin-top:3px">\u70B9\u51FB\u540E\u4EA4\u7531\u7F51\u7AD9\u53D1\u8868\uFF0C\u5DF2\u6709\u8349\u7A3F\u4E0D\u4F1A\u88AB\u8986\u76D6\uFF1B\u9A8C\u8BC1\u7801\u548C\u6743\u9650\u4ECD\u7531\u7F51\u7AD9\u5904\u7406\u3002</small></span>
      </label>
      <label style="display:block;margin-bottom:12px">
        <span style="display:block;font-weight:600;margin-bottom:7px">\u5FEB\u6377\u56DE\u590D\u77ED\u8BED</span>
        <textarea data-setting="phrase" rows="3" placeholder="\u8F93\u5165\u5FEB\u6377\u56DE\u590D\u5185\u5BB9"
          style="display:block;width:100%;box-sizing:border-box;padding:9px 11px;border:1px solid #cbd5e1;border-radius:7px;resize:vertical;font:inherit"></textarea>
        <small style="display:block;color:#64748b;margin-top:5px">\u4FDD\u5B58\u540E\uFF0C\u4E0B\u6B21\u70B9\u51FB\u5FEB\u6377\u56DE\u590D\u4F1A\u4F7F\u7528\u6B64\u77ED\u8BED\u3002</small>
      </label>
    </div>
    <div>
      <div data-setting="floating-position">
        <p style="color:#64748b;margin:0 0 12px">\u6D6E\u52A8\u680F\u663E\u793A\u697C\u4E3B\u9644\u4EF6\uFF0C\u652F\u6301\u5B9A\u4F4D\u3001\u4E0B\u8F7D\u548C\u5FEB\u6377\u56DE\u590D\u3002\u62D6\u52A8\u9876\u90E8\u53EF\u4EE5\u79FB\u52A8\u5E76\u8BB0\u4F4F\u4F4D\u7F6E\uFF0C\u6EDA\u52A8\u9875\u9762\u65F6\u4ECD\u53EF\u89C1\u3002</p>
        <button type="button" data-action="reset-position">\u91CD\u7F6E\u6D6E\u52A8\u680F\u4F4D\u7F6E</button>
        <small style="display:block;color:#64748b;margin-top:8px">\u70B9\u51FB\u540E\u9700\u4FDD\u5B58\u8BBE\u7F6E\u624D\u4F1A\u6062\u590D\u9ED8\u8BA4\u4F4D\u7F6E\u3002</small>
      </div>
    </div>
    <div style="display:flex;justify-content:flex-end;gap:12px;margin-top:20px">
      <button type="button" data-action="cancel" style="padding:7px 14px">\u53D6\u6D88</button>
      <button type="submit" style="padding:7px 16px;font-weight:600">\u4FDD\u5B58</button>
    </div>`;
    organizeSettingsPanel(form, [
      {
        key: "attachments",
        title: "\u9644\u4EF6\u529F\u80FD",
        description: "\u9644\u4EF6\u5B9A\u4F4D\u3001\u4E0B\u8F7D\u548C\u5185\u5BB9\u63D0\u793A",
        settings: ["attachments", "download", "rename-text", "ed2k-export", "hidden-notice"]
      },
      {
        key: "reply",
        title: "\u5FEB\u6377\u56DE\u590D",
        description: "\u542F\u7528\u5FEB\u6377\u56DE\u590D\u5E76\u8BBE\u7F6E\u56DE\u590D\u77ED\u8BED",
        settings: ["reply", "phrase"]
      },
      {
        key: "position",
        title: "\u6D6E\u52A8\u680F\u4F4D\u7F6E",
        description: "\u6D6E\u52A8\u6309\u94AE\u7684\u4F4D\u7F6E\u7BA1\u7406",
        settings: ["floating-position"]
      }
    ]);
    const field = (name) => form.querySelector(`[data-setting="${name}"]`);
    field("attachments").checked = settings.attachments;
    field("download").checked = settings.download;
    field("ed2k-export").checked = settings.ed2kExport;
    field("rename-text").checked = settings.renameText;
    field("reply").checked = settings.reply;
    field("hidden-notice").checked = settings.hiddenNotice;
    field("phrase").value = settings.phrase;
    let resetPosition = false;
    form.querySelector('[data-action="reset-position"]').addEventListener("click", (event) => {
      resetPosition = true;
      event.target.textContent = "\u4FDD\u5B58\u540E\u6062\u590D\u9ED8\u8BA4\u4F4D\u7F6E";
    });
    form.querySelector('[data-action="cancel"]').addEventListener("click", () => overlay.remove());
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) overlay.remove();
    });
    overlay.addEventListener("keydown", (event) => {
      if (event.key === "Escape") overlay.remove();
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (field("reply").checked && !field("phrase").value.trim()) {
        field("phrase").setCustomValidity("\u8BF7\u586B\u5199\u56DE\u590D\u77ED\u8BED\uFF0C\u6216\u5173\u95ED\u5FEB\u6377\u56DE\u590D\u6309\u94AE\u3002");
        field("phrase").reportValidity();
        return;
      }
      save(SHT_ATTACHMENTS_ENABLED_KEY, field("attachments").checked);
      save(SHT_DOWNLOAD_ENABLED_KEY, field("download").checked);
      save(SHT_ED2K_EXPORT_ENABLED_KEY, field("ed2k-export").checked);
      save(SHT_RENAME_TXT_ENABLED_KEY, field("rename-text").checked);
      save(SHT_REPLY_ENABLED_KEY, field("reply").checked);
      save(SHT_HIDDEN_NOTICE_ENABLED_KEY, field("hidden-notice").checked);
      save(SHT_REPLY_PHRASE_KEY, field("phrase").value.trim());
      if (resetPosition) save(SHT_POSITION_KEY, null);
      overlay.remove();
      if (typeof onSaved === "function") onSaved();
      if (isSehuatangHost(document2.defaultView?.location)) installSehuatangToolbar(document2);
    });
    field("phrase").addEventListener("input", () => field("phrase").setCustomValidity(""));
    field("reply").addEventListener("change", () => field("phrase").setCustomValidity(""));
    overlay.append(form);
    if (!embedded) document2.body.append(overlay);
    return overlay;
  }
  var installations = /* @__PURE__ */ new WeakMap();
  var initiatedAttachmentsByDocument = /* @__PURE__ */ new WeakMap();
  var nativeRetryAttachmentsByDocument = /* @__PURE__ */ new WeakMap();
  function installSehuatangToolbar(document2) {
    installations.get(document2)?.();
    document2.getElementById(TOOLBAR_ID)?.remove();
    const view = document2.defaultView;
    const initiatedAttachments = initiatedAttachmentsByDocument.get(document2) || /* @__PURE__ */ new Map();
    initiatedAttachmentsByDocument.set(document2, initiatedAttachments);
    const nativeRetryAttachments = nativeRetryAttachmentsByDocument.get(document2) || /* @__PURE__ */ new Set();
    nativeRetryAttachmentsByDocument.set(document2, nativeRetryAttachments);
    const settings = getSehuatangSettings();
    if (!isSehuatangHost(view.location) || !isThread(view.location)) return null;
    let ed2kEntries = installSehuatangEd2kExport(document2);
    if (!settings.attachments && !settings.download && !settings.reply && !ed2kEntries.length && !(settings.hiddenNotice && hasSehuatangReplyHiddenContent(document2))) return null;
    const host = document2.createElement("div");
    host.id = TOOLBAR_ID;
    Object.assign(host.style, { position: "fixed", zIndex: "2147483640", width: "220px", maxWidth: "calc(100vw - 16px)" });
    const root = host.attachShadow({ mode: "open" });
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
  </style><div class="bar"><div class="handle" title="\u62D6\u52A8\u79FB\u52A8\uFF1B\u53CC\u51FB\u6253\u5F0098\u5802\u8BBE\u7F6E">\u283F 98\u5802\u52A9\u624B</div><section class="attachments" hidden><div class="files-heading"></div><div class="attachment-list"><div class="choices"></div><div class="hidden-notice" role="note"></div></div></section><div class="actions"></div><div class="status" role="status" aria-live="polite"></div></div>`;
    const actions = root.querySelector(".actions");
    const ed2kActions = document2.createElement("div");
    ed2kActions.className = "ed2k-actions";
    actions.before(ed2kActions);
    let renderedEd2k = [];
    const renderEd2kActions = () => {
      if (ed2kEntries.length === renderedEd2k.length && ed2kEntries.every((entry, i) => entry.block === renderedEd2k[i].block && entry.links.length === renderedEd2k[i].links.length)) return;
      renderedEd2k = ed2kEntries;
      ed2kActions.replaceChildren(...ed2kEntries.map(({ block, links }) => createEd2kControl(document2, block, links.length, true)));
    };
    const choices = root.querySelector(".choices");
    const attachmentsSection = root.querySelector(".attachments");
    const filesHeading = root.querySelector(".files-heading");
    const hiddenNotice = root.querySelector(".hidden-notice");
    const status = root.querySelector(".status");
    const handle = root.querySelector(".handle");
    handle.addEventListener("dblclick", () => openSehuatangSettings(document2));
    let position = read(SHT_POSITION_KEY, null);
    let drag = null;
    const place = () => {
      const rect = host.getBoundingClientRect();
      const content = document2.getElementById("ct") || document2.getElementById("wp");
      const edge = content?.getBoundingClientRect().right;
      const x = position?.x ?? (edge ? edge + 18 : view.innerWidth - rect.width - 18);
      const y = position?.y ?? view.innerHeight * 0.36;
      host.style.left = Math.max(8, Math.min(Number.isFinite(x) ? x : 8, view.innerWidth - rect.width - 8)) + "px";
      host.style.top = Math.max(8, Math.min(Number.isFinite(y) ? y : 8, view.innerHeight - rect.height - 8)) + "px";
    };
    handle.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      const rect = host.getBoundingClientRect();
      drag = { x: event.clientX, y: event.clientY, left: rect.left, top: rect.top };
      handle.setPointerCapture?.(event.pointerId);
      event.preventDefault();
    });
    handle.addEventListener("pointermove", (event) => {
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
    handle.addEventListener("pointerup", finishDrag);
    handle.addEventListener("pointercancel", finishDrag);
    handle.addEventListener("lostpointercapture", finishDrag);
    view.addEventListener("resize", place);
    let replyTimer;
    let attachmentObserver;
    installations.set(document2, () => {
      view.removeEventListener("resize", place);
      view.clearTimeout(replyTimer);
      attachmentObserver?.disconnect();
      installations.delete(document2);
    });
    const renderAttachments = () => {
      choices.replaceChildren();
      hiddenNotice.replaceChildren();
      attachmentsSection.hidden = true;
      filesHeading.textContent = "";
      status.textContent = "";
      const hiddenReply = settings.hiddenNotice && hasSehuatangReplyHiddenContent(document2);
      if (hiddenReply) {
        hiddenNotice.innerHTML = '<div><strong>\u56DE\u590D\u540E\u53EF\u89C1</strong><small>\u9690\u85CF\u5185\u5BB9\uFF08\u9644\u4EF6\u6216\u94FE\u63A5\uFF09</small></div><span class="attachment-lock" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/></svg></span>';
        filesHeading.textContent = "\u697C\u4E3B\u9644\u4EF6";
        attachmentsSection.hidden = false;
      }
      if (!settings.attachments && !settings.download) {
        place();
        return;
      }
      if (!originalPost(document2)) {
        const action = settings.attachments ? "locate" : "download";
        const target = sehuatangFirstPageUrl(view.location, action);
        const current = new URL(view.location.href);
        current.hash = action === "download" ? DOWNLOAD_HASH : LOCATE_HASH;
        if (target !== current.href) {
          const back = createSehuatangButton(document2, "\u67E5\u770B\u697C\u4E3B\u9644\u4EF6", "original-post");
          back.title = "\u8FD4\u56DE\u4E3B\u9898\u7B2C\u4E00\u9875\u67E5\u770B\u697C\u4E3B\u9644\u4EF6\u5217\u8868";
          back.addEventListener("click", () => {
            const currentSettings = getSehuatangSettings();
            if (currentSettings.attachments || currentSettings.download) view.location.assign(target);
          });
          choices.append(back);
          filesHeading.textContent = "\u697C\u4E3B\u9644\u4EF6";
          attachmentsSection.hidden = false;
        } else status.textContent = "\u5F53\u524D\u9875\u9762\u672A\u627E\u5230\u697C\u4E3B\u6B63\u6587\uFF0C\u8BF7\u67E5\u770B\u7F51\u7AD9\u7684\u6743\u9650\u6216\u9690\u85CF\u5185\u5BB9\u63D0\u793A\u3002";
        place();
        return;
      }
      const attachments = collectSehuatangAttachments(document2);
      if (!attachments.length && !hiddenReply && !ed2kEntries.length) status.textContent = "\u697C\u4E3B\u6682\u65E0\u53EF\u89C1\u6587\u4EF6\u9644\u4EF6\uFF1B\u9690\u85CF\u6216\u4ED8\u8D39\u9644\u4EF6\u8BF7\u6309\u7F51\u7AD9\u63D0\u793A\u64CD\u4F5C\u3002";
      else if (attachments.length) {
        filesHeading.textContent = `\u697C\u4E3B\u9644\u4EF6\uFF08${attachments.length}\uFF09`;
        attachmentsSection.hidden = false;
        attachments.forEach(({ link, name }) => {
          const row = document2.createElement("div");
          row.className = "attachment-row";
          const filename = document2.createElement("span");
          filename.className = "attachment-name";
          filename.textContent = name;
          filename.title = name;
          const icons = document2.createElement("div");
          icons.className = "file-actions";
          const addIcon = (action, label, path, handler) => {
            const icon = createSehuatangButton(document2, "", action);
            icon.title = label;
            icon.setAttribute("aria-label", label);
            icon.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
            icon.addEventListener("click", handler);
            icons.append(icon);
            return icon;
          };
          if (settings.attachments) addIcon(
            "attachment",
            `\u5B9A\u4F4D\u9644\u4EF6\uFF1A${name}`,
            "M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
            () => {
              if (getSehuatangSettings().attachments) focusAttachment(link);
            }
          );
          if (settings.download) {
            const downloadName = sehuatangAttachmentDownloadName(document2, name, settings.renameText);
            const key = `${link.href}
${name}`;
            const showNativeRetry = (icon2) => {
              icon2.title = "\u4F7F\u7528\u539F\u751F\u4E0B\u8F7D\uFF1A" + name;
              icon2.setAttribute("aria-label", icon2.title);
            };
            const showInitiated = (icon2, confirmed = false) => {
              icon2.dataset.downloadState = confirmed ? "saved" : "started";
              icon2.textContent = confirmed ? "\u2713" : "\u2197";
              icon2.title = confirmed ? "\u5DF2\u786E\u8BA4\u4E0B\u8F7D\uFF1A" + downloadName : "\u5DF2\u53D1\u8D77\u7F51\u7AD9\u540E\u53F0\u4E0B\u8F7D\u6216\u6309\u6807\u9898\u63D0\u4EA4\u4FDD\u5B58\uFF08\u8BF7\u67E5\u770B\u6D4F\u89C8\u5668\u4E0B\u8F7D\u5217\u8868\uFF09";
              icon2.setAttribute("aria-label", icon2.title);
            };
            const icon = addIcon(
              "download-attachment",
              `\u4E0B\u8F7D\u9644\u4EF6\uFF1A${downloadName}`,
              DOWNLOAD_ICON_PATH,
              () => {
                const current = getSehuatangSettings();
                if (!current.download) {
                  status.textContent = "\u9644\u4EF6\u4E0B\u8F7D\u5DF2\u5173\u95ED\uFF0C\u8BF7\u5728\u300C\u2699\uFE0F 98\u5802\u8BBE\u7F6E\u300D\u4E2D\u5F00\u542F\u3002";
                  place();
                  return;
                }
                const markStarted = (message) => {
                  initiatedAttachments.set(key, "started");
                  showInitiated(icon);
                  status.textContent = message;
                  place();
                };
                const nativeDownload = () => {
                  try {
                    const message = downloadSehuatangAttachment(document2, link);
                    if (message.startsWith("\u5DF2\u89E6\u53D1\u7F51\u7AD9\u540E\u53F0\u9644\u4EF6\u4E0B\u8F7D")) markStarted(message);
                    else {
                      status.textContent = message;
                      place();
                    }
                  } catch (error) {
                    status.textContent = "\u539F\u751F\u9644\u4EF6\u4E0B\u8F7D\u5931\u8D25\uFF1A" + (error?.message || String(error));
                    place();
                  }
                };
                const target = sehuatangAttachmentDownloadName(document2, name, current.renameText);
                if (target === name || nativeRetryAttachments.has(key)) {
                  nativeDownload();
                  return;
                }
                icon.disabled = true;
                status.textContent = "\u6B63\u5728\u83B7\u53D6\u9644\u4EF6 TXT \u5E76\u6309\u5E16\u5B50\u6807\u9898\u4FDD\u5B58\u2026";
                place();
                void downloadSehuatangNamedTxtBlob(document2, link, target).then(() => {
                  markStarted("\u5DF2\u6309\u5E16\u5B50\u6807\u9898\u63D0\u4EA4\u4E0B\u8F7D\uFF1A" + target + "\uFF08\u8BF7\u5728\u6D4F\u89C8\u5668\u4E0B\u8F7D\u5217\u8868\u786E\u8BA4\u4FDD\u5B58\u7ED3\u679C\uFF09");
                }, (error) => {
                  nativeRetryAttachments.add(key);
                  showNativeRetry(icon);
                  status.textContent = "TXT \u81EA\u52A8\u547D\u540D\u5931\u8D25\uFF08" + (error?.message || String(error)) + "\uFF09\u3002\u518D\u6B21\u70B9\u51FB\u8BE5\u9644\u4EF6\u7684\u4E0B\u8F7D\u56FE\u6807\u5373\u53EF\u4F7F\u7528\u539F\u751F\u4E0B\u8F7D\uFF0C\u6587\u4EF6\u540D\u7531\u7F51\u7AD9\u51B3\u5B9A\u3002";
                  const fallback = createSehuatangButton(document2, "\u4F7F\u7528\u539F\u751F\u4E0B\u8F7D", "native-download-fallback");
                  fallback.style.cssText = "margin-top:6px;padding:4px 8px;width:auto;display:block;font-size:12px";
                  fallback.addEventListener("click", nativeDownload);
                  status.append(fallback);
                  place();
                }).finally(() => {
                  icon.disabled = false;
                  place();
                });
              }
            );
            if (initiatedAttachments.has(key)) showInitiated(icon, initiatedAttachments.get(key) === "saved");
            else if (nativeRetryAttachments.has(key)) showNativeRetry(icon);
          }
          row.append(filename, icons);
          choices.append(row);
        });
      }
      place();
    };
    if (settings.reply) {
      const replyButton = createSehuatangButton(document2, "\u{1F4AC} \u5FEB\u6377\u56DE\u590D", "reply");
      replyButton.title = `\u7ACB\u5373\u53D1\u8868\uFF1A${settings.phrase}`;
      replyButton.addEventListener("click", () => {
        if (replyButton.disabled) return;
        const current = getSehuatangSettings();
        if (!current.reply) return;
        const result = submitSehuatangQuickReply(document2, current.phrase);
        status.textContent = result.message;
        if (result.submitted) {
          replyButton.disabled = true;
          replyTimer = view.setTimeout(() => {
            replyButton.disabled = false;
          }, 1e4);
        }
        place();
      });
      actions.append(replyButton);
    }
    document2.body.append(host);
    renderEd2kActions();
    if (settings.attachments || settings.download || settings.hiddenNotice || settings.ed2kExport) {
      renderAttachments();
      const post = originalPost(document2);
      if (post && typeof view.MutationObserver === "function") {
        const collect = () => settings.attachments || settings.download ? collectSehuatangAttachments(document2) : [];
        let previous = collect();
        let previousHidden = settings.hiddenNotice && hasSehuatangReplyHiddenContent(document2);
        attachmentObserver = new view.MutationObserver(() => {
          const previousEd2kCount = ed2kEntries.length;
          if (settings.ed2kExport) {
            ed2kEntries = installSehuatangEd2kExport(document2);
            renderEd2kActions();
          }
          const current = collect();
          const currentHidden = settings.hiddenNotice && hasSehuatangReplyHiddenContent(document2);
          if (previousEd2kCount === ed2kEntries.length && currentHidden === previousHidden && current.length === previous.length && current.every((file, i) => file.link === previous[i].link && file.name === previous[i].name)) return;
          previous = current;
          previousHidden = currentHidden;
          renderAttachments();
        });
        attachmentObserver.observe(post, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["href", "class", "style", "hidden"] });
      }
    }
    place();
    const arrivedToDownload = settings.download && view.location.hash === DOWNLOAD_HASH;
    if (settings.attachments && view.location.hash === LOCATE_HASH || arrivedToDownload) {
      view.history.replaceState(view.history.state, "", view.location.pathname + view.location.search);
    }
    return host;
  }
  function installSehuatangEnhancement(document2 = globalThis.document, location2 = globalThis.location) {
    if (!document2?.body || !isSehuatangHost(location2)) return null;
    const view = document2.defaultView;
    if (view && view.top !== view) return null;
    return installSehuatangToolbar(document2);
  }

  // src/fc2cmadb.js
  var FC2CMADB_HDBLOG_SEARCH_ENABLED_KEY = "x1080x-ex:fc2cmadb-hdblog-search-enabled";
  var LINK_ATTR = "data-x1080x-fc2cmadb-hdblog-search";
  function isFc2cmadbUrl(value) {
    try {
      const host = new URL(value).hostname.toLowerCase().replace(/\.$/, "");
      return host === "fc2cmadb.com" || host.endsWith(".fc2cmadb.com");
    } catch {
      return false;
    }
  }
  function buildFc2cmadbHdblogSearchUrl(value) {
    const code = String(value ?? "").trim();
    return /^\d{5,12}$/.test(code) ? "https://javclub.me/?s=" + code : "";
  }
  function isFc2cmadbHdblogSearchEnabled() {
    return typeof GM_getValue !== "function" || GM_getValue(FC2CMADB_HDBLOG_SEARCH_ENABLED_KEY, true) !== false;
  }
  function enhanceFc2cmadbArticleCodes(documentObject) {
    if (!documentObject || !isFc2cmadbHdblogSearchEnabled()) return 0;
    let changed = 0;
    for (const figure of documentObject.querySelectorAll("figure")) {
      const badge = figure.querySelector(":scope > span.absolute.top-0.left-0");
      const cover = figure.querySelector(':scope > a[href*="/articles/"]');
      if (!badge || !cover) continue;
      const code = String(badge.textContent || "").trim();
      const searchUrl = buildFc2cmadbHdblogSearchUrl(code);
      if (!searchUrl) continue;
      try {
        const articleUrl = new URL(cover.getAttribute("href"), documentObject.baseURI);
        const articleMatch = articleUrl.pathname.match(/^\/articles\/(\d+)\/?$/);
        if (!isFc2cmadbUrl(articleUrl.href) || !articleMatch || articleMatch[1] !== code) continue;
      } catch {
        continue;
      }
      const link = documentObject.createElement("a");
      link.className = badge.className;
      link.textContent = code;
      link.href = searchUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.title = "\u5728 JavClub \u641C\u7D22 FC2-PPV-" + code;
      link.setAttribute("aria-label", "\u5728 JavClub \u641C\u7D22\u756A\u53F7 " + code);
      link.setAttribute(LINK_ATTR, code);
      link.style.cursor = "pointer";
      link.style.zIndex = "2";
      link.style.textDecoration = "underline";
      badge.replaceWith(link);
      changed += 1;
    }
    return changed;
  }
  function installFc2cmadbEnhancement(windowObject = globalThis.window) {
    if (!windowObject || !isFc2cmadbUrl(windowObject.location?.href)) return null;
    const documentObject = windowObject.document;
    if (!documentObject?.body || !isFc2cmadbHdblogSearchEnabled()) return null;
    const apply = () => enhanceFc2cmadbArticleCodes(documentObject);
    apply();
    const observer = new windowObject.MutationObserver(apply);
    observer.observe(documentObject.body, { childList: true, subtree: true });
    return observer;
  }

  // src/qbittorrent-settings.js
  var SETTINGS_PANEL_ID2 = "x1080x-ex-settings-panel";
  var QB_SECTION_ATTR = "data-x1080x-qb-settings";
  var QB_BOUND_ATTR = "data-x1080x-qb-settings-bound";
  function setStatus(element, message, kind = "") {
    if (!element) return;
    element.textContent = message;
    element.style.color = kind === "error" ? "#c5221f" : kind === "success" ? "#16803c" : "#666";
  }
  function enhanceQbittorrentSettingsPanel(document2 = globalThis.document, gmRequest2 = globalThis.GM_xmlhttpRequest, providedForm = null) {
    const overlay = document2?.getElementById(SETTINGS_PANEL_ID2);
    const form = providedForm || overlay?.shadowRoot?.querySelector("form") || overlay?.querySelector("form");
    if (!form || form.querySelector(`[${QB_SECTION_ATTR}]`)) return false;
    const current = getQbSettings();
    if (!form.querySelector("[data-settings-workspace]")) {
      form.style.width = "min(640px, 100%)";
    }
    form.setAttribute("autocomplete", "off");
    const section = document2.createElement("div");
    section.setAttribute(QB_SECTION_ATTR, "1");
    section.style.cssText = "margin:2px 0 18px;padding:14px 15px;border:1px solid #e3e6ea;border-radius:8px;background:#f8f9fa";
    section.innerHTML = `
    <div style="font-weight:700;margin-bottom:11px">qBittorrent \u79CD\u5B50\u56DE\u9000</div>
    <label style="display:flex;align-items:center;gap:9px;margin-bottom:12px">
      <input data-setting="qb-enabled" type="checkbox">
      <span><strong>\u542F\u7528 qBittorrent \u5143\u6570\u636E\u56DE\u9000</strong><small style="display:block;margin-top:2px;color:#666">\u516C\u5171\u79CD\u5B50\u7F13\u5B58\u5747\u5931\u8D25\u540E\uFF0C\u901A\u8FC7 qBittorrent 5.2+ \u4ECE DHT / Tracker / Peer \u83B7\u53D6 metadata\uFF1B\u4E0D\u4F1A\u628A\u78C1\u529B\u52A0\u5165\u4E0B\u8F7D\u5217\u8868\u3002</small></span>
    </label>
    <label style="display:block;margin-bottom:10px">
      <span style="display:block;font-weight:600;margin-bottom:5px">WebUI \u5730\u5740</span>
      <input data-setting="qb-url" type="url" required placeholder="http://127.0.0.1:8080" style="width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #bbb;border-radius:6px">
    </label>
    <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;margin-bottom:10px">
      <label style="display:block">
        <span style="display:block;font-weight:600;margin-bottom:5px">\u7528\u6237\u540D</span>
        <input data-setting="qb-username" type="text" required autocomplete="off" data-lpignore="true" style="width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #bbb;border-radius:6px">
      </label>
      <label style="display:block">
        <span style="display:block;font-weight:600;margin-bottom:5px">\u5BC6\u7801</span>
        <input data-setting="qb-password" type="password" autocomplete="off" data-lpignore="true" style="width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #bbb;border-radius:6px">
      </label>
    </div>
    <label style="display:block;margin-bottom:10px">
      <span style="display:block;font-weight:600;margin-bottom:5px">\u7B49\u5F85\u5143\u6570\u636E\uFF08\u79D2\uFF09</span>
      <input data-setting="qb-timeout" type="number" min="10" max="300" step="1" required style="width:140px;box-sizing:border-box;padding:8px 10px;border:1px solid #bbb;border-radius:6px">
    </label>
    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
      <button data-action="qb-test" type="button" style="padding:6px 12px">\u6D4B\u8BD5 qBittorrent \u767B\u5F55</button>
      <span data-qb-status style="color:#666;overflow-wrap:anywhere"></span>
    </div>
    <small style="display:block;margin-top:9px;color:#666">\u7528\u6237\u540D\u548C\u5BC6\u7801\u4FDD\u5B58\u5728 Tampermonkey / Violentmonkey \u7684\u811A\u672C\u4E13\u5C5E\u5B58\u50A8\u4E2D\u3002\u5EFA\u8BAE WebUI \u4EC5\u5728\u53EF\u4FE1\u5C40\u57DF\u7F51\u4F7F\u7528\uFF0C\u6216\u4F7F\u7528 HTTPS\u3002</small>`;
    if (addSettingsExtraSection(form, {
      key: "qbittorrent",
      title: "qBittorrent",
      description: "\u4E0B\u8F7D\u5931\u8D25\u65F6\u901A\u8FC7 qBittorrent \u83B7\u53D6\u79CD\u5B50\u5143\u6570\u636E"
    }, section)) {
      section.style.cssText = "margin:0;padding:0;border:0;background:transparent";
    } else {
      const actions = form.lastElementChild;
      form.insertBefore(section, actions || null);
    }
    const enabledInput = section.querySelector('[data-setting="qb-enabled"]');
    const urlInput = section.querySelector('[data-setting="qb-url"]');
    const usernameInput = section.querySelector('[data-setting="qb-username"]');
    const passwordInput = section.querySelector('[data-setting="qb-password"]');
    const timeoutInput = section.querySelector('[data-setting="qb-timeout"]');
    const testButton = section.querySelector('[data-action="qb-test"]');
    const status = section.querySelector("[data-qb-status]");
    enabledInput.checked = current.enabled;
    urlInput.value = current.url;
    usernameInput.value = current.username;
    passwordInput.value = current.password;
    timeoutInput.value = String(Math.round(current.metadataTimeoutMs / 1e3));
    const formSettings = () => ({
      enabled: enabledInput.checked,
      url: urlInput.value,
      username: usernameInput.value,
      password: passwordInput.value,
      metadataTimeoutMs: Number(timeoutInput.value) * 1e3
    });
    testButton.addEventListener("click", async () => {
      testButton.disabled = true;
      setStatus(status, "\u6B63\u5728\u767B\u5F55 qBittorrent\u2026");
      try {
        const result = await testQbConnection(formSettings(), gmRequest2);
        setStatus(status, `\u767B\u5F55\u6210\u529F\uFF0CqBittorrent ${result.version}`, "success");
      } catch (error) {
        setStatus(status, error?.message || String(error), "error");
      } finally {
        testButton.disabled = false;
      }
    });
    if (form.getAttribute(QB_BOUND_ATTR) !== "1") {
      form.setAttribute(QB_BOUND_ATTR, "1");
      form.addEventListener("submit", (event) => {
        try {
          saveQbSettings(formSettings());
        } catch (error) {
          event.preventDefault();
          event.stopImmediatePropagation();
          setStatus(status, error?.message || String(error), "error");
        }
      }, true);
    }
    return true;
  }
  function installQbittorrentSettings(document2 = globalThis.document, locationObject = globalThis.location, gmRequest2 = globalThis.GM_xmlhttpRequest) {
    if (!document2?.body || !isAgaghhhHost(locationObject)) return null;
    if (enhanceQbittorrentSettingsPanel(document2, gmRequest2)) return null;
    const Observer = document2.defaultView?.MutationObserver || globalThis.MutationObserver;
    if (typeof Observer !== "function") return null;
    const observer = new Observer(() => enhanceQbittorrentSettingsPanel(document2, gmRequest2));
    observer.observe(document2.body, { childList: true, subtree: true });
    return observer;
  }

  // src/settings-center.js
  var SETTINGS_CENTER_ID = "x1080x-ex-unified-settings-center";
  var SETTINGS_CENTER_SITES = Object.freeze([
    { key: "x1080x", label: "x1080x" },
    { key: "javclub", label: "JavClub" },
    { key: "javfree", label: "JavFree" },
    { key: "fc2cmadb", label: "FC2CMADB" },
    { key: "sehuatang", label: "98\u5802" }
  ]);
  var STYLE2 = ':host{all:initial;color-scheme:light;font:14px/1.5 system-ui,sans-serif;color:#253142}\n*{box-sizing:border-box}\n.backdrop{position:fixed;inset:0;z-index:2147483647;background:#0f172a99;padding:16px;display:grid;place-items:center}\n.dialog{width:min(1040px,100%);height:min(790px,calc(100vh - 32px));background:white;box-shadow:0 24px 90px #0005;border-radius:12px;display:flex;flex-direction:column;overflow:hidden;min-height:0}\n.header{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:16px 20px;border-bottom:1px solid #e2e8f0}\n.header h2{font-size:19px;margin:0}.header small{color:#64748b}.close{font-size:23px;border:0;background:transparent;cursor:pointer;color:#475569;padding:0 8px}\n.tabs{display:flex;gap:4px;overflow-x:auto;padding:9px 14px;background:#f8fafc;border-bottom:1px solid #e2e8f0}\n.tabs button{flex:none;border:0;border-radius:8px;padding:9px 14px;background:transparent;color:#475569;font:600 13px system-ui,sans-serif;cursor:pointer}\n.tabs button[aria-selected=true]{background:#e8f1ff;color:#155bb5;box-shadow:inset 0 -2px #2563eb}\n.tabs button[data-dirty=true]::after{content:" \u2022";color:#db8421}\n.content{flex:1;min-height:0;overflow:hidden}\n.pane{height:100%;overflow:auto;min-height:0}\n.pane[hidden]{display:none!important}\n.pane form{height:100%!important;max-height:none!important;width:100%!important;max-width:none!important;box-shadow:none!important;border-radius:0!important}\n.pane .sx-content{min-height:0}\n.status{padding:10px 18px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b}\n.pane form.simple{padding:28px!important;height:auto!important;max-width:720px!important;margin:0 auto;display:flex;flex-direction:column;gap:14px}.simple h3{margin:0;font-size:18px;color:#1e293b}.simple p{margin:0 0 4px}\n.simple label{display:flex;align-items:center;gap:9px;padding:16px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;color:#334155}.simple label input[type=checkbox]{width:16px;height:16px;accent-color:#2563eb}\n.simple p{color:#64748b}.simple button{align-self:flex-end;cursor:pointer;border:1px solid #2563eb;background:#2563eb;color:white;border-radius:7px;padding:9px 18px;margin-top:8px;font:600 13px/1.4 system-ui,sans-serif;min-height:36px}.simple button:hover{background:#1d4ed8}\n.tools{display:flex;flex-direction:column;gap:9px;padding:0 0 15px}\n.tools button{cursor:pointer;border:1px solid #cbd5e1;border-radius:7px;padding:10px 12px;text-align:left;background:white;color:#334155;font:inherit}\n.tools button:hover{background:#f1f5f9}\n.tools small{color:#64748b}\n@media(max-width:650px){.backdrop{padding:6px}.dialog{height:calc(100vh - 12px)}.header{padding:12px}.tabs{padding:6px}.tabs button{padding:8px 10px}.status{padding:8px 12px}}';
  function inferSite(location2 = globalThis.location) {
    const host = String(location2?.hostname || "").toLowerCase();
    if (isAgaghhhHost(location2)) return "x1080x";
    if (["javclub.me", "hdblog.me"].some((domain) => host === domain || host.endsWith("." + domain))) return "javclub";
    if (host === "javfree.me" || host.endsWith(".javfree.me")) return "javfree";
    if (host === "fc2cmadb.com" || host.endsWith(".fc2cmadb.com")) return "fc2cmadb";
    if (host === "sehuatang.org" || host === "www.sehuatang.org") return "sehuatang";
    return "x1080x";
  }
  function createHistoryTools(document2) {
    const section = document2.createElement("div");
    section.className = "tools";
    for (const [key, label] of [
      ["primary-domain", "\u{1F310} \u8BBE\u7F6E x1080x \u4E3B\u7AD9\u57DF\u540D"],
      ["reset-domains", "\u21A9\uFE0F \u91CD\u7F6E\u9ED8\u8BA4\u57DF\u540D"],
      ["migrate-history", "\u21AA\uFE0F \u8FC1\u79FB\u65E7\u7248\u6D4F\u89C8\u8BB0\u5F55"],
      ["inspect-history", "\u{1F9FE} \u68C0\u67E5\u65E7\u7248\u6D4F\u89C8\u8BB0\u5F55"],
      ["import-history", "\u{1F4E5} \u5BFC\u5165\u65E7\u8BBA\u575B\u5386\u53F2\u6062\u590D\u6587\u4EF6"]
    ]) {
      const button = document2.createElement("button");
      button.type = "button";
      button.dataset.tool = key;
      button.textContent = label;
      button.addEventListener("click", () => {
        try {
          if (!runSiteSettingsTool(key)) throw new Error("\u5F53\u524D\u9875\u9762\u5C1A\u672A\u6CE8\u518C\u8BE5\u64CD\u4F5C");
        } catch (error) {
          document2.defaultView?.alert?.(error?.message || String(error));
        }
      });
      section.append(button);
    }
    const note = document2.createElement("small");
    note.textContent = "\u539F\u6709\u914D\u7F6E\u548C\u6D4F\u89C8\u8BB0\u5F55\u4FDD\u6301\u4E0D\u53D8\uFF1B\u57DF\u540D\u53D8\u66F4\u540E\u5237\u65B0\u76EE\u6807\u7F51\u7AD9\u3002";
    section.append(note);
    return section;
  }
  function openUnifiedSettingsCenter(document2 = globalThis.document, { initialSite = inferSite(document2?.defaultView?.location), gmRequest: gmRequest2 = globalThis.GM_xmlhttpRequest } = {}) {
    if (!document2?.body) return null;
    document2.getElementById(SETTINGS_CENTER_ID)?.remove();
    const host = document2.createElement("div");
    host.id = SETTINGS_CENTER_ID;
    const root = host.attachShadow({ mode: "open" });
    const style = document2.createElement("style");
    style.textContent = STYLE2;
    const backdrop = document2.createElement("div");
    backdrop.className = "backdrop";
    const dialog = document2.createElement("div");
    dialog.className = "dialog";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", "x1080x-ex \u8BBE\u7F6E\u4E2D\u5FC3");
    const header = document2.createElement("div");
    header.className = "header";
    const heading = document2.createElement("div");
    const title = document2.createElement("h2");
    title.textContent = "x1080x-ex \u8BBE\u7F6E\u4E2D\u5FC3";
    const subtitle = document2.createElement("small");
    subtitle.textContent = "\u6240\u6709\u7F51\u7AD9\u96C6\u4E2D\u7BA1\u7406\uFF0C\u4FDD\u5B58\u540E\u5237\u65B0\u76EE\u6807\u7F51\u7AD9\u751F\u6548";
    heading.append(title, subtitle);
    const closeButton = document2.createElement("button");
    closeButton.type = "button";
    closeButton.className = "close";
    closeButton.setAttribute("aria-label", "\u5173\u95ED\u8BBE\u7F6E\u4E2D\u5FC3");
    closeButton.textContent = "\xD7";
    header.append(heading, closeButton);
    const nav = document2.createElement("nav");
    nav.className = "tabs";
    nav.setAttribute("role", "tablist");
    nav.setAttribute("aria-label", "\u7F51\u7AD9\u8BBE\u7F6E");
    const content = document2.createElement("div");
    content.className = "content";
    const status = document2.createElement("div");
    status.className = "status";
    status.setAttribute("role", "status");
    status.textContent = "\u5404\u7F51\u7AD9\u72EC\u7ACB\u4FDD\u5B58\uFF1B\u5207\u6362\u7F51\u7AD9\u4E0D\u4F1A\u4E22\u5931\u672A\u4FDD\u5B58\u7684\u8F93\u5165\u3002";
    const tabs = /* @__PURE__ */ new Map();
    const panes = /* @__PURE__ */ new Map();
    const forms = /* @__PURE__ */ new Map();
    const dirty = /* @__PURE__ */ new Set();
    const saved = (key) => {
      dirty.delete(key);
      tabs.get(key)?.removeAttribute("data-dirty");
      status.textContent = "\u2713 " + SETTINGS_CENTER_SITES.find((site) => site.key === key).label + " \u8BBE\u7F6E\u5DF2\u4FDD\u5B58\u3002\u8BF7\u5237\u65B0\u5BF9\u5E94\u7F51\u7AD9\u3002";
    };
    const close = () => {
      if (dirty.size && document2.defaultView?.confirm?.("\u5B58\u5728\u672A\u4FDD\u5B58\u7684\u8BBE\u7F6E\uFF0C\u786E\u5B9A\u5173\u95ED\u5417\uFF1F") === false) return;
      host.remove();
    };
    closeButton.addEventListener("click", close);
    backdrop.addEventListener("click", (event) => {
      if (event.target === backdrop) close();
    });
    root.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    });
    content.addEventListener("click", (event) => {
      if (event.target?.closest?.('[data-action="cancel"]')) {
        event.preventDefault();
        event.stopImmediatePropagation();
        close();
      }
    }, true);
    function makeForm(key) {
      if (key === "fc2cmadb") {
        const form2 = document2.createElement("form");
        form2.className = "simple";
        const h3 = document2.createElement("h3");
        h3.textContent = "FC2CMADB \u756A\u53F7\u641C\u7D22";
        const p = document2.createElement("p");
        p.textContent = "\u70B9\u51FB\u4F5C\u54C1\u5361\u7247\u4E0A\u7684 FC2 \u6570\u5B57\u756A\u53F7\uFF0C\u5728 JavClub \u641C\u7D22\u5BF9\u5E94\u4F5C\u54C1\u3002";
        const label = document2.createElement("label");
        const check = document2.createElement("input");
        check.type = "checkbox";
        check.dataset.setting = "fc2cmadb-search";
        check.checked = isFc2cmadbHdblogSearchEnabled();
        const text = document2.createElement("span");
        text.textContent = "\u542F\u7528\u756A\u53F7\u641C\u7D22 JavClub";
        label.append(check, text);
        const submit = document2.createElement("button");
        submit.type = "submit";
        submit.textContent = "\u4FDD\u5B58 FC2CMADB \u8BBE\u7F6E";
        form2.append(h3, p, label, submit);
        form2.addEventListener("submit", (event) => {
          event.preventDefault();
          if (typeof GM_setValue === "function") GM_setValue(FC2CMADB_HDBLOG_SEARCH_ENABLED_KEY, check.checked);
          saved(key);
        });
        return form2;
      }
      const options = { embedded: true, onSaved: () => saved(key) };
      let overlay;
      if (key === "x1080x") overlay = openX1080xSettingsPanel(document2, options);
      else if (key === "javclub") overlay = openHdblogSettingsPanel(document2, options);
      else if (key === "javfree") overlay = openJavfreeSettingsPanel(document2, options);
      else if (key === "sehuatang") overlay = openSehuatangSettings(document2, options);
      const form = overlay?.querySelector("form");
      if (!form) throw new Error(key + " \u8BBE\u7F6E\u8868\u5355\u4E0D\u5B58\u5728");
      if (key === "x1080x") {
        enhanceQbittorrentSettingsPanel(document2, gmRequest2, form);
        addSettingsExtraSection(form, {
          key: "site-tools",
          title: "\u57DF\u540D\u4E0E\u5386\u53F2\u5DE5\u5177",
          description: "\u4E3B\u7AD9\u57DF\u540D\u3001\u65E7\u8BB0\u5F55\u8BCA\u65AD\u3001\u8FC1\u79FB\u548C\u6062\u590D"
        }, createHistoryTools(document2));
      }
      if (key === "javclub") enhanceHdblogSettingsPanel(document2, form);
      return form;
    }
    function activate(key) {
      if (!panes.has(key)) return false;
      if (!forms.has(key)) {
        try {
          const form = makeForm(key);
          panes.get(key).append(form);
          forms.set(key, form);
          const markDirty = () => {
            dirty.add(key);
            tabs.get(key).setAttribute("data-dirty", "true");
          };
          form.addEventListener("change", markDirty);
          form.addEventListener("input", markDirty);
          form.addEventListener("click", (event) => {
            if (event.target?.closest?.('button[data-action^="reset-"]')) markDirty();
          });
        } catch (error) {
          status.textContent = "\u52A0\u8F7D\u5931\u8D25\uFF1A" + (error?.message || String(error));
          console.error("[x1080x-ex] settings center failed:", key, error);
          return false;
        }
      }
      for (const [site, pane] of panes) {
        const selected = site === key;
        pane.hidden = !selected;
        tabs.get(site).setAttribute("aria-selected", String(selected));
        tabs.get(site).tabIndex = selected ? 0 : -1;
      }
      status.textContent = "\u5404\u7F51\u7AD9\u72EC\u7ACB\u4FDD\u5B58\uFF1B\u5207\u6362\u7F51\u7AD9\u4E0D\u4F1A\u4E22\u5931\u672A\u4FDD\u5B58\u7684\u8F93\u5165\u3002";
      return true;
    }
    for (const site of SETTINGS_CENTER_SITES) {
      const button = document2.createElement("button");
      button.type = "button";
      button.dataset.siteTab = site.key;
      button.id = "x1080x-ex-site-" + site.key;
      button.setAttribute("role", "tab");
      button.setAttribute("aria-selected", "false");
      button.textContent = site.label;
      button.addEventListener("click", () => activate(site.key));
      tabs.set(site.key, button);
      nav.append(button);
      const pane = document2.createElement("section");
      pane.className = "pane";
      pane.hidden = true;
      pane.dataset.sitePane = site.key;
      pane.setAttribute("role", "tabpanel");
      pane.setAttribute("aria-labelledby", button.id);
      panes.set(site.key, pane);
      content.append(pane);
    }
    dialog.append(header, nav, content, status);
    backdrop.append(dialog);
    root.append(style, backdrop);
    document2.body.append(host);
    activate(tabs.has(initialSite) ? initialSite : "x1080x");
    closeButton.focus();
    return host;
  }
  function installUnifiedSettingsMenu(document2 = globalThis.document) {
    if (!document2?.body || document2.defaultView && document2.defaultView.top !== document2.defaultView) return false;
    if (typeof GM_registerMenuCommand !== "function") return false;
    GM_registerMenuCommand("\u2699\uFE0F x1080x-ex \u8BBE\u7F6E\u4E2D\u5FC3", () => openUnifiedSettingsCenter(document2));
    return true;
  }

  // src/index.js
  installUnifiedSettingsMenu();
  installFc2cmadbEnhancement();
  installAgaghhhEnhancement();
  installQbittorrentSettings();
  installHdblogImageHostSettings();
  installHdblogReferResolver();
  installHdblogArticleEnhancement();
  installHdblogPreviewImages();
  void installHdblogJavfreeFallback();
  installHdblogSearchEnhancement();
  installJavfreeEnhancement();
  installSehuatangEnhancement();
})();
