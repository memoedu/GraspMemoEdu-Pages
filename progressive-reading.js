import {getLanguage, t, translateMessage} from './i18n.js?v=997c167f92fe5064';
import {enhanceTopicContent} from './topic-content.js?v=997c167f92fe5064';
import {readerNavigation, readingFields, readingSectionHeading, staticStepBlanks} from './learning-ui.js?v=997c167f92fe5064';
import {setOptionContent} from './math-presentation.js?v=997c167f92fe5064';
import {referenceAnswer} from './self-assessment.js?v=997c167f92fe5064';
import {sourceAttributions} from './memory-chunk.js?v=997c167f92fe5064';
import {markablePage} from './content-report.js?v=997c167f92fe5064';
import {createOutlineGroup, renderTaskTree} from './task-tree.js?v=997c167f92fe5064';
import {createVisibleContent} from './visible-content.js?v=997c167f92fe5064';
import {resolveMarks} from './content-mark-anchors.js?v=997c167f92fe5064';

const tx = (zh, en) => getLanguage() === 'en' ? en : zh;
const endpoint = 'progressive-reading';
export const progressiveReadingEnabled = access => access?.role === 'account' && access.progressive_reading_enabled === true;

export function currentPageBookmark() {
  const buttons = [...document.querySelectorAll(':is(#lessonContent,#portalContent) .progressiveToggle[data-progressive-page]:not([data-progressive-page=""])')]
    .filter(button => !button.closest('[hidden],[inert]') && button.getClientRects().length);
  const anchor = document.getSelection()?.anchorNode;
  const key = (anchor?.nodeType === Node.ELEMENT_NODE ? anchor : anchor?.parentElement)?.closest('[data-marking-key]')?.dataset.markingKey;
  const selected = key?.startsWith('page/') && buttons.find(button => key.startsWith(
    'page/' + [button.dataset.progressiveTopic, button.dataset.progressivePage].map(encodeURIComponent).join('/') + '/'));
  return selected || buttons.find(button => {
    const rect = button.getBoundingClientRect();
    return rect.bottom > 0 && rect.top < innerHeight;
  }) || buttons[0];
}

function node(tag, className = '', text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text != null) element.textContent = text;
  return element;
}

function link(text, href, className = 'textButton') {
  const anchor = node('a', className, text);
  anchor.href = href;
  return anchor;
}

const notation = {
  topic: ['Topic', 'Topic'],
  page: ['页面', 'Page'],
  highlight: ['高亮片段', 'Highlight'],
  question: ['题面', 'Question'],
  explanation: ['解析', 'Explanation'],
};
const label = kind => tx(...notation[kind]);
const directoryViews = {
  topic: ['按 Topic', 'By topic'], page: ['按页面', 'By page'], highlight: ['按片段', 'By excerpt'],
};

function queuePageTitle(page) {
  return ['question', 'explanation'].includes(page.page_kind) ? label(page.page_kind) + ' · ' + page.title : page.title;
}

