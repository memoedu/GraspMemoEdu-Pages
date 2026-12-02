import {clipText as tx} from './clipper.js?v=7a7234f9956f88a0';

const readingPath = '#/free-study/reading';
const bookLink = (id, page) => readingPath + '?' + new URLSearchParams({lute_book: id, page});
const levels = [
  [1, '生词 1', 'New 1'], [2, '生词 2', 'New 2'], [3, '学习中 3', 'Learning 3'],
  [4, '学习中 4', 'Learning 4'], [5, '已学会 5', 'Learned 5'],
  [99, '熟知', 'Well known'], [98, '忽略', 'Ignored'],
];
const levelLabel = status => {
  const level = levels.find(([value]) => value === status);
  return level ? tx(level[1], level[2]) : tx('未收录', 'Not saved');
};

export function mountLuteBookLibrary({root, request, node, link, control, isCurrent}) {
  const controller = new AbortController(), {signal} = controller;
  const active = () => isCurrent() && !signal.aborted;
  root.hidden = true;
  async function load() {
    try {
      const {items} = await request('clipper/lute-books', {signal, fresh: true});
      if (!active()) return;
      root.replaceChildren();
      root.hidden = !items.length;
      if (!items.length) return;
      const list = node('ul', 'luteBookShelf');
      for (const item of items) {
        const entry = node('li');
        entry.append(link(item.title, bookLink(item.id, 1)),
          node('span', 'inputHint', tx(item.page_count + ' 页', item.page_count + ' pages')));
        list.append(entry);
      }
      root.append(node('h2', 'trainingSectionTitle', tx('个人 Lute 读物', 'Personal Lute books')), list);
    } catch (error) {
      if (!active()) return;
      root.hidden = false;
      root.replaceChildren(node('p', 'fieldError', error.message),
        control(tx('重试载入读物', 'Retry loading books'), 'secondaryButton', load));
    }
  }
  void load();
  return () => controller.abort();
}

export function mountLuteBookReader({root, request, node, link, control, loading, isCurrent, id, page}) {
  const controller = new AbortController(), {signal} = controller;
  const active = () => isCurrent() && !signal.aborted;
  const frame = node('section', 'luteBookReader'), header = node('header', 'luteBookHeader');
  const body = node('div', 'luteBookBody'), text = node('article', 'luteBookText');
  const current = node('aside', 'luteBookControls'), message = node('p', 'luteBookMessage inputHint');
  message.setAttribute('role', 'status');
  text.lang = 'en';
  current.hidden = true;
  body.append(text, current);
  frame.append(link(tx('返回阅读目录', 'Back to reading'), readingPath, 'textButton'), header, body, message);
  root.replaceChildren(frame);
  header.append(loading());

  let data, selected = null, busy = false, generation = 0;
  const endpoint = 'clipper/lute-book?' + new URLSearchParams({id, page});

  function controls() {
    current.hidden = !selected;
    for (const term of text.querySelectorAll('.luteBookTerm')) {
      term.setAttribute('aria-pressed', String(term.dataset.termId === String(selected?.term_id)));
    }
    if (!selected) return;
    const label = node('label', '', tx('熟练度', 'Familiarity'));
    const menu = node('select');
    menu.disabled = busy;
    for (const [status] of levels) {
      const option = node('option', '', levelLabel(status));
      option.value = status;
      option.selected = selected.status === status;
      menu.append(option);
    }
    label.append(menu);
    const save = control(tx('同步等级', 'Sync level'), 'secondaryButton', () => void update(Number(menu.value)));
    save.disabled = busy || Number(menu.value) === selected.status;
    menu.addEventListener('change', () => { save.disabled = Number(menu.value) === selected.status; });
    const close = control(tx('关闭', 'Close'), 'textButton', () => { selected = null; controls(); });
    const title = node('h2', '', selected.text);
    title.lang = 'en';
    current.replaceChildren(title, label, save, close);
  }

  function render() {
    const {page: pageNumber, page_count: count} = data;
    const nav = node('nav', 'luteBookNav');
    nav.setAttribute('aria-label', tx('读物分页', 'Book pages'));
    if (pageNumber > 1) nav.append(link(tx('上一页', 'Previous page'), bookLink(id, pageNumber - 1), 'textButton'));
    const jump = node('form', 'luteBookJump'), number = node('input');
    number.type = 'number';
    number.value = pageNumber;
    number.min = 1;
    number.max = count;
    number.required = true;
    number.setAttribute('aria-label', tx('页码', 'Page number'));
    const go = node('button', 'textButton', tx('前往', 'Go'));
    go.type = 'submit';
    jump.append(number, node('span', '', '/ ' + count), go);
    jump.addEventListener('submit', event => { event.preventDefault(); location.hash = bookLink(id, number.value); });
    nav.append(jump);
    if (pageNumber < count) nav.append(link(tx('下一页', 'Next page'), bookLink(id, pageNumber + 1), 'textButton'));
    header.replaceChildren(node('h1', 'portalPageTitle', data.title), nav);
    document.title = data.title + ' · GraspMemoEdu';

    const chars = [...data.text], terms = new Map(data.terms.map(term => [term.term_id, term]));
    selected = selected ? terms.get(selected.term_id) || null : null;
    const contents = document.createDocumentFragment();
    let previous = 0;
    for (const {start, end, term_id} of data.spans) {
      const term = terms.get(term_id);
      if (!term) continue;
      const word = chars.slice(start, end).join('');
      const highlight = control(word, 'luteBookTerm', () => { selected = term; controls(); });
      highlight.dataset.level = term.status;
      highlight.dataset.termId = term_id;
      highlight.title = levelLabel(term.status);
      highlight.setAttribute('aria-label', word + ' · ' + levelLabel(term.status));
      contents.append(document.createTextNode(chars.slice(previous, start).join('')), highlight);
      previous = end;
    }
    contents.append(document.createTextNode(chars.slice(previous).join('')));
    text.replaceChildren(contents);
    controls();
  }

  async function load() {
    const next = ++generation;
    try {
      const response = await request(endpoint, {signal, fresh: true});
      if (active() && next === generation) {
        data = response;
        render();
        return true;
      }
    } catch (error) {
      if (active() && next === generation) {
        if (!data) header.replaceChildren(control(tx('重试', 'Retry'), 'secondaryButton', load));
        message.textContent = error.message;
      }
    }
    return false;
  }

  async function update(status) {
    if (!selected || busy || status === selected.status) return;
    busy = true;
    generation++;
    controls();
    message.textContent = '';
    let failure;
    try {
      const result = await request('clipper/lute-level', {method: 'POST', signal, body: {
        library_id: data.library_id, term_id: selected.term_id, version: selected.version,
        status, mutation_id: crypto.randomUUID(),
      }});
      if (result.conflict) failure = tx(
        '另一端已更新熟练度。已重新读取，请重新选择。',
        'Familiarity changed on another device. The latest level was requested; please choose again.'
      );
    } catch (error) {
      failure = error.message;
    }
    if (!active()) return;
    const refreshed = await load();
    busy = false;
    controls();
    if (failure) message.textContent = failure;
    else if (refreshed) message.textContent = tx('已同步熟练度。', 'Familiarity synced.');
  }
  window.addEventListener('focus', () => { if (active() && !busy) void load(); }, {signal});
  void load();
  return () => controller.abort();
}
