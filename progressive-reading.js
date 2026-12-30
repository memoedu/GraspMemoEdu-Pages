import {revealOutlineTarget} from './outline-disclosure.js?v=060c7db7a57106e0';
import {mountCourseVisual} from './interactive-demo.js?v=060c7db7a57106e0';
import {pairEditions, translatableEdition} from './study-tools.js?v=060c7db7a57106e0';
import {annotationChange} from './mark-history.js?v=060c7db7a57106e0';
import {bindReadingSelectionPage} from './content-lines.js?v=060c7db7a57106e0';
import {bindProcessingTarget, connectLinkQueue, continueReadingButton, mountReadingWorkbench, readingHref as libraryUrl,
  readingHome as freeReading, readingProcessing, workbenchEntry} from './reading-workbench.js?v=060c7db7a57106e0';
import {getLanguage, t, translateMessage} from './i18n.js?v=060c7db7a57106e0';
import {enhanceTopicContent, renderQuestionOption} from './topic-content.js?v=060c7db7a57106e0';
import {readerNavigation, readingFields, readingSectionHeading, staticStepBlanks} from './learning-ui.js?v=060c7db7a57106e0';
import {setOptionContent} from './math-presentation.js?v=060c7db7a57106e0';
import {referenceAnswer} from './self-assessment.js?v=060c7db7a57106e0';
import {sourceAttributions} from './memory-chunk.js?v=060c7db7a57106e0';
import {markablePage} from './content-report.js?v=060c7db7a57106e0';
import {createOutlineExpansion, createOutlineGroup, renderTaskTree} from './task-tree.js?v=060c7db7a57106e0';
import {createVisibleContent} from './visible-content.js?v=060c7db7a57106e0';
import {createToolSidebar} from './tool-sidebar.js?v=060c7db7a57106e0';
import {hasLegacyReadingLocation, legacyReadingLocations, resolveMarks} from './content-mark-anchors.js?v=060c7db7a57106e0';
import {queueLabel, queueStatusLabel, readingQueueControls, readingQueueOptions, readingQueues} from './reading-queue.js?v=060c7db7a57106e0';
import {toolbarExtension} from './question-tools.js?v=060c7db7a57106e0';
import {personalDocumentReader, personalDocumentShelf} from './reading-documents.js?v=060c7db7a57106e0';

import {literatureLibrary, mountLiteratureReader} from './literature-reader.js?v=060c7db7a57106e0';

const tx = (zh, en) => getLanguage() === 'en' ? en : zh;
const endpoint = 'progressive-reading';
const bookmarks = new WeakMap();
let bookmarkSequence = 0;
export const progressiveReadingEnabled = access => access?.role === 'account' && access.progressive_reading_enabled === true;

export function bookmarkQueueExtension(control, bookmark, onSelect) {
  const {state, change} = bookmarks.get(bookmark);
  control.setAttribute('aria-keyshortcuts', 'ArrowDown');
  const extension = toolbarExtension(control, (panel, hide) => {
    panel.replaceChildren(...readingQueueOptions((queue, event) => {
      if (event.currentTarget === document.activeElement) control.focus();
      hide();
      onSelect?.();
      if (bookmark.isConnected) void change(queue);
    }, {current: state() ?? null}));
  }, {hoverDelay: 500, openOnFocus: false, clickToOpen: false, preferBelow: true,
    panelId: 'progressive-queue-options-' + ++bookmarkSequence});
  return extension;
}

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

function link(text, href, className = 'textButton', {newTab = false} = {}) {
  const anchor = node('a', className, text);
  anchor.href = href;
  if (newTab) openInNewTab(anchor);
  return anchor;
}

function openInNewTab(anchor) {
  anchor.target = '_blank';
  anchor.relList.add('noopener', 'noreferrer');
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
  topic: ['按 Topic', 'By topic'], page: ['按页面', 'By page'], highlight: ['按段落', 'By excerpt'],
};

function queuePageTitle(page) {
  return ['question', 'explanation'].includes(page.page_kind) ? label(page.page_kind) + ' · ' + page.title : page.title;
}

function addOutlineExpansion(tree) {
  const {button} = createOutlineExpansion(tree);
  if (button.disabled) return;
  const controls = node('div', 'taskTreeControls');
  controls.append(button);
  tree.before(controls);
}

function renderQueue(view, data, selected, destination, expanded) {
  const kinds = Object.keys(directoryViews);
  const kind = kinds.includes(selected) ? selected : kinds.find(k => data.entries.some(entry => entry.kind === k)) || 'topic';
  const controls = node('nav', 'studentTabs progressiveViews');
  controls.setAttribute('aria-label', tx('站内内容视图', 'Site content views'));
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
  function topicNode(topic, prefix, open, course) {
    const row = entry => {
      const anchor = link(kind === 'page' ? queuePageTitle(entry) : entry.title,
        destination(entry, kind, course), 'progressiveQueueItem', {newTab: true});
      if (entry.title_parts) {
        const title = node('span');
        title.append(...entry.title_parts.map(({text, marked}) =>
          marked ? node('mark', 'progressiveHighlight', text) : text));
        anchor.replaceChildren(title);
      }
      return anchor;
    };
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
    bindProcessingTarget(branch.summary, {kind:'course',id:course.id},course.title);
    renderTaskTree(branch.body, {course, tasks, pending_hierarchy: course.units}, {expanded, keyPrefix: 'queue:' + kind,
      collapseSingletons: false, processingCourse:course.id, renderTask: task => topicNode(task, prefix, tasks.length === 1, course)});
    tree.append(branch.group);
    for (const task of tasks) displayed.add(task.topic_id);
  }
  for (const [id, topic] of topics) if (!displayed.has(id)) tree.append(topicNode(topic, kind, true));
  addOutlineExpansion(tree);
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
  if (body.querySelector('[data-notebook-topic]')) return body;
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
      const row = name === 'statements' ? setOptionContent(node('li'), option)
        : renderQuestionOption(node('li'), option, {staticReading: true});
      list.append(asStatic(row));
    }
    body.append(list);
  }
}

export function staticReadingContent(html, options) {
  const body = stem(html);
  if (options) staticOptions({options}, body);
  return body;
}

function pageTitle(item, fallback) {
  return item.kind === 'introduction' || item.kind === 'chunk' || item.kind === 'material'
    ? item.section?.title || item.title || fallback
    : `${label(item.kind)} · ${item.title || fallback}`;
}

