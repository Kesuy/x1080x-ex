import { isCloudflareChallengePage } from './batch-cf-detection.js';
import { installHdblogReferResolver } from './hdblog-refer.js';
import { installHdblogPreviewImages } from './hdblog-preview.js';
import { installHdblogJavfreeFallback } from './javfree.js';
import { assertAutomaticRequestAllowed, stopAutomaticRequests, restrictionError } from './request-manager.js';
const installed = new WeakSet();
export function installJavclubPreviewController(document = globalThis.document, location = globalThis.location) {
  if (!document || !/(^|\.)(javclub\.me|hdblog\.me)$/.test(location?.hostname || '') || installed.has(document)) return;
  installed.add(document);
  const stopForChallenge = () => {
    if (!isCloudflareChallengePage(document)) return false;
    stopAutomaticRequests(location.href, restrictionError(403));
    return true;
  };
  if (stopForChallenge()) return;
  const run = async () => {
    if (stopForChallenge()) return;
    try {
      assertAutomaticRequestAllowed(location.href);
      const resolved = await installHdblogReferResolver(document, location);
      assertAutomaticRequestAllowed(location.href);
      if (!resolved) await installHdblogPreviewImages(document, location);
      assertAutomaticRequestAllowed(location.href);
      await installHdblogJavfreeFallback(document, location);
    } catch (error) {
      console.warn('[x1080x-ex] JavClub 自动处理停止', error?.message);
    }
  };
  // Background tabs do not automatically start expensive image/link work.
  if (document.visibilityState === 'hidden') {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      document.removeEventListener('visibilitychange', onVisible);
      void run();
    };
    document.addEventListener('visibilitychange', onVisible);
  } else return run();
}
