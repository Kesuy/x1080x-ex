import { isCloudflareChallengePage } from './batch-cf-detection.js';
import { installHdblogReferResolver } from './hdblog-refer.js';
import { expandHdblogPreviewImages, expandHdblogPixhostPreviewImages, hasHdblogPreviewCandidates } from './hdblog-preview.js';
import { isHdblogPreviewExpansionEnabled } from './hdblog-article.js';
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
  const report = error => console.warn('[x1080x-ex] JavClub Preview 处理失败', error?.message);
  const active = () => !stopForChallenge() && isHdblogPreviewExpansionEnabled();
  const foregroundAllowed = () => active() && document.visibilityState !== 'hidden' && isAutomaticRequestAllowed(location.href);
  const display = () => {
    if (active()) expandHdblogPreviewImages(document, location, {externalOnly: !foregroundAllowed()});
  };
  const external = () => active() ? expandHdblogPixhostPreviewImages(document, location, globalThis.GM_xmlhttpRequest, {externalOnly:true}) : Promise.resolve();
  const local = async () => {
    if (!foregroundAllowed()) return;
    // The original page's ordinary direct images and external image requests
    // must not wait for the site-local /refer/ lookup to finish.
    display();
    await installHdblogReferResolver(document, location, globalThis.GM_xmlhttpRequest, {expand:false});
    if (!foregroundAllowed()) return;
    display();
    await external();
    if (foregroundAllowed()) await installHdblogJavfreeFallback(document, location);
  };
  display();
  const externalTask = Promise.resolve(external()).catch(report);
  const tasks = [externalTask];
  if (document.visibilityState === 'hidden') {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      document.removeEventListener('visibilitychange', onVisible);
      installed.set(document, Promise.resolve(local()).catch(report));
    };
    document.addEventListener('visibilitychange', onVisible);
  } else tasks.push(Promise.resolve(local()).catch(report));
  // As in v1.10.58, a late DOM insertion is not dependent on network completion.
  // Only DOM refreshes are repeated. The network resolver deduplicates anchors.
  const view = document.defaultView;
  if (active() && view) {
    for (const delay of [400, 1400]) view.setTimeout(() => { if (active()) display(); }, delay);
    const root = document.querySelector('article .entry-content, article .post-content, article');
    if (root && !hasHdblogPreviewCandidates(document, location) && view.MutationObserver) {
      let timer;
      const observer = new view.MutationObserver(() => {
        if (!active()) { observer.disconnect(); view.clearTimeout(timer); return; }
        if (!hasHdblogPreviewCandidates(document, location)) return;
        observer.disconnect(); view.clearTimeout(timer);
        display(); void Promise.resolve(external()).catch(report);
      });
      observer.observe(root, {childList:true,subtree:true,characterData:true});
      timer = view.setTimeout(() => observer.disconnect(), 5000);
    }
  }
  const task = Promise.allSettled(tasks);
  installed.set(document, task);
  return task;
}
