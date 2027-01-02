import {getLanguage} from './i18n.js?v=8954db23b8b7c09c';

const tr = (zh, en) => getLanguage() === 'en' ? en : zh;
const node = (tag, cls, text) => {
  const element = document.createElement(tag);
  if (cls) element.className = cls;
  if (text != null) element.textContent = text;
  return element;
};
export const glossaryHref = id => '#/glossary' + (id ? '?' + new URLSearchParams({term: id}) : '');

function title(term) {
  return tr(term.zh || term.en, term.en);
}

function definitions(term, container) {
  const primary = tr(term.definition_zh || term.definition_en, term.definition_en || term.definition_zh);
  const secondary = tr(term.definition_en, term.definition_zh);
  container.append(node('p', 'glossaryDefinition', primary));
  if (secondary && secondary !== primary) container.append(node('p', 'glossarySecondary', secondary));
}

function topicLink(target, block) {
  if (target.bank_id) {
    const a = node('a', '', target.topic_title);
    a.href = `#/subjects/${encodeURIComponent(target.subject_id)}/banks/${encodeURIComponent(target.bank_id)}/${encodeURIComponent(target.group_id)}?${new URLSearchParams({question: target.question_id})}`;
    return a;
  }
  const params = new URLSearchParams({course_scope: target.course_scope, study: '1'});
  if (block) params.set('cloze_page', block);
  const a = node('a', '', target.topic_title);
  a.href = `#/subjects/${encodeURIComponent(target.subject_id)}/topic/${encodeURIComponent(target.topic_id)}?${params}`;
  return a;
}

