// Keep announcements outside the learning router. Reading a note must never
// navigate away from a draft answer or create a learning activity.
export function installAnnouncements({bridge, node, control, t, getLanguage, atHome}) {
  const bell = document.getElementById('newsBell');
  const dialog = node('dialog', 'newsDialog');
  dialog.setAttribute('aria-labelledby', 'newsHeading');
  document.body.append(dialog);
  let owner, generation = 0, feed, ready = false, saving = false, prompt = false;
  let lastFetch = 0;
  const current = ticket => ticket === generation && owner && owner === bridge.getAccess()?.learner_id;
  const copy = item => getLanguage() === 'en' ? item.en : item.zh;
  const pending = () => feed?.items.filter(item => item.pending) || [];

  function badge() {
    const count = feed?.unread || 0;
    const label = t('news.title') + (count ? ' · ' + t('news.unread', {count}) : '');
    bell.toggleAttribute('data-unread', count > 0);
    bell.setAttribute('aria-label', label);
    bell.title = label;
  }

  function leave() {
    ready = false;
    if (dialog.open) dialog.close();
  }

  function identify(id) {
    if (id !== owner) {
      leave();
      ++generation;
      owner = id;
      feed = null;
      saving = false;
      lastFetch = 0;
      dialog.replaceChildren();
    }
    bell.hidden = !owner;
    badge();
  }

  function header(title) {
    const head = node('div', 'newsHeader');
    const heading = node('h2', '', title);
    heading.id = 'newsHeading';
    head.append(heading);
    if (!prompt) {
      const close = control('×', 'newsClose', () => dialog.close());
      close.setAttribute('aria-label', t('news.close'));
      head.append(close);
    }
    dialog.replaceChildren(head);
    dialog.classList.toggle('newsPrompt', prompt);
  }

  function render() {
    header(t(prompt ? 'news.important' : 'news.title'));
    const items = prompt ? pending() : feed.items;
    if (!prompt) {
      const status = node('div', 'newsSummary');
      status.append(node('span', '', t(feed.unread ? 'news.unread' : 'news.allRead', {count: feed.unread})));
      if (feed.unread) status.append(control(t('news.readAll'), 'newsLink',
        () => save('read', items.filter(item => !item.read))));
      dialog.append(status);
    }
    if (!items.length) dialog.append(node('p', '', t('news.empty')));
    for (const item of items) {
      const [title, body] = copy(item);
      const article = node('article', 'newsItem');
      const meta = node('div', 'newsMeta');
      const date = node('time', '', item.published.slice(0, 10));
      date.dateTime = item.published;
      meta.append(date);
      if (!prompt) {
        if (item.important) meta.append(node('span', '', t('news.important')));
        meta.append(node('span', item.read ? '' : 'newsUnread', t(item.read ? 'news.saved' : 'news.unreadItem')));
      }
      article.append(meta, node('h3', '', title));
      if (prompt || item.read) article.append(node('p', '', body));
      else article.append(control(t('news.details'), 'newsLink', () => save('read', [item])));
      const link = item.link;
      if (typeof link?.href === 'string' && /^#\/[a-z0-9]\S*$/.test(link.href) && copy(link)?.trim()) {
        const anchor = node('a', 'newsLink', copy(link) + ' ↗');
        anchor.href = link.href;
        anchor.target = '_blank';
        anchor.rel = 'noopener';
        article.append(anchor);
      }
      dialog.append(article);
    }
    if (prompt) {
      const actions = node('div', 'newsActions');
      actions.append(control(t('news.dismiss'), 'newsDismiss', () => save('dismiss', items)),
        control(items.length === 1 ? t('news.details') : t('news.readBatch', {count: items.length}),
          'newsRead', () => save('read', items)));
      dialog.append(actions);
    }
    const error = node('p', 'newsError');
    error.setAttribute('role', 'alert');
    dialog.append(error);
  }

  async function save(action, items) {
    if (saving || !items.length) return;
    const ticket = ++generation;
    saving = true;
    const wasPrompt = prompt;
    dialog.querySelectorAll('button:not(.newsClose)').forEach(button => { button.disabled = true; });
    try {
      // A snapshot of IDs protects notices arriving during "mark all".
      for (let i = 0; i < items.length; i += 100) {
        const ids = items.slice(i, i + 100).map(item => item.id);
        const result = await bridge.request('announcements', {method: 'POST', body: {action, ids}});
        if (!current(ticket)) return;
        feed = result;
        badge();
      }
      if (!dialog.open) return;
      if (action === 'dismiss') { dialog.close(); return; }
      prompt = false;
      render();
      if (wasPrompt) dialog.scrollTop = 0;
      dialog.querySelector('.newsClose').focus({preventScroll: true});
    } catch {
      if (!current(ticket) || !dialog.open) return;
      // A failed receipt must not trap a learner in a modal.
      prompt = false;
      render();
      dialog.querySelector('.newsError').textContent = t('news.saveFailed');
      dialog.querySelector('.newsClose').focus();
    } finally {
      if (ticket === generation) saving = false;
    }
  }

  function offer() {
    if (!ready || !owner || !atHome() || document.hidden || saving || !pending().length ||
        document.querySelector('dialog[open], [aria-modal="true"]:not([hidden])')) return;
    prompt = true;
    render();
    dialog.showModal();
  }

  async function refresh(manual = false) {
    if (!owner || saving || document.hidden || (dialog.open && !manual)) return;
    if (manual) {
      prompt = false;
      header(t('news.title'));
      dialog.append(node('p', '', t('news.loading')));
      if (!dialog.open) dialog.showModal();
    }
    const ticket = ++generation;
    try {
      const result = await bridge.request('announcements');
      if (!current(ticket)) return;
      feed = result;
      lastFetch = Date.now();
      badge();
      if (manual && dialog.open) render();
      else if (!manual) offer();
    } catch {
      if (current(ticket) && manual && dialog.open) {
        header(t('news.title'));
        dialog.append(node('p', '', t('news.failure')), control(t('news.retry'), 'newsLink', () => refresh(true)));
      }
    }
  }

  bell.addEventListener('click', () => refresh(true));
  dialog.addEventListener('cancel', event => {
    if (prompt) { event.preventDefault(); void save('dismiss', pending()); }
  });
  function enter() {
    ready = true;
    badge();
    if (!lastFetch || atHome() || Date.now() - lastFetch > 300000) void refresh();
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && ready) void refresh();
  });
  return {identify, enter, leave};
}
