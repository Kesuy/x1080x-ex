import { DOWNLOAD_ICON_PATH } from './download-icon.js';
const MODERN_RESOURCE_ACTIONS_ID = 'x1080x-ex-resource-actions';
const ACTION_ORDER = [
  'x1080x-ex-download',
  'x1080x-ex-agaghhh-hdblog-search',
  'x1080x-ex-agaghhh-preview-toggle',
  'x1080x-ex-agaghhh-copy-code',
];

function favoriteButton(actions) {
  // Preview 快捷开关也使用 aria-pressed，但它位于脚本自己的快捷操作组内。
  // 只把组外的原站收藏按钮当作锚点，否则 insertBefore 会引用嵌套节点而报错。
  return [...(actions?.querySelectorAll(
    '.button.dock-side, button.dock-side, button[aria-pressed], .dock-side'
  ) || [])].find((element) => !element.closest('#' + MODERN_RESOURCE_ACTIONS_ID)) || null;
}

export function renderModernDownloadButton(button, state = 'idle', count = '') {
  const key = `${state}:${count}`;
  if (button.dataset.downloadRender === key && button.querySelector('svg')) return;
  button.dataset.downloadRender = key;
  button.dataset.downloadState = state;
  const svg = button.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [name, value] of Object.entries({ viewBox: '0 0 24 24', width: count ? '13' : '19', height: count ? '13' : '19', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', 'data-icon': state })) svg.setAttribute(name, value);
  const path = button.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', state === 'done' ? 'm5 12 4 4L19 6'
    : state === 'error' ? 'M12 4 2 21h20L12 4m0 6v5m0 3v.1'
      : DOWNLOAD_ICON_PATH);
  svg.append(path);
  const children = [svg];
  if (count) {
    const badge = button.ownerDocument.createElement('span');
    badge.setAttribute('data-download-count', '');
    badge.textContent = count;
    Object.assign(badge.style, { fontSize: '10px', lineHeight: '12px', fontWeight: '600' });
    children.push(badge);
  }
  button.replaceChildren(...children);
  button.style.background = state === 'error' ? '#a96b26' : state === 'done' ? '#257b61' : '#398bd4';
}

export function ensureModernDownloadStatus(document) {
  const header = document?.querySelector('.thread-header');
  if (!header) return null;
  const row = header.querySelector('.thread-header-nums') || header;
  const actions = row.querySelector('.thread-header-actions');
  let status = document.getElementById('x1080x-ex-download-status');
  if (!status) {
    status = document.createElement('span');
    status.id = 'x1080x-ex-download-status';
    status.setAttribute('role', 'status');
    Object.assign(status.style, {
      flex: '1 1 0px',
      width: '0',
      minWidth: '0',
      contain: 'inline-size',
      fontSize: '12px',
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      alignSelf: 'center',
    });
  }
  // Reserve the available space before the actions from the idle state onward.
  // Text must never add width after the right-aligned toolbar.
  if (actions) {
    if (status.parentElement !== row || status.nextElementSibling !== actions) row.insertBefore(status, actions);
  } else if (status.parentElement !== row) row.prepend(status);
  return status;
}

export function ensureModernResourceActionGroup(document) {
  const title = document?.querySelector('.thread-header h1');
  if (!title) return null;
  const actions = title.closest('.thread-header').querySelector('.thread-actions');

  let group = document.getElementById(MODERN_RESOURCE_ACTIONS_ID);
  if (!group) {
    group = document.createElement('div');
    group.id = MODERN_RESOURCE_ACTIONS_ID;
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', '资源快捷操作');
    Object.assign(group.style, {
      display: 'inline-flex',
      width: 'max-content',
      alignSelf: 'center',
      justifySelf: 'end',
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: '8px',
      flex: '0 0 auto',
      minWidth: '0',
      whiteSpace: 'nowrap',
      verticalAlign: 'middle',
    });
  }

  // The title may render before the native toolbar. Keep the same compact
  // group and its listeners when the toolbar arrives.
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

export function placeModernResourceActionButton(document, button) {
  if (!button) return false;
  const group = ensureModernResourceActionGroup(document);
  if (!group) return false;

  const width = button.id === 'x1080x-ex-download' ? '44px' : '38px';
  Object.assign(button.style, {
    float: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width,
    minWidth: width,
    maxWidth: width,
    height: '36px',
    minHeight: '36px',
    maxHeight: '36px',
    padding: '0',
    boxSizing: 'border-box',
    margin: '0',
    flex: '0 0 auto',
    verticalAlign: 'middle',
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
