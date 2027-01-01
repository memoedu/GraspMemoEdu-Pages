import {t} from './i18n.js?v=3950eeabce86d051';
import {answerCodeEditor, focusAnswerFormula} from './formula-input.js?v=3950eeabce86d051';

export function focusReaderRoute({path}) {
  return /^\/(?:topic\/[^/]+(?:\/content)?|review\/[^/]+\/[^/]+|banks\/[^/]+(?:\/[^/]+)?|courses\/[^/]+(?:\/progress)?|reviews(?:\/[^/]+)?)$/.test(path);
}

export function freeReadingFocusRoute({path, params}) {
  if (path === '/free-study/reading') return Boolean(params.get('article') || params.get('lute_book'));
  return path === '/reading' && Boolean(params.get('lute_book') || params.get('construction') ||
    (params.get('topic') && (params.get('material') || params.get('progressive') === '1')));
}

const nextLinkSelector = '.learningFocus .focusCompletion > a[href]:not([hidden])';
let nextLocation;

export function focusNextLink(target) {
  return target instanceof Element && target.closest(nextLinkSelector);
}

export function pendingFocusNext() {
  return nextLocation === location.href;
}

function setupFullscreen(button, notice) {
  const surface = document.documentElement;
  const active = () => document.fullscreenElement === surface;
  const supported = () => document.fullscreenEnabled && typeof surface.requestFullscreen === 'function';
  let available = false, requesting = false, failure = '';

  function render() {
    button.hidden = !supported() && !active();
    button.disabled = requesting;
    button.dataset.i18n = active() ? 'focus.exitFullscreen' : 'focus.fullscreen';
    button.textContent = t(button.dataset.i18n);
    notice.textContent = failure ? t(failure) : '';
    notice.hidden = !failure;
  }
  async function change(enter) {
    if (requesting || (enter ? !available || !supported() : !active())) return;
    requesting = true;
    failure = '';
    render();
    try {
      if (enter) await surface.requestFullscreen({navigationUI: 'hide', keyboardLock: 'browser'});
      else await document.exitFullscreen();
    } catch {
      if (available) failure = enter ? 'focus.fullscreenFailed' : 'focus.exitFullscreenFailed';
    } finally {
      requesting = false;
      render();
    }
    // Navigation can finish while the browser is still handling an entry request.
    if (enter && !available && active()) await change(false);
  }
  document.addEventListener('fullscreenchange', () => {
    failure = '';
    if (active()) {
      // Request the key during fullscreen entry so annotation shortcuts received
      // through the desktop bridge also work without their own user activation.
      void navigator.keyboard?.lock?.(['Escape']).then(() => {
        if (!active()) navigator.keyboard.unlock();
      }).catch(() => {});
    } else navigator.keyboard?.unlock?.();
    render();
  });
  window.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.repeat || event.defaultPrevented || !active()
        || document.querySelector('dialog[open], :popover-open')) return;
    void change(false);
  });
  button.addEventListener('click', () => change(!active()));
  return visible => {
    available = visible;
    failure = '';
    if (!visible && active()) void change(false);
    render();
  };
}

const learningSurface = '.appLayout:not([hidden]) .lesson, #portalContent:not([hidden]), .codeExercise';
const answerEditSurface = 'textarea.answerInput, .passageBlankField, .questionInteraction, .formulaInput, .programmingEditor, .codeExercise .cm-content';
const answerEditor = 'textarea.answerInput:not([readonly]), textarea.passageBlankField:not([readonly]), .questionInteraction input[type="text"]:not([readonly]), .questionInteraction textarea:not([readonly]), .programmingEditor .cm-content[contenteditable="true"], .codeExercise .cm-content[contenteditable="true"]';

function answerSource(control) {
  const source = control.matches('.cm-content')
    ? control.closest('.programmingEditor')?.querySelector('textarea.answerInput')
    : control;
  if (!source?.matches('textarea, input[type="text"]')) return null;
  // The workbench also contains stdin and standalone programs. Only the
  // exercise program and fields belonging to a question are answer editors.
  if (source.closest('.codeExercise')) return source.closest('.codeExerciseEditor') ? source : null;
  return source.form || source.closest('.questionInteraction, .passageBlankField') ? source : null;
}

