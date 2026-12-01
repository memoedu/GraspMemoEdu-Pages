import {getLanguage, t, translateMessage} from './i18n.js?v=c966bb1dd2922669';
import {enhanceTopicContent} from './topic-content.js?v=c966bb1dd2922669';
import {readingFields, readingSectionHeading, staticStepBlanks} from './learning-ui.js?v=c966bb1dd2922669';
import {setOptionContent} from './math-presentation.js?v=c966bb1dd2922669';
import {referenceAnswer} from './self-assessment.js?v=c966bb1dd2922669';
import {sourceAttributions} from './memory-chunk.js?v=c966bb1dd2922669';
import {markablePage} from './content-report.js?v=c966bb1dd2922669';

const tx = (zh, en) => getLanguage() === 'en' ? en : zh;
const endpoint = 'progressive-reading';
const isReadingPage = page => !/^(?:bank-)?(?:question|explanation):/.test(page);
export const progressiveReadingEnabled = access => access?.role === 'account' && access.progressive_reading_enabled === true;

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

function renderPage(item, topic, title, openPage) {
  const article = node('article', 'progressivePage courseChoice');
  const heading = readingSectionHeading(item.section) || node('h2', '', pageTitle(item, title));
  if (openPage) {
    const headingLink = link('', openPage, 'textButton');
    headingLink.append(...heading.childNodes); heading.append(headingLink);
  }
  article.append(heading);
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

function quoteFallback(root, highlight, marks, matched) {
  const fragments = highlight.fragments || [highlight];
  const cuts = marks.filter(mark => mark.kind === 'delete').flatMap(mark => mark.fragments || [mark]);
  const quote = node('blockquote', 'progressiveQuote');
  for (const [index, fragment] of fragments.entries()) {
    if (matched.includes(index)) continue;
    const relevant = cuts.filter(part => part.block === fragment.block && part.snapshot === fragment.snapshot);
    const visible = [...fragment.anchor.exact].filter((_, index) => !relevant.some(({anchor}) =>
      anchor.start <= fragment.anchor.start + index && fragment.anchor.start + index < anchor.end));
    if (visible.join('').trim()) quote.append(node('p', '', visible.join('')));
  }
  if (quote.childElementCount) root.append(quote);
}

export function createProgressiveReading({getAccess, subject, request, href, mathStyle, setReadingAppearance}) {
  let state = null;
  const enabled = () => Boolean(subject()) && progressiveReadingEnabled(getAccess());
  const destination = (entry = {}) => href('/reading?' + new URLSearchParams({
    progressive: '1', ...(entry.topic_id ? {topic: entry.topic_id} : {}),
    ...(entry.page ? {page: entry.page} : {}), ...(entry.mark ? {mark: entry.mark} : {}),
  }));
  function currentState() {
    const key = JSON.stringify([getAccess()?.learner_id, subject()]);
    if (state?.key !== key) state = {key, topics: {}, pages: {}, resolved: false, busy: new Set()};
    return state;
  }
  function currentSelection(current, topic, page) {
    const included = current.topics[topic] === true;
    return page ? current.pages[topic]?.[page] ?? (included && isReadingPage(page)) : included;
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
  function toggle(topic, page = '') {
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
    button.addEventListener('click', async event => {
      event.stopPropagation();
      if (state !== current || !enabled() || current.busy.has(topic)) return;
      if (!current.resolved) {
        try { await load(current); } catch (error) { button.title = translateMessage(error.message); return; }
      }
      current.busy.add(topic); updateButtons(current);
      let failure;
      try {
        const data = await request(endpoint, {method: 'POST', body: {topic_id: topic, page: page || null,
          included: !currentSelection(current, topic, page)}});
        current.topics[topic] = data.topics[topic];
        current.pages[topic] = data.pages[topic];
      } catch (error) { failure = translateMessage(error.message); }
      finally {
        current.busy.delete(topic);
        if (state === current) updateButtons(current);
      }
      if (failure) {
        button.title = failure;
        const status = node('span', 'progressiveToggleError', failure);
        status.setAttribute('role', 'alert'); button.after(status);
        setTimeout(() => status.remove(), 4500);
      }
    });
    return button;
  }

  const entry = () => link(tx('渐进学习队列', 'Progressive reading queue'), destination(), 'secondaryButton progressiveEntry');

  async function show(root, params, live) {
    const topic = params.get('topic'), page = params.get('page'), mark = params.get('mark');
    const view = node('section', 'contextLibrary progressiveReading');
    const back = topic ? destination() : href('/reading');
    view.append(link(topic ? tx('返回队列', 'Back to queue') : tx('返回阅读', 'Back to reading'), back));
    if (!enabled()) {
      view.append(node('h1', 'portalPageTitle', tx('渐进学习队列', 'Progressive reading queue')),
        link(tx('在设置中开启渐进学习', 'Enable progressive reading in Settings'), '#/settings'));
      root.replaceChildren(view);
      return;
    }
    const query = new URLSearchParams();
    if (topic) query.set('topic_id', topic);
    if (page) query.set('page', page);
    if (mark) query.set('mark', mark);
    const data = await request(endpoint + (query.size ? '?' + query : ''));
    if (!live()) return;
    if (!topic) {
      const current = currentState();
      Object.assign(current, {topics: data.topics, pages: data.pages, resolved: true});
      view.append(node('h1', 'portalPageTitle', tx('渐进学习队列', 'Progressive reading queue')));
      const list = node('ul', 'readingMaterialList progressiveEntries');
      for (const item of data.entries) {
        const row = node('li');
        const kind = item.page_kind && !isReadingPage(item.page) ? item.page_kind : item.kind;
        const header = node('p', 'inputHint', label(kind) + (item.topic_title ? ' · ' + item.topic_title : ''));
        row.append(header, link(item.title, destination(item)));
        list.append(row);
      }
      view.append(list);
      if (!list.childElementCount) view.append(node('p', 'inputHint', tx('队列为空。可以加入 Topic 或页面，也可以高亮正文。',
        'The queue is empty. Add a topic or page, or highlight some text.')));
      root.replaceChildren(view);
      return;
    }
    mathStyle(data.math_css);
    view.dataset.learningPage = '';
    view.append(node('h1', 'portalPageTitle', data.title));
    const article = node('div', 'progressiveContent');
    if (!data.pages.length && !data.highlight) article.append(node('p', 'inputHint', tx('此 Topic 暂无已加入的静态页面。', 'This topic has no included reading pages.')));
    for (const item of data.pages) {
      article.append(renderPage(item, topic, data.title, !page && !mark ? destination({topic_id: topic, page: item.id}) : null));
    }
    article.dataset.readingPending = '';
    view.append(article); root.replaceChildren(view);
    setReadingAppearance({root: article, marks: data.marks, highlight: data.highlight, sourceRoute: '#/topic/' + encodeURIComponent(topic),
      fallback: matched => quoteFallback(article, data.highlight, data.marks, matched)});
  }
  return {enabled, toggle, entry, show};
}

export function progressiveSettingText() {
  return tx('开启渐进学习', 'Enable progressive reading');
}