export function mountGlossaryPage(root, terms, selected, request, current) {
  const page = node('section', 'glossaryPage');
  const header = node('header', 'glossaryHeading');
  header.append(node('h1', 'portalPageTitle', tr('术语表', 'Glossary')));
  const search = node('input', 'glossarySearch');
  search.type = 'search'; search.placeholder = tr('搜索中文、英文或释义', 'Search terms or definitions');
  search.setAttribute('aria-label', search.placeholder);
  const count = node('p', 'inputHint'); count.setAttribute('aria-live', 'polite');
  const letters = node('div', 'glossaryLetters');
  letters.setAttribute('role', 'group'); letters.setAttribute('aria-label', tr('字母索引', 'Alphabetical index'));
  const list = node('div', 'glossaryEntries');
  const alphabet = ['*', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '#'];
  const initial = term => /^[A-Z]/.test(term.en.toUpperCase()) ? term.en[0].toUpperCase() : '#';
  let letter = '*';

  function makeEntry(term) {
    const article = node('article', 'glossaryEntry'); article.id = 'glossary-' + term.id;
    const heading = node('h2', '', title(term));
    const alternate = tr(term.en, term.zh);
    if (alternate && alternate !== title(term)) heading.append(node('span', 'glossaryAlternate', alternate));
    article.append(heading);
    definitions(term, article);
    if (term.teaching_topic) {
      const taught = node('p', 'glossaryTeaching');
      taught.append(node('span', '', tr('首次完整讲授：', 'Introduced in: ')), topicLink(term.teaching_topic));
      article.append(taught);
    }
    const details = node('details', 'glossaryBacklinks');
    const summary = node('summary', '', tr(`引用 ${term.reference_count} 次`, `${term.reference_count} references`));
    const content = node('div', 'glossaryBacklinkList');
    details.append(summary, content); article.append(details);
    let loaded = false, pending = false;
    async function load() {
      if (loaded || pending || !details.open) return;
      pending = true;
      content.replaceChildren(node('p', 'inputHint', tr('正在加载引用位置…', 'Loading references…')));
      try {
        const result = await request('glossary?' + new URLSearchParams({term: term.id}));
        if (!current() || !article.isConnected) return;
        const items = result.terms[0]?.backlinks || [];
        const rows = node('ul');
        for (const item of items) {
          const row = node('li');
          row.append(topicLink(item, item.block), node('span', 'glossaryReferenceLocation',
            `${item.title ? ' · ' + item.title : ''} (${item.count})`));
          rows.append(row);
        }
        content.replaceChildren(items.length ? rows : node('p', 'inputHint', tr('暂无引用位置。', 'No references.')));
        loaded = true;
      } catch (error) {
        if (current() && article.isConnected) {
          const retry = node('button', 'textButton', tr('重新加载', 'Retry'));
          retry.type = 'button'; retry.onclick = load;
          content.replaceChildren(node('p', 'fieldError', error.message), retry);
        }
      } finally { pending = false; }
    }
    details.addEventListener('toggle', load);
    return article;
  }

  function render() {
    const query = search.value.trim().toLocaleLowerCase();
    const matching = terms.filter(term => (!query || [term.en, term.zh, term.definition_en, term.definition_zh]
      .some(value => value?.toLocaleLowerCase().includes(query))));
    const filtered = matching.filter(term => letter === '*' || initial(term) === letter);
    count.textContent = tr(`${filtered.length} / ${terms.length} 个术语`, `${filtered.length} of ${terms.length} terms`);
    for (const button of letters.children) {
      button.setAttribute('aria-pressed', String(button.dataset.letter === letter));
      button.disabled = button.dataset.letter !== '*' && !matching.some(term => initial(term) === button.dataset.letter);
    }
    const fragments = document.createDocumentFragment();
    let group = '';
    for (const term of filtered) {
      if (initial(term) !== group) {
        group = initial(term);
        fragments.append(node('h2', 'glossaryLetterHeading', group));
      }
      fragments.append(makeEntry(term));
    }
    list.replaceChildren(filtered.length ? fragments : node('p', 'inputHint', tr('没有匹配的术语。', 'No matching terms.')));
  }
  for (const value of alphabet) {
    const button = node('button', 'glossaryLetter', value === '*' ? tr('全部', 'All') : value);
    button.type = 'button'; button.dataset.letter = value;
    button.onclick = () => { letter = value; render(); };
    letters.append(button);
  }
  search.addEventListener('input', () => { letter = '*'; render(); });
  header.append(search, letters, count); page.append(header, list); root.replaceChildren(page);
  if (selected) letter = initial(terms.find(term => term.id === selected) || {en: '#'});
  if (selected && !terms.some(term => term.id === selected)) letter = '*';
  render();
  if (selected) requestAnimationFrame(() => document.getElementById('glossary-' + selected)?.scrollIntoView({block: 'center'}));
}

let requestTerms, identityKey, cache;
export function configureGlossary(request, identity) {
  requestTerms = request; identityKey = identity;
}

function getTerms() {
  const key = identityKey?.();
  if (!requestTerms || !key) return Promise.resolve([]);
  if (cache?.key !== key || cache.expires < Date.now()) {
    const item = {key, expires: Date.now() + 60000};
    item.promise = requestTerms('glossary?terms_only=true').then(result => result.terms).catch(() => {
      if (cache === item) cache = null;
      return [];
    });
    cache = item;
  }
  return cache.promise;
}