function focusAnswer(root) {
  for (const control of root.querySelectorAll(answerEditor)) {
    const source = answerSource(control);
    if (!source || source.disabled || source.readOnly) continue;
    if (!control.closest(learningSurface) || control.closest('[hidden], [inert]') ||
        control.matches(':disabled, [aria-disabled="true"]')) continue;
    if (control.matches('.formulaSourceHidden')) {
      if (focusAnswerFormula(control)) return true;
      const code = answerCodeEditor(control);
      if (code && visibleControl(code.element)) { code.focus(); return true; }
    }
    if (!availableControl(control)) continue;
    if (control !== document.activeElement) {
      control.focus({preventScroll: true});
      control.setSelectionRange?.(control.value.length, control.value.length);
    }
    if (document.activeElement === control) return true;
  }
  return false;
}

// A newly displayed question gets a caret, while prose keeps document focus.
export function focusLearningPage(root = document, entering = false) {
  if (!document.body.classList.contains('learningFocus') ||
      document.querySelector('dialog[open], :popover-open')) return;
  const active = document.activeElement;
  const source = active && answerSource(active);
  // A disabled CodeMirror surface can retain focus after submission, unlike
  // a native disabled field. Give the page its keyboard navigation back.
  if (source && root.contains(active) && (source.disabled || source.readOnly)) active.blur();
  // Navigation and the reader heading can retain focus while the next page loads.
  // Background updates must respect an editor or a tool the learner is using.
  if (document.activeElement !== document.body && !(entering && active?.matches(
    '#focusToggle, [data-page-key], .historyItem, .stepTitle, [id$="StepTitle"], #stepTitle, .focusNext'))) return;
  if (!focusAnswer(root) && active?.id === 'focusToggle') active.blur();
}

const answerGroups = '.trainingRatings, .choiceActions, .choiceList, .judgmentItem, .structuredAssessmentTable tbody tr';
function answerOptions(group) {
  const selector = group.matches('.trainingRatings, .choiceActions') ? ':scope > button'
    : 'input[type="radio"], input[type="checkbox"]';
  return [...group.querySelectorAll(selector)].filter(visibleControl);
}

function visibleControl(control) {
  return !control.closest('[hidden], [inert]') && control.getClientRects().length
    && getComputedStyle(control).visibility === 'visible';
}

function availableControl(control) {
  return visibleControl(control) && !control.matches(':disabled, [aria-disabled="true"]');
}

function focusAnswerShortcut(event, target, toggle) {
  const space = event.key === ' ';
  const number = /^[1-9]$/.test(event.key) ? Number(event.key) : 0;
  if ((!space && !number) || !document.getSelection()?.isCollapsed) return;
  const emptyEditor = space && target.matches('textarea.answerInput') && !target.value;
  const radio = target.matches('input[type="radio"], input[type="checkbox"]');
  if (target.isContentEditable || (!emptyEditor && target.closest('textarea')) || target.closest('select, audio, video, [role="textbox"], [role="slider"], [role="toolbar"], [role="tablist"]')
      || (target.closest('input') && (!radio || space))) return;
  const learning = learningSurface;
  if (target !== document.body && !target.closest(learning)) return;
  if (target === toggle) return;
  const interactive = target.closest('button, a[href], summary, [role="button"], [role="combobox"]');
  if (interactive && !interactive.matches('.showAnswer')
      && !interactive.closest(answerGroups)) return;
  // Preserve the native Space action when a choice or another button is focused.
  if (space && interactive && !interactive.matches('.showAnswer')) return;

  let control;
  if (space) {
    const buttons = [...document.querySelectorAll('.showAnswer:not([aria-expanded="true"])')]
      .filter(button => button.closest(learning) && availableControl(button));
    control = buttons.includes(interactive) ? interactive : buttons.length === 1 ? buttons[0] : null;
  } else {
    const groups = [...document.querySelectorAll(answerGroups)].filter(group =>
      group.closest(learning) && visibleControl(group) &&
      answerOptions(group).some(availableControl));
    const focused = target.closest(answerGroups);
    const group = groups.includes(focused) ? focused : groups.length === 1 ? groups[0] : null;
    // Preserve each displayed position, including a temporarily disabled option.
    control = group && answerOptions(group)[number - 1];
  }
  if (!control || !availableControl(control)) return;
  event.preventDefault();
  if (number) control.focus({preventScroll: true});
  else if (emptyEditor) target.blur();
  control.click();
}