function renderQueue(view, data, selected, destination, expanded) {
  const kinds = Object.keys(directoryViews);
  const kind = kinds.includes(selected) ? selected : kinds.find(k => data.entries.some(entry => entry.kind === k)) || 'topic';
  const controls = node('nav', 'studentTabs progressiveViews');
  controls.setAttribute('aria-label', tx('队列分类', 'Queue views'));
  for (const key of kinds) {
    const tab = link(tx(...directoryViews[key]), destination({}, key), 'studentTab');
    if (key === kind) tab.setAttribute('aria-current', 'page');
    controls.append(tab);
  }
  const tree = node('div', 'courseTree progressiveEntries');
  view.append(controls, tree);
  const topics = new Map();
  for (const entry of data.entries) {
    if (entry.kind !== kind) continue;
    if (!topics.has(entry.topic_id)) topics.set(entry.topic_id, {topic_id: entry.topic_id,
      title: entry.topic_title || entry.title, entries: []});
    topics.get(entry.topic_id).entries.push(entry);
  }
  if (!topics.size) {
    const empty = {topic: ['还没有加入的 Topic 内容。', 'No topic content in the queue.'],
      page: ['还没有加入的页面。', 'No pages in the queue.'], highlight: ['还没有高亮片段。', 'No highlighted excerpts yet.']};
    tree.append(node('p', 'inputHint', tx(...empty[kind])));
    return;
  }
  const row = entry => link(kind === 'page' ? queuePageTitle(entry) : entry.title, destination(entry, kind), 'progressiveQueueItem');
  function topicNode(topic, prefix, open) {
    if (kind === 'topic') return row(topic.entries[0]);
    const key = prefix + ':' + topic.topic_id;
    const branch = createOutlineGroup(topic.title, {expanded, key, open});
    const pages = new Map();
    for (const entry of topic.entries) {
      if (kind === 'highlight' && (entry.source_page || entry.multiple_pages)) {
        const page = entry.source_page, id = page?.id || '';
        if (!pages.has(id)) {
          const title = page ? queuePageTitle(page) : tx('跨页片段', 'Excerpts across pages');
          const group = createOutlineGroup(title, {expanded, key: key + ':page:' + id, open});
          pages.set(id, group.body); branch.body.append(group.group);
        }
        pages.get(id).append(row(entry));
      } else branch.body.append(row(entry));
    }
    return branch.group;
  }
  const displayed = new Set();
  for (const course of data.courses || []) {
    const tasks = course.topic_ids.filter(id => topics.has(id) && !displayed.has(id)).map(id => topics.get(id));
    if (!tasks.length) continue;
    const prefix = kind + ':' + course.id;
    const branch = createOutlineGroup(course.title, {expanded, key: prefix, open: !displayed.size});
    renderTaskTree(branch.body, {course, tasks, pending_hierarchy: course.units}, {expanded, keyPrefix: 'queue:' + kind,
      collapseSingletons: false, renderTask: task => topicNode(task, prefix, tasks.length === 1)});
    tree.append(branch.group);
    for (const task of tasks) displayed.add(task.topic_id);
  }
  for (const [id, topic] of topics) if (!displayed.has(id)) tree.append(topicNode(topic, kind, true));
}

function asStatic(element) {
  for (const active of element.querySelectorAll('iframe,embed,object,form,input,textarea,select,[data-interactive-demo]')) {
    active.remove();
  }
  for (const media of element.querySelectorAll('audio,video')) {
    const poster = media.getAttribute('poster');
    if (poster) { const image = node('img'); image.src = poster; media.replaceWith(image); }
    else media.remove();
  }
  for (const interactive of element.querySelectorAll('details,summary,a,button,[role="button"],[contenteditable]')) {
    if (!interactive.parentElement) continue;
    const replacement = node(interactive.matches('a,button') ? 'span' : 'div', interactive.className);
    if (interactive.id) replacement.id = interactive.id;
    if (interactive.dataset.contentActions !== undefined || interactive.closest('.sourceCodeActions')) continue;
    replacement.append(...interactive.childNodes);
    interactive.replaceWith(replacement);
  }
  return element;
}

function stem(html) {
  const body = node('div', 'courseContent');
  body.innerHTML = html || '';
  enhanceTopicContent(body, undefined, {staticReading: true});
  return asStatic(body);
}

function staticOptions(spec, body) {
  if (!spec) return;
  staticStepBlanks(body, spec);
  for (const text of [body, ...body.querySelectorAll('p,li,td')]) {
    for (const child of text.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) child.data = child.data.replace(/\{\{blank:[^}]+\}\}/g, '______');
    }
  }
  for (const name of ['options', 'statements', 'left', 'right']) {
    if (!spec[name]?.length) continue;
    const list = node('ol', 'progressiveQuestionOptions');
    if (name === 'options') list.type = 'A';
    for (const option of spec[name]) {
      const row = setOptionContent(node('li'), option);
      list.append(asStatic(row));
    }
    body.append(list);
  }
}

function pageTitle(item, fallback) {
  return item.kind === 'introduction' || item.kind === 'chunk' || item.kind === 'material'
    ? item.section?.title || item.title || fallback
    : `${label(item.kind)} · ${item.title || fallback}`;
}

