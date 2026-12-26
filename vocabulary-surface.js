import {captureSelection, formulaSelector, selectionTemplate} from './clipper-selection.js?v=2593fac9a82b3365';
import {currentModal} from './question-tools.js?v=2593fac9a82b3365';
import {isTerm, languageTag, wordSegments} from './vocabulary-text.js?v=2593fac9a82b3365';
import {wordPanel} from './vocabulary.js?v=2593fac9a82b3365';

const roots = '#portalContent,#lessonContent,[data-learning-page]';
const blocks = 'address,article,aside,blockquote,br,dd,div,dl,dt,figcaption,figure,h1,h2,h3,h4,h5,h6,hr,li,main,ol,p,section,table,td,th,tr,ul';
const excluded = [
  'a,button:not(.readingWord,.constructionWord),input,select,textarea,label,summary,dialog,nav,video,audio,img,svg,iframe,canvas',
  'script,style,template,[hidden],[inert],[aria-hidden="true"],[contenteditable]:not([contenteditable="false"])',
  '[role="button"],[role="link"],[role="toolbar"],[role="menu"],[role="tab"],[role="checkbox"],[role="radio"]',
  '[data-content-actions],[data-selection-actions],.questionTools,.luteBookReader,.clipperWorkspace,.vocabularyPopover',
  '.cm-editor,.monaco-editor,.CodeMirror,.clipperLineLayer,.choiceOption,.vocabularyPanel,[data-no-vocabulary]',
  formulaSelector, selectionTemplate,
].join(',');

function languageOf(element) {
  // The application shell language describes menus, not necessarily the material.
  return languageTag(element.closest('[lang]:not(html,body)')?.lang);
}

// Build short runs of adjacent text without rewriting the DOM. Formatting such as
// <em> does not split a word, whereas an interactive element or a block boundary does.
function* textRuns(root) {
  let nodes = [], text = '', language;
  function* flush() {
    if (text.trim()) yield {nodes, text, language};
    nodes = [];
    text = '';
  }
  function* walk(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const tag = languageOf(node.parentElement);
      if (text && tag !== language) yield* flush();
      language = tag;
      nodes.push({node, start: text.length});
      text += node.data;
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (node.matches(excluded) || node.matches('details:not([open])')) {
      yield* flush();
      return;
    }
    const separate = node.matches(blocks);
    if (separate) yield* flush();
    for (const child of node.childNodes) yield* walk(child);
    if (separate) yield* flush();
  }
  yield* walk(root);
  yield* flush();
}

function rangeFor(run, start, end) {
  const first = run.nodes.findLast(part => part.start <= start);
  const last = run.nodes.findLast(part => part.start < end);
  const range = document.createRange();
  range.setStart(first.node, start - first.start);
  range.setEnd(last.node, end - last.start);
  return range;
}

function hit(event, index) {
  const {clientX: x, clientY: y} = event;
  const caret = document.caretPositionFromPoint?.(x, y) ?? document.caretRangeFromPoint?.(x, y);
  const node = caret?.offsetNode ?? caret?.startContainer;
  if (node?.nodeType !== Node.TEXT_NODE || !event.target.contains(node) || node.parentElement.closest(excluded)) return;
  const block = node.parentElement.closest(blocks);
  if (!block?.closest(roots)) return;
  for (const run of textRuns(block)) {
    const part = run.nodes.find(item => item.node === node);
    if (!part) continue;
    const offset = part.start + (caret.offset ?? caret.startOffset);
    // Carets land on either side of a glyph. Checking the range also rejects clicks in empty margins.
    function pick(start, end, term) {
      if (offset < start || offset > end) return;
      const range = rangeFor(run, start, end);
      if (![...range.getClientRects()].some(r => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)) return;
      const text = run.text.slice(start, end);
      if (!isTerm(text)) return;
      return {range, term, text, language: run.language, prefix: run.text.slice(0, start), suffix: run.text.slice(end)};
    }
    for (const {start, end, term} of index.matches(run.text, run.language)) {
      const selected = pick(start, end, term);
      if (selected) return selected;
    }
    for (const {text, start} of wordSegments(run.text, run.language)) {
      if (start > offset) break;
      const selected = pick(start, start + text.length);
      if (selected) return selected;
    }
    break;
  }
}