export function createFocusMode({toolbar, toggle, fullscreen, fullscreenNotice, nextHref, locationChanged, modeChanged, extremeChanged, appearance}) {
  let enabled = false, reading = false, pending = null;
  let extremeAvailable = false, advance = false;
  const extreme = () => enabled && extremeAvailable;
  // Escape belongs to an active answer editor before it belongs to fullscreen,
  // regardless of the learning layout. Fullscreen then sees the consumed event.
  function leaveAnswerEditor(event, formula = false) {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || event.repeat ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        document.querySelector('dialog[open], :popover-open')) return;
    const target = event.target;
    if (!(target instanceof Element) || target.closest('[hidden], [inert]') ||
        !target.closest(learningSurface) || !target.closest(answerEditSurface) ||
        (formula && !target.closest('.formulaInput'))) return;
    event.preventDefault();
    if (formula) event.stopPropagation();
    document.activeElement?.blur();
  }
  // The rich formula editor consumes Escape internally. Handle its exit before
  // that keymap so the following arrow can turn the learning page.
  window.addEventListener('keydown', event => leaveAnswerEditor(event, true), true);
  window.addEventListener('keydown', event => leaveAnswerEditor(event));
  const showFullscreen = setupFullscreen(fullscreen, fullscreenNotice);
  const readerView = () => reading ? document.querySelector('#portalContent .readerView') : null;
  const render = () => {
    if (document.body.classList.contains('learningFocus') !== enabled) {
      document.body.classList.toggle('learningFocus', enabled);
      modeChanged?.();
    }
    toggle.textContent = t(enabled ? 'focus.exit' : 'focus.enter');
    toggle.setAttribute('aria-pressed', String(enabled));
    toggle.title = enabled ? t('focus.answerShortcut') : '';
    appearance.focus(enabled && !toolbar.hidden ? readerView() : null);
  };
  function readerHref(href, active = enabled) {
    const [path, search] = href.split('?');
    const params = new URLSearchParams(search);
    if (active) params.set('focus', '1');
    else params.delete('focus');
    return path + (params.size ? '?' + params : '');
  }
  function syncActions() {
    for (const action of document.querySelectorAll('.focusCompletion')) syncAction(action);
  }
  function clearNext() {
    pending = null;
    for (const next of document.querySelectorAll('.focusCompletion > .focusNext[href]')) {
      next.removeAttribute('href');
      next.hidden = true;
    }
  }
  function syncAction(action) {
    if (action.closest('[hidden], [inert]')) return;
    if (action.dataset.automatic) {
      if (!extreme() || !advance) return;
      const [status, retry] = action.children;
      const origin = location.href;
      status.textContent = t('focus.finding');
      retry.hidden = true;
      const request = pending ||= nextHref();
      const current = () => pending === request && action.isConnected && origin === location.href && advance;
      request.then(href => {
        if (!current()) return;
        const target = href && new URL(readerHref(href), origin).href;
        if (target && target !== origin) {
          advance = false;
          nextLocation = target;
          location.replace(target);
          return;
        }
        status.textContent = t('focus.noNext');
        retry.hidden = false;
      }, () => {
        if (!current()) return;
        status.textContent = t('focus.lookupFailed');
        retry.hidden = false;
      });
      return;
    }
    const [fallback, next, retry] = action.children;
    const showNext = href => {
      if (href) next.href = readerHref(href);
      else next.removeAttribute('href');
      // Keep the return action if the learner has already tabbed to it.
      if (extreme()) fallback.hidden = true;
      else if (!action.hasAttribute('data-keep-fallback')) {
        fallback.hidden = enabled && Boolean(href) && document.activeElement !== fallback;
        fallback.classList.toggle('primaryButton', enabled || !href);
        fallback.classList.toggle('secondaryButton', !enabled && Boolean(href));
      }
      next.hidden = !href;
    };
    showNext(next.getAttribute('href'));
    retry.hidden = true;
    const request = pending ||= nextHref();
    const current = () => pending === request && action.isConnected;
    request.then(href => {
      if (current()) showNext(href);
    }, () => {
      if (!current()) return;
      showNext(null);
      retry.hidden = false;
    });
  }
  function setEnabled(active) {
    const restorePosition = appearance.position(readerView());
    const wasExtreme = extreme();
    enabled = active;
    clearNext();
    history.replaceState(history.state, '', readerHref(location.hash));
    locationChanged();
    for (const link of document.querySelectorAll('.lessonProgressLinks a[href], a[data-reader-page][href]')) {
      link.href = readerHref(link.getAttribute('href'));
    }
    render();
    restorePosition?.();
    if (wasExtreme !== extreme()) extremeChanged?.();
    if (active) focusLearningPage(document, true);
    syncActions();
  }
  toggle.addEventListener('click', () => setEnabled(!enabled));
  window.addEventListener('keydown', event => {
    if (!enabled || toolbar.hidden || event.defaultPrevented || event.isComposing || event.repeat ||
        event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = event.target;
    if (!(target instanceof Element) || target.closest('[hidden], [inert]') ||
        document.querySelector('dialog[open], :popover-open')) return;
    if (event.altKey) {
      if (event.code === 'KeyA' && focusAnswer(document)) event.preventDefault();
      return;
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
      focusAnswerShortcut(event, target, toggle);
      return;
    }
    if (target.isContentEditable ||
        target.closest('input, textarea, select, audio, video, [role="textbox"], [role="slider"], [role="toolbar"], [role="tablist"]') ||
        (target !== document.body && !toolbar.contains(target) && !target.closest('#lessonContent, #portalContent'))) return;
    // An embedded exercise can have its own pager before the outer lesson controls.
    const controls = document.querySelectorAll(`[data-page-key="${event.key}"]`);
    const page = [...controls].find(button => button.closest(learningSurface) && visibleControl(button));
    const control = page || (event.key === 'ArrowRight' && [...document.querySelectorAll('.focusCompletion > .focusNext[href]')]
      .find(link => link.closest(learningSurface) && availableControl(link)));
    if (!control || control.matches(':disabled, [aria-disabled="true"]')) return;
    event.preventDefault();
    document.getSelection()?.removeAllRanges();
    if (target !== document.body) target.blur();
    control.click();
  });
  function show(visible, reader = false) {
    reading = reader && visible;
    toolbar.hidden = !visible;
    appearance.show(reader);
    showFullscreen(visible);
    if (!visible) enabled = extremeAvailable = advance = false;
    render();
    if (visible) {
      syncActions();
      if (enabled) focusLearningPage();
    }
  }
  return {
    start(route, continuing = false) {
      nextLocation = undefined;
      extremeAvailable = advance = false;
      reading = false;
      pending = null;
      const supported = Boolean(route && (focusReaderRoute(route) || freeReadingFocusRoute(route)));
      enabled = supported && route.params.get('focus') === '1';
      appearance.show(false);
      if (!continuing) toolbar.hidden = true;
      showFullscreen(supported);
      render();
    },
    configureExtreme(autoAdvance) {
      extremeAvailable = true;
      advance = autoAdvance;
      render();
    },
    extreme,
    advancing: () => extreme() && advance,
    show,
    readingReady(route) {
      if (toolbar.hidden) enabled = route.params.get('focus') === '1';
      show(true, true);
    },
    readerHref,
    invalidateNext() { pending = null; },
    refreshNext() {
      clearNext();
      syncActions();
    },
    completion(fallback, {keepFallback = false, review = false} = {}) {
      const action = document.createElement('span');
      action.className = 'focusCompletion';
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'textButton';
      retry.textContent = t('focus.retry');
      retry.addEventListener('click', () => {
        retry.hidden = true;
        pending = null;
        syncAction(action);
      });
      retry.hidden = true;
      if (extreme() && !review) {
        action.dataset.automatic = 'true';
        const status = document.createElement('span');
        status.setAttribute('role', 'status');
        status.textContent = t('学习完成');
        action.append(status, retry);
      } else {
        if (keepFallback) action.setAttribute('data-keep-fallback', '');
        const next = document.createElement('a');
        next.className = 'primaryButton focusNext';
        next.textContent = t(extreme() && review ? '下一页' : 'focus.next');
        if (extreme() && review) next.dataset.pageKey = 'ArrowRight';
        if (extreme()) fallback.hidden = true;
        next.addEventListener('click', event => {
          if (!enabled || event.defaultPrevented || event.button !== 0 ||
              event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          nextLocation = next.href;
        });
        next.hidden = true;
        action.append(fallback, next, retry);
      }
      queueMicrotask(() => { if (action.isConnected && !toolbar.hidden) syncAction(action); });
      return action;
    },
  };
}
