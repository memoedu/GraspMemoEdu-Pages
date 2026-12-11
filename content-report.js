import {t} from './i18n.js?v=08d67ca5361946d0';
import {bindTopicCode} from './code-blocks.js?v=08d67ca5361946d0';

const blocks = new WeakMap();
const helpBlocks = new WeakMap();
const actionHosts = new WeakMap();
const reportPreference = 'graspmemoedu:typo-report-settings';
const legacyPromptPreference = 'graspmemoedu:selection-report-prompt';
export const correctionShortcuts = [
  ['primary-enter', 'Ctrl / ⌘ + Enter'],
  ['primary-shift-enter', 'Ctrl / ⌘ + Shift + Enter'],
  ['alt-enter', 'Alt / ⌥ + Enter'],
  ['off', ''],
];
let helpPolicy = null, showHelp = null;
let readingButton = null;
export function installReadingPageToggle(factory) { readingButton = factory; }
export function readingPageToggle(topic, page, title) { return readingButton?.(topic, page, title); }
export function markablePage(element, topic, page, part = 'body') {
  element.dataset.markingBlock = '';
  element.dataset.markingKey = ['page', ...[topic, page, part].map(encodeURIComponent)].join('/');
  element.dataset.markingRoute = '#/topic/' + encodeURIComponent(topic);
  bindTopicCode(element, topic, page, part);
  return element;
}
export function visibleContentTopics() {
  return [...new Set([...document.querySelectorAll('[data-help-block]')]
    .filter(element => !element.closest('[hidden]') && element.getClientRects().length)
    .map(element => helpBlocks.get(element)?.topic_id).filter(Boolean))];
}
export function helpableContent(element, context, contentBlockId, contentVersion) {
  if (!contentVersion || !context.topic_id) return element;
  element.dataset.helpBlock = contentBlockId;
  helpBlocks.set(element, {...context, content_block_id: contentBlockId, content_version: contentVersion});
  const readingTopic = context.reading_topic || (!context.bank_id && context.topic_id);
  if (readingTopic) {
    markablePage(element, readingTopic, context.reading_page || contentBlockId, context.reading_part);
    const button = readingPageToggle(readingTopic, context.reading_page || contentBlockId, context.reading_title);
    if (button && (!context.reading_part || context.reading_part === 'body')) {
      const holder = document.createElement('div');
      holder.className = 'progressivePageActions';
      holder.append(button); element.prepend(holder);
    }
  }
  updateHelpButton(element);
  return element;
}
export function placeContentActions(element, host) {
  actionHosts.set(element, host);
  for (const actions of element.querySelectorAll(':scope > .contentReportActions, :scope > .trainingNotebookActions, :scope > .progressivePageActions')) host.append(actions);
}
function updateHelpButton(element) {
  const host = actionHosts.get(element) || element;
  let actions = host.querySelector(':scope > [data-content-actions]');
  if (!helpPolicy?.()?.features?.includes('request_help')) { actions?.remove(); return; }
  if (actions) return;
  actions = document.createElement('div'); actions.className = 'contentReportActions'; actions.dataset.contentActions = 'true';
  const toggle = document.createElement('button');
  toggle.type = 'button'; toggle.className = 'contentReportToggle'; toggle.textContent = '?';
  toggle.setAttribute('aria-label', t('portal.question.help.78'));
  const menu = document.createElement('div'); menu.className = 'contentReportMenu';
  function setOpen(open) {
    menu.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  }
  setOpen(false);
  actions.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') setOpen(true); });
  actions.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse' && !menu.contains(document.activeElement)) setOpen(false);
  });
  toggle.addEventListener('click', event => setOpen(event.pointerType === 'mouse' || menu.hidden));
  actions.addEventListener('focusout', event => {
    if (!actions.contains(event.relatedTarget)) setOpen(false);
  });
  actions.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || menu.hidden) return;
    event.stopPropagation();
    toggle.focus(); setOpen(false);
  });
  for (const kind of ['quality', 'help']) {
    const action = document.createElement('button'); action.type = 'button';
    action.className = `textButton ${kind === 'quality' ? 'contentQualityButton' : 'requestHelpButton'}`;
    action.dataset.helpAction = kind; action.textContent = t(kind === 'quality' ? 'help.quality' : 'help.request');
    action.addEventListener('click', () => {
      toggle.focus(); setOpen(false);
      showHelp?.({...helpBlocks.get(element), kind});
    });
    menu.append(action);
  }
  actions.append(toggle, menu);
  if (host === element) element.prepend(actions); else host.append(actions);
}
export function installHelpRequests(getAccess, open) {
  helpPolicy = getAccess; showHelp = open;
  return {refresh() { document.querySelectorAll('[data-help-block]').forEach(updateHelpButton); }};
}
export function reportableContent(element, context, contentBlockId, contentVersion) {
  if (!contentVersion || !context.topic_id) return element;
  element.dataset.reportBlock = contentBlockId;
  blocks.set(element, {...context, correction: {content_block_id: contentBlockId, content_version: contentVersion}});
  return helpableContent(element, context, contentBlockId, contentVersion);
}

export function learningSelectionBlock(node) {
  return (node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement)?.closest('[data-help-block]');
}

// Blanks replace author markers in the live DOM. Restore the markers in a
// detached range clone so the reported character offsets match stored HTML.
function rangeText(range) {
  const fragment = range.cloneContents();
  fragment.querySelectorAll('[data-content-actions], [data-help-action]').forEach(action => action.remove());
  for (const math of fragment.querySelectorAll('[data-math-source]')) math.replaceWith(document.createTextNode(math.dataset.mathSource));
  for (const input of fragment.querySelectorAll('[data-blank-id]')) input.replaceWith(document.createTextNode(`{{blank:${input.dataset.blankId}}}`));
  return fragment.textContent;
}

