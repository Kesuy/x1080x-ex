import { isCloudflareChallengePage } from './batch-cf-detection.js';
import { installHdblogReferResolver } from './hdblog-refer.js';
import { installHdblogPreviewImages } from './hdblog-preview.js';
import { installHdblogJavfreeFallback } from './javfree.js';
import { assertAutomaticRequestAllowed } from './request-manager.js';
const installed = new WeakSet();
export function installJavclubPreviewController(document = globalThis.document, location = globalThis.location) {
  if (!document || !/(^|\.)(javclub\.me|hdblog\.me)$/.test(location?.hostname || '') || installed.has(document)) return;
  installed.add(document);
  const run = async () => {
    if (isCloudflareChallengePage(document)) return;
    try {
      assertAutomaticRequestAllowed(location.href);
      const resolved = await installHdblogReferResolver(document, location);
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
  } else void run();
}
