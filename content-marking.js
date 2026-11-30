import './annotation-comment.js?v=89f4274023411d21';
import {clipText as tx} from './clipper.js?v=89f4274023411d21';
import {createReadingToolWindow} from './clipper-workspace.js?v=89f4274023411d21';
import {currentModal} from './question-tools.js?v=89f4274023411d21';
import {selectionActions} from './selection-actions.js?v=89f4274023411d21';
import {editing, excluded, resolveMarks, selectionAnchor, snapshot} from './content-mark-anchors.js?v=89f4274023411d21';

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

export function installContentMarking({request, identity, scope, openCards, toggle, extension}) {
  const supported = Boolean(globalThis.CSS?.highlights && globalThis.Highlight && globalThis.crypto?.subtle);
  const {element: actions, place} = selectionActions('marking', 0, 'contentMarkActions');
  const menu = element('div', 'contentMarkActions contentMarkMenu');
  const notice = element('div', 'contentMarkStatus');
  notice.setAttribute('role', 'status');
  menu.hidden = true;
  document.body.append(menu, notice);
  let owner, route, connection, generation = 0, enabled = false, loading, queue = Promise.resolve();
  let items = new Map(), painted = [], formulaStyles = new Map(), frame = 0, notifyTimer, dialog;
  let gesture, preset, pointer, pickingWithKeys = false;
  function setPreset(kind) {
    preset = kind;
    document.body.toggleAttribute('data-marking-preset', Boolean(kind));
  }
  const active = () => supported && Boolean(owner) && owner === identity() && connection === scope() && route === routeOf();
  const canSelect = () => active() && enabled && !currentModal() && !document.body.hasAttribute('data-tutor-selecting');
  function selected() {
    if (!canSelect()) return null;
    const native = document.getSelection();
    if (!native?.rangeCount || native.isCollapsed) {
      return gesture?.held && gesture.pick.range.commonAncestorContainer.isConnected ? gesture : null;
    }
    const pick = selectionAnchor(native);
    if (!pick) return null;
    if (!gesture || gesture.held || gesture.pick.block !== pick.block || gesture.pick.text !== pick.text ||
        gesture.pick.anchor.start !== pick.anchor.start || gesture.pick.anchor.end !== pick.anchor.end) {
      gesture = {id: crypto.randomUUID(), pick, step: 0, intent: 0, held: false};
    }
    return gesture;
  }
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
    place(preset ? null : selected()?.pick.range.getBoundingClientRect());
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
      gesture = pointer = null;
      pickingWithKeys = false;
      extension.hide();
      queue = Promise.resolve();
      loading = null;
      items.clear();
      menu.hidden = true;
      dialog?.close();
      showStatus('');
      if (ownerChanged) {
        let saved;
        try { saved = owner && localStorage.getItem(key()); } catch {}
        setPreset(KINDS.includes(saved) ? saved : null);
        enabled = saved === 'yes' || Boolean(preset);
      }
      if (preset) document.getSelection()?.removeAllRanges();
      if (owner) void load();
    }
    const label = tx('标记', 'Mark text');
    toggle.hidden = !owner;
    extension.item.hidden = !owner;
    toggle.title = label;
    toggle.setAttribute('aria-label', label);
    toggle.setAttribute('aria-pressed', String(enabled));
    actions.setAttribute('aria-label', label);
    const controls = actions.querySelectorAll('button');
    KINDS.forEach((kind, index) => { controls[index].textContent = labels(kind); });
    redraw();
  }

  async function mutate(command, accepted) {
    const current = generation;
    let result;
    const task = queue.then(async () => {
      if (current !== generation || !active()) return;
      await loading;
      if (current !== generation || !active()) return;
      try {
        const body = typeof command === 'function' ? await command() : command;
        if (current !== generation || !active()) return;
        result = await request(ENDPOINT, {method: 'POST', body});
      } catch (error) {
        if (current === generation && active() && error.status === 409) await load();
        throw error;
      }
      if (current !== generation || !active()) { result = undefined; return; }
      for (const id of [...(result.merged || []), ...(result.removed || [])]) items.delete(id);
      for (const restored of result.restored || []) items.set(restored.id, restored);
      if (result.cleared) items.delete(result.cleared);
      if (result.item) items.set(result.item.id, result.item);
      accepted?.();
      redraw();
    });
    queue = task.catch(() => {});
    await task;
    return result;
  }

  async function apply(kind, current, copy = false) {
    if (!current) return;
    const generationAtSelection = generation;
    const {pick} = current, intent = ++current.intent;
    try {
      // Start the clipboard operation during the trusted event. Serialize its result with the page writes.
      const clipboard = copy ? navigator.clipboard.writeText(pick.anchor.exact).then(() => null, error => error) : null;
      current.held = true;
      document.getSelection()?.removeAllRanges();
      current.digest ||= snapshot(pick.text);
      const result = await mutate(async () => {
        const error = await clipboard;
        if (error) throw error;
        return {action: 'mark', route, block: pick.block, snapshot: await current.digest, kind,
          anchor: pick.anchor, selection: current.id, step: current.step + 1};
      }, () => current.step++);
      if (!result || current !== gesture || intent !== current.intent) return;
      if (kind === 'card') openCardDialog(result.item, current);
      else if (dialog?.gesture === current) dialog.close();
    } catch (error) {
      if (generation === generationAtSelection && active()) showStatus(error.message);
    }
  }

  function openDialog(title, current) {
    dialog?.close();
    const view = createReadingToolWindow(() => title, {className: 'contentMarkDialog', onClose() {
      if (dialog === view) dialog = null;
      view.dispose?.();
      position();
    }});
    view.gesture = current;
    dialog = view;
    view.attach(null);
    view.host.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !event.defaultPrevented && !event.isComposing) {
        event.preventDefault();
        view.close();
      } else if (event.target.ownerDocument !== document) handleShortcut(event);
    });
    position();
    return view;
  }

  function openCardDialog(item, current) {
    if (!active()) return;
    const view = openDialog(tx('从标记内容制卡', 'Make cards from marked text'), current);
    const layout = element('div', 'contentMarkCardLayout');
    const status = element('p', 'fieldError');
    view.panels.append(layout, status);
    view.host.tabIndex = -1;
    view.host.focus({preventScroll: true});
    Promise.resolve(openCards(layout, item, () => active() && Boolean(view.host))).then(dispose => {
      if (view.host) view.dispose = dispose;
      else dispose?.();
    }).catch(error => { status.textContent = error.message; });
  }

  function comment(item) {
    const view = openDialog(tx('追加注释评论', 'Add an annotation comment'));
    const quote = element('blockquote', item.kind === 'card' ? 'atomicSourceMark' : '', item.anchor.exact);
    const form = element('form', 'contentMarkCommentForm');
    const status = element('p', 'fieldError');
    const row = element('div', 'contentMarkDialogActions');
    const save = element('button', 'primaryButton', tx('保存评论', 'Save comment'));
    save.type = 'submit';
    row.append(button(tx('取消', 'Cancel'), view.close, 'secondaryButton'), save);
    view.panels.append(quote, form);
    const input = globalThis.ReadingAnnotationComment.createAnnotationComment(form, {
      label: tx('评论', 'Comment'), value: item.comment, maxLength: 8000,
    });
    form.append(status, row);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      save.disabled = true;
      try {
        const result = await mutate({action: 'comment', id: item.id, revision: item.revision, comment: input.value});
        if (result && view.host) view.close();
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
      gesture = null;
      document.getSelection()?.removeAllRanges();
      toggle.focus();
      position();
    }
  });
  function setEnabled(value, kind = null) {
    if (!active()) return;
    enabled = value;
    gesture = null;
    setPreset(kind);
    try { localStorage.setItem(key(), kind || (enabled ? 'yes' : 'no')); } catch {}
    refresh();
    if (enabled) void load();
  }
  function renderExtension(panel, hide) {
    panel.replaceChildren(...KINDS.map(kind => {
      const control = button(labels(kind), () => {
        document.getSelection()?.removeAllRanges();
        setEnabled(true, kind);
        hide();
      }, 'secondaryButton');
      control.setAttribute('aria-pressed', String(kind === preset));
      return control;
    }));
  }
  toggle.addEventListener('click', () => setEnabled(!enabled));
  function finishSelection() {
    if (!preset || pointer != null || pickingWithKeys || document.getSelection()?.isCollapsed) return;
    const current = selected();
    if (current) void apply(preset, current);
  }
  document.addEventListener('selectionchange', () => {
    position();
    if (preset) requestAnimationFrame(finishSelection);
  });
  document.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.target.closest?.('.contentMarkActions,.clipperWorkspace,.clipperActions,.toolbarExtension')) return;
    gesture = null;
    pointer = event.pointerId;
  }, true);
  document.addEventListener('pointerup', event => {
    if (pointer !== event.pointerId) return;
    pointer = null;
    if (preset) requestAnimationFrame(finishSelection);
  }, true);
  document.addEventListener('pointercancel', event => {
    if (pointer === event.pointerId) pointer = null;
  });
  window.addEventListener('scroll', position, {capture: true, passive: true});
  window.addEventListener('resize', position);
  window.addEventListener('hashchange', refresh);
  function handleShortcut(event) {
    if (event.key === 'Escape') {
      menu.hidden = true;
      if (!dialog && !currentModal() && !event.isComposing && !event.target.closest?.('.toolbarExtension,.clipperWorkspace,' + editing)) {
        gesture = null;
        if (preset) {
          document.getSelection()?.removeAllRanges();
          setEnabled(true);
        }
        place(null);
      }
    }
    if (!event.target.closest?.(editing) && /^(Arrow|Home$|End$|Page)/.test(event.key)) {
      if (event.shiftKey) pickingWithKeys = true;
      else gesture = null;
    }
    if (event.defaultPrevented || event.isComposing || event.repeat || event.altKey || event.shiftKey ||
        event.target.closest?.(editing) ||
        (event.target.closest?.('.clipperWorkspace') && !event.target.closest('.contentMarkDialog'))) return;
    const controlled = event.ctrlKey || event.metaKey, key = event.key.toLowerCase();
    const kind = controlled ? {h: 'highlight', u: 'card', x: 'delete'}[key] :
      ['delete', 'backspace'].includes(key) ? 'delete' : null;
    const selection = kind && selected();
    if (!selection) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    void apply(kind, selection, controlled && key === 'x');
  }
  document.addEventListener('keydown', handleShortcut, true);
  document.addEventListener('keyup', event => {
    if (!pickingWithKeys || event.shiftKey) return;
    pickingWithKeys = false;
    finishSelection();
  }, true);
  window.addEventListener('blur', () => { pointer = null; pickingWithKeys = false; });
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
  window.addEventListener('pagehide', () => dialog?.close());
  refresh();
  return {refresh, renderExtension};
}