function renderPage(item, topic, title, bookmark) {
  const article = node('article', 'progressivePage readerProse');
  const heading = readingSectionHeading(item.section) || node('h2', '', pageTitle(item, title));
  const header = node('header', 'progressivePageHeader');
  header.append(heading);
  if (bookmark) header.append(bookmark);
  article.append(header);
  if (item.kind === 'material') {
    const body = node('div', 'readingArticle');
    for (const paragraph of item.paragraphs) {
      body.append(markablePage(paragraph.html ? stem(paragraph.html) : node('p', '', paragraph.text), topic, item.id, 'paragraph:' + paragraph.id));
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
    if (item.original_html && item.original_html !== item.html) {
      const original = markablePage(stem(item.original_html), topic, item.id, 'original');
      article.append(original);
      pairEditions(body, original);
    } else {
      translatableEdition(body, item, html => {
        const translated = stem(html);
        if (item.kind === 'question') staticOptions(item.interaction, translated);
        bindReadingSelectionPage(translated, heading);
        return translated;
      });
    }
    readingFields(article, item, {decorate: (_body, part, id) => markablePage(
      stem(part === 'example' ? item.example : item.footnotes.find(note => note.id === id)?.html),
      topic, item.id, part === 'example' ? 'example' : 'footnote:' + id)});
  }
  void mountCourseVisual(article, topic, item, true);
  const attribution = sourceAttributions(item.source_attributions);
  if (attribution) article.append(asStatic(attribution));
  bindReadingSelectionPage(article, heading, article.querySelectorAll('[data-marking-block]'));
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
const queueSources = {
  all: ['全部来源', 'All sources'], site: ['站内内容', 'Site content'], library: ['阅读库文章', 'Library articles'],
};
const queueTitle = () => tx('渐进阅读队列', 'Progressive reading queue');
function siteQueueTabs(selected, destination) {
  const tabs = node('nav', 'readingQueueTabs');
  tabs.setAttribute('aria-label', tx('站内内容状态', 'Site content status'));
  for (const queue of readingQueues) {
    const tab = link(queueStatusLabel(queue), destination(queue), 'secondaryButton');
    if (queue === selected) tab.setAttribute('aria-current', 'page');
    tabs.append(tab);
  }
  return tabs;
}

const queueParams = params => ({
  queue: readingQueues.includes(params.get('queue')) ? params.get('queue') : 'reading',
  source: Object.hasOwn(queueSources, params.get('source')) ? params.get('source') : 'all',
  view: Object.hasOwn(directoryViews, params.get('view')) ? params.get('view') : 'topic',
});

function progressivePath(entry = {}, view, context, courseScope) {
  return '/reading?' + new URLSearchParams({
    progressive: '1', ...context, ...(view ? {view} : {}), ...(entry.topic_id ? {topic: entry.topic_id} : {}),
    ...(entry.topic_id && courseScope ? {course_scope: courseScope} : {}),
    ...(entry.page ? {page: entry.page} : {}), ...(entry.mark ? {mark: entry.mark} : {}),
  });
}

export function readingQueueEntry() {
  return link(queueTitle(), libraryUrl({queue: 'reading'}), 'primaryButton');
}

export function flashcardQueueEntry() {
  return link(tx('制卡队列', 'Flashcard queue'), libraryUrl({cards: '1'}), 'secondaryButton');
}

export function literatureLibraryEntry() {
  return link(tx('文学阅读区', 'Literature'), libraryUrl({library: literatureLibrary}), 'secondaryButton');
}

export function readingLibraryEntry() {
  return link(tx('阅读库', 'Reading library'), libraryUrl({library: 'all'}), 'secondaryButton');
}

function renderLibraryOutline(root, items, renderItem, expanded, prefix, library) {
  const categories = new Map();
  const groupFor = (key, parent, label, depth) => {
    if (!categories.has(key)) {
      const group = createOutlineGroup(label, {expanded, key: prefix + key, open: depth < 2});
      if (library) bindProcessingTarget(group.summary,{kind:'library',id:library,path:JSON.parse(key)},label);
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

function readerToolbarBottom() {
  const toolbar = document.getElementById('focusToolbar');
  const top = parseFloat(getComputedStyle(toolbar).top) || 0;
  return top + toolbar.offsetHeight;
}

function readingSection(title, content, {kind, open = false}) {
  const section = node('details', 'readingSection ' + kind);
  const summary = node('summary', 'readingSectionTitle', title);
  summary.dataset.contentActions = '';
  section.open = open;
  section.append(summary, content);
  return section;
}

function connectFloatingGuide(guide, summary, signal) {
  const move = node('button', 'readingGuideMove');
  const resize = node('button', 'readingGuideResize');
  const edges = ['start', 'end'].map(side => {
    const edge = node('span', 'readingGuideEdge');
    edge.dataset.side = side;
    edge.dataset.contentActions = '';
    edge.setAttribute('aria-hidden', 'true');
    return edge;
  });
  const resizeEdges = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'].map(direction => {
    const edge = node('span', 'readingGuideResizeEdge');
    edge.dataset.resize = direction;
    edge.dataset.contentActions = '';
    edge.setAttribute('aria-hidden', 'true');
    return edge;
  });
  for (const button of [move, resize]) {
    button.type = 'button';
    button.dataset.contentActions = '';
  }
  resize.title = tx('拖动调整导读大小', 'Drag to resize the guide');
  resize.setAttribute('aria-label', resize.title);
  summary.after(move);
  guide.append(...edges, ...resizeEdges, resize);

  let floating = false;
  let movedFromSummary = false;
  let movedFromButton = false;
  let bounds;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  function limits() {
    const {clientWidth, clientHeight} = document.documentElement;
    const left = 6, right = clientWidth - 6, bottom = clientHeight - 6;
    const top = Math.min(readerToolbarBottom() + 6, bottom);
    return {left, top, right, bottom, minWidth: Math.min(240, right - left), minHeight: Math.min(140, bottom - top)};
  }

  function place({left, top, width, height}) {
    const viewport = limits();
    width = clamp(width, viewport.minWidth, viewport.right - viewport.left);
    height = clamp(height, viewport.minHeight, viewport.bottom - viewport.top);
    left = clamp(left, viewport.left, viewport.right - width);
    top = clamp(top, viewport.top, viewport.bottom - height);
    bounds = {left, top, width, height};
    for (const [property, size] of Object.entries(bounds)) guide.style[property] = size + 'px';
  }

  function resizeFrom({left, top, width, height}, direction, dx, dy) {
    const viewport = limits();
    let right = left + width, bottom = top + height;
    if (direction.includes('w')) left = clamp(left + dx, viewport.left, right - viewport.minWidth);
    if (direction.includes('e')) right = clamp(right + dx, left + viewport.minWidth, viewport.right);
    if (direction.includes('n')) top = clamp(top + dy, viewport.top, bottom - viewport.minHeight);
    if (direction.includes('s')) bottom = clamp(bottom + dy, top + viewport.minHeight, viewport.bottom);
    return {left, top, width: right - left, height: bottom - top};
  }

  function setFloating(enabled) {
    floating = enabled;
    guide.toggleAttribute('data-floating', floating);
    move.textContent = floating ? '↙' : '↗';
    move.title = floating ? tx('放回分栏', 'Dock guide') : tx('悬浮导读', 'Float the guide');
    move.setAttribute('aria-label', move.title);
    if (!floating) {
      for (const property of ['left', 'top', 'width', 'height']) guide.style.removeProperty(property);
    }
  }
  setFloating(false);
  summary.addEventListener('click', event => {
    if (event.detail && movedFromSummary) event.preventDefault();
    movedFromSummary = false;
  });
  move.addEventListener('click', event => {
    event.preventDefault();
    if (event.detail && movedFromButton) return;
    if (floating) {
      setFloating(false);
      return;
    }
    const rect = guide.getBoundingClientRect();
    setFloating(true);
    place(bounds || {...rect.toJSON(), height: Math.min(rect.height, 420)});
  });
  guide.addEventListener('toggle', () => {
    if (!guide.open && floating) setFloating(false);
  });
  const toolbar = document.getElementById('focusToolbar');
  const observer = new ResizeObserver(() => { if (floating) place(bounds); });
  observer.observe(toolbar);
  signal.addEventListener('abort', () => observer.disconnect(), {once: true});
  window.addEventListener('resize', () => { if (floating) place(bounds); }, {signal});

  for (const handle of [summary, move, ...edges, ...resizeEdges, resize]) {
    let drag;
    const direction = handle === resize ? 'se' : handle.dataset.resize;
    const position = (start, dx, dy) => direction
      ? resizeFrom(start, direction, dx, dy)
      : {...start, left: start.left + dx, top: start.top + dy};
    handle.addEventListener('pointerdown', event => {
      if (event.button || !event.isPrimary) return;
      if (handle === summary) movedFromSummary = false;
      if (handle === move) movedFromButton = false;
      if (!guide.open) return;
      const rect = guide.getBoundingClientRect().toJSON();
      if (!floating) rect.height = Math.min(rect.height, 420);
      drag = {x: event.clientX, y: event.clientY, rect};
      handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener('pointermove', event => {
      if (!drag || !handle.hasPointerCapture(event.pointerId)) return;
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      drag.moved = true;
      if (handle === summary) movedFromSummary = true;
      if (handle === move) movedFromButton = true;
      if (!floating) setFloating(true);
      place(position(drag.rect, dx, dy));
    });
    handle.addEventListener('lostpointercapture', () => { drag = undefined; });
    if (handle !== move && handle !== resize) continue;
    handle.addEventListener('keydown', event => {
      const delta = {ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16]}[event.key];
      if (!floating || !delta) return;
      event.preventDefault();
      place(position(bounds, ...delta));
    });
  }
}

function connectReadingNavigation(reading, text, initialAnchor, anchorHref, guideTargets = {}) {
  const anchorPattern = /^pr-[a-f0-9]{12}$/;
  const targets = new Map([...text.querySelectorAll('a[id]')]
    .filter(anchor => anchorPattern.test(anchor.id)).map(anchor => [anchor.id, anchor]));
  const normalized = value => value.replace(/\s+/gu, ' ').trim();
  const quotes = new Map(Object.entries(guideTargets).map(([id, quote]) => [id, normalized(quote)]));
  if (quotes.size) {
    const blocks = [...text.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,blockquote,pre,table')]
      .map(block => [block, normalized(block.textContent)]);
    for (const [id, quote] of quotes) {
      const block = blocks.find(([, content]) => content === quote)?.[0];
      if (block && !targets.has(id)) targets.set(id, block);
    }
  }
  let highlighted;

  function jump(id) {
    const anchor = targets.get(id);
    if (!anchor) return;
    const block = anchor.closest('li,p,h1,h2,h3,h4,h5,h6,td,th,blockquote');
    const marker = block || anchor;
    const target = anchor.tagName !== 'A' ? anchor : block?.textContent.trim() ? block :
      (anchor.hasAttribute('data-reading-after-target') ? marker.previousElementSibling : marker.nextElementSibling)
      || marker.previousElementSibling || marker;
    revealOutlineTarget(text, target);
    highlighted?.removeAttribute('data-reading-target');
    target.dataset.readingTarget = '';
    highlighted = target;
    if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
    target.focus({preventScroll: true});
    target.dispatchEvent(new Event('literature-reveal', {bubbles: true}));

    const view = reading.closest('.readerView');
    const lineHeight = parseFloat(getComputedStyle(target.closest('.readerProse') || text).lineHeight) || 32;
    const top = scrollY + target.getBoundingClientRect().top - readerToolbarBottom() - lineHeight * 1.5;
    // Near the end of an article, allow enough scroll to position the target under the toolbar.
    view.style.paddingBlockEnd = '';
    const page = document.scrollingElement;
    const extra = Math.ceil(top + page.clientHeight - page.scrollHeight);
    if (extra > 0) view.style.paddingBlockEnd = extra + 'px';
    window.scrollTo({top, behavior: 'instant'});
  }

  for (const link of reading.querySelectorAll('a[href^="#"]')) {
    const id = link.getAttribute('href').slice(1);
    if (!targets.has(id)) continue;
    link.dataset.readerPage = '';
    link.href = anchorHref(id);
    link.addEventListener('click', event => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      history.pushState(null, '', link.href);
      jump(id);
    });
  }
  if (initialAnchor && targets.has(initialAnchor)) {
    reading.dataset.readerAnchor = '';
    requestAnimationFrame(() => { if (reading.isConnected) jump(initialAnchor); });
  }
}

function readingMedia(article, request, signal, library) {
  const urls = new Map();
  signal.addEventListener('abort', () => {
    for (const pending of urls.values()) void pending.then(resource => URL.revokeObjectURL(resource.url), () => {});
    urls.clear();
  }, {once: true});

  return (kind, digest, preview = false) => {
    const params = new URLSearchParams({article, [kind]: digest});
    if (library === literatureLibrary) params.set('library', library);
    if (preview) params.set('image_variant', 'preview');
    const key = params.toString();
    if (!urls.has(key)) {
      const types = kind === 'diagram' ? ['image/svg+xml'] : ['image/png', 'image/webp'];
      urls.set(key, request(libraryEndpoint + '?' + key, {responseFormat: 'blob', signal})
        .then(async blob => {
          if (!types.includes(blob.type)) throw new Error('Invalid reading image');
          signal.throwIfAborted();
          const url = URL.createObjectURL(blob);
          try {
            const image = new Image();
            image.src = url;
            await image.decode();
            signal.throwIfAborted();
            return {url, preview: blob.type === 'image/webp'};
          } catch (error) {
            URL.revokeObjectURL(url);
            throw error;
          }
        }).catch(error => {
          urls.delete(key);
          throw error;
        }));
    }
    return urls.get(key);
  };
}

function retryReadingMedia(element, text, display) {
  const retry = node('button', 'textButton', text);
  retry.type = 'button';
  retry.dataset.contentActions = '';
  retry.addEventListener('click', () => {
    retry.remove();
    void display();
  }, {once: true});
  element.after(retry);
}

function prepareReadingDiagrams(body, media, whenVisible, signal) {
  for (const pre of body.querySelectorAll('pre[data-reading-diagram]')) {
    const figure = node('div', 'local-mermaid');
    const output = node('div', 'mermaid-output readingPreparedDiagram');
    const image = node('img');
    image.width = Number(pre.dataset.width);
    image.height = Number(pre.dataset.height);
    image.alt = tx('图表', 'Diagram');
    image.dataset.readingDiagramImage = '';
    image.decoding = 'async';
    output.tabIndex = 0;
    output.setAttribute('aria-label', tx('图表，可横向滚动查看', 'Diagram, scroll horizontally to explore'));
    output.append(image);
    const details = node('details');
    const label = node('summary', '', tx('查看图表源码', 'View diagram source'));
    label.dataset.contentActions = '';
    pre.replaceWith(figure);
    details.append(label, pre);
    figure.append(output, details);
    async function display() {
      try {
        const resource = await media('diagram', pre.dataset.readingDiagram);
        if (!signal.aborted) image.src = resource.url;
      } catch {
        if (!signal.aborted) retryReadingMedia(output, tx('重试图表', 'Retry diagram'), display);
      }
    }
    whenVisible(output, () => void display());
  }
}

function loadReadingImages(body, media, whenVisible, signal) {
  for (const image of body.querySelectorAll('img[data-reading-image]')) {
    const digest = image.dataset.readingImage;
    image.decoding = 'async';
    async function display() {
      if (signal.aborted) return;
      try {
        const resource = await media('image', digest, true).catch(() => {
          signal.throwIfAborted();
          return media('image', digest);
        });
        if (signal.aborted) return;
        image.src = resource.url;
        if (!resource.preview) return;
        const original = node('button', 'textButton', tx('查看原图', 'Load full-resolution image'));
        original.type = 'button';
        original.dataset.contentActions = '';
        original.addEventListener('click', async () => {
          original.disabled = true;
          try {
            const full = await media('image', digest);
            if (signal.aborted) return;
            image.src = full.url;
            original.remove();
          } catch {
            if (!signal.aborted) original.textContent = tx('重试原图', 'Retry full-resolution image');
          } finally { original.disabled = false; }
        });
        image.after(original);
      } catch {
        if (signal.aborted) return;
        retryReadingMedia(image, tx('重试图片', 'Retry image'), display);
      }
    }
    whenVisible(image, () => void display());
  }
}

export function mountReadingLibrary({root, params, request, mathStyle, setReadingAppearance, live, registerStop,
  readerHref = href => href, onReady, topicHref, expanded, canImport, personalAccess = true}) {
  const shelf = params.get('library'), id = params.get('article'), queued = params.has('queue');
  const publicShelf = shelf === literatureLibrary && !params.has('queue');
  const context = queueParams(params);
  const {queue, source, view: directoryView} = context;
  const workbench = params.has('workbench');
  const view = node('section', 'contextLibrary progressiveReading');
  const title = queueTitle();
  const backToReading = () => link(tx('返回阅读', 'Back to reading'), freeReading);
  const queueUrl = overrides => libraryUrl({...context, ...overrides});
  const articleUrl = (article, anchor) => libraryUrl({
    ...(queued ? context : {}), ...(publicShelf ? {library: literatureLibrary} : {}), article, ...(anchor ? {anchor} : {}),
  });
  const status = node('p', 'inputHint');
  status.setAttribute('role', 'status');
  const controller = new AbortController();
  registerStop?.(() => controller.abort());
  const active = () => !controller.signal.aborted && live() && view.isConnected;
  let presentation, loadVersion = 0;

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

  function continueReading() {
    return continueReadingButton({request, signal:controller.signal, current:active, currentArticle:id, status,
      articleHref:article => readerHref(articleUrl(article)), label:id ? tx('阅读下一篇', 'Read next article') :
        tx('继续读阅读库文章', 'Continue with a library article')});
  }

  function selector(item, refresh) {
    return change(item.selected ? tx('取消单篇加入', 'Remove individual selection') : tx('加入队列', 'Add to queue'),
      {action: 'select', article: item.id, included: !item.selected}, refresh);
  }

  function renderQueueShell() {
    view.classList.add('readingQueueDirectory');
    const header = node('header', 'readingQueueHeader');
    const actions = node('div', 'readingQueueActions');
    actions.append(flashcardQueueEntry(), readingLibraryEntry(), workbenchEntry(libraryUrl({workbench: '1'})));
    header.append(backToReading(), node('h1', 'portalPageTitle', title), actions);
    const sources = node('nav', 'readingQueueTabs');
    sources.setAttribute('aria-label', tx('队列来源', 'Queue sources'));
    for (const [key, names] of Object.entries(queueSources)) {
      const tab = link(tx(...names), queueUrl({source: key}), 'secondaryButton');
      if (key === source) tab.setAttribute('aria-current', 'page');
      sources.append(tab);
    }
    view.replaceChildren(header, sources);
  }

  function loadQueue() {
    renderQueueShell();
    const showSource = (key, render) => {
      const section = node('section', 'readingQueueSection');
      const heading = node('h2', '', tx(...queueSources[key]));
      section.append(heading);
      view.append(section);
      async function refresh() {
        section.replaceChildren(heading, node('p', 'inputHint', tx('正在加载…', 'Loading…')));
        section.setAttribute('aria-busy', 'true');
        try {
          await render(section, heading, refresh);
        } catch (error) {
          if (!active()) return;
          const retry = node('button', 'secondaryButton', tx('重试', 'Retry'));
          retry.type = 'button';
          retry.onclick = refresh;
          const message = node('p', 'notice', translateMessage(error.message));
          message.setAttribute('role', 'alert');
          section.replaceChildren(heading, message, retry);
        } finally { section.removeAttribute('aria-busy'); }
      }
      return refresh();
    };
    if (source !== 'library') void showSource('site', async (section, heading) => {
      const data = await request(endpoint + '?directory=true&queue=' + queue, {fresh: true, signal: controller.signal});
      if (!active()) return;
      section.replaceChildren(heading, siteQueueTabs(queue, state => queueUrl({queue: state})));
      renderQueue(section, data, directoryView, (entry, kind, course) => entry.topic_id
        ? topicHref(course?.subject_id, progressivePath(entry, kind, context, course?.course_scope)) : queueUrl({view: kind}), expanded);
    });
    if (source !== 'site') void showSource('library', async (section, heading, refresh) => {
      const data = await request(libraryEndpoint + '?queue=true&compact=true', {fresh: true, signal: controller.signal});
      if (!active()) return;
      section.replaceChildren(heading);
      const tabs = node('nav', 'readingQueueTabs');
      tabs.setAttribute('aria-label', tx('阅读库文章状态', 'Library article status'));
      for (const state of readingQueues) {
        const count = data.items.filter(item => item.queue === state).length;
        const tab = link(`${queueLabel(state)} (${count})`, queueUrl({queue: state}), 'secondaryButton');
        if (state === queue) tab.setAttribute('aria-current', 'page');
        tabs.append(tab);
      }
      const list = node('div', 'courseTree progressiveEntries');
      section.append(tabs);
      if (queue === 'reading' && data.items.some(item => item.queue === 'reading')) section.append(continueReading());
      section.append(status, list);
      for (const library of data.libraries) {
        const items = data.items.filter(item => item.library === library.id && item.queue === queue);
        if (!items.length) continue;
        const key = 'library:' + library.id;
        const {group, body} = createOutlineGroup(library.title, {expanded, key, open: true});
        if (!library.private_library) bindProcessingTarget(group.firstElementChild,{kind:'library',id:library.id},library.title);
        renderLibraryOutline(body, items, item => renderQueueArticle(item, refresh, section), expanded, key, library.private_library ? undefined : library.id);
        list.append(group);
      }
      if (!list.childElementCount) list.append(node('p', 'inputHint', queue !== 'reading' || data.items.length
        ? tx('此状态暂无文章。', 'There are no articles in this state.')
        : tx('从阅读库加入单篇文章，或订阅整库。', 'Add an article from the reading library or subscribe to a library.')));
      addOutlineExpansion(list);
    });
  }

  function renderQueueArticle(item, refresh, section) {
    const row = node('div', 'readingQueueRow');
    row.dataset.queueArticle = item.id;
    const titleLink = link(item.title, articleUrl(item.id), 'progressiveQueueItem', {newTab: true});
    row.append(item.private_document ? titleLink : bindProcessingTarget(titleLink, {kind:'article',id:item.id},item.title),
      readingQueueControls({item, request, live: active, async onChange(previousQueue, command) {
        if (command.action === 'move' && previousQueue !== item.queue) {
          await refresh();
          if (!active()) return;
          status.textContent = tx('已移至', 'Moved to ') + queueLabel(item.queue);
          section.querySelector('.readingQueueTabs [aria-current]')?.focus({preventScroll: true});
        } else if (item.category_paths.length > 1) {
          // The same article can appear in several branches. Refresh each copy together.
          const selector = `[data-queue-article="${item.id}"] .readingQueueSettings`;
          const index = [...section.querySelectorAll(selector)].findIndex(element => row.contains(element));
          await refresh();
          if (!active()) return;
          const details = section.querySelectorAll(selector)[index];
          if (details) {
            details.open = true;
            details.querySelector('summary')?.focus({preventScroll: true});
          }
        }
      }}));
    return row;
  }

  const personalUrl = libraryUrl({library:'all', personal:'1'});
  const articleHref = article => libraryUrl({article});
  const showPersonalShelf = () => personalDocumentShelf({view, request, live:active, signal:controller.signal,
    articleHref, openInNewTab, back:link(tx('返回阅读库','Back to reading library'), libraryUrl({library:'all'}))});
  async function load() {
    if (workbench) {
      view.replaceChildren(canImport ? link(tx('返回阅读库', 'Back to reading library'), libraryUrl({library:'all'})) : backToReading());
      return mountReadingWorkbench({view, request, signal:controller.signal, incoming:params.get('add'), section:params.get('workbench'),
        canImport, articleHref: article => readerHref(libraryUrl({article})),
        topicHref: job => topicHref(job.subject_id, '/topic/' + encodeURIComponent(job.topic) + '/content')});
    }
    if (!id && !shelf) return loadQueue();
    const version = ++loadVersion;
    if (!id && shelf === 'all' && params.get('personal') === '1') return showPersonalShelf();
    const query = new URLSearchParams(id ? {article: id, image_delivery: 'lazy', layout: 'sections', legacy_marks: 'true'} :
      shelf !== 'all' ? {library: shelf, compact: 'true'} : {});
    if (publicShelf) query.set('library', literatureLibrary);
    const data = await request(libraryEndpoint + (query.size ? '?' + query : ''),
      {fresh: true, signal: controller.signal});
    if (!active() || version !== loadVersion) return;
    if (id && data.private_document) {
      presentation?.abort();
      presentation = new AbortController();
      const signal = AbortSignal.any([controller.signal,presentation.signal]);
      const current = () => active() && !signal.aborted && version === loadVersion;
      const heading = node('h1','portalPageTitle',data.title);
      const header = node('header','readerHeader');
      header.append(link(tx('我的 Markdown','My Markdown'),personalUrl),heading,link(title,libraryUrl({queue:data.queue || 'reading'})));
      const preview = node('article','progressiveContent');
      const body = node('div','courseContent readerProse');
      body.innerHTML = data.html || '';
      enhanceTopicContent(body,undefined,{staticReading:true,signal});
      preview.append(body);
      const {panel,notes} = await personalDocumentReader({id, preview, request, live:current, signal,
        refresh:load, articleHref, readerHref});
      if (!current()) return;
      view.dataset.learningPage = '';
      view.dataset.contentActions = '';
      view.classList.add('readerView');
      document.title = data.title + ' · GraspMemoEdu';
      const next = node('footer','readingQueueActions');
      next.dataset.contentActions = '';
      status.textContent = '';
      next.append(continueReading(),status);
      const controls = readingQueueControls({item:data,request,live:current,onChange:() => {}});
      view.replaceChildren(header,controls,panel,preview,notes,next);
      mathStyle(data.math_css);
      onReady?.();
      return;
    }
    if (id) {
      const legacyMarks = data.legacy_annotations ?? (data.guide_html || data.original_html ?
        await request('clipper/content-marks?' + new URLSearchParams({route: freeReading}),
          {fresh: true, timeout: 5000, signal: controller.signal}).then(result => result.items, () => []) : []);
      if (!active() || version !== loadVersion) return;
      const heading = node('h1', 'portalPageTitle', data.title);
      const parent = link(data.library_title, libraryUrl({library: data.library}), 'textButton');
      const source = link(tx('来源', 'Source'), data.url, 'textButton', {newTab: true});
      const content = node('article', 'progressiveContent');
      content.inert = true;
      const header = node('header', 'readerHeader');
      const toolbar = node('div', 'readerActions');
      const body = node('div', 'courseContent readerProse');
      const priorBlocks = [body];
      presentation?.abort();
      presentation = new AbortController();
      const signal = AbortSignal.any([controller.signal, presentation.signal]);
      const whenVisible = createVisibleContent(signal, {rootMargin: '720px 0px'});
      const media = readingMedia(id, request, signal, data.library);
      body.innerHTML = data.html;
      prepareReadingDiagrams(body, media, whenVisible, signal);
      enhanceTopicContent(body, undefined, {staticReading: true, whenVisible, signal});
      const literary = data.library === literatureLibrary;
      const bodySection = readingSection(literary ? tx('正文', 'Text') : tx('导读卡正文', 'Reading text'),
        body, {kind: 'readingBody', open: !literary || !data.original_html});
      bodySection.dataset.legacyMarkingWrapper = '';
      let text = bodySection;
      let literatureText = body;
      if (data.original_html) {
        text = node('div', 'readingText');
        const original = node('section', 'courseContent readerProse');
        priorBlocks.push(original);
        original.innerHTML = data.original_html;
        prepareReadingDiagrams(original, media, whenVisible, signal);
        enhanceTopicContent(original, undefined, {staticReading: true, whenVisible, signal});
        const originalSection = readingSection(tx('原文', 'Original text'), original,
          {kind: 'readingOriginal', open: literary});
        if (literary) literatureText = original;
        originalSection.dataset.legacyMarkingWrapper = '';
        text.append(...(literary ? [originalSection, bodySection] : [bodySection, originalSection]));
        pairEditions(bodySection, originalSection);
      } else {
        translatableEdition(body, data, html => {
          const translated = node('div', 'courseContent readerProse');
          translated.innerHTML = html;
          prepareReadingDiagrams(translated, media, whenVisible, signal);
          enhanceTopicContent(translated, undefined, {staticReading: true, whenVisible, signal});
          for (const anchor of translated.querySelectorAll('a:is([href^="#/"], [href^="https:" i], [href^="http:" i])')) openInNewTab(anchor);
          return translated;
        });
      }
      let reading = text;
      let sidebar;
      if (data.guide_html) {
        reading = node('div', 'readingSpread');
        const guideContent = node('div', 'courseContent readingGuideContent');
        priorBlocks.push(guideContent);
        guideContent.innerHTML = data.guide_html;
        prepareReadingDiagrams(guideContent, media, whenVisible, signal);
        enhanceTopicContent(guideContent, undefined, {staticReading: true, whenVisible, signal});
        const guide = readingSection(tx('导读卡', 'Reading guide'), guideContent, {
          kind: 'readingGuide', open: matchMedia('(min-width: 851px)').matches,
        });
        connectFloatingGuide(guide, guide.firstElementChild, signal);
        const preference = {side: 'left', width: 38};
        const key = 'gme-reading-guide-width';
        try {
          const width = Number(localStorage.getItem(key));
          if (width >= 30 && width <= 70) preference.width = width;
        } catch { /* Browser preferences may be unavailable. */ }
        sidebar = createToolSidebar({panel: guide, local: tx, workspace: reading, preference,
          onResize({width}) {
            try { localStorage.setItem(key, String(width)); } catch { /* Keep the current size. */ }
          }});
        sidebar.divider.setAttribute('aria-label', tx('调整导读和正文的宽度', 'Resize reading guide and text'));
        sidebar.divider.dataset.contentActions = '';
        signal.addEventListener('abort', sidebar.remove, {once: true});
        reading.append(guide, sidebar.divider, text);
      }
      for (const anchor of reading.querySelectorAll('a:is([href^="#/"], [href^="https:" i], [href^="http:" i])')) {
        openInNewTab(anchor);
      }
      if (personalAccess) markablePage(reading === bodySection ? body : reading, id, 'article').dataset.markingRoute = data.mark_route;
      if (literary) {
        view.dataset.readerThemeScope = literatureLibrary;
        mountLiteratureReader({view, body: literatureText, article: data.id, signal, restore: !params.get('anchor')});
      }
      content.append(reading);
      view.dataset.learningPage = '';
      view.classList.add('readerView');
      const queueReturn = () => queued ? queueUrl() : libraryUrl({queue: data.queue || 'reading'});
      const backToQueue = link(title, queueReturn());
      toolbar.append(source);
      if (personalAccess) toolbar.prepend(backToQueue);
      const controls = readingQueueControls({item: data, request, live: active, showMembership: true, onChange() {
        backToQueue.href = queueReturn();
      }});
      const linkStatus = node('p', 'inputHint');
      linkStatus.setAttribute('role', 'status');
      toolbar.append(workbenchEntry(libraryUrl({workbench: '1'})));
      header.append(parent, heading, toolbar);
      if (personalAccess) {
        const processing = readingProcessing({item:data, request, signal, view, onComplete:load});
        header.append(controls, processing, linkStatus);
        connectLinkQueue(header, {request, signal, status:linkStatus, scope:header});
        connectLinkQueue(reading, {request, signal, status, scope:content});
      }
      const next = node('footer', 'readingQueueActions');
      next.dataset.contentActions = '';
      status.textContent = '';
      if (personalAccess) next.append(continueReading(), status);
      view.replaceChildren(header, content, next);
      document.title = data.title + ' · GraspMemoEdu';
      sidebar?.show(true);
      mathStyle(data.math_css);
      const legacyLocations = await legacyReadingLocations(priorBlocks, legacyMarks);
      if (!active() || signal.aborted) return;
      const recovered = legacyMarks.filter(item => hasLegacyReadingLocation(item, legacyLocations));
      content.inert = false;
      if (personalAccess) setReadingAppearance({root: content, marks: [...data.annotations.items, ...recovered], sourceRoute: data.mark_route,
        legacyRoute: freeReading, legacyLocations});
      loadReadingImages(reading, media, whenVisible, signal);
      connectReadingNavigation(reading, text, params.get('anchor'), anchor => readerHref(articleUrl(id, anchor)), data.guide_targets);
      onReady?.();
      return;
    }
    const list = node('div', 'courseTree progressiveEntries');
    const selected = data.libraries.find(library => library.id === shelf);
    if (selected?.private_library) return showPersonalShelf();
    const heading = node('h1', 'portalPageTitle', selected?.title || tx('阅读库', 'Reading library'));
    view.classList.add('readingQueueDirectory');
    const header = node('header', 'readingQueueHeader');
    const actions = node('div', 'readingQueueActions');
    actions.append(readingQueueEntry(), flashcardQueueEntry(), link(tx('我的 Markdown','My Markdown'),personalUrl,'secondaryButton'), workbenchEntry(libraryUrl({workbench: '1'})));
    header.append(selected && personalAccess ? link(tx('返回阅读库', 'Back to reading library'), libraryUrl({library: 'all'})) :
      backToReading(), heading);
    if (personalAccess) header.append(actions);
    view.replaceChildren(header, status);
    if (!selected) {
      if (shelf !== 'all') status.textContent = tx('未找到该阅读库。', 'Reading library not found.');
      for (const library of data.libraries) {
        if (library.private_library) continue;
        const card = node('section', 'courseChoice');
        card.append(bindProcessingTarget(link(library.title, libraryUrl({library: library.id})), {kind:'library',id:library.id},library.title),
          node('p', 'inputHint', tx(library.article_count + ' 篇', library.article_count + ' articles')),
          change(library.subscribed ? tx('取消订阅', 'Unsubscribe') : tx('订阅阅读库', 'Subscribe to library'),
            {action: 'subscribe', library: library.id, included: !library.subscribed}, load));
        list.append(card);
      }
    } else {
      if (personalAccess) view.append(change(selected.subscribed ? tx('取消订阅', 'Unsubscribe') : tx('订阅阅读库', 'Subscribe to library'),
        {action: 'subscribe', library: selected.id, included: !selected.subscribed}, load));
      const renderItem = item => {
        const row = node('div', 'readingQueueRow readingLibraryItem');
        const articleLink = link(item.title, articleUrl(item.id), 'progressiveQueueItem', {newTab: true});
        row.append(articleLink);
        if (personalAccess) {
          bindProcessingTarget(articleLink, {kind:'article',id:item.id},item.title);
          row.append(selector(item, load));
        }
        return row;
      };
      if (personalAccess) bindProcessingTarget(heading, {kind:'library',id:selected.id},selected.title);
      renderLibraryOutline(list, data.items, renderItem, expanded, 'shelf:' + selected.id, selected.id);
    }
    if (!list.childElementCount && !status.textContent) list.append(node('p', 'inputHint',
      tx('暂无可阅读的材料。', 'No reading materials yet.')));
    view.append(list);
    if (selected) addOutlineExpansion(list);
  }

  root.replaceChildren(view);
  const retry = node('button', 'secondaryButton', tx('重试', 'Retry'));
  retry.type = 'button';
  const showFailure = error => {
    if (!active()) return;
    status.textContent = translateMessage(error.message);
    view.replaceChildren(backToReading(), status, retry);
  };
  function open() {
    status.textContent = id ? tx('正在读取正文…', 'Loading article…') : '';
    view.replaceChildren(status);
    return load().catch(showFailure);
  }
  retry.addEventListener('click', open);
  return open();
}

export function createProgressiveReading({getAccess, subject, course, request, href, mathStyle, setReadingAppearance,
  readerHref, courseEntryFooter, coursePlacement}) {
  let state = null, displayedQueue, reopenProposal, readerTicket = 0;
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
  const destination = (entry, view, context, scope) => href(progressivePath(entry, view, context, scope));
  function currentState() {
    const key = JSON.stringify([getAccess()?.learner_id, subject(), course?.()]);
    if (state?.key !== key) {
      clearTimeout(noticeTimer);
      notice.textContent = '';
      state = {key, topics: {}, pages: {}, page_queues: {}, topic_queues: {}, resolved: false,
        busy: new Set(), expanded: new Map()};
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
  document.addEventListener('mark-history-change', event => {
    if (!enabled()) return;
    const request = displayedQueue?.view.isConnected ? displayedQueue.refresh() : event.detail.bookmarks && load(currentState());
    if (request) void request.catch(error => notify(translateMessage(error.message)));
  });
  function toggle(topic, page = '', title = '') {
    if (!enabled() || !topic) return null;
    const current = currentState();
    const button = node('button', 'progressiveToggle');
    const bookmarkState = () => page ? current.page_queues[topic]?.[page] : current.topic_queues[topic];
    button.type = 'button'; button.dataset.progressiveTopic = topic; button.dataset.progressivePage = page;
    if (!page) button.classList.add('progressiveTopicToggle');
    const ns = 'http://www.w3.org/2000/svg';
    const icon = document.createElementNS(ns, 'svg');
    icon.setAttribute('viewBox', '0 0 24 24'); icon.setAttribute('aria-hidden', 'true');
    const shape = document.createElementNS(ns, 'path');
    shape.setAttribute('d', 'M6 4h12v16l-6-4-6 4z'); icon.append(shape); button.append(icon);
    updateButton(button, current);
    if (!current.resolved) void load(current).then(() => updateButton(button, current)).catch(error => {
      button.disabled = false; button.title = translateMessage(error.message);
    });
    async function change(queue) {
      if (!enabled() || currentState() !== current || current.busy.has(topic)) return;
      if (!current.resolved) {
        try { await load(current); } catch (error) { if (currentState() === current) notify(translateMessage(error.message)); return; }
      }
      if (!enabled() || currentState() !== current || current.busy.has(topic)) return;
      const selected = currentSelection(current, topic, page);
      const previous = bookmarkState();
      const label = title || button.closest('.stepHeader,.progressivePageHeader,.portalTask')?.querySelector(
        '.stepTitle,.taskTitle,h1,h2,h3')?.textContent.trim() ||
        button.closest('#lessonContent,#portalContent')?.querySelector('#lessonTitle,.portalPageTitle,h1')?.textContent.trim();
      current.busy.add(topic); updateButtons(current);
      let failure;
      try {
        const data = await annotationChange(browser => {
          if (enabled() && currentState() === current) return request(endpoint, {method: 'POST', body: {
            topic_id: topic, page: page || null, included: Boolean(queue) || !selected, ...(queue ? {queue} : {}), browser}});
        });
        if (!data) return;
        current.topics[topic] = data.topics[topic];
        current.pages[topic] = data.pages[topic];
        current.page_queues[topic] = data.page_queues?.[topic];
        current.topic_queues[topic] = data.topic_queues?.[topic];
        if (displayedQueue?.topic === topic && displayedQueue.view.isConnected) await displayedQueue.refresh();
      } catch (error) { failure = translateMessage(error.message); }
      finally {
        current.busy.delete(topic);
        if (state === current) updateButtons(current);
      }
      if (!enabled() || currentState() !== current) return;
      if (failure) {
        button.title = failure;
        notify(failure);
      } else if (queue && previous !== queue) {
        const name = queueStatusLabel(queue);
        notify(label ? tx(`【${label}】已加入「${name}」`, `Added “${label}” to ${name}`) :
          tx(`已加入「${name}」`, `Added to ${name}`));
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
    bookmarks.set(button, {state: bookmarkState, change});
    const {item, hide} = bookmarkQueueExtension(button, button);
    if (!page) item.classList.add('progressiveTopicBookmark');
    button.addEventListener('click', hide);
    return item;
  }

  const entry = () => link(tx('渐进学习队列', 'Progressive reading queue'), destination(), 'secondaryButton progressiveEntry');

  async function openCourseReading(entry, live, review = false) {
    const {topic_id: topic, course_id: scope} = entry;
    const current = currentState();
    const active = () => live() && enabled() && currentState() === current;
    if (!active() || current.busy.has(topic)) return;
    current.busy.add(topic);
    updateButtons(current);
    try {
      const data = await annotationChange(browser => active() && request(
        endpoint + '?course_id=' + encodeURIComponent(scope), {
          method: 'POST', body: {topic_id: topic, included: true, queue: 'reading', browser},
        }));
      if (!active()) return;
      if (data?.topics?.[topic] !== true) {
        throw new Error(tx('未能加入阅读队列，请重试。', 'Could not add this topic to the queue. Please retry.'));
      }
      current.resolved = false;
      const page = entry.adaptive && entry.read_count > 0 && (entry.first_unread_page_id || entry.last_page_id);
      const target = destination({topic_id: topic, page}, 'topic', {queue: 'reading'}, scope);
      // Only the explicit dashboard shortcut may reopen a previous recommendation.
      reopenProposal = review && entry.adaptive && entry.has_proposal
        ? {target, owner: getAccess().learner_id, version: entry.version} : null;
      location.hash = target;
    } finally {
      current.busy.delete(topic);
      if (state === current) updateButtons(current);
    }
  }

  async function show(root, params, live) {
    if (!live()) return;
    const ticket = ++readerTicket, owner = getAccess()?.learner_id;
    const active = () => live() && ticket === readerTicket && owner === getAccess()?.learner_id;
    const reopen = reopenProposal;
    reopenProposal = null;
    const topic = params.get('topic'), page = params.get('page'), mark = params.get('mark');
    const view = node('section', 'contextLibrary progressiveReading');
    const selected = params.get('view') || (mark ? 'highlight' : page ? 'page' : 'topic');
    const {queue} = queueParams(params);
    const context = params.get('workspace') === 'reading' && params.has('queue') ? queueParams(params) : null;
    const queueContext = context || (queue !== 'reading' ? {queue} : undefined);
    const back = topic ? (context ? libraryUrl(context) : destination({}, selected, queueContext)) : href('/reading');
    const backLink = link(topic ? tx('返回队列', 'Back to queue') : tx('返回阅读', 'Back to reading'), back);
    view.append(backLink);
    if (!enabled()) {
      view.append(node('h1', 'portalPageTitle', tx('渐进学习队列', 'Progressive reading queue')),
        link(tx('在设置中开启渐进学习', 'Enable progressive reading in Settings'), '#/settings'));
      root.replaceChildren(view);
      return;
    }
    const query = new URLSearchParams({queue});
    if (topic) { query.set('topic_id', topic); query.set('reader', 'true'); }
    else query.set('directory', 'true');
    if (page) query.set('page', page);
    if (mark) query.set('mark', mark);
    const data = await request(endpoint + (query.size ? '?' + query : ''), {fresh: true});
    if (!active()) return;
    if (!topic) {
      const current = currentState();
      Object.assign(current, {topics: data.topics, pages: data.pages, page_queues: data.page_queues || {},
        topic_queues: data.topic_queues || {}, resolved: true});
      view.append(node('h1', 'portalPageTitle', tx('渐进学习队列', 'Progressive reading queue')));
      view.append(readingQueueEntry());
      view.append(siteQueueTabs(queue, state => destination({}, selected, {queue: state})));
      renderQueue(view, data, selected, (entry, kind, source) => destination(entry, kind, queueContext, source?.course_scope), current.expanded);
      root.replaceChildren(view);
      displayedQueue = {view, refresh: () => show(root, params, live)};
      return;
    }
    const current = currentState();
    current.topics[topic] = data.topics[topic];
    current.pages[topic] = data.selection[topic];
    current.page_queues[topic] = data.page_queues?.[topic];
    current.topic_queues[topic] = data.topic_queues?.[topic];
    const pages = readerPages(data, topic);
    const chosen = pages.find(item => item.id === page && (!mark || item.excerpts.some(excerpt => excerpt.id === mark))) ||
      (mark ? pages.find(item => item.excerpts.some(excerpt => excerpt.id === mark)) : null) || pages[0];
    const index = pages.indexOf(chosen);
    mathStyle(data.math_css);
    view.dataset.learningPage = '';
    if (chosen) view.classList.add('readerView', 'progressiveReader');
    const header = node('header', 'readerHeader');
    header.append(backLink, node('h1', 'portalPageTitle', data.title));
    view.prepend(header);
    const article = node('div', chosen && !chosen.kind ? 'progressiveContent readerProse' : 'progressiveContent');
    if (!chosen) {
      article.append(node('p', 'inputHint', tx('此 Topic 暂无队列内容。', 'This topic has no queued content.')));
    } else if (chosen.kind) {
      article.append(renderPage(chosen, topic, data.title, toggle(topic, chosen.id, pageTitle(chosen, data.title))));
    }
    view.append(article);
    const entry = data.course_entry;
    const courseText = entry?.mode === 'reading' && entry.topic_id === topic;
    const adaptive = courseText && entry.adaptive === true && entry.pending;
    const incomplete = courseText && entry.pending && (current.topic_queues[topic] !== 'reading' ||
      (adaptive && (queue !== 'reading' || !current.topics[topic])));
    if (courseText) displayedQueue = {view, topic, refresh: () => show(root, params, live)};
    if (incomplete && courseEntryFooter) {
      const recovery = courseEntryFooter(entry, 'incomplete');
      if (recovery) view.append(recovery);
    }
    const pageHref = target => readerHref(destination({topic_id: topic, page: target.id},
      selected, queueContext, params.get('course_scope')));
    let placement, navigation;
    if (adaptive && !incomplete && chosen && !mark) {
      const whole = pages.filter(item => item.queued_whole && ['introduction', 'chunk', 'material'].includes(item.kind));
      if (whole.includes(chosen)) {
        placement = coursePlacement?.(entry, {pageId: chosen.id, last: chosen === whole.at(-1),
          firstHref: pageHref(whole[0]), reopen: entry.has_proposal && reopen?.target === location.hash && reopen.owner === owner &&
            reopen.version === entry.version});
        if (placement) view.append(placement.panel);
      }
    }
    if (chosen) {
      const finalPage = index === pages.length - 1 && courseText && !incomplete;
      navigation = readerNavigation(view, {previous: index > 0 && pages[index - 1], next: pages[index + 1],
        primary: finalPage && !adaptive && courseEntryFooter?.(entry, 'promote'),
        disabled: Boolean(placement),
        onSelect: target => { location.hash = pageHref(target); },
        titleOf: target => target.kind ? pageTitle(target, data.title) : target.title,
        idPrefix: 'progressive', nextAsPrimary: true,
        extra: [node('span', 'stepCounter', `${index + 1} / ${pages.length}`)]});
    }
    article.dataset.readingPending = '';
    root.replaceChildren(view);
    const matched = mark && chosen?.excerpts.filter(excerpt => excerpt.id === mark);
    const selectedExcerpts = matched?.length ? matched : chosen?.queued_whole ? null : chosen?.excerpts;
    setReadingAppearance({root: article, marks: data.marks, excerpts: selectedExcerpts, sourceRoute: '#/topic/' + encodeURIComponent(topic)});
    if (placement) {
      // Text stays invisible while the reader applies highlights and deletions.
      // Wait for it to be displayed before recording this page or enabling the next.
      const visible = () => !document.hidden && !article.closest('[data-reading-pending], [hidden], [inert]');
      const release = () => {
        observer.disconnect();
        document.removeEventListener('visibilitychange', ready);
      };
      let scheduled = false;
      const ready = () => {
        if (!active() || !article.isConnected) return release();
        if (scheduled || !visible()) return;
        scheduled = true;
        requestAnimationFrame(async () => {
          scheduled = false;
          if (!active() || !article.isConnected) return release();
          if (!visible() || !article.getClientRects().length) return;
          release();
          try { await placement.visit(); }
          finally {
            for (const button of navigation.querySelectorAll('[data-nav-available="true"]')) button.disabled = false;
          }
        });
      };
      const observer = new MutationObserver(ready);
      observer.observe(article, {attributes: true, attributeFilter: ['data-reading-pending']});
      observer.observe(root, {attributes: true, attributeFilter: ['inert', 'hidden'], childList: true});
      document.addEventListener('visibilitychange', ready);
      ready();
    }
  }
  return {enabled, toggle, entry, show, openCourseReading};
}

export function progressiveSettingText() {
  return tx('开启渐进学习', 'Enable progressive reading');
}
