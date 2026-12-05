import {t} from './i18n.js?v=efba1755aac0975f';

const fullscreenExitPreference = 'graspmemoedu:focus-exit-with-fullscreen';
let exitWithFullscreen = false;

export function focusExitWithFullscreen() {
  try { return localStorage.getItem(fullscreenExitPreference) === 'on'; }
  catch { return exitWithFullscreen; }
}

export function setFocusExitWithFullscreen(enabled) {
  exitWithFullscreen = enabled;
  try { localStorage.setItem(fullscreenExitPreference, enabled ? 'on' : 'off'); }
  catch { /* Keep the preference for this page session. */ }
}

export function focusReaderRoute({path, params}) {
  return /^\/(?:topic\/[^/]+|review\/[^/]+\/[^/]+)$/.test(path)
    || (/^\/banks\/[^/]+\/[^/]+$/.test(path) && params.get('review') !== '1' && params.get('card') !== '1');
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

export function createFocusMode({toolbar, toggle, fullscreen, fullscreenNotice, nextHref, locationChanged, modeChanged, appearance}) {
  let enabled = false, reading = false, pending = null;
  let nativeActive = false, requesting = false, fullscreenFailed = false;
  const surface = document.documentElement;
  const readerView = () => reading ? document.querySelector('#portalContent .readerView') : null;
  const canFullscreen = () => document.fullscreenEnabled && typeof surface.requestFullscreen === 'function';
  const render = () => {
    if (document.body.classList.contains('learningFocus') !== enabled) {
      document.body.classList.toggle('learningFocus', enabled);
      modeChanged?.();
    }
    toggle.textContent = t(enabled ? 'focus.exit' : 'focus.enter');
    toggle.setAttribute('aria-pressed', String(enabled));
    const hideFullscreen = !enabled || nativeActive || !canFullscreen();
    if (hideFullscreen && document.activeElement === fullscreen && !toolbar.hidden) toggle.focus({preventScroll: true});
    fullscreen.hidden = hideFullscreen;
    fullscreen.disabled = requesting;
    const message = !canFullscreen() ? t('focus.fullscreenUnavailable') : fullscreenFailed ? t('focus.fullscreenFailed') : '';
    if (fullscreenNotice.textContent !== message) fullscreenNotice.textContent = message;
    fullscreenNotice.hidden = !enabled || !message || (reading && !canFullscreen());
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
  function syncAction(action) {
    if (action.closest('[hidden]')) return;
    const [fallback, next, retry] = action.children;
    const showNext = href => {
      if (href) next.href = readerHref(href);
      else next.removeAttribute('href');
      // Keep the return action if the learner has already tabbed to it.
      if (!action.hasAttribute('data-keep-fallback')) {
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
    enabled = active;
    pending = null;
    fullscreenFailed = false;
    history.replaceState(history.state, '', readerHref(location.hash));
    locationChanged();
    for (const link of document.querySelectorAll('.lessonProgressLinks a[href], a[data-reader-page][href]')) {
      link.href = readerHref(link.getAttribute('href'));
    }
    render();
    restorePosition?.();
    syncActions();
  }
  function closeFullscreen() {
    if (nativeActive && document.fullscreenElement === surface) {
      void document.exitFullscreen().then(syncNativeFullscreen, () => {});
    }
  }
  function syncNativeFullscreen() {
    const active = document.fullscreenElement === surface;
    if (active === nativeActive) return;
    nativeActive = active;
    if (!active && enabled && focusExitWithFullscreen()) setEnabled(false);
    else if (active && !enabled) closeFullscreen();
    else render();
  }
  async function openFullscreen() {
    if (!enabled || requesting || !canFullscreen() || document.fullscreenElement === surface) return;
    requesting = true;
    fullscreenFailed = false;
    render();
    try {
      await surface.requestFullscreen({navigationUI: 'hide'});
      syncNativeFullscreen();
    } catch {
      fullscreenFailed = enabled;
    } finally {
      requesting = false;
      render();
    }
  }
  document.addEventListener('fullscreenchange', syncNativeFullscreen, true);
  window.addEventListener('resize', syncNativeFullscreen);
  window.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || !enabled || !nativeActive
        || document.querySelector('dialog[open], :popover-open')) return;
    closeFullscreen();
  });
  toggle.addEventListener('click', () => {
    setEnabled(!enabled);
    if (enabled) void openFullscreen();
    else closeFullscreen();
  });
  fullscreen.addEventListener('click', openFullscreen);
  function show(visible, reader = false) {
    reading = reader && visible;
    toolbar.hidden = !visible;
    appearance.show(reader);
    if (!visible) {
      enabled = false;
      closeFullscreen();
    }
    render();
    if (visible) syncActions();
  }
  return {
    start(route, continuing = false) {
      nextLocation = undefined;
      reading = false;
      pending = null;
      enabled = Boolean(route && (focusReaderRoute(route) || freeReadingFocusRoute(route)) && route.params.get('focus') === '1');
      appearance.show(false);
      if (!continuing) toolbar.hidden = true;
      if (!enabled) closeFullscreen();
      render();
    },
    show,
    readingReady(route) {
      if (toolbar.hidden) enabled = route.params.get('focus') === '1';
      show(true, true);
    },
    readerHref,
    invalidateNext() { pending = null; },
    completion(fallback, {keepFallback = false} = {}) {
      const action = document.createElement('span');
      action.className = 'focusCompletion';
      if (keepFallback) action.setAttribute('data-keep-fallback', '');
      const next = document.createElement('a');
      next.className = 'primaryButton';
      next.textContent = t('focus.next');
      next.addEventListener('click', event => {
        if (!enabled || event.defaultPrevented || event.button !== 0 ||
            event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        nextLocation = next.href;
      });
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'textButton';
      retry.textContent = t('focus.retry');
      retry.addEventListener('click', () => {
        retry.hidden = true;
        pending = null;
        syncAction(action);
      });
      next.hidden = retry.hidden = true;
      action.append(fallback, next, retry);
      queueMicrotask(() => { if (action.isConnected && !toolbar.hidden) syncAction(action); });
      return action;
    },
  };
}