function renderPage(item, topic, title, bookmark) {
  const article = node('article', 'progressivePage courseChoice');
  const heading = readingSectionHeading(item.section) || node('h2', '', pageTitle(item, title));
  const header = node('header', 'progressivePageHeader');
  header.append(heading);
  if (bookmark) header.append(bookmark);
  article.append(header);
  if (item.kind === 'material') {
    const body = node('div', 'readingArticle');
    for (const paragraph of item.paragraphs) {
      body.append(markablePage(node('p', '', paragraph.text), topic, item.id, 'paragraph:' + paragraph.id));
    }
    article.append(body);
  } else {
    const body = markablePage(stem(item.html), topic, item.id);
    if (item.kind === 'question') staticOptions(item.interaction, body);
    if (item.kind === 'explanation') {
      const answer = referenceAnswer(item);
      if (answer) article.append(markablePage(asStatic(answer), topic, item.id, 'reference'));
    }
    article.append(body);
    readingFields(article, item, {decorate: (_body, part, id) => markablePage(
      stem(part === 'example' ? item.example : item.footnotes.find(note => note.id === id)?.html),
      topic, item.id, part === 'example' ? 'example' : 'footnote:' + id)});
  }
  const attribution = sourceAttributions(item.source_attributions);
  if (attribution) article.append(asStatic(attribution));
  return article;
}

function readerPages(data, topic) {
  const pages = data.pages;
  const unplaced = data.unplaced;
  if (unplaced.length && pages.length) {
    // Positional anchors predating stable page keys are matched against the
    // complete authorized Topic, so a repeat on another page stays ambiguous.
    const source = node('div');
    const byArticle = new Map();
    for (const page of pages) {
      const article = renderPage(page, topic, data.title);
      byArticle.set(article, page);
      source.append(article);
    }
    const matches = new Map(resolveMarks(unplaced, {root: source, legacy: true}).map(match => [match.item, match.parts]));
    data.unplaced = [];
    for (const excerpt of unplaced) {
      const grouped = new Map();
      const parts = new Map(matches.get(excerpt)?.map(part => [part.index, byArticle.get(part.block.closest('.progressivePage'))]));
      for (const [index, fragment] of excerpt.fragments.entries()) {
        const page = parts.get(index);
        if (!grouped.has(page)) grouped.set(page, []);
        grouped.get(page).push(fragment);
      }
      for (const [page, fragments] of grouped) {
        (page?.excerpts ?? data.unplaced).push({...excerpt, fragments});
      }
    }
  }
  const visible = pages.filter(page => page.queued_whole || page.excerpts.length);
  const quotes = new Map();
  for (const item of data.unplaced) {
    if (!quotes.has(item.id)) quotes.set(item.id, {id: 'quote:' + item.id, title: item.queue_title, excerpts: []});
    quotes.get(item.id).excerpts.push(item);
  }
  return [...visible, ...quotes.values()];
}

const libraryEndpoint = 'reading-library';
const freeReading = '#/free-study/reading';
const libraryUrl = params => freeReading + '?' + new URLSearchParams(params);

export function readingLibraryEntry() {
  return link(tx('阅读库', 'Reading library'), libraryUrl({library: 'all'}), 'secondaryButton');
}

function renderLibraryOutline(root, items, renderItem, expanded, prefix) {
  const categories = new Map();
  const groupFor = (key, parent, label, depth) => {
    if (!categories.has(key)) {
      const group = createOutlineGroup(label, {expanded, key: prefix + key, open: depth < 2});
      categories.set(key, group.body);
      parent.append(group.group);
    }
    return categories.get(key);
  };
  for (const item of items) {
    const paths = item.category_paths?.length ? item.category_paths : [[null]];
    for (const path of paths) {
      let parent = root;
      for (const [depth, name] of path.entries()) {
        parent = groupFor(JSON.stringify(path.slice(0, depth + 1)), parent,
          name ?? tx('未分类', 'Uncategorized'), depth);
      }
      parent.append(renderItem(item));
    }
  }
}

