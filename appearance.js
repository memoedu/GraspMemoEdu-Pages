// This is the first blocking script in all three learning shells. Overlap
// discovery with module downloads. Only app.js validates and uses the result.
const startupDeployment = document.currentScript?.hasAttribute('data-discover-api') &&
  AbortSignal.timeout && fetch(new URL('./deployment.json', document.currentScript.src), {
    cache: 'no-store', credentials: 'same-origin', redirect: 'error', signal: AbortSignal.timeout(9000)
  }).catch(() => null);

// Load browser-local preferences before the first paint on every entry point.
(() => {
  const root = document.documentElement;
  const key = 'graspmemoedu:page-style';
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const defaults = {theme: 'system', font: 'default', size: '100'};
  const choices = {theme: ['system', 'light', 'dark'], font: ['default', 'sans', 'serif'],
    size: ['85', '90', '95', '100', '105', '110', '115', '120', '125']};
  const normalize = value => Object.fromEntries(Object.entries(choices).map(([field, values]) =>
    [field, values.includes(value?.[field]) ? value[field] : defaults[field]]));

  function read() {
    try {
      const saved = localStorage.getItem(key);
      if (saved !== null) return normalize(JSON.parse(saved));
      const legacy = [localStorage.getItem('graspmemoedu:appearance'), localStorage.getItem('notebook-theme')]
        .find(value => ['light', 'dark'].includes(value));
      return normalize({theme: legacy});
    } catch { return {...defaults}; }
  }

  let preferences = read();
  function sync() {
    const theme = preferences.theme === 'system' ? (media.matches ? 'dark' : 'light') : preferences.theme;
    const changed = root.dataset.theme !== theme;
    root.dataset.theme = theme;
    root.dataset.pageFont = preferences.font;
    root.style.fontSize = preferences.size + '%';
    for (const select of document.querySelectorAll('select[data-page-style]')) select.value = preferences[select.dataset.pageStyle];
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#131314' : '#f8fafd');
    if (changed) document.dispatchEvent(new CustomEvent('appearancechange', {detail: theme}));
  }
  function update(patch) {
    preferences = normalize({...preferences, ...patch});
    let saved = true;
    try { localStorage.setItem(key, JSON.stringify(preferences)); }
    catch { saved = false; }
    sync();
    return saved;
  }
  window.pageStyle = Object.freeze({get: () => ({...preferences}), update,
    reset: () => update(defaults)});
  sync();
  document.addEventListener('DOMContentLoaded', sync, {once: true});
  media.addEventListener('change', sync);
  document.addEventListener('local-data-restored', () => { preferences = read(); sync(); });
  window.addEventListener('storage', event => {
    if (![key, 'graspmemoedu:appearance', 'notebook-theme', null].includes(event.key)) return;
    preferences = read();
    sync();
  });
})();