// One interactive popup for all reader surfaces. It retains focus when the
// pointer moves from the annotated word to the glossary link.
let popup, anchor, timer;
function hide() {
  clearTimeout(timer); popup?.remove(); popup = null; anchor = null;
}
function postponeHide() { clearTimeout(timer); timer = setTimeout(hide, 180); }
function show(word, term) {
  hide(); anchor = word;
  popup = node('aside', 'glossaryPopup'); popup.setAttribute('aria-label', tr('术语释义', 'Term definition'));
  popup.append(node('strong', '', title(term)));
  definitions(term, popup);
  const link = node('a', '', tr('查看术语表 →', 'View in glossary →')); link.href = glossaryHref(term.id);
  popup.append(link); document.body.append(popup);
  const rect = word.getBoundingClientRect();
  popup.style.left = `${Math.max(8, Math.min(rect.left, innerWidth - popup.offsetWidth - 8))}px`;
  popup.style.top = `${rect.bottom + popup.offsetHeight + 12 <= innerHeight ? rect.bottom + 6 : Math.max(8, rect.top - popup.offsetHeight - 6)}px`;
  popup.onpointerenter = () => clearTimeout(timer); popup.onpointerleave = postponeHide;
  popup.onfocusin = () => clearTimeout(timer); popup.onfocusout = postponeHide;
}
function bindWord(word, term) {
  word.classList.add('glossaryWord'); word.tabIndex = 0;
  word.removeAttribute('title');
  word.onpointerenter = () => show(word, term); word.onpointerleave = postponeHide;
  word.onfocus = () => { if (anchor !== word) show(word, term); }; word.onblur = postponeHide;
  word.onclick = () => { if (anchor !== word) show(word, term); };
  word.onkeydown = event => {
    if (event.key === 'Escape') hide();
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); show(word, term); popup.querySelector('a').focus(); }
  };
}
globalThis.window?.addEventListener('hashchange', hide);
globalThis.window?.addEventListener('resize', hide);
globalThis.document?.addEventListener('pointerdown', event => { if (!popup?.contains(event.target) && !anchor?.contains(event.target)) hide(); });
globalThis.document?.addEventListener('scroll', event => { if (!popup?.contains(event.target)) hide(); }, true);

export async function enhanceGlossary(root) {
  const key = identityKey?.();
  const terms = await getTerms();
  if (!root.isConnected || key !== identityKey?.() || !terms.length) return;
  const candidates = new Map(), labels = new Map();
  const activeTopic = location.hash.match(/\/topic\/([^/?#]+)/)?.[1];
  for (const term of terms) for (const label of [term.en, term.zh].filter(Boolean)) {
    const value = label.toLowerCase();
    if (!candidates.has(value)) candidates.set(value, []);
    candidates.get(value).push(term);
  }
  for (const [label, entries] of candidates) {
    const local = entries.filter(term => term.source_topics?.some(id => encodeURIComponent(id) === activeTopic));
    labels.set(label, entries.length === 1 ? entries[0] : local.length === 1 ? local[0] : null);
  }
  const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const names = [...labels.keys()].filter(label => labels.get(label)).sort((a,b) => b.length - a.length);
  for (const word of root.querySelectorAll('[data-glossary-source]')) {
    const label = word.textContent.trim().toLowerCase();
    const term = terms.find(item => item.source_step === word.dataset.glossarySource && item.en.toLowerCase() === label) || labels.get(label);
    if (term) bindWord(word, term);
  }
  if (!names.length) return;
  const pattern = new RegExp('(?<![A-Za-z0-9_])(?:' + names.map(escape).join('|') + ')(?![A-Za-z0-9_])', 'gi');
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts = [];
  const selection = document.getSelection();
  while (walker.nextNode()) {
    const text = walker.currentNode;
    if (!text.parentElement.closest('a,button,svg,math,mjx-container,pre,code,input,textarea,select,[contenteditable],.glossaryWord,[data-glossary-source]') &&
        (!selection || selection.isCollapsed || !selection.containsNode(text, true))) texts.push(text);
  }
  for (const text of texts) {
    const matches = [...text.data.matchAll(pattern)];
    if (!matches.length) continue;
    const fragment = document.createDocumentFragment();
    let offset = 0;
    for (const match of matches) {
      const term = labels.get(match[0].toLowerCase());
      if (!term) continue;
      fragment.append(text.data.slice(offset, match.index));
      const word = node('span', '', match[0]); bindWord(word, term); fragment.append(word);
      offset = match.index + match[0].length;
    }
    fragment.append(text.data.slice(offset)); text.replaceWith(fragment);
  }
}
