import {t} from './i18n.js?v=5c5437d7e0ea05f0';

const storageKey = 'gme-reading-appearance';
const literatureDefaults = {format: 'pages', spread: 'auto', fastread: 'on', speed: '0.8'};
const literatureOptions = {
  format: {initial: 'scroll', values: ['scroll', 'pages', 'vertical']},
  spread: {initial: 'auto', values: ['auto', 'single', 'double']},
  fastread: {initial: 'off', values: ['off', 'on']},
  speed: {initial: '1', values: ['0.6', '0.8', '1', '1.2', '1.5', '2']},
};

export function readingThemePreferences(scope, stored = {}) {
  const fields = scope === 'literature' ? {...options, ...literatureOptions} : options;
  return Object.fromEntries(Object.entries(fields).map(([key, {initial, values}]) =>
    [key, values.includes(stored?.[key]) ? stored[key] :
      (scope === 'literature' ? literatureDefaults[key] ?? initial : initial)]));
}

const options = {
  theme: {initial: 'paper', values: ['paper', 'white']},
  size: {initial: 'medium', values: ['small', 'medium', 'large']},
  measure: {initial: 'standard', values: ['narrow', 'standard', 'wide', 'wider', 'widest']},
};

export function createReadingAppearance(before) {
  let scope;
  let view;
  const sessions = new Map();
  const keyFor = name => name === 'default' ? storageKey : storageKey + '-' + name;
  function preferencesFor(name) {
    if (!sessions.has(name)) {
      let saved;
      try { saved = JSON.parse(localStorage.getItem(keyFor(name))); }
      catch { /* Use the reader's defaults when storage is unavailable. */ }
      sessions.set(name, readingThemePreferences(name, saved));
    }
    return sessions.get(name);
  }

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'textButton readerSettingsButton';
  button.dataset.i18n = 'reader.appearance';
  button.textContent = t('reader.appearance');
  const panel = document.createElement('div');
  panel.id = 'readerAppearance';
  panel.className = 'readerSettings';
  panel.setAttribute('popover', 'auto');
  panel.setAttribute('role', 'group');
  button.setAttribute('popovertarget', panel.id);
  panel.setAttribute('aria-labelledby', 'readerAppearanceButton');
  button.id = 'readerAppearanceButton';

  const groups = new Map();
  const status = document.createElement('span');
  status.setAttribute('role', 'status');
  for (const [key, {values}] of Object.entries({...options, ...literatureOptions})) {
    const group = document.createElement('fieldset');
    const title = document.createElement('legend');
    title.dataset.i18n = 'reader.appearance.' + key;
    title.textContent = t(title.dataset.i18n);
    groups.set(key, group);
    group.dataset.preference = key;
    group.append(title);
    for (const value of values) {
      const option = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'reader-' + key;
      input.value = value;
      input.addEventListener('change', () => {
        preferencesFor(scope)[key] = value;
        apply();
        status.textContent = '';
      });
      const label = document.createElement('span');
      if (key === 'speed') label.textContent = value + '×';
      else {
        label.dataset.i18n = 'reader.appearance.' + value;
        label.textContent = t(label.dataset.i18n);
      }
      option.append(input, label);
      group.append(option);
    }
    panel.append(group);
  }

  const actions = document.createElement('div');
  actions.className = 'readerSettingsActions';
  const save = document.createElement('button');
  save.type = 'button';
  save.className = 'secondaryButton';
  save.dataset.i18n = 'reader.appearance.save';
  save.textContent = t(save.dataset.i18n);
  save.addEventListener('click', () => {
    try {
      localStorage.setItem(keyFor(scope), JSON.stringify(preferencesFor(scope)));
      status.textContent = t('reader.appearance.saved');
    } catch {
      status.textContent = t('reader.appearance.saveFailed');
    }
  });
  actions.append(save, status);
  panel.append(actions);

  function apply() {
    const preferences = preferencesFor(scope);
    Object.assign(document.body.dataset, {readerThemeScope: scope, readerTheme: preferences.theme});
    document.body.dataset.readerSize = preferences.size;
    document.body.dataset.readerMeasure = preferences.measure;
    for (const [key, group] of groups) {
      group.hidden = !(key in preferences);
      for (const input of group.querySelectorAll('input')) input.checked = input.value === preferences[key];
    }
    view?.dispatchEvent(new CustomEvent('reader-theme-change', {detail: preferences}));
  }

  const toolbar = before.parentElement;
  const progress = document.createElement('progress');
  progress.className = 'readerFocusProgress';
  progress.setAttribute('aria-label', t('reader.focusProgress'));
  progress.dataset.i18nAriaLabel = 'reader.focusProgress';
  progress.max = 1;
  progress.value = 0;
  progress.hidden = true;
  let focusedView = null, frame = 0;

  function updateProgress() {
    if (!focusedView || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!focusedView?.isConnected) return;
      const paged = focusedView.querySelector('.literatureViewport[data-paged]');
      if (paged) {
        const max = paged.scrollWidth - paged.clientWidth;
        progress.value = max ? Math.min(1, Math.abs(paged.scrollLeft) / max) : 1;
        return;
      }
      const top = toolbar.getBoundingClientRect().bottom;
      const {top: start, bottom: end, height} = focusedView.getBoundingClientRect();
      const distance = height - (innerHeight - top);
      progress.value = distance > 0 ? Math.min(1, Math.max(0, (top - start) / distance)) : Number(end <= innerHeight);
    });
  }

  const observer = new ResizeObserver(updateProgress);
  window.addEventListener('scroll', updateProgress, {passive: true});
  window.addEventListener('resize', updateProgress);
  window.addEventListener('reader-page-change', updateProgress);

  before.before(progress, button, panel);
  button.hidden = true;
  return {
    focus(view) {
      if (focusedView === view) return;
      focusedView = view;
      progress.hidden = !view;
      progress.value = 0;
      observer.disconnect();
      if (view) observer.observe(view);
      updateProgress();
    },
    position(view) {
      if (!view || view.querySelector('.literatureViewport[data-paged]') || !window.scrollY) return null;
      const top = toolbar.getBoundingClientRect().bottom;
      const prose = [...view.querySelectorAll('.readerProse')].find(element => element.getBoundingClientRect().bottom > top);
      if (!prose) return null;
      const rect = prose.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = Math.max(top, rect.top) + 12;
      const position = document.caretPositionFromPoint?.(x, y);
      const range = position ? document.createRange() : document.caretRangeFromPoint?.(x, y);
      if (position) {
        range.setStart(position.offsetNode, position.offset);
        range.collapse(true);
      }
      if (!range || !prose.contains(range.startContainer) || range.startContainer.nodeType !== Node.TEXT_NODE) return null;
      const offset = range.getBoundingClientRect().top - top;
      return () => {
        const delta = range.getBoundingClientRect().top - toolbar.getBoundingClientRect().bottom - offset;
        window.scrollBy({top: delta, behavior: 'instant'});
      };
    },
    show(visible) {
      if (!visible && panel.matches(':popover-open')) panel.hidePopover();
      button.hidden = !visible;
      view = visible ? document.querySelector('#portalContent .readerView') : null;
      scope = view?.dataset.readerThemeScope || 'default';
      status.textContent = '';
      apply();
    },
  };
}
