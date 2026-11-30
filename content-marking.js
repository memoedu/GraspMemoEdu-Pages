import './annotation-comment.js?v=612f0ba51abc72b4';
import {clipText as tx} from './clipper.js?v=612f0ba51abc72b4';
import {currentModal} from './question-tools.js?v=612f0ba51abc72b4';
import {selectionActions} from './selection-actions.js?v=612f0ba51abc72b4';
import {editing, excluded, resolveMarks, selectionAnchor, snapshot} from './content-mark-anchors.js?v=612f0ba51abc72b4';

const ENDPOINT = 'clipper/content-marks';
const KINDS = ['highlight', 'card', 'delete'];
const labels = kind => ({highlight: tx('高亮', 'Highlight'), card: tx('制卡', 'Make cards'),
  delete: tx('删除', 'Delete')})[kind];
const routeOf = () => {
  const [path, search] = location.hash.split('?');
  const params = new URLSearchParams(search), kept = new URLSearchParams();
  for (const key of ['course', 'root', 'section', 'question', 'material', 'topic', 'chunk']) {
    if (params.has(key)) kept.set(key, params.get(key));
  }
  const route = (path.startsWith('#/') ? path : '#/') + (kept.size ? '?' + kept : '');
  return route.length <= 1022 ? route : '#/';
};
const element = (tag, className, text) => {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
function button(text, callback, className = '') {
  const node = element('button', className, text);
  node.type = 'button';
  node.addEventListener('click', callback);
  return node;
}

export function installContentMarking({request, identity, scope, openCards, toggle}) {
  const supported = Boolean(globalThis.CSS?.highlights && globalThis.Highlight && globalThis.crypto?.subtle);
  const {element: actions, place} = selectionActions('marking', 0, 'contentMarkActions');
  const menu = element('div', 'contentMarkActions contentMarkMenu');
  const notice = element('div', 'contentMarkStatus');
  notice.setAttribute('role', 'status');
  menu.hidden = true;
  document.body.append(menu, notice);
  let owner, route, connection, generation = 0, enabled = false, loading, queue = Promise.resolve();
  let items = new Map(), painted = [], formulaStyles = new Map(), frame = 0, notifyTimer, dialog;
  const active = () => supported && Boolean(owner) && owner === identity() && connection === scope() && route === routeOf();
  const selected = () => active() && enabled && !currentModal() && !document.body.hasAttribute('data-tutor-selecting')
    ? selectionAnchor() : null;
  const key = () => 'graspmemoedu:marking:enabled:' + owner;

  function showStatus(message) {
    clearTimeout(notifyTimer);
    notice.textContent = message;
    if (message) notifyTimer = setTimeout(() => { notice.textContent = ''; }, 4800);
  }

  function paint() {
    if (!supported) return;
    for (const [formula, kinds] of formulaStyles) {
      for (const kind of kinds) formula.classList.remove('contentMarkFormula-' + kind);
    }
    formulaStyles = new Map();
    painted = active() ? resolveMarks(items.values()) : [];
    for (const [priority, kind] of KINDS.entries()) {
      const ranges = painted.filter(entry => entry.item.kind === kind);
      if (!ranges.length) { CSS.highlights.delete('content-mark-' + kind); continue; }
      const highlight = new Highlight(...ranges.flatMap(entry => entry.ranges));
      highlight.priority = priority;
      CSS.highlights.set('content-mark-' + kind, highlight);
      for (const entry of ranges) for (const formula of entry.formulas) {
        if (!formulaStyles.has(formula)) formulaStyles.set(formula, new Set());
        formulaStyles.get(formula).add(kind);
        formula.classList.add('contentMarkFormula-' + kind);
      }
    }
  }

  function redraw() {
    paint();
    position();
  }

  function schedule() {
    if (frame) return;
    frame = requestAnimationFrame(() => { frame = 0; redraw(); });
  }

  function position() {
    const selection = selected();
    place(selection?.range.getBoundingClientRect());
  }

  function load() {
    if (!active()) return Promise.resolve();
    if (loading) return loading;
    const current = generation;
    const task = request(ENDPOINT + '?' + new URLSearchParams({route})).then(({items: result}) => {
      if (current !== generation || !active()) return;
      items = new Map(result.map(item => [item.id, item]));
      redraw();
    }).catch(error => {
      if (current === generation && enabled) showStatus(error.message);
    }).finally(() => { if (loading === task) loading = null; });
    loading = task;
    return task;
  }

  function refresh() {
    const nextOwner = supported ? identity() : null, nextRoute = routeOf();
    const nextConnection = scope();
    const changed = owner !== nextOwner || route !== nextRoute || connection !== nextConnection;
    if (changed) {
      const ownerChanged = owner !== nextOwner;
      owner = nextOwner;
      route = nextRoute;
      connection = nextConnection;
      generation++;
      queue = Promise.resolve();
      loading = null;
      items.clear();
      menu.hidden = true;
      dialog?.close();
      showStatus('');
      if (ownerChanged) {
        try { enabled = Boolean(owner) && localStorage.getItem(key()) === 'yes'; }
        catch { enabled = false; }
      }
      if (owner) void load();
    }
    const label = tx('标记', 'Mark text');
    toggle.hidden = !owner;
    toggle.title = label;
    toggle.setAttribute('aria-label', label);
    toggle.setAttribute('aria-pressed', String(enabled));
    actions.setAttribute('aria-label', label);
    const controls = actions.querySelectorAll('button');
    KINDS.forEach((kind, index) => { controls[index].textContent = labels(kind); });
    redraw();
  }

  async function mutate(command) {
    const current = generation;
    let result;
    const task = queue.then(async () => {
      if (current !== generation || !active()) return;
      await loading;
      if (current !== generation || !active()) return;
      try {
        result = await request(ENDPOINT, {method: 'POST', body: command});
      } catch (error) {
        if (current === generation && active() && error.status === 409) await load();
        throw error;
      }
      if (current !== generation || !active()) { result = undefined; return; }
      for (const id of result.merged || []) items.delete(id);
      if (result.cleared) items.delete(result.cleared);
      if (result.item) items.set(result.item.id, result.item);
      redraw();
    });
    queue = task.catch(() => {});
    await task;
    return result;
  }

  async function apply(kind, selection, copy = false) {
    if (!selection) return;
    const generationAtSelection = generation;
    try {
      if (copy) await navigator.clipboard.writeText(selection.anchor.exact);
      const digest = await snapshot(selection.text);
      if (generation !== generationAtSelection || !active()) return;
      const native = document.getSelection();
      if (native?.rangeCount && native.getRangeAt(0).compareBoundaryPoints(Range.START_TO_START, selection.range) === 0 &&
          native.getRangeAt(0).compareBoundaryPoints(Range.END_TO_END, selection.range) === 0) native.removeAllRanges();
      const result = await mutate({action: 'mark', route, block: selection.block, snapshot: digest, kind, anchor: selection.anchor});
      if (kind === 'card' && result?.item) openCardDialog(result.item);
    } catch (error) {
      if (generation === generationAtSelection && active()) showStatus(error.message);
    }
  }

  function openDialog(title) {
    dialog?.close();
    const node = element('dialog', 'contentMarkDialog');
    node.setAttribute('data-no-tool-relocation', '');
    const heading = element('h2', '', title);
    heading.id = 'contentMarkDialogTitle';
    node.setAttribute('aria-labelledby', heading.id);
    node.append(heading);
    document.body.append(node);
    dialog = node;
    node.addEventListener('close', () => {
      if (dialog === node) dialog = null;
      node.remove();
      position();
    }, {once: true});
    node.showModal();
    position();
    return node;
  }

  function openCardDialog(item) {
    if (!active()) return;
    const node = openDialog(tx('从标记内容制卡', 'Make cards from marked text'));
    const layout = element('div', 'contentMarkCardLayout');
    const status = element('p', 'fieldError');
    const close = button(tx('关闭', 'Close'), () => node.close(), 'secondaryButton');
    node.append(layout, status, close);
    close.focus();
    Promise.resolve(openCards(layout, item, () => active() && node.open)).then(dispose => {
      if (node.open && dispose) node.addEventListener('close', dispose, {once: true});
      else dispose?.();
    }).catch(error => { status.textContent = error.message; });
  }

  function comment(item) {
    const node = openDialog(tx('追加注释评论', 'Add an annotation comment'));
    const quote = element('blockquote', item.kind === 'card' ? 'atomicSourceMark' : '', item.anchor.exact);
    const form = element('form', 'contentMarkCommentForm');
    const status = element('p', 'fieldError');
    const row = element('div', 'contentMarkDialogActions');
    const save = element('button', 'primaryButton', tx('保存评论', 'Save comment'));
    save.type = 'submit';
    row.append(button(tx('取消', 'Cancel'), () => node.close(), 'secondaryButton'), save);
    node.append(quote, form);
    const input = globalThis.ReadingAnnotationComment.createAnnotationComment(form, {
      label: tx('评论', 'Comment'), value: item.comment, maxLength: 8000,
    });
    form.append(status, row);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      save.disabled = true;
      try {
        const result = await mutate({action: 'comment', id: item.id, revision: item.revision, comment: input.value});
        if (result && node.open) node.close();
      } catch (error) {
        status.textContent = error.message;
      } finally { save.disabled = false; }
    });
    input.focus();
  }

  function at(event) {
    if (!active() || currentModal() || !event.target.closest('#portalContent,#lessonContent') ||
        event.target.closest(excluded)) return [];
    return painted.filter(({ranges, formulas}) => [...ranges.flatMap(range => [...range.getClientRects()]), ...formulas.map(node => node.getBoundingClientRect())]
      .some(rect => event.clientX >= rect.left && event.clientX <= rect.right &&
        event.clientY >= rect.top && event.clientY <= rect.bottom)).map(({item}) => item);
  }

  const shortcuts = {highlight: 'Control+H', card: 'Control+U', delete: 'Delete Backspace'};
  for (const kind of KINDS) {
    const control = button(labels(kind), () => void apply(kind, selected()));
    control.setAttribute('aria-keyshortcuts', shortcuts[kind]);
    actions.append(control);
  }
  actions.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      document.getSelection()?.removeAllRanges();
      toggle.focus();
    }
  });
  toggle.addEventListener('click', () => {
    if (!active()) return;
    enabled = !enabled;
    try { localStorage.setItem(key(), enabled ? 'yes' : 'no'); } catch {}
    refresh();
    if (enabled) void load();
  });
  document.addEventListener('selectionchange', position);
  window.addEventListener('scroll', position, {capture: true, passive: true});
  window.addEventListener('resize', position);
  window.addEventListener('hashchange', refresh);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') menu.hidden = true;
    if (event.defaultPrevented || event.isComposing || event.repeat || event.altKey || event.shiftKey ||
        event.target.closest?.(editing)) return;
    const controlled = event.ctrlKey || event.metaKey, key = event.key.toLowerCase();
    const kind = controlled ? {h: 'highlight', u: 'card', x: 'delete'}[key] :
      ['delete', 'backspace'].includes(key) ? 'delete' : null;
    const selection = kind && selected();
    if (!selection) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    void apply(kind, selection, controlled && key === 'x');
  }, true);
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) menu.hidden = true;
    if (!document.getSelection()?.isCollapsed || event.ctrlKey || event.metaKey || event.altKey ||
        event.shiftKey) return;
    const marks = at(event);
    if (marks.some(item => item.kind === 'delete')) return;
    const mark = marks.find(item => item.kind === 'card') || marks.find(item => item.kind === 'highlight');
    if (!mark) return;
    event.preventDefault();
    event.stopPropagation();
    comment(mark);
  }, true);
  document.addEventListener('contextmenu', event => {
    const marks = at(event);
    if (!marks.length) return;
    event.preventDefault();
    menu.replaceChildren(...marks.map(item => button(tx('清除', 'Clear') + ' ' + labels(item.kind), () => {
      menu.hidden = true;
      void mutate({action: 'clear', id: item.id, revision: item.revision}).catch(error => {
        if (active()) showStatus(error.message);
      });
    })));
    menu.hidden = false;
    menu.style.left = Math.max(8, Math.min(event.clientX, innerWidth - menu.offsetWidth - 8)) + 'px';
    menu.style.top = Math.max(8, Math.min(event.clientY, innerHeight - menu.offsetHeight - 8)) + 'px';
    menu.firstElementChild.focus({preventScroll: true});
  });
  const observer = new MutationObserver(records => {
    if (active() && (items.size || enabled) && records.some(({target}) =>
      (target.nodeType === Node.ELEMENT_NODE ? target : target.parentElement)?.closest('#portalContent,#lessonContent'))) schedule();
  });
  observer.observe(document.body, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden']});
  refresh();
  return {refresh};
}
