import { isCloudflareChallengePage } from './batch-cf-detection.js';
import { installHdblogReferResolver } from './hdblog-refer.js';
import { installHdblogPreviewImages, hasHdblogPreviewCandidates } from './hdblog-preview.js';
import { installHdblogJavfreeFallback } from './javfree.js';
import { isAutomaticRequestAllowed, stopAutomaticRequests, restrictionError } from './request-manager.js';
const installed = new WeakMap();
export function installJavclubPreviewController(document = globalThis.document, location = globalThis.location) {
  if (!document || !/(^|\.)(javclub\.me|hdblog\.me)$/.test(location?.hostname || '')) return;
  if (installed.has(document)) return installed.get(document);
  const stopForChallenge = () => {
    if (!isCloudflareChallengePage(document)) return false;
    stopAutomaticRequests(location.href, restrictionError(403));
    return true;
  };
  if (stopForChallenge()) return;
  const report = error => console.warn('[x1080x-ex] JavClub Preview 自动处理停止', error?.message);
  // Process only explicit external URLs already present in a normally loaded
  // document. A site-local pause does not deny access to an independent host.
  const external = Promise.resolve(installHdblogPreviewImages(document, location, { externalOnly: true })).catch(report);
  // A site may insert the preview marker/images after document-idle.
  // Observe only if the first scan found no candidates, and process at most
  // one late insertion. No repeated network scan or retry of denied requests.
  const root = document.querySelector('article .entry-content, article .post-content, article');
  if (root && !hasHdblogPreviewCandidates(document, location) && document.defaultView?.MutationObserver) {
    const view = document.defaultView;
    let timer;
    const observer = new view.MutationObserver(() => {
      if (stopForChallenge()) { observer.disconnect(); view.clearTimeout(timer); return; }
      if (!hasHdblogPreviewCandidates(document, location)) return;
      observer.disconnect();
      view.clearTimeout(timer);
      void Promise.resolve(installHdblogPreviewImages(document, location, { externalOnly: true })).catch(report);
    });
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    timer = view.setTimeout(() => observer.disconnect(), 5000);
  }
  const foreground = async () => {
    await external;
    if (stopForChallenge() || !isAutomaticRequestAllowed(location.href)) return;
    try {
      // Only this stage can request JavClub /refer/ links. Keep it foreground
      // only, and continue to respect the existing server-denial stop state.
      await installHdblogReferResolver(document, location, globalThis.GM_xmlhttpRequest, { expand: false });
      if (!isAutomaticRequestAllowed(location.href)) return;
      await installHdblogPreviewImages(document, location);
      if (isAutomaticRequestAllowed(location.href)) await installHdblogJavfreeFallback(document, location);
    } catch (error) { report(error); }
  };
  if (document.visibilityState === 'hidden') {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      document.removeEventListener('visibilitychange', onVisible);
      const task = foreground();
      installed.set(document, task);
    };
    document.addEventListener('visibilitychange', onVisible);
    installed.set(document, external);
    return external;
  }
  const task = foreground();
  installed.set(document, task);
  return task;
}
