import {t} from './i18n.js?v=2d0f7680cf00b0dc';

const storageKey = 'gme-reading-appearance';
const options = {
  theme: {initial: 'paper', values: ['paper', 'white']},
  size: {initial: 'medium', values: ['small', 'medium', 'large']},
  measure: {initial: 'standard', values: ['narrow', 'standard', 'wide', 'wider', 'widest']},
};

export function createReadingAppearance(before) {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(storageKey)) || {}; }
  catch { /* Use defaults when preferences are unavailable. */ }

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

  const preferences = {};
  const status = document.createElement('span');
  status.setAttribute('role', 'status');
  for (const [key, {initial, values}] of Object.entries(options)) {
    const group = document.createElement('fieldset');
    const title = document.createElement('legend');
    title.dataset.i18n = 'reader.appearance.' + key;
    title.textContent = t(title.dataset.i18n);
    preferences[key] = values.includes(saved[key]) ? saved[key] : initial;
    group.append(title);
    for (const value of values) {
      const option = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'reader-' + key;
      input.value = value;
      input.checked = value === preferences[key];
      input.addEventListener('change', () => {
        preferences[key] = value;
        apply();
        status.textContent = '';
      });
      const label = document.createElement('span');
      label.dataset.i18n = 'reader.appearance.' + value;
      label.textContent = t(label.dataset.i18n);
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
      localStorage.setItem(storageKey, JSON.stringify(preferences));
      status.textContent = t('reader.appearance.saved');
    } catch {
      status.textContent = t('reader.appearance.saveFailed');
    }
  });
  actions.append(save, status);
  panel.append(actions);

  function apply() {
    document.body.dataset.readerTheme = preferences.theme;
    document.body.dataset.readerSize = preferences.size;
    document.body.dataset.readerMeasure = preferences.measure;
  }

  const toolbar = before.parentElement;
  const progress = document.createElement('progress');
  progress.className = 'readerFocusProgress';
  progress.setAttribute('aria-label', t('reader.focusProgress'));
  progress.dataset.i18nAriaLabel = 'reader.focusProgress';
  progress.max = 1;
  progress.value = 0;
  progress.hidden = true;
  let focusedView = null, focusedGuide = null, previousGuideOpen = false, frame = 0;

  function updateProgress() {
    if (!focusedView || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!focusedView?.isConnected) return;
      const top = toolbar.getBoundingClientRect().bottom;
      const {top: start, bottom: end, height} = focusedView.getBoundingClientRect();
      const distance = height - (innerHeight - top);
      progress.value = distance > 0 ? Math.min(1, Math.max(0, (top - start) / distance)) : Number(end <= innerHeight);
    });
  }

  const observer = new ResizeObserver(updateProgress);
  window.addEventListener('scroll', updateProgress, {passive: true});
  window.addEventListener('resize', updateProgress);

  before.before(progress, button, panel);
  button.hidden = true;
  apply();
  return {
    focus(view) {
      const guide = view?.querySelector('.readingGuide') || null;
      if (focusedView === view && focusedGuide === guide) return;
      if (focusedGuide) focusedGuide.open = previousGuideOpen;
      focusedView = view;
      focusedGuide = guide;
      if (guide) {
        previousGuideOpen = guide.open;
        guide.open = false;
      }
      progress.hidden = !view;
      progress.value = 0;
      observer.disconnect();
      if (view) observer.observe(view);
      updateProgress();
    },
    position(view) {
      if (!view || !window.scrollY) return null;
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
    },
  };
}