function loadReadingImages(body, id, request, whenVisible, signal) {
  const urls = new Map();
  signal.addEventListener('abort', () => {
    for (const pending of urls.values()) void pending.then(URL.revokeObjectURL, () => {});
    urls.clear();
  }, {once: true});

  for (const image of body.querySelectorAll('img[data-reading-image]')) {
    const digest = image.dataset.readingImage;
    const query = new URLSearchParams({article: id, image: digest});
    image.decoding = 'async';
    async function display() {
      if (signal.aborted) return;
      const pending = urls.get(digest) ?? request(libraryEndpoint + '?' + query, {responseFormat: 'blob', signal})
        .then(blob => {
          if (blob.type !== 'image/png') throw new Error('Invalid reading image');
          signal.throwIfAborted();
          return URL.createObjectURL(blob);
        }).catch(error => {
          urls.delete(digest);
          throw error;
        });
      urls.set(digest, pending);
      try {
        const url = await pending;
        if (!signal.aborted) image.src = url;
      } catch {
        if (signal.aborted) return;
        const retry = node('button', 'textButton', tx('重试图片', 'Retry image'));
        retry.type = 'button';
        retry.dataset.contentActions = '';
        retry.addEventListener('click', () => {
          retry.remove();
          void display();
        }, {once: true});
        image.after(retry);
      }
    }
    whenVisible(image, () => void display());
  }
}

