import { renderDownloadIcon } from './download-icon.js';
import { installJavclubTopPagination } from './javclub-top-pagination.js';
import { registerSettingsTool } from './settings-actions.js';
export { runSiteSettingsTool } from './settings-actions.js';
import {
  buildDownloadJobs,
  collectForumThreadLinks,
  getThreadHeadingText,
  isAllowedHost,
  parseDomainList,
  parseThreadTitle,
} from './core.js';
import {
  addFc2ActressSuffix,
  fc2AttachmentWorkId,
  isFc2AttachmentActressEnabled,
  isFc2NamedAttachment,
  lookupFc2AttachmentActresses,
} from './fc2-attachment-actress.js';
import { resolvePixhostShowUrl } from './pixhost.js';
import { pendingAgaghhhHdblogPreview } from './agaghhh-hdblog-preview.js';
import { isX1080xPreviewEnabled } from './preview-visibility.js';
import { isHdblogArticleUrl } from './hdblog-search.js';
import {
  DEFAULT_AGAGHHH_PRIMARY_DOMAIN,
  LEGACY_AGAGHHH_DOMAIN,
  getAgaghhhDomains,
  getAgaghhhPrimaryDomain,
  isAgaghhhHost,
  parseAgaghhhPrimaryDomain,
  saveAgaghhhPrimaryDomain,
  toAgaghhhPrimaryUrl,
} from './site-domains.js';
import {
  firstBatchListPageUrl,
  nextBatchListPageUrl as nextListPageUrl,
  scanBatchProgressPages,
  rememberedBatchProgressUrl,
} from './batch-progress-locator.js';
import {
  MODERN_BOARD_RESUME_KEY,
  parseModernBoardResume,
  nextModernBoardResumeState,
} from './modern-board-progress-resume.js';
import { requestTorrentBytes } from './torrent.js';
import {
  collectModernNativeAttachments,
  prepareModernAttachmentDownload,
} from './modern-attachments.js';
import {
  AGAGHHH_DOWNLOAD_GUARD_ENABLED_KEY,
  beginDownloadGuard,
  isDownloadGuardEnabled,
} from './download-guard.js';
import { makePreviewGestureFriendly } from './preview-gesture.js';
import {
  extractLegacyHistoryAliases,
  historyAliasesForTitle,
  legacyThreadUrl,
  legacyTidFromHistoryValue,
  migratedVisitKeys,
  resolvedLegacyHistoryAliases,
  isUsableHistoryAlias,
  compatibleHistoryKeys,
} from './history-migration.js';
import { planHistoryRecovery } from './history-recovery.js';
import { HISTORY_LEDGER_REVISION_KEY, durableVisitMarkerKey, listedDurableVisitIds, readRecentHistoryArray, wordpressPostIdFromUrl } from './history-ledger.js';
import { showHistoryImportDialog } from './history-import.js';
import { alternateImageUrls } from './image-fallbacks.js';
import { saveDownloadBlob } from './blob-download.js';
import {
  BATCH_CF_SESSION_KEY,
  BATCH_CF_EVENT_KEY,
  isCloudflareChallengePage,
  watchBatchCloudflareChallenge,
} from './batch-cf-detection.js';
import {
  ensureModernResourceActionGroup,
  placeModernResourceActionButton,
  ensureModernDownloadStatus,
  renderModernDownloadButton,
} from './modern-header-actions.js';

const STORAGE_KEY = 'x1080x-ex:domains';
const HDBLOG_EXPAND_PREVIEW_IMAGES_KEY = 'x1080x-ex:hdblog-expand-preview-images';
const AGAGHHH_BATCH_OPEN_ENABLED_KEY = 'x1080x-ex:agaghhh-batch-open-enabled';
const AGAGHHH_DOWNLOAD_ENABLED_KEY = 'x1080x-ex:agaghhh-download-enabled';
const HDBLOG_BATCH_OPEN_ENABLED_KEY = 'x1080x-ex:hdblog-batch-open-enabled';
const AGAGHHH_BATCH_OPEN_INTERVAL_MIN_KEY = 'x1080x-ex:agaghhh-batch-open-interval-min-ms';
const AGAGHHH_BATCH_OPEN_INTERVAL_MAX_KEY = 'x1080x-ex:agaghhh-batch-open-interval-max-ms';
const AGAGHHH_BATCH_OPEN_HISTORY_ENABLED_KEY = 'x1080x-ex:agaghhh-batch-open-history-enabled';
const AGAGHHH_BATCH_OPEN_HISTORY_LIMIT_KEY = 'x1080x-ex:agaghhh-batch-open-history-limit';
const AGAGHHH_BATCH_OPEN_HISTORY_KEY = 'x1080x-ex:agaghhh-batch-open-history';
// Separate new /resources IDs from legacy Discuz TIDs so the existing
// pre-redesign history can never be truncated by new visits.
const MODERN_RESOURCE_HISTORY_KEY = 'x1080x-ex:1080xin-resource-history';
const AGAGHHH_HISTORY_ALIASES_KEY = 'x1080x-ex:agaghhh-history-title-aliases';
const AGAGHHH_LEGACY_HISTORY_MIGRATION_KEY = 'x1080x-ex:agaghhh-legacy-history-migration-v1';
const AGAGHHH_HISTORY_RECOVERY_BACKUP_KEY = 'x1080x-ex:agaghhh-history-recovery-backup-v1';
// Older open tabs know only the migration cache; they cannot overwrite this
// separately persisted recovery source after a user imports browser titles.
const AGAGHHH_HISTORY_RECOVERED_KEY = 'x1080x-ex:agaghhh-history-recovered-titles-v1';
const LEGACY_HISTORY_AUTO_MIGRATION_LIMIT = 100;
const LEGACY_HISTORY_MANUAL_MIGRATION_LIMIT = 5000;
let legacyHistoryMigrationInProgress = false;
let legacyHistoryMigrationStartedThisPage = false;
const AGAGHHH_BATCH_OPEN_HISTORY_COLOR_KEY = 'x1080x-ex:agaghhh-batch-open-history-color';
const AGAGHHH_BATCH_OPEN_UNOPENED_ONLY_KEY = 'x1080x-ex:agaghhh-batch-open-unopened-only';
const AGAGHHH_BATCH_PROGRESS_LOCATOR_ENABLED_KEY = 'x1080x-ex:agaghhh-batch-progress-locator-enabled';
const AGAGHHH_BATCH_PROGRESS_MAP_KEY = 'x1080x-ex:agaghhh-batch-progress-map';
const HDBLOG_BATCH_OPEN_HISTORY_ENABLED_KEY = 'x1080x-ex:hdblog-batch-open-history-enabled';
const HDBLOG_BATCH_OPEN_HISTORY_LIMIT_KEY = 'x1080x-ex:hdblog-batch-open-history-limit';
const HDBLOG_BATCH_OPEN_HISTORY_KEY = 'x1080x-ex:hdblog-batch-open-history';
const HDBLOG_BATCH_OPEN_HISTORY_COLOR_KEY = 'x1080x-ex:hdblog-batch-open-history-color';
const HDBLOG_BATCH_OPEN_UNOPENED_ONLY_KEY = 'x1080x-ex:hdblog-batch-open-unopened-only';
const HDBLOG_BATCH_PROGRESS_LOCATOR_ENABLED_KEY = 'x1080x-ex:hdblog-batch-progress-locator-enabled';
const HDBLOG_BATCH_PROGRESS_MAP_KEY = 'x1080x-ex:hdblog-batch-progress-map';
const DEFAULT_BATCH_OPEN_HISTORY_LIMIT = 5000;
const DEFAULT_BATCH_OPEN_HISTORY_COLOR = '#bd10e0';
const BATCH_OPEN_HISTORY_ATTR = 'data-x1080x-batch-opened';
const BATCH_OPEN_HISTORY_STYLE_ID = 'x1080x-ex-batch-open-history-style';
const HDBLOG_BATCH_OPEN_INTERVAL_MIN_KEY = 'x1080x-ex:hdblog-batch-open-interval-min-ms';
const HDBLOG_BATCH_OPEN_INTERVAL_MAX_KEY = 'x1080x-ex:hdblog-batch-open-interval-max-ms';
const DEFAULT_DOMAINS = '1080xin.com\nagaghhh.cc\njavclub.me\nhdblog.me\nfc2cmadb.com';
const BUTTON_ID = 'x1080x-ex-download';
const BATCH_BUTTON_ID = 'x1080x-ex-open-page';
const BATCH_SPLIT_ID = 'x1080x-ex-batch-split';
const BATCH_MODE_TRIGGER_ID = 'x1080x-ex-batch-mode-trigger';
const BATCH_MODE_MENU_ID = 'x1080x-ex-batch-mode-menu';
const BATCH_COMPACT_STYLE_ID = 'x1080x-ex-batch-compact-controls';
const batchMenuDismissInstalled = new WeakSet();
const BATCH_PROGRESS_BUTTON_ID = 'x1080x-ex-batch-progress-locator';
const BATCH_TOOLBAR_ID = 'x1080x-ex-open-page-toolbar';
const REQUEST_TIMEOUT = 60000;
const PIXHOST_PLACEHOLDER_MAX_BYTES = 32 * 1024;
const PREVIEW_IMAGE_URL_ATTR = 'data-x1080x-hdblog-preview-url';
const PREVIEW_REFERER_ATTR = 'data-x1080x-preview-referer';
const DEFAULT_OPEN_TIMING = Object.freeze({
  initialMin: 300,
  initialMax: 800,
  delayMin: 1800,
  delayMax: 3500,
  pauseEvery: 8,
  pauseMin: 6000,
  pauseMax: 10000,
});
const HDBLOG_OPEN_TIMING = Object.freeze({
  initialMin: 150,
  initialMax: 400,
  delayMin: 800,
  delayMax: 1600,
  pauseEvery: 10,
  pauseMin: 3000,
  pauseMax: 5000,
});
let batchOpenState = null;
let batchProgressScanState = null;
let modernBoardResumeStarted = false;

function getConfiguredDomains() {
  const stored = typeof GM_getValue === 'function' ? GM_getValue(STORAGE_KEY, null) : null;
  const domains = stored === null || stored === undefined
    ? parseDomainList(DEFAULT_DOMAINS)
    : parseDomainList(stored);
  const isLegacyDefault = (domains.length === 1 && domains[0] === LEGACY_AGAGHHH_DOMAIN)
    || (domains.length === 2 && domains.includes(LEGACY_AGAGHHH_DOMAIN) && domains.includes('hdblog.me'));
  return [...new Set([
    ...(isLegacyDefault ? parseDomainList(DEFAULT_DOMAINS) : domains),
    ...getAgaghhhDomains(),
    'javclub.me', // Always enable the new site even with legacy custom domain settings.
    'hdblog.me', // Keep the historical host and saved post IDs compatible.
  ])];
}

function saveDomains(domains) {
  GM_setValue(STORAGE_KEY, domains.join('\n'));
}

