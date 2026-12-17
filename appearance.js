// This is the first blocking script in all three learning shells. Overlap
// discovery with module downloads. Only app.js validates and uses the result.
const startupDeployment = document.currentScript?.hasAttribute('data-discover-api') &&
  AbortSignal.timeout && fetch(new URL('./deployment.json', document.currentScript.src), {
    cache: 'no-store', credentials: 'same-origin', redirect: 'error', signal: AbortSignal.timeout(9000)
  }).catch(() => null);

// Read the user's choice before the first paint, including on the scoped PWA pages.
(() => {
  const root = document.documentElement;
  const key = 'graspmemoedu:appearance';
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const valid = value => ['dark', 'light'].includes(value) ? value : null;
  let preference;
  try {
    preference = valid(localStorage.getItem(key)) || valid(localStorage.getItem('notebook-theme'));
  } catch { /* Storage may be unavailable in embedded or private windows. */ }

  function sync() {
    const theme = preference || (media.matches ? 'dark' : 'light');
    const changed = root.dataset.theme !== theme;
    root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#131314' : '#f8fafd');
    for (const button of document.querySelectorAll('[data-theme-toggle]')) {
      const english = root.lang.startsWith('en');
      const label = theme === 'dark' ? (english ? 'Switch to light mode' : '切换到浅色模式') :
        (english ? 'Switch to dark mode' : '切换到深色模式');
      button.title = label;
      button.setAttribute('aria-label', label);
    }
    if (changed) document.dispatchEvent(new CustomEvent('appearancechange', {detail: theme}));
  }
  sync();
  document.addEventListener('DOMContentLoaded', sync, {once: true});
  new MutationObserver(sync).observe(root, {attributes: true, attributeFilter: ['lang']});
  document.addEventListener('click', event => {
    if (!event.target.closest?.('[data-theme-toggle]')) return;
    preference = root.dataset.theme === 'light' ? 'dark' : 'light';
    try { localStorage.setItem(key, preference); } catch { /* Keep the session choice. */ }
    sync();
  });
  media.addEventListener('change', sync);
  window.addEventListener('storage', event => {
    if (event.key !== key && event.key !== null) return;
    preference = valid(event.newValue);
    sync();
  });
})();
