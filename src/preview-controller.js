import { isCloudflareChallengePage } from './batch-cf-detection.js';
import { installHdblogReferResolver } from './hdblog-refer.js';
import { installHdblogPreviewImages } from './hdblog-preview.js';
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
