import {t} from './i18n.js?v=2102dfe9f8d0f29d';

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
        try { localStorage.setItem(storageKey, JSON.stringify(preferences)); }
        catch { /* Keep the preference for this tab. */ }
      });
      const label = document.createElement('span');
      label.dataset.i18n = 'reader.appearance.' + value;
      label.textContent = t(label.dataset.i18n);
      option.append(input, label);
      group.append(option);
    }
    panel.append(group);
  }

  function apply() {
    document.body.dataset.readerTheme = preferences.theme;
    document.body.dataset.readerSize = preferences.size;
    document.body.dataset.readerMeasure = preferences.measure;
  }

  before.before(button, panel);
  button.hidden = true;
  apply();
  return {
    show(visible) {
      if (!visible && panel.matches(':popover-open')) panel.hidePopover();
      button.hidden = !visible;
    },
  };
}