export function mountReadingLibrary({root, params, request, mathStyle, setReadingAppearance, live, registerStop}) {
  const shelf = params.get('library'), id = params.get('article'), queued = params.has('queue');
  const standalone = Boolean(shelf || id || queued);
  const expanded = new Map();
  const view = node('section', 'contextLibrary progressiveReading');
  const title = tx('渐进阅读队列', 'Progressive reading queue');
  const status = node('p', 'inputHint');
  status.setAttribute('role', 'status');
  const controller = new AbortController();
  registerStop?.(() => controller.abort());
  const active = () => !controller.signal.aborted && live() && view.isConnected;
  let presentation;

  function change(text, values, refresh) {
    const button = node('button', 'secondaryButton', text);
    button.type = 'button';
    button.addEventListener('click', async () => {
      button.disabled = true;
      status.textContent = '';
      try {
        await request(libraryEndpoint, {method: 'POST', body: values});
        if (active()) await refresh();
      } catch (error) {
        if (active()) status.textContent = translateMessage(error.message);
      } finally {
        button.disabled = false;
      }
    });
    return button;
  }

  function selector(item, refresh) {
    return change(item.selected ? tx('取消单篇加入', 'Remove individual selection') : tx('加入队列', 'Add to queue'),
      {action: 'select', article: item.id, included: !item.selected}, refresh);
  }

  async function load() {
    const query = new URLSearchParams(id ? {article: id, image_delivery: 'lazy'} : (queued || !standalone) ? {queue: 'true'} : shelf && shelf !== 'all' ? {library: shelf} : {});
    const data = await request(libraryEndpoint + (query.size ? '?' + query : ''),
      {fresh: true, signal: controller.signal});
    if (!active()) return;
    if (id) {
      const heading = node('h1', 'portalPageTitle', data.title);
      const parent = link(data.library_title, libraryUrl({library: data.library}), 'textButton');
      const source = link(tx('来源', 'Source'), data.url);
      source.target = '_blank';
      source.rel = 'noopener noreferrer';
      const content = node('article', 'progressiveContent');
      const body = node('div', 'courseContent');
      presentation?.abort();
      presentation = new AbortController();
      const signal = AbortSignal.any([controller.signal, presentation.signal]);
      const whenVisible = createVisibleContent(signal);
      body.innerHTML = data.html;
      enhanceTopicContent(body, undefined, {staticReading: true, whenVisible, signal});
      markablePage(body, id, 'article').dataset.markingRoute = data.mark_route;
      content.append(body);
      view.dataset.learningPage = '';
      view.replaceChildren(parent, heading, selector(data, load), source, status, content);
      if (data.subscribed) status.textContent = tx('已随阅读库订阅加入队列。', 'Included through your library subscription.');
      mathStyle(data.math_css);
      setReadingAppearance({root: content, marks: data.annotations.items, sourceRoute: data.mark_route});
      loadReadingImages(body, id, request, whenVisible, signal);
      return;
    }
    const list = node('div', 'courseTree progressiveEntries');
    const selected = data.libraries.find(library => library.id === shelf);
    const heading = node(shelf || queued ? 'h1' : 'h2', 'trainingSectionTitle',
      queued || !shelf ? title : selected?.title || tx('阅读库', 'Reading library'));
    if (shelf || queued) view.replaceChildren(link(tx('返回阅读', 'Back to reading'), freeReading), heading);
    else view.replaceChildren(heading);
    view.append(shelf ? link(title, libraryUrl({queue: '1'}), 'secondaryButton') : readingLibraryEntry(), status);
    if (shelf && !selected) {
      if (shelf !== 'all') status.textContent = tx('未找到该阅读库。', 'Reading library not found.');
      for (const library of data.libraries) {
        const card = node('section', 'courseChoice');
        card.append(link(library.title, libraryUrl({library: library.id})),
          node('p', 'inputHint', tx(library.article_count + ' 篇', library.article_count + ' articles')),
          change(library.subscribed ? tx('取消订阅', 'Unsubscribe') : tx('订阅阅读库', 'Subscribe to library'),
            {action: 'subscribe', library: library.id, included: !library.subscribed}, load));
        list.append(card);
      }
    } else {
      if (selected) view.append(change(selected.subscribed ? tx('取消订阅', 'Unsubscribe') : tx('订阅阅读库', 'Subscribe to library'),
        {action: 'subscribe', library: selected.id, included: !selected.subscribed}, load));
      const renderItem = item => {
        const article = link(item.title, libraryUrl({article: item.id}), 'progressiveQueueItem');
        if (!selected) return article;
        const row = node('div', 'courseChoice');
        row.append(article, selector(item, load));
        return row;
      };
      if (selected) renderLibraryOutline(list, data.items, renderItem, expanded, selected.id);
      else {
        for (const library of data.libraries) {
          const items = data.items.filter(item => item.library === library.id);
          if (!items.length) continue;
          const {group, body} = createOutlineGroup(library.title, {expanded, key: library.id, open: true});
          renderLibraryOutline(body, items, renderItem, expanded, library.id);
          list.append(group);
        }
      }
    }
    if (!list.childElementCount && !status.textContent) {
      list.append(node('p', 'inputHint', shelf ? tx('暂无可阅读的材料。', 'No reading materials yet.') :
        tx('从阅读库选一篇文章，或订阅整个阅读库。', 'Select an article or subscribe to a reading library.')));
    }
    view.append(list);
  }

  if (shelf || queued || id) root.replaceChildren(view);
  else root.append(view);
  const retry = node('button', 'secondaryButton', tx('重试', 'Retry'));
  retry.type = 'button';
  const showFailure = error => {
    if (!active()) return;
    status.textContent = translateMessage(error.message);
    view.replaceChildren(...(standalone ? [link(tx('返回阅读', 'Back to reading'), freeReading)] : []), status, retry);
  };
  function open() {
    status.textContent = id ? tx('正在读取正文…', 'Loading article…') : '';
    view.replaceChildren(status);
    return load().catch(showFailure);
  }
  retry.addEventListener('click', open);
  return open();
}

