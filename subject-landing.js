import {t, getLanguage} from './i18n.js?v=f5e4bbf2d2cfae02';
import {subjectHref, subjectLabel, freeStudyHref} from './subjects.js?v=f5e4bbf2d2cfae02';
import {catalogPath} from './catalog-workspace.js?v=f5e4bbf2d2cfae02';

const icons = {
  courses: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  banks: 'M4 5h2m4 0h10M4 12h2m4 0h10M4 19h2m4 0h10',
  reviews: 'M3 12a9 9 0 1 0 2-5.7L3 9m0-5v5h5m4-2v5l3 2',
  guide: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-5-4-3 5-5 3 3-5Z',
  reading: 'M5 3h14v18H5zM9 8h6m-6 4h6m-6 4h3',
  code: 'm8 7-5 5 5 5m8-10 5 5-5 5M14 4l-4 16',
  qa: 'M4 4h16v13H9l-5 4zM8 9h8m-8 4h4',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
};

function element(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

function icon(key) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', icons[key]);
  svg.append(path);
  return svg;
}

function destinations(subject, {reading, canUseHelp, workspaceLocations}) {
  const nav = element('nav', 'subjectDestinations');
  nav.setAttribute('aria-label', t('subject.home'));
  const main = element('div', 'subjectPrimary');
  const other = element('div', 'subjectSecondary');
  const entries = [
    ['courses', 'nav.courses'], ['banks', 'training.banks'], ['reviews', 'atomic.reviewTitle'],
    ...(reading ? [['reading', 'nav.reading']] : []),
    ...(subject.guide_available !== false ? [['guide', 'nav.guide']] : []),
    ['code', 'code.library'], ...(canUseHelp ? [['qa', 'help.pageTitle']] : []),
  ];
  for (const [key, label] of entries) {
    const primary = ['courses', 'banks', 'reviews'].includes(key);
    const card = element('div', 'subjectDestination');
    const link = element('a', 'subjectEntry');
    link.dataset.entry = key;
    const href = key === 'code' ? freeStudyHref('code') : key === 'qa' ? '#/qa' : subjectHref(subject.id, '/' + key);
    link.href = href;
    link.append(icon(key), element('strong', '', t(label)), icon('arrow'));
    if (primary) link.append(element('span', 'subjectEntryDescription', t('subject.' + key)));
    card.append(link);
    const previous = workspaceLocations.href(subject.id, key);
    if (previous && previous !== href) {
      const resume = element('a', 'subjectResume', t('subject.resume'));
      resume.dataset.resume = key;
      resume.href = previous;
      resume.setAttribute('aria-label', t(label) + ' · ' + t('subject.resume'));
      card.append(resume);
    }
    (primary ? main : other).append(card);
  }
  nav.append(main, other);
  return nav;
}

export function resultHref(subjectId, result) {
  const encode = encodeURIComponent;
  if (result.kind === 'question') {
    return subjectHref(subjectId, '/banks/' + encode(result.bank_id) + '/' + encode(result.group_id)
      + '?' + new URLSearchParams({question: result.question_id}));
  }
  if (result.kind === 'topic') {
    return subjectHref(subjectId, '/topic/' + encode(result.topic_id)
      + '?' + new URLSearchParams(result.course_scope ? {course_scope: result.course_scope} : {course: result.course_id}));
  }
  return subjectHref(subjectId, catalogPath('courses', result.course_id, result.section_id));
}

function selector(label, values) {
  const select = element('select');
  select.setAttribute('aria-label', t('subject.' + label));
  for (const value of values) select.add(new Option(t('subject.' + value), value));
  return select;
}

function highlight(node, text, query) {
  const start = text.toLowerCase().indexOf(query.toLowerCase());
  if (start < 0) node.textContent = text;
  else node.append(text.slice(0, start), element('mark', '', text.slice(start, start + query.length)),
    text.slice(start + query.length));
  return node;
}

function resultLink(subjectId, item, q) {
  const link = element('a', 'subjectResult');
  link.href = resultHref(subjectId, item);
  link.dataset.kind = item.kind;
  const detail = element('div');
  detail.append(highlight(element('strong'), item.title, q));
  if (item.context) detail.append(element('small', '', item.context));
  if (item.excerpt) detail.append(highlight(element('p'), item.excerpt, q));
  if (item.body_match) detail.append(element('small', '', t('subject.bodyMatch')));
  link.append(element('span', 'subjectResultKind', t('subject.' + item.kind)), detail, icon('arrow'));
  return link;
}