export function installContentReporting(showFeedback) {
  const settings = {enabled: false, focus: false, prompt: true, shortcut: correctionShortcuts[0][0]};
  try {
    const saved = JSON.parse(localStorage.getItem(reportPreference)) ?? {};
    settings.enabled = saved.enabled === true;
    settings.focus = saved.focus === true;
    settings.prompt = saved.prompt ?? (localStorage.getItem(legacyPromptPreference) !== 'off');
    if (correctionShortcuts.some(([value]) => value === saved.shortcut)) settings.shortcut = saved.shortcut;
  } catch { /* Storage may be disabled or contain invalid JSON. */ }

  const prompt = document.createElement('div');
  prompt.className = 'reportSelectionPrompt';
  prompt.hidden = true;
  const button = document.createElement('button');
  button.type = 'button'; button.className = 'reportSelectionButton'; button.id = 'reportSelectionButton';
  button.textContent = t('correction.report');
  const dismiss = document.createElement('button');
  dismiss.type = 'button'; dismiss.className = 'reportSelectionDismiss'; dismiss.textContent = '×';
  dismiss.setAttribute('aria-label', t('correction.disable'));
  prompt.append(button, dismiss);

  const confirmation = document.createElement('dialog');
  confirmation.className = 'feedbackDialog reportSelectionConfirmation';
  const title = document.createElement('h2');
  title.id = 'reportSelectionConfirmationTitle'; title.textContent = t('correction.disableConfirm');
  confirmation.setAttribute('aria-labelledby', title.id);
  const actions = document.createElement('div');
  actions.className = 'dialogActions';
  const cancel = document.createElement('button');
  cancel.type = 'button'; cancel.className = 'secondaryButton'; cancel.autofocus = true;
  cancel.textContent = t('portal.cancel.125');
  const disable = document.createElement('button');
  disable.type = 'button'; disable.className = 'primaryButton';
  disable.textContent = t('correction.disable');
  actions.append(cancel, disable); confirmation.append(title, actions);
  document.body.append(prompt, confirmation);

  let captured = null;
  const clear = () => { captured = null; prompt.hidden = true; };
  const available = () => settings.enabled && (settings.focus || !document.body.classList.contains('learningFocus'));
  const blockOf = node => (node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement)?.closest('[data-report-block]');
  function capture() {
    const selection = document.getSelection();
    if (!selection?.rangeCount || selection.isCollapsed) return null;
    const range = selection.getRangeAt(0), block = blockOf(range.startContainer);
    const insideMath = node => (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement)?.closest('[data-math-source]');
    if (insideMath(range.startContainer) || insideMath(range.endContainer)) return null;
    if (!block || block !== blockOf(range.endContainer) || !blocks.has(block) || block.closest('[hidden]')) return null;
    const exact = rangeText(range);
    if (!exact.trim() || [...exact].length > 2000) return null;
    const before = document.createRange(), after = document.createRange();
    before.selectNodeContents(block); before.setEnd(range.startContainer, range.startOffset);
    after.selectNodeContents(block); after.setStart(range.endContainer, range.endOffset);
    const prefix = [...rangeText(before)], suffix = [...rangeText(after)];
    const context = blocks.get(block);
    return {...context, correction: {...context.correction, quote: {
      exact, prefix: prefix.slice(-50).join(''), suffix: suffix.slice(0, 50).join(''),
      start: prefix.length, end: prefix.length + [...exact].length,
    }}};
  }
  function open(context) {
    if (!context || !available()) return;
    clear();
    showFeedback(context);
  }
  function updatePrompt() {
    if (!available() || !settings.prompt || document.querySelector('dialog[open]')) { clear(); return; }
    captured = capture(); prompt.hidden = !captured;
  }
  function updateSettings(changes) {
    Object.assign(settings, changes);
    try { localStorage.setItem(reportPreference, JSON.stringify(settings)); } catch { /* Keep settings for this page session. */ }
    updatePrompt();
  }
  function matchesShortcut(event) {
    if (!available() || event.defaultPrevented || event.isComposing || event.repeat || event.key !== 'Enter') return false;
    if (settings.shortcut === 'alt-enter') return event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;
    if (settings.shortcut === 'off') return false;
    return event.ctrlKey !== event.metaKey && !event.altKey && event.shiftKey === (settings.shortcut === 'primary-shift-enter');
  }
  document.addEventListener('selectionchange', updatePrompt);
  prompt.addEventListener('pointerdown', event => event.preventDefault());
  button.addEventListener('click', () => open(captured));
  dismiss.addEventListener('click', () => confirmation.showModal());
  cancel.addEventListener('click', () => confirmation.close());
  disable.addEventListener('click', () => { updateSettings({enabled: false}); confirmation.close(); });
  confirmation.addEventListener('close', updatePrompt);
  document.addEventListener('keydown', event => {
    if (!matchesShortcut(event) || document.querySelector('dialog[open]')
      || event.target.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"])')) return;
    const context = capture();
    if (context) { event.preventDefault(); event.stopPropagation(); open(context); }
  }, true);
  window.addEventListener('hashchange', clear);
  return {
    clear,
    refresh: updatePrompt,
    get settings() { return {...settings}; },
    updateSettings,
    matchesShortcut,
  };
}
