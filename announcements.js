// Keep announcements outside the learning router. Reading a note must never
// navigate away from a draft answer or create a learning activity.
export function installAnnouncements({bridge, node, control, t, getLanguage, atHome}) {
  const bell = document.getElementById('newsBell');
  const dialog = node('dialog', 'newsDialog');
  dialog.setAttribute('aria-labelledby', 'newsHeading');
  document.body.append(dialog);
  let owner, courseAccess, generation = 0, feed, section, ready = false, saving = false, prompt = false;
  let lastFetch = 0;
  const current = ticket => ticket === generation && owner && owner === bridge.getAccess()?.learner_id;
  const copy = item => getLanguage() === 'en' ? item.en : item.zh;
  const isCourse = item => item.id.startsWith('content-course-');
  const canSeeCourses = () => {
    const access = bridge.getAccess();
    return access?.role === 'account' && access.purpose === 'test';
  };
  const visible = () => {
    const items = feed?.items || [];
    return canSeeCourses() ? items : items.filter(item => !isCourse(item));
  };
  const pending = () => visible().filter(item => item.pending);

  function badge() {
    const count = visible().filter(item => !item.read).length;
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
    const nextCourseAccess = canSeeCourses();
    if (id !== owner || nextCourseAccess !== courseAccess) {
      leave();
      ++generation;
      owner = id;
      courseAccess = nextCourseAccess;
      feed = null;
      section = null;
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
    const top = node('div', 'newsTop');
    top.append(head);
    dialog.replaceChildren(top);
    dialog.classList.toggle('newsPrompt', prompt);
    return top;
  }

  function courseCard(article, item, opened) {
    const en = getLanguage() === 'en';
    const [title, summary] = copy(item);
    const heading = node('h3', item.read ? '' : 'newsUnread', title);
    const actions = node('div', 'newsCourseActions');
    const count = item.lessons.length;
    actions.append(node('span', 'newsMeta', t(count === 1 ? 'news.lesson' : 'news.lessons', {count})));
    function link(label, href) {
      const a = node('a', 'newsLink', label + ' ↗');
      a.href = href;
      a.target = '_blank';
      a.rel = 'noopener';
      return a;
    }
    actions.append(link(copy(item.link), item.link.href));
    const details = node('div', 'newsCourseDetails');
    details.id = 'newsDetails-' + item.id;
    const list = node('ol');
    for (const lesson of item.lessons) {
      if (!/^#\/subjects\/[\w-]+\/topic\/[\w-]+$/.test(lesson.href)) continue;
      const row = node('li');
      row.append(link(copy(lesson), lesson.href));
      list.append(row);
    }
    details.append(node('p', '', summary), node('p', 'newsMeta', item.category[en ? 1 : 0]), list);
    function toggle(show) {
      details.hidden = !show;
      button.textContent = t(show ? 'news.collapse' : 'news.details');
      button.setAttribute('aria-expanded', String(show));
    }
    const button = control('', 'newsLink', () => {
      toggle(details.hidden);
      if (!item.read && !details.hidden) void save('read', [item], item.id);
    });
    button.setAttribute('aria-controls', details.id);
    toggle(opened === item.id);
    actions.append(button);
    article.append(heading, actions, details);
  }

  function render(opened) {
    const top = header(t(prompt ? 'news.important' : 'news.title'));
    const all = visible();
    const showCourses = canSeeCourses();
    if (showCourses && !section) {
      section = all.some(item => isCourse(item) && !item.read) ? 'courses' : 'features';
    }
    const active = showCourses ? section : 'features';
    const items = prompt ? pending() : all.filter(item => isCourse(item) === (active === 'courses'));
    const panel = node('div', 'newsFeed');
    if (!prompt) {
      if (showCourses) {
        const tabs = node('div', 'newsTabs');
        tabs.setAttribute('role', 'tablist');
        tabs.setAttribute('aria-label', t('news.title'));
        panel.id = 'newsFeed';
        panel.setAttribute('role', 'tabpanel');
        panel.setAttribute('aria-labelledby', 'newsTab-' + active);
        panel.tabIndex = 0;
        const select = key => {
          if (section !== key) {
            section = key;
            render();
            dialog.scrollTop = 0;
          }
          dialog.querySelector('#newsTab-' + key).focus({preventScroll: true});
        };
        for (const key of ['courses', 'features']) {
          const tab = control(t('news.' + key), 'newsTab', () => select(key));
          tab.id = 'newsTab-' + key;
          tab.setAttribute('role', 'tab');
          tab.setAttribute('aria-selected', String(key === active));
          tab.setAttribute('aria-controls', panel.id);
          tab.tabIndex = key === active ? 0 : -1;
          tab.addEventListener('keydown', event => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault();
            select(event.key === 'Home' ? 'courses' : event.key === 'End' ? 'features'
              : key === 'courses' ? 'features' : 'courses');
          });
          tabs.append(tab);
        }
        top.append(tabs);
      } else {
        top.append(node('h3', 'newsSection', t('news.features')));
      }
      const unread = items.filter(item => !item.read);
      const status = node('div', 'newsSummary');
      if (items.length) {
        status.append(node('span', '', t(unread.length ? 'news.unread' : 'news.allRead', {count: unread.length})));
        if (unread.length) status.append(control(t(showCourses ? 'news.readSection' : 'news.readAll'), 'newsLink',
          () => save('read', unread)));
        panel.append(status);
      }
    }
    if (!items.length) panel.append(node('p', '', t(active === 'courses' ? 'news.coursesEmpty' : 'news.empty')));
    for (const item of items) {
      const [title, body] = copy(item);
      const article = node('article', 'newsItem');
      if (!prompt && isCourse(item) && item.lessons?.length && item.category &&
          /^#\/subjects\/[\w-]+\/courses\/[\w-]+\/progress$/.test(item.link?.href)) {
        courseCard(article, item, opened);
        panel.append(article);
        continue;
      }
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
      panel.append(article);
    }
    dialog.append(panel);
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

  async function save(action, items, opened) {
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
      render(opened);
      if (opened) {
        const button = dialog.querySelector('[aria-expanded="true"].newsLink');
        if (button) { button.focus({preventScroll: true}); return; }
      }
      if (wasPrompt) dialog.scrollTop = 0;
      dialog.querySelector('.newsClose').focus({preventScroll: true});
    } catch {
      if (!current(ticket) || !dialog.open) return;
      // A failed receipt must not trap a learner in a modal.
      prompt = false;
      render(opened);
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