export function createProgressiveReading({getAccess, subject, request, href, mathStyle, setReadingAppearance}) {
  let state = null;
  const notice = node('div', 'progressiveQueueStatus');
  notice.setAttribute('role', 'status');
  document.body.append(notice);
  let noticeTimer;
  function notify(message) {
    clearTimeout(noticeTimer);
    notice.textContent = message;
    noticeTimer = setTimeout(() => { notice.textContent = ''; }, 4500);
  }
  const enabled = () => Boolean(subject()) && progressiveReadingEnabled(getAccess());
  const destination = (entry = {}, view) => href('/reading?' + new URLSearchParams({
    progressive: '1', ...(view ? {view} : {}), ...(entry.topic_id ? {topic: entry.topic_id} : {}),
    ...(entry.page ? {page: entry.page} : {}), ...(entry.mark ? {mark: entry.mark} : {}),
  }));
  function currentState() {
    const key = JSON.stringify([getAccess()?.learner_id, subject()]);
    if (state?.key !== key) {
      clearTimeout(noticeTimer);
      notice.textContent = '';
      state = {key, topics: {}, pages: {}, resolved: false, busy: new Set(), expanded: new Map()};
    }
    return state;
  }
  function currentSelection(current, topic, page) {
    return (page ? current.pages[topic]?.[page] : current.topics[topic]) === true;
  }
  function updateButton(element, current) {
    const {progressiveTopic: topic, progressivePage: page} = element.dataset;
    const included = currentSelection(current, topic, page);
    const action = included ? tx('移出渐进学习队列', 'Remove from progressive reading') :
      tx('加入渐进学习队列', 'Add to progressive reading');
    element.setAttribute('aria-pressed', String(included));
    element.setAttribute('aria-label', action);
    element.title = action;
    element.disabled = !current.resolved || current.busy.has(topic);
  }
  function updateButtons(current) {
    document.querySelectorAll('.progressiveToggle').forEach(element => updateButton(element, current));
  }
  function load(current) {
    if (!current.promise) current.promise = request(endpoint + '?membership=true').then(data => {
      Object.assign(current, data, {resolved: true});
      if (state === current) updateButtons(current);
    }).finally(() => { current.promise = null; });
    return current.promise;
  }
  function toggle(topic, page = '', title = '') {
    if (!enabled() || !topic) return null;
    const current = currentState();
    const button = node('button', 'progressiveToggle');
    button.type = 'button'; button.dataset.progressiveTopic = topic; button.dataset.progressivePage = page;
    const ns = 'http://www.w3.org/2000/svg';
    const icon = document.createElementNS(ns, 'svg');
    icon.setAttribute('viewBox', '0 0 24 24'); icon.setAttribute('aria-hidden', 'true');
    const shape = document.createElementNS(ns, 'path');
    shape.setAttribute('d', 'M6 4h12v16l-6-4-6 4z'); icon.append(shape); button.append(icon);
    updateButton(button, current);
    if (!current.resolved) void load(current).then(() => updateButton(button, current)).catch(error => {
      button.disabled = false; button.title = translateMessage(error.message);
    });
    async function change() {
      if (!enabled() || currentState() !== current || current.busy.has(topic)) return;
      if (!current.resolved) {
        try { await load(current); } catch (error) { if (currentState() === current) notify(translateMessage(error.message)); return; }
      }
      if (!enabled() || currentState() !== current || current.busy.has(topic)) return;
      const selected = currentSelection(current, topic, page);
      const label = title || button.closest('.stepHeader,.progressivePageHeader,.portalTask')?.querySelector(
        '.stepTitle,.taskTitle,h1,h2,h3')?.textContent.trim() ||
        button.closest('#lessonContent,#portalContent')?.querySelector('#lessonTitle,.portalPageTitle,h1')?.textContent.trim();
      current.busy.add(topic); updateButtons(current);
      let failure;
      try {
        const data = await request(endpoint, {method: 'POST', body: {topic_id: topic, page: page || null,
          included: !selected}});
        current.topics[topic] = data.topics[topic];
        current.pages[topic] = data.pages[topic];
      } catch (error) { failure = translateMessage(error.message); }
      finally {
        current.busy.delete(topic);
        if (state === current) updateButtons(current);
      }
      if (!enabled() || currentState() !== current) return;
      if (failure) {
        button.title = failure;
        notify(failure);
      } else if (selected !== currentSelection(current, topic, page)) {
        if (selected) notify(label ? tx(`【${label}】已移出渐进学习队列`, `Removed “${label}” from progressive reading`) :
          tx('已移出渐进学习队列', 'Removed from progressive reading'));
        else notify(label ? tx(`【${label}】已加入渐进学习队列`, `Added “${label}” to progressive reading`) :
          tx('已加入渐进学习队列', 'Added to progressive reading'));
      }
    }
    button.addEventListener('click', event => {
      event.stopPropagation();
      void change();
    });
    return button;
  }

  const entry = () => link(tx('渐进学习队列', 'Progressive reading queue'), destination(), 'secondaryButton progressiveEntry');

  async function show(root, params, live) {
    const topic = params.get('topic'), page = params.get('page'), mark = params.get('mark');
    const view = node('section', 'contextLibrary progressiveReading');
    const selected = params.get('view');
    const back = topic ? destination({}, selected || (mark ? 'highlight' : page ? 'page' : 'topic')) : href('/reading');
    view.append(link(topic ? tx('返回队列', 'Back to queue') : tx('返回阅读', 'Back to reading'), back));
    if (!enabled()) {
      view.append(node('h1', 'portalPageTitle', tx('渐进学习队列', 'Progressive reading queue')),
        link(tx('在设置中开启渐进学习', 'Enable progressive reading in Settings'), '#/settings'));
      root.replaceChildren(view);
      return;
    }
    const query = new URLSearchParams();
    if (topic) { query.set('topic_id', topic); query.set('reader', 'true'); }
    else query.set('directory', 'true');
    if (page) query.set('page', page);
    if (mark) query.set('mark', mark);
    const data = await request(endpoint + (query.size ? '?' + query : ''), {fresh: true});
    if (!live()) return;
    if (!topic) {
      const current = currentState();
      Object.assign(current, {topics: data.topics, pages: data.pages, resolved: true});
      view.append(node('h1', 'portalPageTitle', tx('渐进学习队列', 'Progressive reading queue')));
      view.append(link(tx('阅读库队列', 'Reading library queue'), libraryUrl({queue: '1'}), 'secondaryButton'));
      renderQueue(view, data, selected, destination, current.expanded);
      root.replaceChildren(view);
      return;
    }
    const current = currentState();
    current.topics[topic] = data.topics[topic];
    current.pages[topic] = data.selection[topic];
    const pages = readerPages(data, topic);
    const chosen = pages.find(item => item.id === page && (!mark || item.excerpts.some(excerpt => excerpt.id === mark))) ||
      (mark ? pages.find(item => item.excerpts.some(excerpt => excerpt.id === mark)) : null) || pages[0];
    const index = pages.indexOf(chosen);
    mathStyle(data.math_css);
    view.dataset.learningPage = '';
    view.append(node('h1', 'portalPageTitle', data.title));
    const article = node('div', 'progressiveContent');
    if (!chosen) {
      article.append(node('p', 'inputHint', tx('此 Topic 暂无队列内容。', 'This topic has no queued content.')));
    } else if (chosen.kind) {
      article.append(renderPage(chosen, topic, data.title, toggle(topic, chosen.id, pageTitle(chosen, data.title))));
    }
    view.append(article);
    if (chosen) {
      readerNavigation(view, {previous: index > 0 && pages[index - 1], next: pages[index + 1],
        onSelect: target => { location.hash = destination({topic_id: topic, page: target.id}, selected || 'topic'); },
        titleOf: target => target.kind ? pageTitle(target, data.title) : target.title,
        idPrefix: 'progressive', nextAsPrimary: true,
        extra: [node('span', 'stepCounter', `${index + 1} / ${pages.length}`)]});
    }
    article.dataset.readingPending = '';
    root.replaceChildren(view);
    const excerpts = chosen?.queued_whole ? null : chosen?.excerpts;
    const selectedExcerpts = mark && excerpts?.some(excerpt => excerpt.id === mark)
      ? excerpts.filter(excerpt => excerpt.id === mark) : excerpts;
    setReadingAppearance({root: article, marks: data.marks, excerpts: selectedExcerpts, sourceRoute: '#/topic/' + encodeURIComponent(topic)});
  }
  return {enabled, toggle, entry, show};
}

export function progressiveSettingText() {
  return tx('开启渐进学习', 'Enable progressive reading');
}