function registerSettingsMenu() {
  if (window.top !== window.self) return;
  registerSettingsTool('primary-domain', '🌐 设置 x1080x 主站域名', () => {
    const input = window.prompt(
      '请输入 x1080x 站点当前使用的域名（如 1080xin.com）。跨站搜索及浏览进度链接将使用该地址，旧域名仍可识别：',
      getAgaghhhPrimaryDomain()
    );
    if (input === null) return;
    const domain = parseAgaghhhPrimaryDomain(input);
    if (!domain) {
      window.alert('请输入有效的站点域名，例如 1080xin.com');
      return;
    }
    saveAgaghhhPrimaryDomain(domain);
    window.alert(`x1080x 站点域名已保存：${domain}\n刷新页面后生效。原有浏览记录将继续保留。`);
  });
  registerSettingsTool('match-domains', '⚙️ 设置匹配域名', () => {
    const current = getConfiguredDomains().join('\n');
    const input = window.prompt(
      '请输入允许脚本运行的域名，可用逗号、空格或换行分隔。也可以粘贴完整网址：',
      current
    );
    if (input === null) return;
    const domains = parseDomainList(input);
    if (!domains.length) {
      window.alert('至少需要保留一个有效域名。');
      return;
    }
    saveDomains(domains);
    window.alert(`已保存：\n${domains.join('\n')}\n\n刷新页面后生效。`);
  });

  registerSettingsTool('add-current-domain', '➕ 添加当前域名', () => {
    const domains = getConfiguredDomains();
    if (!isAllowedHost(location.hostname, domains)) {
      domains.push(location.hostname.toLowerCase());
      saveDomains(domains);
    }
    window.alert(`已添加 ${location.hostname}，刷新页面后生效。`);
  });

  registerSettingsTool('reset-domains', '↩️ 重置默认域名', () => {
    saveDomains(parseDomainList(DEFAULT_DOMAINS));
    saveAgaghhhPrimaryDomain(DEFAULT_AGAGHHH_PRIMARY_DOMAIN);
    window.alert(`已恢复默认域名：${DEFAULT_DOMAINS}`);
  });
  registerSettingsTool('migrate-history', '↪️ 迁移旧版 x1080x 浏览记录到新版', () => {
    const legacy = typeof GM_getValue === 'function'
      ? GM_getValue(AGAGHHH_BATCH_OPEN_HISTORY_KEY, [])
      : [];
    const total = compatibleHistoryKeys(legacy).filter(value => value.startsWith('tid:')).length;
    if (!total) {
      const aliases = compatibleHistoryKeys(legacy).filter(isUsableHistoryAlias);
      if (aliases.length) {
        saveHistoryAliases(aliases);
        if (isBatchOpenPage()) applyBatchOpenHistory(document);
        window.alert(`已载入 ${aliases.length} 项旧版标题/资源信息，无需通过数字 TID 查询。`);
      } else window.alert('没有在当前这份脚本中找到旧版记录。请在原来的油猴脚本中检查或导出存储数据。');
      return;
    }
    if (!window.confirm(`发现约 ${total} 条旧版记录。脚本将逐条读取旧帖标题，按番号/标题匹配新版资源；这可能需要几分钟，不会删除旧记录。是否开始完整迁移？`)) return;
    void migrateLegacyHistory({ limit: LEGACY_HISTORY_MANUAL_MIGRATION_LIMIT, force: true })
      .then((result) => {
        if (isBatchOpenPage()) applyBatchOpenHistory(document);
        window.alert(`旧版历史检查结束。\n本次检查：${result.checked} 条\n新增匹配：${result.matched} 条\n剩余未解析：${result.unresolved} 条\n旧记录未删除。${result.unresolved ? '\n未解析记录只有旧 TID，需要可访问的旧帖或站点新旧 ID 映射才能恢复。' : ''}`);
      })
      .catch((error) => window.alert(`迁移失败：${error?.message || error}`));
  });
  registerSettingsTool('inspect-history', '🧾 检查旧版浏览记录', () => {
    const legacy = compatibleHistoryKeys(typeof GM_getValue === 'function' ? GM_getValue(AGAGHHH_BATCH_OPEN_HISTORY_KEY, []) : []);
    const modern = compatibleHistoryKeys(typeof GM_getValue === 'function' ? GM_getValue(MODERN_RESOURCE_HISTORY_KEY, []) : []);
    const aliases = typeof GM_getValue === 'function' ? GM_getValue(AGAGHHH_HISTORY_ALIASES_KEY, []) : [];
    const state = typeof GM_getValue === 'function' ? GM_getValue(AGAGHHH_LEGACY_HISTORY_MIGRATION_KEY, {}) : {};
    const recovered = typeof GM_getValue === 'function' ? GM_getValue(AGAGHHH_HISTORY_RECOVERED_KEY, {}) : {};
    const tids = legacy.filter(value => value.startsWith('tid:'));
    const matched = tids.filter(value => resolvedLegacyHistoryAliases({ resolved: {
      cached: state?.resolved?.[value.slice(4)], recovered: recovered?.resolved?.[value.slice(4)],
    } }).length > 0).length;
    window.alert(`旧版数字 TID：${tids.length} 条\n已取得对应信息：${matched} 条\n仍缺对应信息：${tids.length - matched} 条\n旧记录中的标题/资源信息：${legacy.filter(isUsableHistoryAlias).length} 项\n共享标题/番号索引：${Array.isArray(aliases) ? aliases.length : 0} 项\n新版资源记录：${modern.filter(value => value.startsWith('resource:')).length} 条\n\n旧 TID 数量大于 0 表示数据已读到；仍缺对应信息的记录无法仅凭编号判断新版帖子是否浏览过。若旧 TID 为 0，请在原来那份油猴脚本中检查或导出存储数据。`);
  });
  registerSettingsTool('import-history', '📥 导入旧论坛历史恢复文件', () => {
    showHistoryImportDialog(document, async file => {
      const payload = JSON.parse((await file.text()).replace(/^\uFEFF/, ''));
      const legacy = GM_getValue(AGAGHHH_BATCH_OPEN_HISTORY_KEY, []);
      const state = GM_getValue(AGAGHHH_LEGACY_HISTORY_MIGRATION_KEY, {});
      const recovered = GM_getValue(AGAGHHH_HISTORY_RECOVERED_KEY, {});
      const plan = planHistoryRecovery(payload, legacy, state, recovered);
      if (!plan.matched) {
        return '恢复文件中没有匹配当前旧 TID 的有效帖子标题，原记录未修改。';
      }
      GM_setValue(AGAGHHH_HISTORY_RECOVERY_BACKUP_KEY, {
        migration: state, recovered, aliases: GM_getValue(AGAGHHH_HISTORY_ALIASES_KEY, []), recoveredAt: Date.now(),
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
      return `已匹配 ${plan.matched} 条旧 TID，本次补充 ${plan.changed} 条对应信息。\n忽略不匹配记录：${plan.ignored} 条。\n原始旧 TID 已保留，导入前的映射和索引已另行备份。`;
    });
  });
}

function currentHost() {
  return String(location.hostname || '').toLowerCase().replace(/\.$/, '');
}

function isBatchOpenEnabledForCurrentHost() {
  if (typeof GM_getValue !== 'function') return true;
  const host = currentHost();
  if (isAgaghhhHost(host)) {
    return GM_getValue(AGAGHHH_BATCH_OPEN_ENABLED_KEY, true) !== false;
  }
  if (['javclub.me', 'hdblog.me'].some((domain) => host === domain || host.endsWith(`.${domain}`))) {
    return GM_getValue(HDBLOG_BATCH_OPEN_ENABLED_KEY, true) !== false;
  }
  return true;
}

function batchOpenHistoryConfig() {
  const host = currentHost();
  if (isAgaghhhHost(host)) {
    const modern = host !== LEGACY_AGAGHHH_DOMAIN
      && !/^\/(?:forum|search)\.php$/i.test(location.pathname);
    return {
      enabledKey: AGAGHHH_BATCH_OPEN_HISTORY_ENABLED_KEY,
      limitKey: AGAGHHH_BATCH_OPEN_HISTORY_LIMIT_KEY,
      historyKey: modern ? MODERN_RESOURCE_HISTORY_KEY : AGAGHHH_BATCH_OPEN_HISTORY_KEY,
      modern,
      colorKey: AGAGHHH_BATCH_OPEN_HISTORY_COLOR_KEY,
      unopenedOnlyKey: AGAGHHH_BATCH_OPEN_UNOPENED_ONLY_KEY,
      progressLocatorEnabledKey: AGAGHHH_BATCH_PROGRESS_LOCATOR_ENABLED_KEY,
      progressMapKey: AGAGHHH_BATCH_PROGRESS_MAP_KEY,
      kind: 'agaghhh',
    };
  }
  if (['javclub.me', 'hdblog.me'].some((domain) => host === domain || host.endsWith(`.${domain}`))) {
    return {
      enabledKey: HDBLOG_BATCH_OPEN_HISTORY_ENABLED_KEY,
      limitKey: HDBLOG_BATCH_OPEN_HISTORY_LIMIT_KEY,
      historyKey: HDBLOG_BATCH_OPEN_HISTORY_KEY,
      colorKey: HDBLOG_BATCH_OPEN_HISTORY_COLOR_KEY,
      unopenedOnlyKey: HDBLOG_BATCH_OPEN_UNOPENED_ONLY_KEY,
      progressLocatorEnabledKey: HDBLOG_BATCH_PROGRESS_LOCATOR_ENABLED_KEY,
      progressMapKey: HDBLOG_BATCH_PROGRESS_MAP_KEY,
      kind: 'hdblog',
    };
  }
  return null;
}

function isBatchOpenHistoryEnabled() {
  const config = batchOpenHistoryConfig();
  if (!config || typeof GM_getValue !== 'function') return false;
  return GM_getValue(config.enabledKey, false) === true;
}

function isBatchOpenUnopenedOnlyEnabled() {
  const config = batchOpenHistoryConfig();
  if (!config || typeof GM_getValue !== 'function' || !isBatchOpenHistoryEnabled()) return false;
  return GM_getValue(config.unopenedOnlyKey, false) === true;
}

function isBatchProgressLocatorEnabled() {
  const config = batchOpenHistoryConfig();
  if (!config || typeof GM_getValue !== 'function' || !isBatchOpenHistoryEnabled()) return false;
  return GM_getValue(config.progressLocatorEnabledKey, true) !== false;
}

function batchOpenHistoryLimit() {
  const config = batchOpenHistoryConfig();
  if (!config || typeof GM_getValue !== 'function') return DEFAULT_BATCH_OPEN_HISTORY_LIMIT;
  const numeric = Number(GM_getValue(config.limitKey, DEFAULT_BATCH_OPEN_HISTORY_LIMIT));
  return Number.isInteger(numeric) && numeric >= 1 && numeric <= 50000
    ? numeric
    : DEFAULT_BATCH_OPEN_HISTORY_LIMIT;
}

function batchOpenHistoryColor() {
  const config = batchOpenHistoryConfig();
  if (!config || typeof GM_getValue !== 'function') return DEFAULT_BATCH_OPEN_HISTORY_COLOR;
  const value = String(GM_getValue(config.colorKey, DEFAULT_BATCH_OPEN_HISTORY_COLOR) || '').trim();
  return /^#[0-9a-f]{6}$/i.test(value)
    ? value.toLowerCase()
    : DEFAULT_BATCH_OPEN_HISTORY_COLOR;
}

function batchOpenHistoryId(value) {
  const config = batchOpenHistoryConfig();
  if (!config) return '';
  try {
    const url = new URL(value, location.href);
    if (config.kind === 'agaghhh') {
      const resourceId = url.pathname.match(/^\/resources\/([a-z0-9]+)\/?$/i)?.[1];
      if (resourceId) return `resource:${resourceId}`;
      const queryTid = url.searchParams.get('mod') === 'viewthread'
        ? url.searchParams.get('tid')
        : '';
      if (queryTid && /^\d+$/.test(queryTid)) return `tid:${queryTid}`;
      const pathMatch = url.pathname.match(/(?:thread|viewthread)[-_](\d+)/i);
      return pathMatch ? `tid:${pathMatch[1]}` : '';
    }
    const postId = wordpressPostIdFromUrl(url.href);
    if (postId) return `post:${postId}`;
    return `url:${url.pathname}${url.search}`;
  } catch {
    return '';
  }
}

// Each JavClub article gets a separate marker as well as the original bounded
// history array. Concurrent background tabs cannot overwrite each other's
// marker even when their read/modify/write cycles race.
const JAVCLUB_VISIT_LEDGER_PREFIX = 'x1080x-ex:hdblog-visited-id-v2:';
const JAVCLUB_VISIT_LEDGER_REVISION = 'x1080x-ex:hdblog-visited-id-v2-revision';

function javclubVisitMarkerKey(id) {
  return /^post:\d+$/.test(id) ? JAVCLUB_VISIT_LEDGER_PREFIX + id : '';
}

function listJavclubVisitMarkers() {
  if (typeof GM_listValues !== 'function') return [];
  try {
    return GM_listValues()
      .filter((key) => key.startsWith(JAVCLUB_VISIT_LEDGER_PREFIX))
      .map((key) => key.slice(JAVCLUB_VISIT_LEDGER_PREFIX.length))
      .filter((id) => /^post:\d+$/.test(id));
  } catch {
    return [];
  }
}

function rememberJavclubVisitMarker(id) {
  const key = javclubVisitMarkerKey(id);
  if (!key || typeof GM_setValue !== 'function') return;
  // Writing this independent key first protects against later lost-array writes.
  GM_setValue(key, Date.now());
  GM_setValue(JAVCLUB_VISIT_LEDGER_REVISION, `${id}:${Date.now()}:${Math.random()}`);
  // Independent records are not pruned with the bounded recent-history cache.
  // Otherwise previously opened articles become unmarked over time.
}

function forgetJavclubVisitMarker(id) {
  const key = javclubVisitMarkerKey(id);
  if (key && typeof GM_deleteValue === 'function') {
    GM_deleteValue(key);
    GM_setValue(JAVCLUB_VISIT_LEDGER_REVISION, `removed:${id}:${Date.now()}`);
  }
}

function listDurableVisitMarkers() {
  if (typeof GM_listValues !== 'function') return [];
  try { return listedDurableVisitIds(GM_listValues()); } catch { return []; }
}

function rememberDurableVisitMarker(id) {
  const key = durableVisitMarkerKey(id);
  if (!key || typeof GM_setValue !== 'function') return false;
  GM_setValue(key, Date.now());
  GM_setValue(HISTORY_LEDGER_REVISION_KEY, `${id}:${Date.now()}:${Math.random()}`);
  return true;
}

function forgetDurableVisitMarker(id) {
  const key = durableVisitMarkerKey(id);
  if (!key || typeof GM_deleteValue !== 'function') return;
  GM_deleteValue(key);
  GM_setValue(HISTORY_LEDGER_REVISION_KEY, `removed:${id}:${Date.now()}`);
}

function batchThreadHistoryKeys(thread) {
  if (!thread) return [];
  const id = batchOpenHistoryId(thread.url);
  if (id.startsWith('tid:')) return [id];
  // Tooltips may hide the actual code in link text; inspect both for aliases.
  const titles = [thread.link?.textContent, thread.link?.getAttribute('title')]
    .filter((value) => typeof value === 'string' && value.trim());
  return [...new Set([id, ...titles.flatMap(historyAliasesForTitle)].filter(Boolean))];
}

function isBatchThreadVisited(thread, history = new Set(readBatchOpenHistory())) {
  return batchThreadHistoryKeys(thread).some((key) => (
    history.has(key)
    || (Boolean(durableVisitMarkerKey(key))
      && typeof GM_getValue === 'function'
      && GM_getValue(durableVisitMarkerKey(key), null) !== null)
    || (batchOpenHistoryConfig()?.kind === 'hdblog'
      && Boolean(javclubVisitMarkerKey(key))
      && typeof GM_getValue === 'function'
      && GM_getValue(javclubVisitMarkerKey(key), null) !== null)
  ));
}

function readBatchOpenHistory() {
  const config = batchOpenHistoryConfig();
  if (!config || typeof GM_getValue !== 'function') return [];
  const rawStored = GM_getValue(config.historyKey, []);
  const stored = config.kind === 'agaghhh' ? compatibleHistoryKeys(rawStored) : readRecentHistoryArray(rawStored);
  // Previous beta releases temporarily saved modern resource IDs in the old key.
  const legacy = config.modern ? compatibleHistoryKeys(GM_getValue(AGAGHHH_BATCH_OPEN_HISTORY_KEY, [])) : [];
  const aliases = config.kind === 'agaghhh'
    ? GM_getValue(AGAGHHH_HISTORY_ALIASES_KEY, [])
    : [];
  // Only TID migrations without a resource ID need title matching. The old
  // shared alias index mixes ordinary visits from unrelated boards.
  const resolvedAliases = config.modern
    ? migratedVisitKeys(
      GM_getValue(AGAGHHH_LEGACY_HISTORY_MIGRATION_KEY, {}),
      GM_getValue(AGAGHHH_HISTORY_RECOVERED_KEY, {})
    )
    : [];
  const independentVisits = listDurableVisitMarkers().filter((id) => (
    config.kind === 'hdblog'
      ? /^(?:post:\d+|url:\/)/.test(id)
      : config.modern ? /^resource:[a-z0-9]+$/i.test(id) : /^tid:\d+$/.test(id)
  ));
  const values = [
    ...stored.filter(value => !config.modern || /^resource:/i.test(value)),
    ...independentVisits,
    ...(config.kind === 'hdblog' ? listJavclubVisitMarkers() : []),
    ...legacy.filter(value => /^resource:/i.test(value)),
    ...(Array.isArray(aliases) ? aliases.filter(value => /^resource:/i.test(value)) : []),
    ...resolvedAliases,
  ];
  return [...new Set(values.filter((value) => (
    typeof value === 'string'
    && (!/^(?:code|title|number):/i.test(value) || isUsableHistoryAlias(value))
    && (config.modern
      ? (/^resource:[a-z0-9]+$/i.test(value) || /^(?:code|title|number):/i.test(value))
      : (/^(?:tid|post):\d+$/.test(value)
        || /^resource:[a-z0-9]+$/i.test(value)
        || /^url:\//.test(value)
        || /^(?:code|title|number):/i.test(value)))
  )))];
}

function saveHistoryAliases(aliases) {
  if (typeof GM_getValue !== 'function' || typeof GM_setValue !== 'function') return 0;
  const existing = GM_getValue(AGAGHHH_HISTORY_ALIASES_KEY, []);
  const merged = [...new Set([
    ...(Array.isArray(existing) ? existing : []),
    ...(Array.isArray(aliases) ? aliases : []),
  ].filter(isUsableHistoryAlias))].slice(-20000);
  GM_setValue(AGAGHHH_HISTORY_ALIASES_KEY, merged);
  return merged.length;
}

async function requestLegacyHistoryAliases(tid) {
  const urls = [...new Set([
    legacyThreadUrl(tid, `https://${getAgaghhhPrimaryDomain()}`),
    legacyThreadUrl(tid),
  ].filter(Boolean))];
  for (const url of urls) {
    const result = await new Promise((resolve) => {
      if (typeof GM_xmlhttpRequest !== 'function') {
        resolve([]);
        return;
      }
      GM_xmlhttpRequest({
        method: 'GET',
        url,
        timeout: 15000,
        onload: (response) => {
          const aliases = response.status >= 200 && response.status < 400
            ? extractLegacyHistoryAliases(
              response.responseText || '',
              document.defaultView?.DOMParser || globalThis.DOMParser
            )
            : [];
          const finalUrl = response.finalUrl || response.responseURL || '';
          try {
            const resourceId = new URL(finalUrl, url).pathname.match(/^\/resources\/([a-z0-9]+)\/?$/i)?.[1];
            if (resourceId && response.status >= 200 && response.status < 400
              && isAgaghhhHost(new URL(finalUrl, url).hostname)) aliases.unshift(`resource:${resourceId}`);
          } catch {
            // The title aliases remain useful even if the final URL is unavailable.
          }
          resolve([...new Set(aliases)]);
        },
        onerror: () => resolve([]),
        ontimeout: () => resolve([]),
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
  if (typeof GM_getValue !== 'function' || typeof GM_setValue !== 'function'
    || typeof GM_xmlhttpRequest !== 'function') {
    return { checked: 0, matched: 0, unresolved: 0, unsupported: true };
  }

  const legacy = GM_getValue(AGAGHHH_BATCH_OPEN_HISTORY_KEY, []);
  const legacyKeys = compatibleHistoryKeys(legacy);
  saveHistoryAliases(legacyKeys.filter(isUsableHistoryAlias));
  const tids = [...new Set([
    ...legacyKeys.map(legacyTidFromHistoryValue),
    ...listDurableVisitMarkers().filter((id) => /^tid:\d+$/.test(id)).map((id) => id.slice(4)),
  ].filter(Boolean))];
  const state = GM_getValue(AGAGHHH_LEGACY_HISTORY_MIGRATION_KEY, {});
  const attemptedAt = state?.resolverVersion === 2 && state?.attemptedAt && typeof state.attemptedAt === 'object'
    ? { ...state.attemptedAt } : {};
  const resolved = state?.resolved && typeof state.resolved === 'object'
    ? { ...state.resolved } : {};
  const recovered = GM_getValue(AGAGHHH_HISTORY_RECOVERED_KEY, {});
  if (recovered?.resolved && typeof recovered.resolved === 'object') {
    for (const [tid, values] of Object.entries(recovered.resolved)) {
      if (!Array.isArray(values)) continue;
      resolved[tid] = [...new Set([...(Array.isArray(resolved[tid]) ? resolved[tid] : []), ...values.filter(isUsableHistoryAlias)])];
    }
  }
  for (const [tid, aliases] of Object.entries(resolved)) {
    const valid = Array.isArray(aliases) ? aliases.filter(isUsableHistoryAlias) : [];
    if (valid.length) resolved[tid] = valid;
    else delete resolved[tid];
  }
  const now = Date.now();
  saveHistoryAliases(resolvedLegacyHistoryAliases(state));
  const pending = tids.slice().reverse().filter((tid) => (
    !Array.isArray(resolved[tid])
    && (force || !attemptedAt[tid] || now - Number(attemptedAt[tid]) > 7 * 24 * 60 * 60 * 1000)
  )).slice(0, Math.max(0, Number(limit) || 0));

  if (!pending.length) {
    return {
      checked: 0,
      matched: 0,
      unresolved: tids.filter((tid) => !Array.isArray(resolved[tid])).length,
    };
  }

  legacyHistoryMigrationInProgress = true;
  let matched = 0;
  try {
    for (let offset = 0; offset < pending.length; offset += 4) {
      const batch = pending.slice(offset, offset + 4);
      const results = await Promise.all(batch.map(async (tid) => ({
        tid,
        aliases: await requestLegacyHistoryAliases(tid),
      })));
      // A user can import recovered titles while these requests are pending.
      // Merge the latest storage instead of overwriting the imported mappings.
      const latestState = GM_getValue(AGAGHHH_LEGACY_HISTORY_MIGRATION_KEY, {});
      if (latestState?.resolved && typeof latestState.resolved === 'object') {
        for (const [tid, values] of Object.entries(latestState.resolved)) {
          if (!Array.isArray(values)) continue;
          const valid = values.filter(isUsableHistoryAlias);
          if (valid.length) resolved[tid] = [...new Set([...(resolved[tid] || []), ...valid])];
        }
      }
      if (latestState?.attemptedAt && typeof latestState.attemptedAt === 'object') Object.assign(attemptedAt, latestState.attemptedAt);
      for (const result of results) {
        attemptedAt[result.tid] = Date.now();
        if (result.aliases.length) {
          resolved[result.tid] = [...new Set([...(resolved[result.tid] || []), ...result.aliases])];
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
      unresolved: tids.filter((tid) => !Array.isArray(resolved[tid])).length,
    };
  } finally {
    legacyHistoryMigrationInProgress = false;
  }
}

function batchProgressScopeKey(value = location.href) {
  const config = batchOpenHistoryConfig();
  if (!config) return '';
  try {
    const url = new URL(value, location.href);
    url.hash = '';
    if (config.kind === 'agaghhh' && /^\/boards\/[a-z0-9]+\/?$/i.test(url.pathname)) {
      url.searchParams.delete('page');
      url.searchParams.delete('view');
      url.searchParams.sort();
      return `https://${LEGACY_AGAGHHH_DOMAIN}${url.pathname}${url.search}`;
    }
    if (config.kind === 'agaghhh') {
      const fid = url.searchParams.get('fid')
        || url.pathname.match(/forum[-_](\d+)(?:[-_]\d+)?(?:\.html)?/i)?.[1]
        || '';
      // Original key namespace preserves saved progress across host changes.
      const legacyOrigin = `https://${LEGACY_AGAGHHH_DOMAIN}`;
      if (fid) return `${legacyOrigin}/forum:${fid}`;
      url.searchParams.delete('page');
      url.searchParams.sort();
      return legacyOrigin + url.pathname + url.search;
    }
    url.searchParams.delete('paged');
    url.pathname = url.pathname.replace(/\/page\/\d+\/?$/i, '/');
    // WordPress accepts both /category/name and /category/name/.
    // Normalize both to the SAME scope before comparing against /page/N/.
    if (/^\/(?:category|tag)\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\/?$/i.test(url.pathname)) {
      url.pathname = url.pathname.replace(/\/+$/, '') + '/';
    }
    url.searchParams.sort();
    return url.href;
  } catch {
    return '';
  }
}

function readBatchProgressMap() {
  const config = batchOpenHistoryConfig();
  if (!config || typeof GM_getValue !== 'function') return {};
  const stored = GM_getValue(config.progressMapKey, {});
  return stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
}

function batchProgressTarget() {
  const scope = batchProgressScopeKey();
  if (!scope) return '';
  const saved = rememberedBatchProgressUrl(readBatchProgressMap(), scope, location.href, batchProgressScopeKey);
  return batchOpenHistoryConfig()?.kind === 'agaghhh'
    ? toAgaghhhPrimaryUrl(saved)
    : saved;
}

function startAutomaticLegacyHistoryMigration() {
  if (legacyHistoryMigrationStartedThisPage
    || !isAgaghhhHost(location)
    || currentHost() === LEGACY_AGAGHHH_DOMAIN
    || !/^\/boards\/[a-z0-9]+\/?$/i.test(location.pathname)
    || !isBatchOpenHistoryEnabled()) return;
  legacyHistoryMigrationStartedThisPage = true;
  void migrateLegacyHistory({ limit: LEGACY_HISTORY_AUTO_MIGRATION_LIMIT })
    .then((result) => {
      if (result.matched > 0 && isBatchOpenPage()) {
        applyBatchOpenHistory(document);
        const button = document.getElementById(BATCH_BUTTON_ID);
        if (button && !batchOpenState) setBatchButtonIdle(button, collectBatchOpenThreads(document).length);
        refreshBatchProgressLocatorButton();
      }
    })
    .catch((error) => console.warn('[x1080x-ex] legacy history migration failed', error));
}

function nextBatchListPageUrl(document) {
  return nextListPageUrl(document, document?.baseURI);
}

function rememberBatchProgressTarget(url) {
  const config = batchOpenHistoryConfig();
  const scope = batchProgressScopeKey();
  if (!config || !scope || !url || !isBatchProgressLocatorEnabled() || typeof GM_setValue !== 'function') return false;
  const map = readBatchProgressMap();
  map[scope] = { url, updatedAt: Date.now() };
  const entries = Object.entries(map)
    .sort((left, right) => Number(right[1]?.updatedAt || 0) - Number(left[1]?.updatedAt || 0))
    .slice(0, 100);
  GM_setValue(config.progressMapKey, Object.fromEntries(entries));
  refreshBatchProgressLocatorButton();
  return true;
}

function rememberBatchProgressForCurrentPage(document, completed) {
  const target = completed ? (nextBatchListPageUrl(document) || location.href) : location.href;
  return rememberBatchProgressTarget(target);
}

function inferBatchProgressFromCurrentPage(document) {
  if (!document || !isBatchProgressLocatorEnabled() || batchProgressTarget()) return false;
  const threads = collectForumThreadLinks(document);
  if (!threads.length) return false;
  const history = new Set(readBatchOpenHistory());
  const opened = threads.filter((thread) => isBatchThreadVisited(thread, history)).length;
  if (!opened) return false;
  return rememberBatchProgressTarget(
    opened === threads.length ? (nextBatchListPageUrl(document) || location.href) : location.href
  );
}

function collectBatchOpenThreads(document, unopenedOnly = isBatchOpenUnopenedOnlyEnabled()) {
  const threads = collectForumThreadLinks(document);
  if (!unopenedOnly) return threads;
  const history = new Set(readBatchOpenHistory());
  return threads.filter((thread) => !isBatchThreadVisited(thread, history));
}

function rememberBatchOpenedThread(url, titleText = '') {
  const config = batchOpenHistoryConfig();
  if (!config || !isBatchOpenHistoryEnabled() || typeof GM_setValue !== 'function') return false;
  const id = batchOpenHistoryId(url);
  if (!id) return false;
  // Persist independently before the non-atomic read/modify/write array.
  rememberDurableVisitMarker(id);
  if (config.kind === 'hdblog') rememberJavclubVisitMarker(id);
  const rawStored = GM_getValue(config.historyKey, []);
  const stored = config.kind === 'agaghhh' ? compatibleHistoryKeys(rawStored) : readRecentHistoryArray(rawStored);
  const history = (Array.isArray(stored) ? stored : []).filter((item) => item !== id);
  history.push(id);
  const limit = batchOpenHistoryLimit();
  // Promote every evicted ID to independent storage before the cache trims it.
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
    // The resource/TID ID is still worth saving without a title alias.
  }
  if (config.kind === 'agaghhh') saveHistoryAliases(historyAliasesForTitle(title));
  return true;
}

function applyBatchOpenHistory(document) {
  const config = batchOpenHistoryConfig();
  if (!document || !config) return 0;

  let style = document.getElementById(BATCH_OPEN_HISTORY_STYLE_ID);
  if (!style) {
    style = document.createElement('style');
    style.id = BATCH_OPEN_HISTORY_STYLE_ID;
    (document.head || document.documentElement).append(style);
  }
  const css = `a:visited, a[${BATCH_OPEN_HISTORY_ATTR}="1"] { color: ${batchOpenHistoryColor()} !important; }
.thread-list .resource-title:visited, .thread-list .resource-title[${BATCH_OPEN_HISTORY_ATTR}="1"],
.thread-list .resource-title:visited *, .thread-list .resource-title[${BATCH_OPEN_HISTORY_ATTR}="1"] * { color: ${batchOpenHistoryColor()} !important; }
main#genesis-content article.entry .entry-title a:visited,
main#genesis-content article.entry .entry-title a[${BATCH_OPEN_HISTORY_ATTR}="1"],
main#genesis-content article.entry .entry-title a:visited *,
main#genesis-content article.entry .entry-title a[${BATCH_OPEN_HISTORY_ATTR}="1"] * { color: ${batchOpenHistoryColor()} !important; }`;
    if (style.textContent !== css) style.textContent = css;

  document.querySelectorAll(`a[${BATCH_OPEN_HISTORY_ATTR}="1"]`)
    .forEach((link) => link.removeAttribute(BATCH_OPEN_HISTORY_ATTR));

  if (!isBatchOpenHistoryEnabled()) return 0;

  const history = new Set(readBatchOpenHistory());
  let marked = 0;
  collectForumThreadLinks(document).forEach((thread) => {
    if (!isBatchThreadVisited(thread, history)) return;
    thread.link.setAttribute(BATCH_OPEN_HISTORY_ATTR, '1');
    marked += 1;
  });
  return marked;
}

// Refresh all supported list pages after other tabs record a visit.
function installBatchHistoryRefresh(document) {
  if (document.documentElement?.dataset.x1080xBatchHistoryRefresh) return;
  const config = batchOpenHistoryConfig();
  if (!config || !isBatchOpenPage()) return;
  document.documentElement.dataset.x1080xBatchHistoryRefresh = '1';
  let pending = null;
  const refresh = () => {
    if (pending !== null) return;
    pending = window.setTimeout(() => {
      pending = null;
      if (!document.documentElement?.isConnected) return;
      applyBatchOpenHistory(document);
      if (!batchOpenState) {
        const button = document.getElementById(BATCH_BUTTON_ID);
        if (button) setBatchButtonIdle(button, collectBatchOpenThreads(document).length);
      }
    }, 80);
  };
  window.addEventListener('focus', refresh);
  window.addEventListener('pageshow', refresh);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh();
  });
  if (typeof GM_addValueChangeListener === 'function') {
    const watchedKeys = [config.historyKey, HISTORY_LEDGER_REVISION_KEY];
    if (config.kind === 'hdblog') watchedKeys.push(JAVCLUB_VISIT_LEDGER_REVISION);
    if (config.modern) watchedKeys.push(
      AGAGHHH_BATCH_OPEN_HISTORY_KEY, AGAGHHH_HISTORY_ALIASES_KEY,
      AGAGHHH_LEGACY_HISTORY_MIGRATION_KEY, AGAGHHH_HISTORY_RECOVERED_KEY
    );
    for (const key of watchedKeys) GM_addValueChangeListener(key, refresh);
  }
}

function isThreadPage() {
  const url = new URL(location.href);
  return /^\/resources\/[a-z0-9]+\/?$/i.test(url.pathname)
    || (url.searchParams.get('mod') === 'viewthread' && url.searchParams.has('tid'))
    || /(?:thread|viewthread)[-_]\d+/i.test(url.pathname);
}

function isForumDisplayPage() {
  const url = new URL(location.href);
  return url.searchParams.get('mod') === 'forumdisplay'
    || /forum[-_]\d+/i.test(url.pathname)
    || /^\/boards\/[a-z0-9]+\/?$/i.test(url.pathname);
}

function isBatchOpenPage() {
  return isForumDisplayPage()
    || Boolean(document.querySelector('main#genesis-content article.entry .entry-title a[href]'));
}

function normalizedLabel(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function isFollowing(reference, element) {
  return Boolean(reference.compareDocumentPosition(element) & 4);
}

function isHdblogPreviewBoundary(element) {
  if (!element || element.querySelector('img')) return false;
  const text = normalizedLabel(element.textContent);
  return /^(?:downloads?(?: links?)?|links?|magnets?(?: links?)?|torrents?(?: links?)?|password|info(?:rmation)?|下载(?:链接)?|下載(?:連結)?|磁力(?:链接|連結)?|种子|種子|解压密码|解壓密碼)\s*[:：]?$/i.test(text);
}

function largestSrcsetUrl(document, value) {
  const candidates = String(value ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part, order) => {
      const [url, descriptor = ''] = part.split(/\s+/, 2);
      const match = descriptor.match(/^(\d+(?:\.\d+)?)(w|x)$/i);
      let score = order;
      if (match) {
        const amount = Number(match[1]);
        score = match[2].toLowerCase() === 'w' ? amount : amount * 100000;
      }
      try {
        return { url: new URL(url, document.baseURI).href, score };
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score);
  return candidates[0]?.url || '';
}

function directImageHref(document, anchor) {
  const href = anchor?.getAttribute('href');
  if (!href) return '';
  try {
    const url = new URL(href, document.baseURI);
    if (!/^https?:$/.test(url.protocol)) return '';
    return /\.(?:jpe?g|png|webp|gif|avif)$/i.test(url.pathname) ? url.href : '';
  } catch {
    return '';
  }
}

function hdblogPreviewImageUrl(document, image, forcedUrl = '') {
  const anchor = image.closest('a[href]');
  const candidates = [
    forcedUrl,
    directImageHref(document, anchor),
    image.getAttribute('data-original'),
    image.getAttribute('data-lazy-src'),
    image.getAttribute('data-src'),
    largestSrcsetUrl(document, image.getAttribute('data-srcset')),
    largestSrcsetUrl(document, image.getAttribute('srcset')),
    image.currentSrc,
    image.getAttribute('src'),
  ];
  for (const candidate of candidates) {
    if (!candidate || /^(?:data:|blob:|javascript:)/i.test(candidate)) continue;
    try {
      const url = new URL(candidate, document.baseURI);
      if (/^https?:$/.test(url.protocol)) return url.href;
    } catch {
      // Ignore malformed lazy-load attributes and keep trying fallbacks.
    }
  }
  return '';
}

function styleHdblogPreviewImage(image, fullUrl) {
  if (!fullUrl) return false;
  image.src = fullUrl;
  [
    'srcset', 'sizes', 'width', 'height',
    'data-original', 'data-lazy-src', 'data-src', 'data-srcset', 'data-lazy-srcset',
  ].forEach((attribute) => image.removeAttribute(attribute));
  image.loading = 'eager';
  image.dataset.x1080xPreviewExpanded = '1';
  image.style.setProperty('display', 'block', 'important');
  image.style.setProperty('width', '100%', 'important');
  image.style.setProperty('max-width', '100%', 'important');
  image.style.setProperty('height', 'auto', 'important');
  image.style.setProperty('max-height', 'none', 'important');
  image.style.setProperty('object-fit', 'contain', 'important');
  image.style.setProperty('margin', '12px auto', 'important');
  makePreviewGestureFriendly(image);
  return true;
}

function expandHdblogPreviewImages() {
  if (!isAllowedHost(location.hostname, ['javclub.me', 'hdblog.me'])) return 0;
  const content = document.querySelector(
    'main#genesis-content article.entry .entry-content, article.entry .entry-content, .entry-content'
  );
  if (!content) return 0;

  const markers = [...content.querySelectorAll('p, strong, b, h1, h2, h3, h4, h5, h6')];
  const marker = markers.find((element) => /^preview\s*[:：]?$/i.test(normalizedLabel(element.textContent)));
  if (!marker) return 0;

  const boundary = markers.find((element) => isFollowing(marker, element) && isHdblogPreviewBoundary(element));
  const related = [...content.querySelectorAll('.yarpp, .yarpp-related, .related-posts, [class*="related-posts"]')]
    .find((element) => isFollowing(marker, element));
  const isInPreviewRange = (element) => (
    isFollowing(marker, element)
    && (!boundary || !isFollowing(boundary, element))
    && (!related || !isFollowing(related, element))
    && !element.closest('.yarpp, .yarpp-related, .yarpp-custom-thumbnails, .related-posts, [class*="related-posts"]')
  );

  let expanded = 0;
  const handledImages = new Set();
  const anchors = [...content.querySelectorAll('a[href]')].filter(isInPreviewRange);
  anchors.forEach((anchor) => {
    const fullUrl = directImageHref(document, anchor);
    if (!fullUrl) return;
    let image = anchor.querySelector('img');
    if (!image) {
      image = document.createElement('img');
      image.alt = normalizedLabel(anchor.textContent) || 'Preview';
      anchor.replaceChildren(image);
    }
    if (styleHdblogPreviewImage(image, fullUrl)) {
      anchor.href = fullUrl;
      anchor.style.setProperty('display', 'block', 'important');
      anchor.style.setProperty('max-width', '100%', 'important');
      handledImages.add(image);
      expanded += 1;
    }
  });

  [...content.querySelectorAll('img')]
    .filter((image) => isInPreviewRange(image) && !handledImages.has(image))
    .forEach((image) => {
      const fullUrl = hdblogPreviewImageUrl(document, image);
      if (!styleHdblogPreviewImage(image, fullUrl)) return;
      const anchor = image.closest('a[href]');
      if (anchor && content.contains(anchor)) {
        const directUrl = directImageHref(document, anchor);
        if (directUrl) anchor.href = directUrl;
        anchor.style.setProperty('display', 'block', 'important');
        anchor.style.setProperty('max-width', '100%', 'important');
      }
      expanded += 1;
    });

  return expanded;
}

function readBatchOpenIntervalMs(key, fallback) {
  if (typeof GM_getValue !== 'function') return fallback;
  const numeric = Number(GM_getValue(key, fallback));
  return Number.isFinite(numeric) && numeric >= 100 && numeric <= 600000
    ? Math.round(numeric)
    : fallback;
}

function batchOpenTiming() {
  const isHdblog = isAllowedHost(location.hostname, ['javclub.me', 'hdblog.me']);
  const timing = isHdblog ? HDBLOG_OPEN_TIMING : DEFAULT_OPEN_TIMING;
  const minKey = isHdblog ? HDBLOG_BATCH_OPEN_INTERVAL_MIN_KEY : AGAGHHH_BATCH_OPEN_INTERVAL_MIN_KEY;
  const maxKey = isHdblog ? HDBLOG_BATCH_OPEN_INTERVAL_MAX_KEY : AGAGHHH_BATCH_OPEN_INTERVAL_MAX_KEY;
  const delayMin = readBatchOpenIntervalMs(minKey, timing.delayMin);
  const delayMax = readBatchOpenIntervalMs(maxKey, timing.delayMax);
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


// Keep the complete state description in an accessible, visually hidden label.
// The icon and numeric counter are rendered separately, so existing button
// semantics and browser-native title tooltips stay intact.
function ensureBatchCompactStyles(document) {
  if (document.getElementById(BATCH_COMPACT_STYLE_ID)) return;
  const style = document.createElement('style');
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
  (document.head || document.documentElement).append(style);
}

function renderCompactBatchControl(button, kind, label, count = '', tooltip = label) {
  const doc = button.ownerDocument;
  ensureBatchCompactStyles(doc);
  if (button.dataset.x1080xCompact !== kind || !button.querySelector('svg[data-x1080x-icon]')) {
    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('data-x1080x-icon', kind);
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.innerHTML = kind === 'batch'
      ? '<rect x="8" y="4" width="12" height="12" rx="2"/><rect x="4" y="8" width="12" height="12" rx="2"/>'
      : '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>';
    const hidden = doc.createElement('span');
    hidden.className = 'x1080x-visually-hidden';
    hidden.setAttribute('data-x1080x-label', '');
    button.replaceChildren(svg, hidden);
    button.dataset.x1080xCompact = kind;
  }
  const hidden = button.querySelector('[data-x1080x-label]');
  if (hidden.textContent !== label) hidden.textContent = label;
  if (button.getAttribute('data-x1080x-count') !== String(count)) {
    button.setAttribute('data-x1080x-count', String(count));
  }
  if (button.title !== tooltip) button.title = tooltip;
  if (button.getAttribute('aria-label') !== tooltip) button.setAttribute('aria-label', tooltip);
}

function updateBatchModeMenu(document) {
  const menu = document.getElementById(BATCH_MODE_MENU_ID);
  if (!menu) return;
  const threads = collectForumThreadLinks(document);
  const history = new Set(readBatchOpenHistory());
  const unreadCount = threads.filter((thread) => !isBatchThreadVisited(thread, history)).length;
  const canSkipRead = isBatchOpenHistoryEnabled();
  const selected = isBatchOpenUnopenedOnlyEnabled();
  for (const entry of menu.querySelectorAll('button[data-batch-mode]')) {
    const unreadOnly = entry.dataset.batchMode === 'unread';
    const disabled = unreadOnly && !canSkipRead;
    entry.disabled = disabled || Boolean(batchOpenState);
    entry.textContent = `${selected === unreadOnly ? '✓ ' : ''}${unreadOnly ? '仅打开未浏览' : '打开本页全部'}（${unreadOnly ? unreadCount : threads.length}）`;
    entry.title = disabled ? '请先在设置中开启「保存批量打开记录」' : '选择此模式并立即开始批量打开';
    entry.setAttribute('aria-checked', String(selected === unreadOnly));
    entry.style.opacity = disabled ? '0.5' : '1';
    entry.style.cursor = disabled ? 'not-allowed' : 'pointer';
  }
}

function closeBatchModeMenu(document) {
  const menu = document.getElementById(BATCH_MODE_MENU_ID);
  const trigger = document.getElementById(BATCH_MODE_TRIGGER_ID);
  if (menu) menu.hidden = true;
  trigger?.setAttribute('aria-expanded', 'false');
}

function setBatchOpenMode(unreadOnly) {
  const config = batchOpenHistoryConfig();
  if (!config || typeof GM_setValue !== 'function') return false;
  if (unreadOnly && !isBatchOpenHistoryEnabled()) return false;
  GM_setValue(config.unopenedOnlyKey, unreadOnly);
  return true;
}

function installBatchModeMenuDismiss(document) {
  if (batchMenuDismissInstalled.has(document)) return;
  batchMenuDismissInstalled.add(document);
  document.addEventListener('click', (event) => {
    const wrapper = document.getElementById(BATCH_SPLIT_ID);
    if (wrapper && !wrapper.contains(event.target)) closeBatchModeMenu(document);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeBatchModeMenu(document);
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
  const label = unopenedOnly
    ? `批量打开未浏览（${count}）`
    : `批量打开本页（${count}）`;
  const tooltip = unopenedOnly
    ? `${label}\n当前模式：仅打开未浏览。按列表顺序后台打开，按脚本浏览记录跳过已访问主题。\n随机间隔、定期停顿；再次点击可停止。旁边的 ▾ 可切换为打开全部。`
    : `${label}\n当前模式：打开本页全部，包括已有浏览记录的主题。\n按列表顺序后台打开，随机间隔、定期停顿；再次点击可停止。旁边的 ▾ 可切换仅未浏览。`;
  renderCompactBatchControl(button, 'batch', label, count, tooltip);
  setBatchControlState(button, 'idle');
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
    window.alert(isBatchOpenUnopenedOnlyEnabled()
      ? '当前页面没有未打开的主题。'
      : '当前页面没有找到可打开的普通主题。');
    return;
  }

  const state = {
    cancelled: false,
    finishDelay: null,
    timeoutId: null,
    sessionId: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    openedUrls: [],
    previousHistory: new Set(readBatchOpenHistory()),
    cfChallenge: null,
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
    label: '↗ 批量打开中',
  });
  setBatchControlState(button, 'running');

  const onCloudflare = (event) => {
    if (!event || event.sessionId !== state.sessionId || state.cfChallenge) return;
    state.cfChallenge = event;
    // Do not retain an unverified challenge page as an already browsed item.
    const historyId = batchOpenHistoryId(event.url);
    if (historyId && !state.previousHistory.has(historyId)) {
      const config = batchOpenHistoryConfig();
      forgetDurableVisitMarker(historyId);
      if (config?.kind === 'hdblog') forgetJavclubVisitMarker(historyId);
      if (config && typeof GM_getValue === 'function' && typeof GM_setValue === 'function') {
        const raw = GM_getValue(config.historyKey, []);
        if (Array.isArray(raw)) {
          GM_setValue(config.historyKey, raw.filter((entry) => entry !== historyId));
          applyBatchOpenHistory(document);
        }
      }
    }
    cancelBatchOpen();
    renderCompactBatchControl(button, 'batch', '检测到 Cloudflare 验证，已停止',
      `${opened}/${threads.length}`,
      `检测到 Cloudflare 人机验证，已停止继续打开。\n已打开 ${opened}/${threads.length} 个主题，请先手动完成验证。`);
    setBatchControlState(button, 'warning');
  };
  const checkCloudflare = () => {
    if (typeof GM_getValue === 'function') {
      onCloudflare(GM_getValue(BATCH_CF_EVENT_KEY, null));
    }
  };
  const listenerId = typeof GM_addValueChangeListener === 'function'
    ? GM_addValueChangeListener(BATCH_CF_EVENT_KEY, (_key, _old, value) => onCloudflare(value))
    : null;

  try {
    await waitForBatchDelay(randomDelay(timing.initialMin, timing.initialMax), state);
    for (const [index, thread] of threads.entries()) {
      checkCloudflare();
      if (state.cancelled) break;

      renderCompactBatchControl(button, 'batch',
        `停止后台打开（${opened}/${threads.length}）`,
        `${opened}/${threads.length}`,
        `正在批量打开：${opened}/${threads.length}。\n当前模式：${isBatchOpenUnopenedOnlyEnabled() ? '仅打开未浏览' : '打开本页全部'}。\n点击主按钮可停止后续主题打开。`);
      try {
        state.openedUrls.push(thread.url);
        if (typeof GM_setValue === 'function') {
          GM_setValue(BATCH_CF_SESSION_KEY, {
            id: state.sessionId,
            host: currentHost(),
            updatedAt: Date.now(),
            urls: state.openedUrls.slice(-30),
          });
        }
        GM_openInTab(thread.url, {
          active: false,
          insert: false,
          setParent: true,
        });
        if (rememberBatchOpenedThread(thread.url, thread.link?.textContent || '')) applyBatchOpenHistory(document);
        opened += 1;
      } catch (error) {
        failures.push(`${index + 1}. ${redactDiagnostic(error?.message || error || '打开失败')}`);
      }

      checkCloudflare();
      if (index === threads.length - 1 || state.cancelled) break;
      const completedCount = index + 1;
      const isLongPause = completedCount % timing.pauseEvery === 0;
      const delay = isLongPause
        ? randomDelay(timing.pauseMin, timing.pauseMax)
        : randomDelay(timing.delayMin, timing.delayMax);
      renderCompactBatchControl(button, 'batch',
        `${isLongPause ? '停顿' : '等待'} ${Math.ceil(delay / 1000)} 秒（${opened}/${threads.length}）`,
        `${opened}/${threads.length}`,
        `批量打开已完成 ${opened}/${threads.length}。\n${isLongPause ? '定期长停顿' : '等待下一主题'}：约 ${Math.ceil(delay / 1000)} 秒。\n点击主按钮可停止。`);
      await waitForBatchDelay(delay, state);
      checkCloudflare();
    }
  } finally {
    if (listenerId !== null && typeof GM_removeValueChangeListener === 'function') {
      GM_removeValueChangeListener(listenerId);
    }
    if (typeof GM_getValue === 'function' && typeof GM_setValue === 'function'
      && GM_getValue(BATCH_CF_SESSION_KEY, null)?.id === state.sessionId) {
      GM_setValue(BATCH_CF_SESSION_KEY, null);
    }
    endBatchOpenGuard();
    const wasCancelled = state.cancelled;
    const completedPage = !wasCancelled && failures.length === 0 && opened === threads.length;
    rememberBatchProgressForCurrentPage(document, completedPage);
    batchOpenState = null;
    if (dropdown) dropdown.disabled = false;
    updateBatchModeMenu(document);
    const finalLabel = state.cfChallenge
      ? `CF 验证，已停止（${opened}/${threads.length}）`
      : wasCancelled
      ? `已停止（已打开 ${opened}/${threads.length}）`
      : failures.length
        ? `完成（打开 ${opened}，失败 ${failures.length}）`
        : `✓ 已按顺序打开 ${opened} 个主题`;
    renderCompactBatchControl(button, 'batch', finalLabel,
      `${opened}/${threads.length}`,
      `${finalLabel}\n${state.cfChallenge ? '请手动完成 Cloudflare 验证。' : failures.length ? '请查看失败提示。' : '可以继续使用批量打开模式菜单。'}`);
    setBatchControlState(button, (failures.length || state.cfChallenge) ? 'warning' : 'idle');
    window.setTimeout(() => {
      if (!batchOpenState) {
        setBatchButtonIdle(button, collectBatchOpenThreads(document).length);
      }
    }, 3000);
  }

  if (state.cfChallenge) {
    window.alert(
      `批量打开已自动停止：检测到 Cloudflare 人机验证。\n\n`
      + `验证页：${state.cfChallenge.url}\n`
      + `已打开 ${opened}/${threads.length} 个主题。\n\n`
      + '请切换到验证标签页，手动完成验证后，再回列表重新点击批量打开。'
    );
  }
  if (failures.length) {
    window.alert(`以下主题打开失败：\n\n${failures.join('\n')}`);
  }
}

function parseResponseHeaders(value) {
  const headers = new Map();
  String(value ?? '').split(/\r?\n/).forEach((line) => {
    const separator = line.indexOf(':');
    if (separator <= 0) return;
    headers.set(line.slice(0, separator).trim().toLowerCase(), line.slice(separator + 1).trim());
  });
  return headers;
}

function redactDiagnostic(value) {
  return String(value ?? '')
    .replace(/(\/api\/downloads\/file\/)[a-z0-9-]+/gi, '$1[已脱敏]')
    .replace(/((?:cookie|authorization|token|auth|sid)=)[^;\s&]+/gi, '$1[已脱敏]')
    .replace(/([?&](?:token|auth|sid|key)=)[^&#\s]+/gi, '$1[已脱敏]');
}

function safeErrorDetails(error) {
  if (!error || typeof error !== 'object') {
    return { error: redactDiagnostic(error || 'unknown_error'), details: '' };
  }
  const details = Object.fromEntries(
    Object.entries(error)
      .filter(([key]) => !/(?:cookie|authorization|requestHeaders)/i.test(key))
      .map(([key, value]) => [
        key,
        typeof value === 'object' ? redactDiagnostic(JSON.stringify(value)) : redactDiagnostic(value),
      ])
  );
  if (error.name && !details.name) details.name = redactDiagnostic(error.name);
  if (error.message && !details.message) details.message = redactDiagnostic(error.message);
  return details;
}

function finalUrlType(finalUrl) {
  try {
    return new URL(finalUrl, location.href).origin === location.origin ? '同站地址' : '跨站地址';
  } catch {
    return '未知地址';
  }
}

function responseFailure(response, reason) {
  const finalUrl = response.finalUrl || response.responseURL || location.href;
  const headers = parseResponseHeaders(response.responseHeaders);
  const contentType = headers.get('content-type') || response.response?.type || '未知类型';
  return new Error(
    `HTTP ${response.status || 0}；最终地址：${finalUrlType(finalUrl)} ${redactDiagnostic(finalUrl)}；`
    + `Content-Type：${contentType}；原因：${reason}`
  );
}

async function blobPrefix(blob) {
  const prefix = blob.slice(0, 1024);
  if (typeof prefix.text === 'function') return prefix.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(prefix);
  });
}

async function validateResponse(response) {
  if (response.status < 200 || response.status >= 300) {
    throw responseFailure(response, '服务器没有返回成功状态，请确认登录、附件权限和帖子是否仍可访问');
  }
  const blob = response.response;
  if (!blob || typeof blob.size !== 'number' || typeof blob.slice !== 'function') {
    throw responseFailure(response, '响应不是可保存的二进制 Blob');
  }

  const headers = parseResponseHeaders(response.responseHeaders);
  const contentType = headers.get('content-type') || blob.type || '';
  const prefix = await blobPrefix(blob);
  const looksLikeHtml = /text\/html|application\/xhtml\+xml/i.test(contentType)
    || /^\s*(?:<!doctype\s+html|<html\b)/i.test(prefix);
  if (looksLikeHtml) {
    let reason = '服务器返回 HTML 页面，未保存，避免把登录页或错误页伪装成附件';
    if (/(?:login|登录|登錄|請先登入|请先登录)/i.test(prefix)) {
      reason = '服务器返回登录页，请刷新帖子并确认 Tampermonkey 请求携带当前登录状态';
    } else if (/(?:permission|权限|權限|无权|無權|附件不存在|附件不存在)/i.test(prefix)) {
      reason = '服务器返回权限或附件错误页，请确认账号有下载权限且附件仍存在';
    } else if (/(?:cloudflare|cf-chl|captcha|验证|驗證)/i.test(prefix)) {
      reason = '服务器返回浏览器验证页，请先在当前页面完成验证后重试';
    }
    throw responseFailure(response, reason);
  }
  if (blob.size === 0) throw responseFailure(response, '响应大小为 0，未保存空文件');

  return {
    blob,
    status: response.status,
    finalUrl: response.finalUrl || response.responseURL || location.href,
    contentType: contentType || 'application/octet-stream',
  };
}

async function requestBlobWithPageFetch(job) {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
  try {
    const response = await window.fetch(job.url, {
      method: 'GET',
      credentials: 'include',
      redirect: 'follow',
      signal: controller.signal,
    });
    const blob = await response.blob();
    const responseHeaders = [];
    response.headers.forEach((value, key) => responseHeaders.push(`${key}: ${value}`));
    return validateResponse({
      status: response.status,
      finalUrl: response.url,
      responseHeaders: responseHeaders.join('\r\n'),
      response: blob,
    });
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new Error(`网络请求超时（${REQUEST_TIMEOUT / 1000} 秒）`);
    }
    const details = safeErrorDetails(error);
    console.error('[x1080x-ex] page fetch failed', details);
    throw new Error(
      `页面同源请求失败：error=${details.name || details.error || 'fetch_failed'}；`
      + `details=${details.message || details.details || '无详细信息'}`
    );
  } finally {
    window.clearTimeout(timeoutId);
  }
}

function previewRefererForJob(job) {
  if (job.kind !== 'image') return '';
  let target = '';
  try {
    target = new URL(job.url, location.href).href;
  } catch {
    return '';
  }
  const image = [...document.querySelectorAll(`img[${PREVIEW_IMAGE_URL_ATTR}]`)]
    .find((candidate) => {
      try {
        return new URL(candidate.getAttribute(PREVIEW_IMAGE_URL_ATTR), location.href).href === target;
      } catch {
        return false;
      }
    });
  if (!image) return '';
  return image.getAttribute(PREVIEW_REFERER_ATTR)
    || image.closest('section')?.querySelector('a[href]')?.href
    || '';
}

function requestBlobWithGmXhrOnce(job, referer) {
  return new Promise((resolve, reject) => {
    GM_xmlhttpRequest({
      method: 'GET',
      url: job.url,
      responseType: 'blob',
      timeout: REQUEST_TIMEOUT,
      // Omitting the header lets the manager supply its default page Referer.
      // An explicit empty value is needed for images marked no-referrer.
      headers: { Referer: referer },
      onload: (response) => {
        validateResponse(response).then(resolve, reject);
      },
      onerror: (error) => {
        const details = safeErrorDetails(error);
        reject(new Error(
          `网络请求失败：error=${details.error || 'unknown_error'}；`
          + `details=${details.details || details.message || '无详细信息'}`
        ));
      },
      ontimeout: () => reject(new Error(`网络请求超时（${REQUEST_TIMEOUT / 1000} 秒）`)),
    });
  });
}

function imageRefererPolicyForJob(job) {
  if (job.kind !== 'image') return null;
  let target;
  try {
    target = new URL(job.url, location.href);
  } catch {
    return null;
  }
  const image = [...document.querySelectorAll('img')].find((candidate) => {
    const values = [
      candidate.currentSrc,
      candidate.getAttribute('src'),
      candidate.getAttribute('data-src'),
      candidate.getAttribute('data-original'),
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
    image.getAttribute('referrerpolicy')
      || document.referrerPolicy
      || 'strict-origin-when-cross-origin'
  ).trim().toLowerCase();
  const crossOrigin = target.origin !== location.origin;
  const origin = `${location.origin}/`;
  const downgrade = location.protocol === 'https:' && target.protocol === 'http:';
  if (policy === 'no-referrer'
    || (policy === 'same-origin' && crossOrigin)
    || (downgrade && ['strict-origin', 'strict-origin-when-cross-origin', 'no-referrer-when-downgrade'].includes(policy))) {
    return { matched: true, referers: [''] };
  }
  if (policy === 'origin' || policy === 'strict-origin') {
    return { matched: true, referers: [origin, ''] };
  }
  if (policy === 'strict-origin-when-cross-origin') {
    return { matched: true, referers: crossOrigin ? [origin, ''] : [location.href, ''] };
  }
  if (policy === 'unsafe-url' || policy === 'no-referrer-when-downgrade') {
    return { matched: true, referers: [location.href, ''] };
  }
  return { matched: true, referers: crossOrigin ? [origin, ''] : [location.href, ''] };
}

async function requestBlobWithGmXhr(job) {
  const sourceReferer = previewRefererForJob(job);
  const imageReferer = imageRefererPolicyForJob({ ...job, url: job.sourceUrl || job.url });
  const referers = sourceReferer
    ? [sourceReferer, '', location.href]
    : imageReferer
      ? imageReferer.referers
      : [location.href, ''];
  let lastError = null;
  for (const referer of [...new Set(referers)]) {
    try {
      return await requestBlobWithGmXhrOnce(job, referer);
    } catch (error) {
      lastError = error;
    }
  }
  console.error('[x1080x-ex] GM_xmlhttpRequest failed after referer retries', safeErrorDetails(lastError));
  throw lastError || new Error('网络请求失败');
}

function requestBlob(job) {
  const url = new URL(job.url, location.href);
  if (job.kind === 'attachment' && url.origin === location.origin) {
    return requestBlobWithPageFetch(job);
  }
  return requestBlobWithGmXhr(job);
}

async function requestImageBlobWithFallbacks(job) {
  const candidates = [];
  for (const value of [job.url, ...(Array.isArray(job.fallbackUrls) ? job.fallbackUrls : [])]) {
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
      console.warn('[x1080x-ex] image source failed; trying fallback', {
        name: job.name,
        url: redactDiagnostic(url),
        error: redactDiagnostic(error?.message || error),
      });
    }
  }
  if (allNotFound) return null;
  throw lastError || new Error('没有可用的图片地址');
}

function isLikelyUnavailablePixhostPreview(job, blob) {
  if (!blob || typeof blob.size !== 'number') return false;
  const isPixhostPreview = Boolean(
    job?.pixhostPreview
    || job?.pixhostThumbUrl
    || job?.pixhostShowUrl
  );
  return isPixhostPreview && blob.size > 0 && blob.size <= PIXHOST_PLACEHOLDER_MAX_BYTES;
}

async function download(job, { deferImageSave = false } = {}) {
  if (job.kind === 'torrent') {
    const result = await requestTorrentBytes(job.url);
    // Keep validated torrents on the original browser save path. GM_download
    // applies its own extension whitelist and commonly rejects .torrent files.
    const saved = await saveDownloadBlob(new Blob([result.bytes], { type: 'application/x-bittorrent' }), job.name, document, { browserDownload: true });
    console.info('[x1080x-ex] integrated torrent download', {
      name: job.name,
      hash: result.hash,
      torrentName: result.torrentName,
      source: new URL(result.sourceUrl).hostname,
      size: result.bytes.byteLength,
    });
    return { skipped: false, ...saved };
  }

  let downloadJob = job;
  if (job.kind === 'image' && job.pixhostShowUrl) {
    const resolvedUrl = await resolvePixhostShowUrl(
      document,
      job.pixhostShowUrl,
      job.pixhostThumbUrl || job.url,
      globalThis.GM_xmlhttpRequest
    );
    if (!resolvedUrl) {
      console.info('[x1080x-ex] skipped unavailable Pixhost image', {
        name: job.name,
        showUrl: job.pixhostShowUrl,
      });
      return { skipped: true, reason: 'Pixhost Preview 已失效' };
    }
    downloadJob = { ...job, url: resolvedUrl };
  } else if (job.kind === 'image' && job.pixhostThumbUrl) {
    console.info('[x1080x-ex] skipped standalone Pixhost thumbnail', {
      name: job.name,
      thumbnailUrl: job.pixhostThumbUrl,
    });
    return { skipped: true, reason: 'Pixhost 缩略图未找到可验证的大图地址' };
  }

  const result = job.kind === 'image'
    ? await requestImageBlobWithFallbacks(downloadJob)
    : await requestBlob(downloadJob);
  if (!result && job.kind === 'image') {
    console.info('[x1080x-ex] skipped image after all source paths returned 404/410', {
      name: job.name,
      url: redactDiagnostic(downloadJob.url),
    });
    return { skipped: true, reason: '图片源已失效（HTTP 404/410）' };
  }
  console.info('[x1080x-ex] response', {
    kind: job.kind,
    name: job.name,
    status: result.status,
    finalUrl: redactDiagnostic(result.finalUrl),
    contentType: result.contentType,
    size: result.blob.size,
  });
  if (job.kind === 'image' && isLikelyUnavailablePixhostPreview(job, result.blob)) {
    console.info('[x1080x-ex] skipped likely unavailable Pixhost preview blob', {
      name: job.name,
      size: result.blob.size,
      url: redactDiagnostic(downloadJob.url),
    });
    return { skipped: true, reason: 'Pixhost Preview 已失效' };
  }
  if (job.kind === 'image' && deferImageSave) {
    return { skipped: false, blob: result.blob, name: job.name };
  }
  return { skipped: false, ...await saveDownloadBlob(result.blob, job.name) };
}

let activeDownloadState = null;
// Memory only: refresh/new tab starts idle, while SPA header replacements keep
// the successful state for each resource URL in the current document.
const successfulDownloadStatuses = new Map();
const downloadPageKey = () => `${location.pathname}${location.search}`;

function restoreSuccessfulDownloadStatus(button) {
  if (!button || activeDownloadState) return;
  const key = downloadPageKey();
  const stored = successfulDownloadStatuses.get(key);
  if (stored) {
    setDownloadStatus(button, stored.text, stored.label);
  } else if (button.dataset.downloadPageKey && button.dataset.downloadPageKey !== key) {
    if (/^\/resources\/[a-z0-9]+\/?$/i.test(location.pathname)) renderModernDownloadButton(button);
    else renderDownloadIcon(button);
    button.style.background = '#398bd4';
    button.dataset.downloadState = 'idle';
    button.setAttribute('aria-label', '下载资源');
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
  button.setAttribute('aria-label', text);
  const state = label.startsWith('下载中') ? 'progress'
    : label.startsWith('⚠') ? 'error'
      : label.startsWith('✓') ? 'done' : 'idle';
  if (!/^\/resources\/[a-z0-9]+\/?$/i.test(location.pathname)) {
    const display = (state === 'done' && !text.startsWith('已跳过失效 Preview')) || state === 'error' ? label : text;
    if (button.textContent !== display) button.textContent = display;
    button.dataset.downloadState = state;
    button.style.background = state === 'done' ? '#257b61'
      : state === 'error' ? '#a96b26' : '#398bd4';
    return;
  }
  const count = text.match(/(?:处理中|已处理) (\d+\/\d+)/)?.[1] || '';
  renderModernDownloadButton(button, state, count);
  button.setAttribute('aria-label', `${label}：${text}`);
  const status = ensureModernDownloadStatus(document);
  if (status) {
    if (status.textContent !== text) status.textContent = text;
    status.title = text;
  }
}

const downloadResetTimers = new WeakMap();

async function downloadAll(button) {
  if (button.disabled || activeDownloadState) return;

  // The modern forum's Preview is appended asynchronously. If HDblog (or a
  // configured fallback) is still loading, snapshotting the DOM now silently
  // drops Preview from the job count and the downloaded files.
  const pendingPreview = isAgaghhhHost(location) && isX1080xPreviewEnabled()
    ? pendingAgaghhhHdblogPreview(document)
    : null;
  if (pendingPreview) {
    const downloadPath = location.pathname;
    activeDownloadState = { button, pathname: downloadPath, text: '', label: '' };
    button.disabled = true;
    const endPreparationGuard = beginDownloadGuard(document, {
      enabled: isDownloadGuardEnabled(AGAGHHH_DOWNLOAD_GUARD_ENABLED_KEY),
    });
    try {
      setDownloadStatus(button, '正在等待 Preview 加载完成，再统计下载文件…', '下载中 · Preview');
      await pendingPreview;
    } catch (error) {
      console.warn('[x1080x-ex] Preview lookup failed before download snapshot', {
        error: redactDiagnostic(error?.message || error),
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
  const fc2Id = isAgaghhhHost(location) && isFc2AttachmentActressEnabled()
    ? fc2AttachmentWorkId(parseThreadTitle(getThreadHeadingText(document)).code) : '';
  let actressLookup;
  const nameAttachment = async (name) => {
    if (!fc2Id || !isFc2NamedAttachment(name)) return name;
    actressLookup ??= lookupFc2AttachmentActresses(fc2Id);
    return addFc2ActressSuffix(name, await actressLookup);
  };
  const totalTasks = jobs.length + nativeFiles.length;
  if (!totalTasks) {
    window.alert('主楼中没有找到附件、磁力链或可下载图片。');
    return;
  }
  window.clearTimeout(downloadResetTimers.get(button));
  successfulDownloadStatuses.delete(downloadPageKey());
  activeDownloadState = { button, pathname: location.pathname, text: '', label: '' };

  const endDownloadGuard = beginDownloadGuard(document, {
    enabled: isDownloadGuardEnabled(AGAGHHH_DOWNLOAD_GUARD_ENABLED_KEY),
  });
  button.disabled = true;
  const failures = [];
  const pendingImages = [];
  let skipped = 0;
  let processed = 0;
  let saved = 0;
  let started = 0;
  const recordSave = (result) => { if (result?.confirmed) saved += 1; else started += 1; };
  const progress = () => setDownloadStatus(button, `处理中 ${processed}/${totalTasks} · 已保存 ${saved}${started ? ` · 已发起 ${started}` : ''}`, `下载中 ${processed}/${totalTasks}`);

  try {
    // Run native confirmations sequentially so each receipt has one filename.
    const nativeResult = { total: 0 };
    progress();
    let stopNative = false;
    for (const file of nativeFiles) {
      if (stopNative) { skipped++; processed++; continue; }
      try {
        const attachment = await prepareModernAttachmentDownload(document, file);
        if (attachment.delegated) nativeResult.total += 1;
        else {
          const result = await requestBlobWithPageFetch(attachment);
          if (/(?:application\/json|text\/html)/i.test(result.contentType)) throw new Error('网站返回了错误信息，未保存为附件');
          if (/\.zip$/i.test(attachment.name) && !/^PK(?:\x03\x04|\x05\x06|\x07\x08)/.test(await blobPrefix(result.blob))) throw new Error('网站响应不是有效 ZIP，未保存错误页');
          const name = await nameAttachment(attachment.name);
          recordSave(await saveDownloadBlob(result.blob, name, document, { browserDownload: true }));
        }
      } catch (error) {
        stopNative = Boolean(error?.stopNative);
        failures.push(`${file.name}：${redactDiagnostic(error?.message || '站内附件下载失败')}`);
      }
      processed += 1;
      progress();
    }
    console.info('[x1080x-ex] environment', {
      downloadMode: typeof GM_info === 'object' ? GM_info.downloadMode : undefined,
      scriptHandler: typeof GM_info === 'object' ? GM_info.scriptHandler : undefined,
      version: typeof GM_info === 'object' ? GM_info.version : undefined,
    });
    for (const job of jobs) {
      try {
        const name = job.kind === 'image' ? job.name : await nameAttachment(job.name);
        const result = await download({ ...job, name }, { deferImageSave: job.kind === 'image' });
        if (result?.skipped) {
          skipped += 1;
        } else if (job.kind === 'image' && result?.blob) {
          pendingImages.push(result);
          continue;
        } else {
          recordSave(result);
        }
      } catch (error) {
        failures.push(`${job.name}：${redactDiagnostic(error?.message || error?.error || '未知错误')}`);
      }
      processed += 1;
      progress();
    }

    for (const { blob, name } of pendingImages) {
      const finalName = pendingImages.length === 1
        ? name.replace(/ A(?=\.[^.]+$)/i, '')
        : name;
      try {
        // Some Tampermonkey/Chrome versions save GM_download({ url: Blob }) with
        // the Blob's generated UUID instead of the supplied name. A native
        // Blob URL + <a download> preserves the title-based image filename.
        recordSave(await saveDownloadBlob(blob, finalName, document, { browserDownload: true }));
      } catch (error) {
        failures.push(`${finalName}：${redactDiagnostic(error?.message || '保存失败')}`);
      }
      processed += 1;
      progress();
    }

    const summary = [`已处理 ${processed}/${totalTasks}`, `已保存 ${saved}`];
    if (started) summary.push(`已发起 ${started}（请查看浏览器下载列表）`);
    if (skipped) summary.push(`跳过 ${skipped}`);
    if (failures.length) summary.push(`失败 ${failures.length}`);
    if (nativeResult.total) summary.push(`站内附件已请求 ${nativeResult.total}（结果请查看网站提示）`);
    const modern = /^\/resources\/[a-z0-9]+\/?$/i.test(location.pathname);
    const hasSuccessfulSave = saved + started > 0;
    const completedLabel = failures.length ? `⚠ 失败 ${failures.length}`
      : hasSuccessfulSave ? `✓ 已处理 ${processed}/${totalTasks}`
        : skipped ? '已跳过失效 Preview'
          : nativeResult.total ? '已交给网站处理' : '⚠ 没有成功下载文件';
    const statusText = !modern && skipped && !failures.length
      ? (skipped === 1 ? '已跳过失效 Preview' : `已跳过失效 Preview ×${skipped}`)
      : summary.join(' · ');
    setDownloadStatus(button, statusText, completedLabel);
    const visibleButton = activeDownloadState.pathname === location.pathname
      ? document.getElementById(BUTTON_ID) || button : button;
    if (!failures.length && hasSuccessfulSave) {
      // Keep the checkmark and details across Next.js toolbar rerenders.
      // Never write to GM storage: a browser refresh starts from idle.
      successfulDownloadStatuses.set(downloadPageKey(), { text: statusText, label: completedLabel });
    } else {
      downloadResetTimers.set(visibleButton, window.setTimeout(() => {
        if (modern) renderModernDownloadButton(visibleButton);
        else renderDownloadIcon(visibleButton);
        visibleButton.style.background = '#398bd4';
        visibleButton.dataset.downloadState = 'idle';
        visibleButton.setAttribute('aria-label', '下载资源');
      }, 2500));
    }

    if (failures.length) {
      window.alert(`以下文件下载失败：\n\n${failures.join('\n')}\n\n可检查登录状态或浏览器下载权限后重试。`);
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
  if (isAgaghhhHost(location) && typeof GM_getValue === 'function'
    && GM_getValue(AGAGHHH_DOWNLOAD_ENABLED_KEY, true) === false) return;
  const modern = /^\/resources\/[a-z0-9]+\/?$/i.test(location.pathname);
  const title = document.querySelector(modern ? '.thread-header h1' : '#thread_subject');
  const actionGroup = modern ? ensureModernResourceActionGroup(document) : null;
  if (modern) ensureModernDownloadStatus(document);
  const host = modern
    ? (actionGroup || title?.closest('.thread-header'))
    : (title?.closest('.vwthd, .ts') || title?.parentElement);
  if (!title || !host) return;

  let button = document.getElementById(BUTTON_ID);
  if (button) {
    if (activeDownloadState?.pathname === location.pathname) {
      button.disabled = true;
      setDownloadStatus(activeDownloadState.button, activeDownloadState.text, activeDownloadState.label);
    }
    if (modern) {
      if (!placeModernResourceActionButton(document, button)
        && title.nextElementSibling !== button) title.after(button);
    }
    restoreSuccessfulDownloadStatus(button);
    return;
  }

  button = document.createElement('button');
  button.id = BUTTON_ID;
  button.type = 'button';
  renderDownloadIcon(button);
  if (modern) renderModernDownloadButton(button);
  button.setAttribute('aria-label', '下载资源');
  button.title = modern
    ? '下载主楼图片、预览和种子；免费/额度附件按帖子标题命名，付费附件由网站确认'
    : '下载主楼附件、正文大图和磁力链种子；普通帖子取最大图，FC2 帖子取全部大图';
  Object.assign(button.style, {
    float: modern ? 'none' : 'right',
    display: modern ? 'inline-flex' : '',
    alignItems: modern ? 'center' : '',
    justifyContent: modern ? 'center' : '',
    width: modern ? 'max-content' : '',
    position: 'relative',
    zIndex: '20',
    margin: modern ? '0' : '0 8px 6px 6px',
    padding: '7px 13px',
    border: '1px solid #2878c8',
    borderRadius: '5px',
    color: '#fff',
    background: '#398bd4',
    cursor: 'pointer',
    fontSize: '14px',
    lineHeight: '20px',
    ...(modern ? { height: '36px', padding: '0', flexDirection: 'column', gap: '0', borderRadius: '7px', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' } : {}),
  });
  button.addEventListener('mouseenter', () => { if (!button.disabled && (!button.dataset.downloadState || button.dataset.downloadState === 'idle')) button.style.background = '#246eaf'; });
  button.addEventListener('mouseleave', () => { if (!button.disabled && (!button.dataset.downloadState || button.dataset.downloadState === 'idle')) button.style.background = '#398bd4'; });
  button.addEventListener('click', () => void downloadAll(button));
  if (modern && !placeModernResourceActionButton(document, button)) title.after(button);
  else if (!modern) host.prepend(button);
  restoreSuccessfulDownloadStatus(button);
}

function refreshBatchProgressLocatorButton(button = document.getElementById(BATCH_PROGRESS_BUTTON_ID)) {
  if (!button || batchProgressScanState) return;
  const historyCount = readBatchOpenHistory().length;
  const tooltip = historyCount
    ? `定位浏览进度\n跨页寻找已浏览与未浏览主题的相邻位置，找到后跳转或滚动定位。\n现有 ${historyCount} 条脚本记录，查找过程中再次点击可停止。`
    : '定位浏览进度\n目前没有脚本浏览记录，请先在设置中开启“保存批量打开记录”。\n浏览器自己的 :visited 记录不能自动读取。';
  renderCompactBatchControl(button, 'locator', '定位浏览进度', '', tooltip);
  button.style.background = '#6d7d87';
}

function rejectRestrictedBatchResponse(status, html = '', challengeHeader = '') {
  const challenged = /\bchallenge\b/i.test(challengeHeader)
    || (html && isCloudflareChallengePage(new window.DOMParser().parseFromString(html, 'text/html')));
  if (status === 403 || status === 429 || challenged) {
    throw Object.assign(new Error(challenged ? '网站要求验证，已停止定位浏览进度' : `HTTP ${status}：网站限制访问，已停止定位浏览进度`), { restricted: true });
  }
}

export async function requestBatchListPageHtml(url) {
  let lastError = null;
  if (typeof window.fetch === 'function') {
    try {
      const response = await window.fetch(url, { credentials: 'include' });
      rejectRestrictedBatchResponse(response.status, '', response.headers?.get?.('cf-mitigated'));
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const html = await response.text();
      rejectRestrictedBatchResponse(response.status, html);
      return html;
    } catch (error) {
      if (error?.restricted) throw error;
      lastError = error;
    }
  }
  if (typeof GM_xmlhttpRequest !== 'function') {
    throw lastError || new Error('缺少可用的分页读取接口');
  }
  return new Promise((resolve, reject) => {
    GM_xmlhttpRequest({
      method: 'GET',
      url,
      timeout: 15000,
      onload: (response) => {
        try {
          const challengeHeader = String(response.responseHeaders || '').match(/^cf-mitigated:\s*([^\r\n]+)/im)?.[1];
          rejectRestrictedBatchResponse(response.status, response.responseText || '', challengeHeader);
          if (response.status < 200 || response.status >= 400) reject(new Error(`HTTP ${response.status}`));
          else resolve(response.responseText || '');
        } catch (error) { reject(error); }
      },
      ontimeout: () => reject(new Error('读取分页超时')),
      onerror: (error) => reject(new Error(error?.error || '无法读取分页')),
    });
  });
}

function clearPendingModernBoardResume() {
  try {
    window.sessionStorage?.removeItem(MODERN_BOARD_RESUME_KEY);
  } catch {
    // Session storage may be blocked in private browser contexts.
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
    renderCompactBatchControl(button, 'locator', '正在停止查找…', '',
      '定位浏览进度：正在停止跨页查找…');
    return;
  }
  if (!isBatchProgressLocatorEnabled()) return;
  const historyIds = readBatchOpenHistory();
  if (!historyIds.length) {
    window.alert('没有可用的脚本打开记录。请先开启“保存批量打开记录”并使用批量打开；Chrome 的 :visited 紫色链接无法由脚本读取。');
    return;
  }

  const scan = { cancelled: false };
  let handedOffToHydratedPage = false;
  const pendingResume = resumed ? readPendingModernBoardResume() : null;
  batchProgressScanState = scan;
  button.style.background = '#b36b22';
  renderCompactBatchControl(button, 'locator', '正在查找分页（再次点击停止）', '',
    `定位浏览进度：正在跨页查找（共有 ${historyIds.length} 条历史记录）。\n再次点击可停止。`);
  try {
    const config = batchOpenHistoryConfig();
    const firstUrl = firstBatchListPageUrl(location.href, config.kind);
    const rememberedUrl = batchProgressTarget();
    const matchingSavedProgress = rememberedUrl
      && batchProgressScopeKey(rememberedUrl) === batchProgressScopeKey(firstUrl)
      && rememberedUrl !== firstUrl ? rememberedUrl : '';
    let savedPageReadable = false;
    // If the user is already on a later JavClub archive or x1080x board
    // page, inspect its hydrated list first. Scanning from the first page
    // may otherwise be slow or stop before reaching the user's progress.
    const onLaterJavclubPage = config.kind === 'hdblog'
      && /^\/(?:category|tag)\/.+\/page\/\d+\/?$/i.test(location.pathname);
    const onLaterModernBoardPage = config.kind === 'agaghhh'
      && /^\/boards\/[a-z0-9]+\/?$/i.test(location.pathname)
      && /^[2-9]\d*$/.test(new URL(location.href).searchParams.get('page') || '');
    const currentPageStart = onLaterJavclubPage || onLaterModernBoardPage
      ? location.href : firstUrl;
    const plans = [
      { startUrl: currentPageStart, maxPages: 120, saved: false },
      ...(!resumed && currentPageStart !== firstUrl
        ? [{ startUrl: firstUrl, maxPages: 120, saved: false }] : []),
      ...(!resumed && matchingSavedProgress
        ? [{ startUrl: matchingSavedProgress, maxPages: 8, saved: true }] : []),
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
          renderCompactBatchControl(button, 'locator',
            `停止查找 · 已查 ${checked} 页（已开 ${opened} / 未开 ${unopened}）`, '',
            `定位浏览进度：正在${plan.saved ? '检查保存进度附近' : '从第一页'}查找，已查 ${checked} 页。\n该页已浏览 ${opened} 条，未浏览 ${unopened} 条。\n再次点击可停止。`);
        },
        cancelled: () => scan.cancelled,
      });
      if (scan.cancelled || attempt.status === 'cancelled') return;
      result = attempt;
      if (attempt.status === 'unreadable' && !firstUnreadable) firstUnreadable = attempt;
      if (attempt.status === 'found') break;
      // An obsolete saved page should never block the normal scan.
    }
    // Do not lose an actual unreadable page just because a later fallback
    // plan ended without a match.
    if (firstUnreadable && result?.status !== 'found' && config.modern) {
      result = firstUnreadable;
    }
    if (!result) return;

    if (scan.cancelled || result.status === 'cancelled') return;
    if (result.status === 'found') {
      renderCompactBatchControl(button, 'locator', '已定位到历史候选', '',
        result.approximate
          ? '已找到包含已浏览与未浏览主题的参考页；后续分页未能完成验证，请核对实际交界。'
          : '已找到已浏览与未浏览主题的相邻分页，正在跳转或滚动定位。');
      rememberBatchProgressTarget(result.url);
      if (result.url !== location.href) window.location.assign(result.url);
      else {
        const history = new Set(historyIds);
        const firstUnopened = collectForumThreadLinks(document).find((thread) => (
          !isBatchThreadVisited(thread, history)
        ));
        firstUnopened?.link?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      }
      return;
    }
    if (matchingSavedProgress && savedPageReadable
      && ['end', 'limit'].includes(result.status)) {
      // The saved cursor is for this exact archive and its page was readable.
      // It is a useful approximation, never claim it is the proven boundary.
      window.alert('未找到精确的已浏览/未浏览交界，将转到本栏目保存的上次批量打开进度。\n这是进度参考点，不一定是实际交界页。');
      rememberBatchProgressTarget(matchingSavedProgress);
      if (matchingSavedProgress !== location.href) window.location.assign(matchingSavedProgress);
      else collectForumThreadLinks(document)
        .find((thread) => !isBatchThreadVisited(thread, new Set(historyIds)))
        ?.link?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (result.status === 'unreadable') {
      // Next.js sometimes returns only a shell to background fetch, while a
      // normal browser navigation hydrates the real topic list. Recover in
      // the same tab with bounded automatic continuation; never jump off-board.
      if (config.modern && /^\/boards\/[a-z0-9]+\/?$/i.test(location.pathname)) {
        const next = nextModernBoardResumeState(location.href, result.pageUrl, pendingResume);
        if (next.status === 'ready') {
          try {
            window.sessionStorage?.setItem(MODERN_BOARD_RESUME_KEY, JSON.stringify(next.state));
            handedOffToHydratedPage = true;
            renderCompactBatchControl(button, 'locator', '正在打开动态分页…', '',
              '后台未能解析该分页。将由浏览器正常打开目标页，等待真实主题列表加载后继续定位。');
            window.location.assign(next.state.targetUrl);
            return;
          } catch {
            handedOffToHydratedPage = false;
            clearPendingModernBoardResume();
          }
        } else if (next.status === 'limit') {
          window.alert('已达到动态分页恢复的安全上限（12页）。定位已停止，避免自动跳页循环。可以从更接近浏览进度的分页重新开始。');
          return;
        }
      }
      window.alert(`第 ${result.checked + 1} 页未读取到主题（可能是网站仅返回动态页面框架，或需要登录/验证），无法继续后台扫描。\n${result.pageUrl}`);
    } else if (result.status === 'limit') {
      window.alert('已连续检查 120 页，仍未找到已打开与未打开主题的交界处。可以在更接近历史进度的分页再次定位。');
    } else if (result.status === 'end') {
      window.alert(result.visitedFound
        ? `已检查 ${result.checked} 页，有部分已浏览主题，但没有明确的已浏览/未浏览交界。`
        : `已检查 ${result.checked} 页，本栏目未匹配到脚本保存的浏览记录（现有 ${historyIds.length} 条）。\n请确认当前栏目包含以前访问的主题；若只检查了 1 页，可能是分页链接尚无法识别。`);
    } else {
      window.alert('无法识别当前列表的分页位置。');
    }
  } catch (error) {
    if (!scan.cancelled) {
      window.alert(`定位浏览进度失败：${error?.message || error}。请确认两个站点已登录且分页可以正常打开。`);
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
  const button = document.createElement('button');
  button.id = BATCH_PROGRESS_BUTTON_ID;
  button.type = 'button';
  Object.assign(button.style, {
    float: 'right',
    position: 'relative',
    zIndex: '20',
    margin: '0 8px 6px 0',
    padding: '7px 10px',
    border: '1px solid #5f6f7a',
    borderRadius: '5px',
    color: '#fff',
    background: '#6d7d87',
    cursor: 'pointer',
    fontSize: '14px',
    lineHeight: '20px',
  });
  button.addEventListener('mouseenter', () => {
    if (!batchProgressScanState) button.style.background = '#56656e';
  });
  button.addEventListener('mouseleave', () => {
    if (!batchProgressScanState) button.style.background = '#6d7d87';
  });
  button.addEventListener('click', () => {
    // During a pending hydration handoff, a manual click means stop.
    if (!batchProgressScanState && !modernBoardResumeStarted && readPendingModernBoardResume()) {
      clearPendingModernBoardResume();
      refreshBatchProgressLocatorButton(button);
      return;
    }
    void locateCurrentBatchProgress(button);
  });
  refreshBatchProgressLocatorButton(button);
  const batchWrapper = document.getElementById(BATCH_SPLIT_ID);
  const isJavclubToolbar = isAllowedHost(location.hostname, ['javclub.me', 'hdblog.me']);
  if (isJavclubToolbar && batchWrapper?.parentElement === host) {
    button.style.float = 'none';
    button.style.margin = '0';
    batchWrapper.after(button); // JavClub: batch open first, progress locator on the right.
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
  const isJavclubToolbar = isAllowedHost(location.hostname, ['javclub.me', 'hdblog.me']);
  let prependButton = false;
  let host = document.querySelector('#pgt')
    || document.querySelector('#threadlist .th')
    || document.querySelector('#threadlist');
  // Position the listing actions in the unused right section of the Genesis
  // navigation bar. Do not prepend controls into .archive-description.
  if (isJavclubToolbar && document.querySelector('.nav-primary .wrap .genesis-nav-menu')) {
    const navWrap = document.querySelector('.nav-primary .wrap');
    host = document.getElementById(BATCH_TOOLBAR_ID);
    if (!host) {
      host = document.createElement('div');
      host.id = BATCH_TOOLBAR_ID;
      navWrap.append(host);
    }
    if (!navWrap.style.position) navWrap.style.position = 'relative';
    Object.assign(host.style, {
      position: 'absolute',
      right: '14px',
      top: '50%',
      transform: 'translateY(-50%)',
      zIndex: '50',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: '8px',
      whiteSpace: 'nowrap',
    });
    ensureBatchCompactStyles(document);
  }
  if (!host && isAgaghhhHost(location) && /^\/boards\/[a-z0-9]+\/?$/i.test(location.pathname)) {
    const pagination = document.querySelector('.thread-list .pgt');
    if (pagination) {
      host = document.getElementById(BATCH_TOOLBAR_ID);
      if (!host) {
        host = document.createElement('div');
        host.id = BATCH_TOOLBAR_ID;
        Object.assign(host.style, {
          display: 'flex',
          justifyContent: 'flex-end',
          flexWrap: 'wrap',
          gap: '8px',
          padding: '8px 0',
          minHeight: '42px',
        });
        pagination.before(host);
      }
    }
  }
  if (!host) {
    host = document.querySelector('main#genesis-content .archive-description');
    if (host) {
      prependButton = true;
    } else {
      const firstArticle = document.querySelector('main#genesis-content article.entry');
      if (firstArticle) {
        host = document.createElement('div');
        host.id = BATCH_TOOLBAR_ID;
        Object.assign(host.style, {
          minHeight: '42px',
          margin: '0 0 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: '8px',
        });
        firstArticle.before(host);
      }
    }
  }
  if (!threads.length || !host) return;
  if (isJavclubToolbar) {
    Object.assign(host.style, { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' });
  }

  const split = document.createElement('div');
  split.id = BATCH_SPLIT_ID;
  Object.assign(split.style, {
    display: 'inline-flex',
    alignItems: 'stretch',
    position: 'relative',
    zIndex: '20',
    float: isJavclubToolbar ? 'none' : 'right',
    margin: isJavclubToolbar ? '0' : (prependButton ? '0 0 0 12px' : '0 8px 6px 12px'),
    whiteSpace: 'nowrap',
  });

  const button = document.createElement('button');
  button.id = BATCH_BUTTON_ID;
  button.type = 'button';
  Object.assign(button.style, {
    margin: '0',
    padding: '7px 10px',
    border: '1px solid #2878c8',
    borderRadius: '5px 0 0 5px',
    color: '#fff',
    cursor: 'pointer',
    fontSize: '14px',
    lineHeight: '20px',
  });

  const trigger = document.createElement('button');
  trigger.id = BATCH_MODE_TRIGGER_ID;
  trigger.type = 'button';
  trigger.setAttribute('aria-haspopup', 'menu');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', BATCH_MODE_MENU_ID);
  trigger.setAttribute('aria-label', '选择批量打开模式');
  trigger.title = '选择批量打开模式\n仅打开未浏览：跳过脚本记录中已访问的主题。\n打开本页全部：忽略浏览历史，逐个打开本页全部主题。\n选择后立即开始并记住模式。';
  trigger.textContent = '▾';
  Object.assign(trigger.style, {
    padding: '7px 9px',
    border: '1px solid #2878c8',
    borderLeft: '1px solid rgba(255,255,255,.28)',
    borderRadius: '0 5px 5px 0',
    color: '#fff',
    cursor: 'pointer',
    fontSize: '15px',
    lineHeight: '20px',
  });

  const menu = document.createElement('div');
  menu.id = BATCH_MODE_MENU_ID;
  menu.setAttribute('role', 'menu');
  menu.hidden = true;
  Object.assign(menu.style, {
    position: 'absolute',
    top: 'calc(100% + 5px)',
    right: '0',
    minWidth: '228px',
    padding: '6px',
    background: '#171d27',
    border: '1px solid #3b4656',
    borderRadius: '7px',
    boxShadow: '0 8px 24px rgba(0,0,0,.35)',
    zIndex: '9999',
  });
  for (const [key, unreadOnly] of [['unread', true], ['all', false]]) {
    const entry = document.createElement('button');
    entry.type = 'button';
    entry.dataset.batchMode = key;
    entry.setAttribute('role', 'menuitemradio');
    Object.assign(entry.style, {
      display: 'block',
      width: '100%',
      padding: '9px 11px',
      border: '0',
      borderRadius: '4px',
      color: '#fff',
      background: 'transparent',
      fontSize: '13px',
      textAlign: 'left',
      whiteSpace: 'nowrap',
    });
    entry.addEventListener('mouseenter', () => {
      if (!entry.disabled) entry.style.background = '#324253';
    });
    entry.addEventListener('mouseleave', () => { entry.style.background = 'transparent'; });
    entry.addEventListener('click', () => {
      closeBatchModeMenu(document);
      if (batchOpenState || !setBatchOpenMode(unreadOnly)) return;
      setBatchButtonIdle(button, collectBatchOpenThreads(document).length);
      void openCurrentPageThreads(button);
    });
    menu.append(entry);
  }

  trigger.addEventListener('click', () => {
    if (batchOpenState) return;
    updateBatchModeMenu(document);
    menu.hidden = !menu.hidden;
    trigger.setAttribute('aria-expanded', String(!menu.hidden));
  });
  button.addEventListener('click', () => void openCurrentPageThreads(button));

  split.append(button, trigger, menu);
  if (prependButton) host.prepend(split);
  else host.append(split);
  installBatchModeMenuDismiss(document);
  setBatchButtonIdle(button, collectBatchOpenThreads(document).length);
  addBatchProgressLocatorButton(host, prependButton);
}

// Keep the modern Next.js board list in sync after hydration and dynamic paging.
function observeModernBoard() {
  if (!isAgaghhhHost(location) || currentHost() === LEGACY_AGAGHHH_DOMAIN) return;
  if (!document.body || typeof window.MutationObserver !== 'function') return;
  let timer = null;
  let previousUrl = location.href;
  let previousHistoryTitle = '';
  const rememberCurrentThread = () => {
    if (!isThreadPage() || !isBatchOpenHistoryEnabled() || isCloudflareChallengePage(document)) return;
    // React can change the URL before the destination thread has hydrated.
    if (!document.querySelector('.thread-header h1, #first-post, #thread_subject')) return;
    const title = getThreadHeadingText(document);
    const key = `${location.href}\n${title}`;
    if (key === previousHistoryTitle) return;
    if (rememberBatchOpenedThread(location.href, title)) previousHistoryTitle = key;
  };
  const detectRouteChange = () => {
    if (location.href === previousUrl) return false;
    previousUrl = location.href;
    rememberCurrentThread();
    if (isThreadPage() && (typeof GM_getValue !== 'function'
      || GM_getValue(AGAGHHH_DOWNLOAD_ENABLED_KEY, true) !== false)) addDownloadButton();
    window.dispatchEvent(new window.Event('x1080x-ex:routechange'));
    return true;
  };
  const refresh = () => {
    timer = null;
    if (isThreadPage()) {
      rememberCurrentThread();
      if (typeof GM_getValue !== 'function'
        || GM_getValue(AGAGHHH_DOWNLOAD_ENABLED_KEY, true) !== false) addDownloadButton();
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
    if (isThreadPage()) {
      rememberCurrentThread();
      // Re-anchor on every detail-page render; addDownloadButton is idempotent.
      if (typeof GM_getValue !== 'function'
        || GM_getValue(AGAGHHH_DOWNLOAD_ENABLED_KEY, true) !== false) addDownloadButton();
      return;
    }
    if (!/^\/boards\/[a-z0-9]+\/?$/i.test(location.pathname)) return;
    if (!mutations.some((mutation) => (
      mutation.target?.matches?.('.thread-list, .thread-row, .thread-line, .pgt')
      || [...mutation.addedNodes].some((node) => (
        node.nodeType === 1 && (
          node.matches?.('.thread-list, .thread-row, .resource-title, .pgt')
          || node.querySelector?.('.thread-list, .thread-row, .resource-title, .pgt')
        )
      ))
    ))) return;
    schedule();
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  window.addEventListener('popstate', () => {
    detectRouteChange();
    schedule();
  });
  // pushState/replaceState do not trigger popstate; cached SPA routes can
  // change without an observable list mutation.
  for (const method of ['pushState', 'replaceState']) {
    const original = window.history[method];
    if (typeof original !== 'function') continue;
    window.history[method] = function (...args) {
      const result = original.apply(this, args);
      if (detectRouteChange()) schedule();
      return result;
    };
  }
}

// JavClub is usually server-rendered, but archive/search results can be
// replaced or appended after document-idle. Re-mark new anchors without
// watching script-owned attributes, which would cause a mutation loop.
function observeJavclubListing() {
  if (!isAllowedHost(location.hostname, ['javclub.me', 'hdblog.me'])
    || isHdblogArticleUrl(location.href)
    || !document.body || typeof window.MutationObserver !== 'function') return;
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
      return node.matches?.('main#genesis-content, article.entry, article.entry .entry-title, article.entry .entry-title a[href]')
        || Boolean(node.querySelector?.('main#genesis-content article.entry .entry-title a[href], article.entry .entry-title a[href]'));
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
  // A Cloudflare interstitial is not a successfully visited thread.
  if (!isCloudflareChallengePage(document)) {
  const expandHdblogPreview = typeof GM_getValue !== 'function'
    || GM_getValue(HDBLOG_EXPAND_PREVIEW_IMAGES_KEY, true) !== false;
  if (expandHdblogPreview) expandHdblogPreviewImages();
  if (isThreadPage()) {
    if (isAgaghhhHost(location) && isBatchOpenHistoryEnabled()
      && (!/^\/resources\/[a-z0-9]+\/?$/i.test(location.pathname)
        || document.querySelector('.thread-header h1, #first-post'))) {
      rememberBatchOpenedThread(location.href);
    }
    addDownloadButton();
  }
  if (isHdblogArticleUrl(location.href) && isBatchOpenHistoryEnabled()) {
    rememberBatchOpenedThread(location.href);
  }
  // Independent of batch-open: keep the native bottom pagination and add an
  // optional duplicate before the first JavClub listing article.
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
    // The page might already be hydrated at document-idle. Otherwise the
    // MutationObserver resumes as soon as React renders the list.
    resumeModernBoardProgressIfReady();
    window.setTimeout(() => {
      if (!modernBoardResumeStarted && readPendingModernBoardResume()) {
        clearPendingModernBoardResume();
        window.alert('浏览器已打开该分页，但 15 秒内仍未显示可识别的主题。自动定位已停止，请检查登录或网站验证。');
      }
    }, 15000);
  }
  }
}
