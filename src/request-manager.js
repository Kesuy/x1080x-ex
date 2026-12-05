// Stop automated work when a server explicitly denies access. Never solve
// challenges, switch identities, or try another transport after a denial.
const KEY = 'x1080x-ex:automatic-request-stop:';
const DEFAULT_PAUSE = 15 * 60 * 1000;
const stopped = new Map();
function scope(url) {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (/(^|\.)(javclub\.me|hdblog\.me)$/.test(host)) return 'javclub';
    if (/(^|\.)(pixhost\.(to|cc|org)|pixho\.st)$/.test(host)) return 'pixhost';
    return host;
  } catch { return ''; }
}
export function isJavclubRequestUrl(url) {
  return scope(url) === 'javclub';
}
export function isAutomaticRequestAllowed(url) {
  try { assertAutomaticRequestAllowed(url); return true; }
  catch (error) { if (error?.restricted) return false; throw error; }
}
function header(headers, name) {
  if (typeof headers?.get === 'function') return headers.get(name) || '';
  const line = String(headers || '').split(/\r?\n/).find(v => v.slice(0, v.indexOf(':')).trim().toLowerCase() === name);
  return line ? line.slice(line.indexOf(':') + 1).trim() : '';
}
export function restrictionError(status, message = '服务器限制自动请求，请手动检查网站。') {
  return Object.assign(new Error(message), { status: Number(status || 0), restricted: true });
}
export function stopAutomaticRequests(url, error, headers = '', now = Date.now()) {
  const key = scope(url);
  if (!key) return;
  const retry = header(headers, 'retry-after');
  const until = /^\d+$/.test(retry) ? now + Number(retry) * 1000 : Date.parse(retry);
  const record = { status: error.status, until: Math.max(now + DEFAULT_PAUSE, Number.isFinite(until) ? until : 0) };
  stopped.set(key, record);
  try {
    if (typeof GM_getValue === 'function') {
      const previous = GM_getValue(KEY + key, null);
      if (Number(previous?.until) > record.until) record.until = previous.until;
    }
    if (typeof GM_setValue === 'function') GM_setValue(KEY + key, record);
  } catch { /* local stop still applies */ }
}
export function assertAutomaticRequestAllowed(url, now = Date.now()) {
  const key = scope(url);
  if (!key) return;
  let record = stopped.get(key);
  try {
    const shared = typeof GM_getValue === 'function' ? GM_getValue(KEY + key, null) : null;
    if (Number(shared?.until) > now) record = shared;
  } catch { /* local stop still applies */ }
  if (record) {
    stopped.set(key, record); // no automatic resumption in an already stopped tab
    throw restrictionError(record.status);
  }
}
export function checkAutomaticResponse(url, response) {
  const status = Number(response?.status || 0);
  const headers = response?.headers || response?.responseHeaders;
  const html = String(response?.responseText ?? response?.response ?? '').slice(0, 20000);
  const challenge = /\bchallenge\b/i.test(header(headers, 'cf-mitigated'))
    || /<title[^>]*>\s*(?:Just a moment|Attention Required|One more step)/i.test(html)
    || /id=["'](?:challenge-form|cf-challenge-running)["']/i.test(html)
    || (/sorry,? you have been blocked/i.test(html) && /(?:why have i been blocked|cloudflare ray id|you are unable to access)/i.test(html));
  if (status === 403 || status === 429 || challenge) {
    const error = restrictionError(status, challenge ? '检测到网站验证，自动请求已停止。' : `HTTP ${status}：自动请求已停止。`);
    // Keep the original request stopped on denial; record the actual final
    // response origin as well if the transport followed a redirect.
    stopAutomaticRequests(url, error, headers);
    const finalUrl = response?.finalUrl || response?.responseURL || response?.url;
    if (finalUrl && scope(finalUrl) !== scope(url)) stopAutomaticRequests(finalUrl, error, headers);
    throw error;
  }
}
// Sequential tasks avoid a burst of requests on one page; the shared stop
// state is checked by each actual request, including other tabs.
export async function mapSequential(items, operation) {
  const results = [];
  for (const item of items) results.push(await operation(item));
  return results;
}
