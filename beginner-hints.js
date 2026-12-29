import {t} from './i18n.js?v=11458eed337fdbcb';

const icons = {success: '✓', incorrect: '×', warning: 'Ⅱ', info: 'i', schedule: '◷'};
const seenEvents = new Set();
let region, timer, frame, pending;
const routePath = url => new URL(url).hash.split('?')[0];

function hideLearningHint() {
  clearTimeout(timer);
  cancelAnimationFrame(frame);
  region?.replaceChildren();
}

export function clearLearningHint() {
  pending = null;
  hideLearningHint();
}

window.addEventListener('hashchange', event => {
  if (routePath(event.oldURL) !== routePath(event.newURL)) clearLearningHint();
});
document.addEventListener('visibilitychange', () => {
  if (pending && !document.hidden) showLearningHint();
});

export function learningHint(access, message, eventId, tone = 'info') {
  if (access?.beginner_mode_enabled !== true || !message) return;
  const event = eventId && `${access.learner_id}:${eventId}`;
  if (seenEvents.has(event) || (event && event === pending?.event)) return;
  actionHint(message, tone, event);
}

export function actionHint(message, tone, event) {
  pending = {message, event, tone, path: routePath(location.href)};
  if (!document.hidden) showLearningHint();
}

function showLearningHint() {
  const hint = pending;
  if (hint.path !== routePath(location.href)) { clearLearningHint(); return; }
  if (!region) {
    region = document.createElement('div');
    region.className = 'beginnerHint';
    region.setAttribute('role', 'status');
    region.setAttribute('aria-atomic', 'true');
    document.body.append(region);
  }
  hideLearningHint();
  frame = requestAnimationFrame(() => {
    if (document.hidden) return;
    if (hint.path !== routePath(location.href)) { clearLearningHint(); return; }
    pending = null;
    if (hint.event) {
      seenEvents.add(hint.event);
      if (seenEvents.size > 64) seenEvents.delete(seenEvents.values().next().value);
    }
    const icon = document.createElement('span');
    icon.className = 'beginnerHintIcon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = icons[hint.tone];
    const label = document.createElement('span');
    label.textContent = hint.message;
    region.dataset.tone = hint.tone;
    region.replaceChildren(icon, label);
    timer = setTimeout(hideLearningHint, 4500);
  });
}

export function practiceHint(access, feedback, completionKey) {
  const effect = feedback.learning_effect || {};
  const messages = [];
  let tone = 'success';
  if (effect.queue_added > 0) {
    const key = effect.queue_added === 1 ? 'beginner.queueOne' : effect.queue_added === 2 ? 'beginner.queueTwo' : 'beginner.queue';
    messages.push(t(key, {count: effect.queue_added}));
  } else if (feedback.correct === false) {
    messages.push(t('beginner.incorrect'));
  }
  if (feedback.correct === false) tone = 'incorrect';
  if (effect.paused) messages.push(t('beginner.paused'));
  else if (effect.target_added > 0) messages.push(t('beginner.target', {count: effect.target_added}));
  if (effect.example_passed) messages.push(t('beginner.examplePassed'));
  else if (completionKey) messages.push(t(completionKey));
  learningHint(access, messages.join(' '), feedback.submission_id, tone);
}

// One delegated tooltip also covers buttons created after navigation. Prefer the
// action's accessible name, never copy markup or an entire question into a hint.
export function installButtonHints() {
  const tip = document.createElement('div');
  tip.className = 'actionTooltip';
  tip.setAttribute('role', 'tooltip');
  let target, timer, focusFrame;
  function hide() {
    if (!target) return;
    clearTimeout(timer);
    cancelAnimationFrame(focusFrame);
    focusFrame = undefined;
    target = undefined;
    tip.remove();
  }
  function show(button) {
    if (!button.isConnected || !button.getClientRects().length) return;
    const label = button.dataset.hint || button.title || button.getAttribute('aria-label') || button.innerText.trim();
    if (!label || label.length > 160) return;
    tip.textContent = label;
    const shortcuts = button.getAttribute('aria-keyshortcuts') ||
      (button.matches('.sourceCodeRun') && button.closest('.sourceCodeBlock')?.querySelector('.sourceCodeEditor:not([hidden])')
        ? 'Control+Enter Meta+Enter' : '');
    if (shortcuts) {
      const keys = document.createElement('kbd');
      keys.textContent = shortcuts.replaceAll('Control+', 'Ctrl+').replaceAll('Meta+', '⌘+')
        .replaceAll('ArrowDown', '↓').replaceAll('Escape', 'Esc').replaceAll(' ', ' / ');
      tip.append(keys);
    }
    (button.closest('dialog[open]') || document.body).append(tip);
    const rect = button.getBoundingClientRect();
    const left = rect.left + (rect.width - tip.offsetWidth) / 2;
    const x = Math.max(6, Math.min(innerWidth - tip.offsetWidth - 6, left));
    const anchor = rect.left + rect.width / 2 - x;
    const above = rect.top - tip.offsetHeight - 12;
    tip.style.left = x + 'px';
    tip.style.setProperty('--tip-anchor', anchor + 'px');
    tip.toggleAttribute('data-below', above < 6);
    tip.style.top = (above >= 6 ? above : Math.min(innerHeight - tip.offsetHeight - 6, rect.bottom + 12)) + 'px';
  }
  function enter(event) {
    const button = event.target.closest?.('button, [data-hint]');
    if (!button || button === target || event.pointerType === 'touch' ||
        (event.type === 'focusin' && !button.matches(':focus-visible')) ||
        // The shared board positions its own label below the open action icons.
        button.matches('[role=tab], .historyItem, .coursePercent, .sequenceTab, .inkEdgeTray .inkTool') ||
        button.closest('.codeFileTree, .cm-editor')) return;
    hide();
    target = button;
    // Tab can scroll an overflow pane into view. Position after that scroll.
    if (event.type === 'focusin') {
      focusFrame = requestAnimationFrame(() => {
        focusFrame = undefined;
        show(button);
      });
    } else timer = setTimeout(() => show(button), 280);
  }
  for (const type of ['pointerover', 'focusin']) document.addEventListener(type, enter);
  for (const type of ['pointerout', 'focusout']) document.addEventListener(type, event => {
    if (target?.contains(event.target) && !target.contains(event.relatedTarget)) hide();
  });
  for (const type of ['pointerdown', 'keydown']) document.addEventListener(type, hide, true);
  document.addEventListener('scroll', () => {
    if (focusFrame === undefined) hide();
  }, true);
  window.addEventListener('hashchange', hide);
  window.addEventListener('resize', hide);
  window.addEventListener('blur', hide);
}