export function renderSubjectLanding(subject, options) {
  const page = element('section', 'subjectLanding');
  const header = element('header', 'subjectLandingHeader');
  const heading = element('div');
  heading.append(element('h1', '', subjectLabel(subject)), element('p', '',
    getLanguage() === 'en' ? subject.description_en || subject.description : subject.description));
  const form = element('form', 'subjectSearch');
  form.setAttribute('role', 'search');
  form.setAttribute('aria-label', t('subject.search'));
  const input = element('input');
  input.type = 'search';
  input.maxLength = 120;
  input.placeholder = t('subject.keywords');
  input.setAttribute('aria-label', t('subject.search'));
  const kind = selector('kind', ['all', 'course', 'section', 'topic', 'question']);
  const scope = selector('scope', ['full', 'title']);
  const submit = element('button');
  submit.type = 'submit';
  submit.setAttribute('aria-label', t('subject.search'));
  submit.append(icon('search'));
  form.append(input, kind, scope, submit);
  header.append(heading, form);
  const nav = destinations(subject, options);
  const results = element('section', 'subjectResults');
  const summary = element('div', 'subjectResultSummary');
  const status = element('h2');
  status.tabIndex = -1;
  status.setAttribute('role', 'status');
  const clear = element('button', 'textButton', t('subject.clear'));
  summary.append(status, clear);
  const list = element('div', 'subjectResultList');
  results.append(summary, list);
  results.hidden = true;
  page.append(header, nav, results);

  let timer, controller;
  const limit = 20;
  function reset() {
    clearTimeout(timer);
    controller?.abort();
    results.hidden = true;
    nav.hidden = false;
    list.replaceChildren();
    history.replaceState({...history.state, subjectSearch: null}, '');
  }
  function clearSearch() {
    input.value = '';
    reset();
    input.focus();
  }
  async function run(offset = 0, paging = false) {
    clearTimeout(timer);
    controller?.abort();
    if (!options.current()) return;
    const q = input.value.trim();
    if (!q) { reset(); return; }
    const query = {q, kind: kind.value, scope: scope.value, offset, limit};
    history.replaceState({...history.state, subjectSearch: {subject: subject.id, learner: options.learner, query}}, '');
    controller = new AbortController();
    const {signal} = controller;
    results.hidden = false;
    nav.hidden = true;
    list.replaceChildren();
    status.textContent = t('subject.searching');
    if (paging) status.focus();
    try {
      const data = await options.search(query, signal);
      if (signal.aborted || !options.current()) return;
      status.textContent = t('subject.results', {q});
      for (const item of data.items) list.append(resultLink(subject.id, item, q));
      if (!data.items.length) list.append(element('p', 'subjectNoMatches', t('catalog.noMatch')));
      if (offset || data.has_more) {
        const controls = element('div', 'subjectPagination');
        for (const [label, delta] of [['previous', -limit], ['next', limit]]) {
          const button = element('button', 'secondaryButton', t('subject.' + label));
          button.disabled = delta < 0 ? !offset : !data.has_more;
          button.onclick = () => run(offset + delta, true);
          controls.append(button);
        }
        list.append(controls);
      }
    } catch {
      if (!signal.aborted && options.current()) status.textContent = t('subject.searchError');
    }
  }
  clear.onclick = clearSearch;
  form.onsubmit = event => { event.preventDefault(); void run(); };
  form.onkeydown = event => {
    if (event.key === 'Escape' && !event.isComposing) { event.preventDefault(); clearSearch(); }
  };
  kind.onchange = scope.onchange = () => run();
  input.oninput = event => {
    clearTimeout(timer);
    controller?.abort();
    if (!input.value.trim()) reset();
    else if (!event.isComposing) timer = setTimeout(run, 350);
  };
  // Browser Back restores only the query. Results always use current permissions.
  const saved = history.state?.subjectSearch;
  if (saved?.subject === subject.id && saved.learner === options.learner) {
    input.value = saved.query.q;
    kind.value = saved.query.kind;
    scope.value = saved.query.scope;
    void run(saved.query.offset);
  }
  return page;
}