const highlightName = level => 'vocabulary-' + level;
function clearHighlights() {
  for (const level of [1, 2, 3, 4, 5, 98, 99]) CSS.highlights?.delete(highlightName(level));
}

export function installVocabularySurface({service, route, blocked, identity, tx}) {
  let owner, enabled = false, frame = 0, active, gesture;
  let cachedRuns = new WeakMap();
  const host = document.createElement('aside');
  host.className = 'vocabularyPopover';
  host.hidden = true;
  host.setAttribute('role', 'dialog');
  document.body.append(host);

  function close() {
    active?.view?.dispose();
    active = null;
    host.hidden = true;
    host.replaceChildren();
    CSS.highlights?.delete('vocabulary-picked');
  }
  function place() {
    if (!active) return;
    const {anchor, page, origin} = active;
    if (!origin.isConnected || origin.closest('[inert],[hidden]') || page !== location.hash ||
        !enabled || !owner || owner !== identity() || currentModal()) return close();
    const rect = anchor();
    if (!rect || rect.bottom < 0 || rect.top > innerHeight) return close();
    const viewport = window.visualViewport;
    const x = viewport?.offsetLeft || 0, y = viewport?.offsetTop || 0;
    const width = Math.min(document.documentElement.clientWidth, viewport?.width || innerWidth);
    const height = viewport?.height || innerHeight;
    const inset = 10;
    host.style.maxHeight = Math.max(80, height - inset * 2) + 'px';
    host.style.maxWidth = Math.max(120, width - inset * 2) + 'px';
    const w = host.offsetWidth, h = host.offsetHeight;
    const left = width <= 540 ? x + (width - w) / 2
      : Math.max(x + inset, Math.min(rect.left, x + width - w - inset));
    const above = rect.top - h - inset, below = rect.bottom + inset;
    const top = below + h <= y + height - inset ? below : above >= y + inset ? above
      : rect.top > y + height / 2 ? y + inset : y + height - h - inset;
    host.style.left = left + 'px';
    host.style.top = Math.max(y + inset, top) + 'px';
  }

  async function open(source, range, anchor, keyboard = false) {
    close();
    if (!enabled || !owner || owner !== identity() || !isTerm(source.text)) return;
    const origin = range.startContainer.parentElement;
    const current = active = {anchor, page: location.hash, origin};
    host.setAttribute('aria-label', tx('生词标注', 'Vocabulary'));
    host.hidden = false;
    host.textContent = tx('正在读取词表…', 'Loading vocabulary…');
    if (CSS.highlights) CSS.highlights.set('vocabulary-picked', new Highlight(range));
    place();
    try {
      const index = await service.load();
      if (active !== current || owner !== identity()) return;
      current.view = wordPanel({
        service, source, close, anchor, term: index.find(source.text, source.language),
        commit: values => service.save(values),
      });
      host.replaceChildren(current.view.panel);
      host.scrollTop = 0;
      place();
      if (keyboard) host.querySelector('button:not(:disabled)')?.focus({preventScroll: true});
    } catch (error) {
      if (active === current) host.textContent = error.message;
    }
  }

  function select(source, range, keyboard) {
    if (!range || !isTerm(source.text)) return false;
    const copy = range.cloneRange();
    const language = languageOf(range.startContainer.parentElement);
    getSelection()?.removeAllRanges();
    void open({...source, language}, copy, () => copy.getBoundingClientRect(), keyboard);
    return true;
  }

  function click(event) {
    if (!enabled || !owner || owner !== identity() || event.defaultPrevented || event.button !== 0 || event.detail > 1 ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || blocked() || currentModal() ||
        !getSelection()?.isCollapsed || !event.target.closest?.(roots) || event.target.closest('button') ||
        event.target.closest(excluded)) return;
    if (gesture && Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) > 8) return;
    const selected = hit(event, service.index);
    if (!selected) return;
    const {range, text, prefix, suffix, language} = selected;
    const root = event.target.closest(roots);
    const captured = event.target.closest('.readingArticle') ? null : captureSelection(range, root);
    const source = {text, language, assets: [], isImage: false, title: [...document.title].slice(0, 400).join(''),
      prefix: captured?.prefix ?? prefix, suffix: captured?.suffix ?? suffix, route: route()};
    void open(source, range, () => range.getBoundingClientRect());
  }

  function paint() {
    frame = 0;
    place();
    clearHighlights();
    if (!enabled || !owner || owner !== identity() || !service.index.hasHighlights || !CSS.highlights) return;
    const colors = new Map();
    for (const root of document.querySelectorAll(roots)) {
      if (root.parentElement?.closest(roots) || root.closest('[hidden],[inert]')) continue;
      for (const run of textRuns(root)) {
        const key = run.nodes[0].node;
        let cache = cachedRuns.get(key);
        if (!cache || cache.text !== run.text || cache.language !== run.language) {
          cache = {text: run.text, language: run.language, matches: [...service.index.matches(run.text, run.language)]};
          cachedRuns.set(key, cache);
        }
        for (const {start, end, term} of cache.matches) {
          if (!colors.has(term.status)) colors.set(term.status, new Highlight());
          colors.get(term.status).add(rangeFor(run, start, end));
        }
      }
    }
    for (const [level, highlight] of colors) CSS.highlights.set(highlightName(level), highlight);
  }

  function repaint() {
    if (enabled && !frame) frame = requestAnimationFrame(paint);
  }
  const observer = new MutationObserver(records => {
    for (const {target, type} of records) {
      const node = target.nodeType === Node.TEXT_NODE ? target.parentElement : target;
      if (!node || !node.isConnected || host.contains(node)) continue;
      if (node.closest(roots) && !node.closest('.luteBookReader,.questionTools,.clipperWorkspace,.cm-editor,.monaco-editor') ||
          type === 'attributes' && node.querySelector(roots)) {
        repaint();
        break;
      }
    }
  });
  service.subscribe(() => { cachedRuns = new WeakMap(); repaint(); });
  function refresh(nextOwner, nextEnabled) {
    if (owner !== nextOwner) {
      owner = nextOwner;
      service.reset();
      close();
      clearHighlights();
    } else if (enabled === nextEnabled) return;
    enabled = nextEnabled;
    service.toggle(enabled);
    observer.disconnect();
    if (!enabled) {
      close();
      clearHighlights();
      cachedRuns = new WeakMap();
      return;
    }
    observer.observe(document.body, {subtree: true, childList: true, characterData: true,
      attributes: true, attributeFilter: ['hidden', 'inert', 'open', 'lang']});
    repaint();
    void service.load(true).catch(() => {});
  }
  function reload(event) {
    if (owner && enabled && owner === identity() && !document.querySelector('.luteBookReader')) {
      void service.load(true, event.type === 'message').catch(() => {});
    }
  }
  document.addEventListener('pointerdown', event => {
    gesture = {x: event.clientX, y: event.clientY};
    if (active && !host.contains(event.target)) close();
  }, true);
  document.addEventListener('click', click);
  document.addEventListener('keydown', event => {
    if (active && event.key === 'Escape' && !event.isComposing) close();
  });
  window.addEventListener('hashchange', () => { close(); repaint(); });
  window.addEventListener('focus', reload);
  window.addEventListener('pageshow', event => { if (event.persisted) reload(event); });
  document.addEventListener('visibilitychange', event => { if (!document.hidden) reload(event); });
  window.addEventListener('resize', place);
  window.addEventListener('scroll', place, {capture: true, passive: true});
  window.visualViewport?.addEventListener('resize', place);
  if (window.ResizeObserver) new ResizeObserver(place).observe(host);
  service.listen(reload);
  return {refresh, select};
}
