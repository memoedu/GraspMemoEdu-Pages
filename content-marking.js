import {clipText as tx} from './clipper.js?v=50a4649a6edb325f';
import {captureClipboard, displayFormulaRange, expandFormulaRange, formulaAt, imageSelectionRange} from './clipper-selection.js?v=50a4649a6edb325f';
import {prepareMathContent} from './math-presentation.js?v=50a4649a6edb325f';
import {createReadingToolWindow} from './clipper-workspace.js?v=50a4649a6edb325f';
import {currentModal} from './question-tools.js?v=50a4649a6edb325f';
import {selectionActions} from './selection-actions.js?v=50a4649a6edb325f';
import {coversSelection, cutsFor, editing, excluded, hasLegacyReadingLocation, markedBlocks, markedText, resolveMarks, selectionAnchor, snapshot} from './content-mark-anchors.js?v=50a4649a6edb325f';
import {prepareReadingAppearance} from './progressive-marking.js?v=50a4649a6edb325f';
import {currentPageBookmark, pageQueueExtension} from './progressive-reading.js?v=50a4649a6edb325f';
import {queueStatusLabel, readingQueues} from './reading-queue.js?v=50a4649a6edb325f';
import {getLanguage} from './i18n.js?v=50a4649a6edb325f';
import {commentFromOutline, outlineFrame, outlineFromComment} from './outline-frame.js?v=50a4649a6edb325f';

const ENDPOINT = 'clipper/content-marks';
const KINDS = ['highlight', 'card', 'delete'];
const COMMENT_PARAGRAPH = 'p,li,td,th,pre,blockquote,figure,figcaption,h1,h2,h3,h4,h5,h6,summary,[data-paragraph]';
const labels = kind => ({highlight: tx('高亮', 'Highlight'), card: tx('制卡', 'Make cards'),
  delete: tx('删除', 'Delete')})[kind];
const routeOf = () => {
  const [path, search] = location.hash.split('?');
  const params = new URLSearchParams(search), kept = new URLSearchParams();
  for (const key of ['course', 'root', 'section', 'question', 'material', 'topic', 'chunk', 'progressive', 'page', 'mark', 'article']) {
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

function clearCommand({id, revision}, cuts) {
  return cuts.length ? {id, revision, action: 'trim', cuts} : {id, revision, action: 'clear'};
}

function commentParagraph({block, quote}) {
  const end = quote.endContainer;
  const last = end.childNodes[quote.endOffset - 1] ?? end;
  const node = last.nodeType === Node.ELEMENT_NODE ? last : last.parentElement;
  const paragraph = node.closest(COMMENT_PARAGRAPH);
  return block.contains(paragraph) ? paragraph : block;
}

function markedClipboard(ranges, knownContent = true) {
  const common = ranges[0]?.commonAncestorContainer;
  const element = common?.nodeType === Node.ELEMENT_NODE ? common : common?.parentElement;
  const root = element?.closest('#portalContent,#lessonContent');
  return root && ranges.every(range => root.contains(range.commonAncestorContainer))
    ? captureClipboard(ranges, root, {knownContent}) : null;
}

async function writeClipboard(material) {
  if (!material.content || !globalThis.ClipboardItem || !navigator.clipboard.write) {
    await navigator.clipboard.writeText(material.text);
    return;
  }
  await navigator.clipboard.write([new ClipboardItem({
    'text/plain': new Blob([material.text], {type: 'text/plain'}),
    'text/html': new Blob([material.content.innerHTML], {type: 'text/html'}),
  })]);
}

export function installContentMarking({request, identity, scope, origin, openCards, toggle, extension, appearance, readingSelection}) {
  const supported = Boolean(globalThis.CSS?.highlights && globalThis.Highlight && globalThis.crypto?.subtle);
  const {element: actions, place} = selectionActions('marking', 0, 'contentMarkActions');
  const menu = element('div', 'contentMarkActions contentMarkMenu');
  const notice = element('div', 'contentMarkStatus');
  notice.setAttribute('role', 'status');
  menu.hidden = true;
  document.body.append(menu, notice);
  let owner, route, connection, generation = 0, enabled = false, loading, queue = Promise.resolve();
  let reading, sources = [], prepared = false;
  let items = new Map(), painted = [], mediaStyles = new Map(), frame = 0, notifyTimer, dialog;
  let gesture, preset, pointer, pointerTarget, pickingWithKeys = false, skipPreset = false;
  const mergeIds = new Set();
  const commentRows = new Map();
  let merging = false;
  function setPreset(kind) {
    preset = kind;
    document.body.toggleAttribute('data-marking-preset', Boolean(kind));
  }
  const active = () => supported && Boolean(owner) && owner === identity() && connection === scope() && route === routeOf();
  const canSelect = (allowDisabled = false) => active() && (enabled || allowDisabled) &&
    !currentModal() && !document.body.hasAttribute('data-tutor-selecting');
  const anchorRange = range => selectionAnchor({rangeCount: 1, isCollapsed: range.collapsed, getRangeAt: () => range});
  const newGesture = picks => ({picks: picks.map(pick => ({pick, id: crypto.randomUUID(), step: 0})), intent: 0, held: false});
  function heldRanges() {
    if (!gesture?.held || !canSelect()) return null;
    const ranges = gesture.picks.map(({pick}) => pick.range);
    return ranges.every(range => !range.collapsed && range.commonAncestorContainer.isConnected)
      ? ranges.map(range => range.cloneRange()) : null;
  }
  function visibleSelection() {
    const native = document.getSelection();
    if (native?.rangeCount && !native.isCollapsed) return {picks: [selectionAnchor(native)]};
    const lines = readingSelection.capture();
    return lines ? {picks: lines.ranges.map(anchorRange), control: lines.anchor} : null;
  }
  function selected({visibleOnly = false, allowDisabled = false} = {}) {
    if (!canSelect(allowDisabled) || readingSelection.dragging) return null;
    const visible = visibleSelection();
    if (!visible) return !visibleOnly && heldRanges() ? gesture : null;
    if (visible.picks.some(pick => !pick)) return null;
    const prior = gesture?.picks;
    if (!prior || gesture.held || prior.length !== visible.picks.length || visible.picks.some((pick, index) => {
      const old = prior[index].pick;
      return old.block !== pick.block || old.sourceRoute !== pick.sourceRoute || old.text !== pick.text ||
        old.anchor.start !== pick.anchor.start || old.anchor.end !== pick.anchor.end;
    })) gesture = newGesture(visible.picks);
    gesture.control = visible.control;
    return gesture;
  }
  const key = () => 'graspmemoedu:marking:enabled:' + owner;
  const labelFor = kind => reading && kind === 'card' ? tx('下划线', 'Underline') : labels(kind);
  const activeSources = () => [...new Set([routeOf(), ...[...document.querySelectorAll('[data-marking-route]')]
    .filter(block => !block.closest('[hidden],[inert]')).map(block => block.dataset.markingRoute)])].sort();

  function showStatus(message) {
    clearTimeout(notifyTimer);
    notice.textContent = message;
    if (message) notifyTimer = setTimeout(() => { notice.textContent = ''; }, 4800);
  }

  function paintComments() {
    const byParagraph = new Map();
    for (const {item, parts} of painted) {
      if (item.kind === 'delete' || !item.comment?.trim()) continue;
      const part = parts.findLast(({quote}) => quote.getClientRects().length);
      if (!part) continue;
      const paragraph = commentParagraph(part);
      if (!byParagraph.has(paragraph)) byParagraph.set(paragraph, []);
      byParagraph.get(paragraph).push({item, quote: part.quote});
    }
    for (const [paragraph, {row}] of commentRows) {
      if (!byParagraph.has(paragraph) || row.parentElement !== paragraph) {
        row.remove();
        commentRows.delete(paragraph);
      }
    }
    for (const [paragraph, marks] of byParagraph) {
      if (!commentRows.has(paragraph)) {
        const row = element('span', 'contentMarkCommentRow');
        row.dataset.contentActions = '';
        const list = paragraph.matches('li') && paragraph.querySelector(':scope > :is(ul,ol)');
        paragraph.insertBefore(row, list || null);
        commentRows.set(paragraph, {row, buttons: new Map()});
      }
      const {row, buttons} = commentRows.get(paragraph);
      const ids = new Set(marks.map(({item}) => item.id));
      for (const [id, control] of buttons) {
        if (ids.has(id)) continue;
        control.remove();
        buttons.delete(id);
      }
      marks.sort((a, b) => a.quote.compareBoundaryPoints(Range.END_TO_END, b.quote));
      for (const [index, {item}] of marks.entries()) {
        let control = buttons.get(item.id);
        if (!control) {
          const id = item.id;
          control = button('', event => {
            event.preventDefault();
            event.stopPropagation();
            if (active() && !currentModal() && items.has(id)) comment(items.get(id));
          }, 'contentMarkCommentIcon');
          control.dataset.contentMarkComment = id;
          control.append(element('span', 'contentMarkCommentGlyph'));
          buttons.set(id, control);
        }
        const label = tx('查看标记评论', 'Open mark comment');
        const excerpt = [...markedText(item).replace(/\s+/g, ' ').trim()].slice(0, 60).join('');
        control.title = label + ' · ' + excerpt;
        control.setAttribute('aria-label', label);
        control.setAttribute('aria-description', excerpt);
        if (row.children[index] !== control) row.insertBefore(control, row.children[index] ?? null);
      }
    }
  }

  function paint() {
    if (!supported) return;
    for (const [node, classes] of mediaStyles) node.classList.remove(...classes);
    mediaStyles = new Map();
    painted = active() ? resolveMarks(items.values(), reading ?
      {root: reading.root, legacy: true, legacyLocations: reading.legacyLocations} : undefined) : [];
    paintComments();
    for (const [priority, kind] of [...KINDS, 'merge'].entries()) {
      const entries = painted.filter(({item}) => kind === 'merge' ? mergeIds.has(item.id) : item.kind === kind);
      if (!entries.length) { CSS.highlights.delete('content-mark-' + kind); continue; }
      const highlight = new Highlight(...entries.flatMap(entry => entry.ranges));
      highlight.priority = priority;
      CSS.highlights.set('content-mark-' + kind, highlight);
      for (const entry of entries) for (const [nodes, prefix] of [
        [entry.formulas, 'contentMarkFormula-'], [entry.images, 'contentMarkImage-'],
      ]) for (const node of nodes) {
        const name = prefix + kind;
        if (!mediaStyles.has(node)) mediaStyles.set(node, new Set());
        mediaStyles.get(node).add(name);
        node.classList.add(name);
      }
    }
  }

  function redraw() {
    if (reading && !prepared && reading.root.isConnected && !reading.root.closest('[inert]')) {
      prepared = true;
      prepareReadingAppearance(reading);
      reading.root.removeAttribute('data-reading-pending');
    }
    paint();
    position();
  }

  function schedule() {
    if (frame) return;
    frame = requestAnimationFrame(() => { frame = 0; refresh(); });
  }

  function position() {
    const current = !preset && selected();
    place(current && (current.control?.getBoundingClientRect() || current.picks.at(-1).pick.range.getBoundingClientRect()),
      Boolean(current?.control));
  }

  function load() {
    if (!active()) return Promise.resolve();
    if (loading) return loading;
    const current = generation;
    const targets = reading ? [...new Set([reading.sourceRoute, ...reading.marks.map(mark => mark.route)])] : sources;
    const task = Promise.all(targets.map(target => request(ENDPOINT + '?' + new URLSearchParams({route: target})))).then(results => {
      if (current !== generation || !active()) return;
      items = new Map(results.flatMap(result => result.items
        .filter(item => item.route !== reading?.legacyRoute || hasLegacyReadingLocation(item, reading.legacyLocations))
        .map(item => [item.id, item])));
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
    const nextReading = appearance(), nextSources = nextReading ? [] : activeSources();
    const changed = owner !== nextOwner || route !== nextRoute || connection !== nextConnection || reading !== nextReading ||
      sources.join('\n') !== nextSources.join('\n');
    if (changed) {
      const ownerChanged = owner !== nextOwner;
      owner = nextOwner;
      route = nextRoute;
      connection = nextConnection;
      reading = nextReading;
      sources = nextSources;
      prepared = false;
      generation++;
      gesture = pointer = null;
      pickingWithKeys = false;
      skipPreset = false;
      mergeIds.clear();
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
      if (owner && reading) items = new Map(reading.marks.map(item => [item.id, item]));
      else if (owner) void load();
    }
    const label = tx('标记', 'Mark text');
    toggle.hidden = !owner;
    extension.item.hidden = !owner;
    toggle.title = label;
    toggle.setAttribute('aria-label', label);
    toggle.setAttribute('aria-pressed', String(enabled));
    actions.setAttribute('aria-label', label);
    const controls = actions.querySelectorAll('button');
    KINDS.forEach((kind, index) => { controls[index].textContent = labelFor(kind); });
    redraw();
  }

  function queueMutation(run) {
    const current = generation;
    const live = () => current === generation && active();
    const task = queue.then(async () => {
      if (!live()) return;
      await loading;
      if (!live()) return;
      return run(async body => {
        if (!live()) return;
        let result;
        try { result = await request(ENDPOINT, {method: 'POST', body}); }
        catch (error) {
          if (live() && error.status === 409) await load();
          throw error;
        }
        if (!live()) return;
        for (const id of [...(result.merged || []), ...(result.removed || [])]) items.delete(id);
        for (const restored of result.restored || []) items.set(restored.id, restored);
        if (result.cleared) items.delete(result.cleared);
        if (result.item) items.set(result.item.id, result.item);
        redraw();
        return result;
      });
    });
    queue = task.catch(() => {});
    return task;
  }

  const mutate = command => queueMutation(send => send(command));

  async function apply(kind, current, {copy = false, toggleCovered = false} = {}) {
    if (!current) return;
    if (current.picks.length > 16) {
      showStatus(tx('一次最多标记 16 段，请分批选择。', 'Select up to 16 passages at a time.'));
      return;
    }
    const generationAtSelection = generation;
    const intent = ++current.intent;
    try {
      // Start the clipboard operation during the trusted event. Serialize its result with the page writes.
      const ranges = current.picks.map(({pick}) => pick.range);
      const clipboard = copy ? writeClipboard(markedClipboard(ranges) ||
        {text: current.picks.map(({pick}) => pick.anchor.exact).join('\n\n')})
        .then(() => null, error => error) : null;
      current.held = true;
      current.control = null;
      document.getSelection()?.removeAllRanges();
      readingSelection.clear();
      const entries = () => painted.filter(({item}) => item.kind === kind);
      const results = await queueMutation(async send => {
        const clipboardError = await clipboard;
        if (clipboardError) throw clipboardError;
        const existing = toggleCovered && entries();
        if (existing && current.picks.every(({pick}) => coversSelection(existing, pick))) {
          if (current === gesture && intent === current.intent) gesture = null;
          for (const {pick} of current.picks) {
            for (const entry of entries()) {
              const cuts = cutsFor(entry, pick);
              if (cuts.length) await send(clearCommand(entry.item, cuts));
            }
          }
          return [];
        }
        const ids = [];
        let failure;
        for (const record of current.picks) {
          const {pick} = record;
          record.digest ||= snapshot(pick.text);
          try {
            const result = await send({action: 'mark', route: pick.sourceRoute || route, block: pick.block,
              snapshot: await record.digest, kind, anchor: pick.anchor, selection: record.id, step: record.step + 1});
            if (result) record.step++;
            if (result?.item) ids.push(result.item.id);
          } catch (error) { failure ??= error; }
        }
        if (failure) throw failure;
        return ids;
      });
      if (current !== gesture || intent !== current.intent) return;
      const marked = [...new Set(results ?? [])].map(id => items.get(id)).filter(Boolean);
      if (!marked.length) return;
      if (kind === 'card' && !reading) openCardDialog(marked, current);
      else if (dialog?.gesture === current) dialog.close();
    } catch (error) {
      if (generation === generationAtSelection && active()) showStatus(error.message);
    }
  }

  function openDialog(title, current, windowOptions) {
    dialog?.close();
    const view = createReadingToolWindow(() => title, {...windowOptions, className: 'contentMarkDialog', onClose() {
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

  function openCardDialog(marked, current, index = 0) {
    if (!active()) return;
    const view = openDialog(tx('从标记内容制卡', 'Make cards from marked text'), current);
    const layout = element('div', 'contentMarkCardLayout');
    const status = element('p', 'fieldError');
    if (marked.length > 1) {
      const choices = element('select');
      choices.setAttribute('aria-label', tx('制卡原文', 'Card source'));
      choices.append(...marked.map(mark => element('option', '', [...markedText(mark)].slice(0, 60).join(''))));
      choices.selectedIndex = index;
      choices.addEventListener('change', () => openCardDialog(marked, current, choices.selectedIndex));
      view.panels.append(choices);
    }
    view.panels.append(layout, status);
    view.host.tabIndex = -1;
    view.host.focus({preventScroll: true});
    Promise.resolve(openCards(layout, marked[index], () => active() && Boolean(view.host))).then(dispose => {
      if (view.host) view.dispose = dispose;
      else dispose?.();
    }).catch(error => { status.textContent = error.message; });
  }

  function comment(item) {
    const label = tx('评论', 'Comment');
    let outline = outlineFromComment(item.comment, label), session, saving = false;
    const release = () => {
      if (!session) return;
      clearTimeout(session.loadTimer);
      session.flush?.finish(new Error(tx('编辑器已关闭。', 'The editor was closed.')));
      session.port.close();
      session.frame.remove();
      session = null;
    };
    const flush = () => {
      if (!session?.ready) return Promise.resolve();
      if (session.flush) return session.flush.promise;
      const current = session, id = crypto.randomUUID();
      const promise = new Promise((resolve, reject) => {
        const finish = error => {
          clearTimeout(timer);
          current.flush = null;
          if (error) reject(error);
          else resolve();
        };
        const timer = setTimeout(() => finish(new Error(tx('编辑器未响应，请重试。', 'The editor did not respond. Try again.'))), 2000);
        current.flush = {id, finish};
        current.port.postMessage({type: 'flush', id});
      });
      current.flush.promise = promise;
      return promise;
    };
    const view = openDialog(tx('追加注释评论', 'Add an annotation comment'), undefined, {allowPopup: false});
    view.dispose = release;
    const quote = element('blockquote', item.kind === 'card' ? 'atomicSourceMark' : '');
    const located = painted.find(entry => entry.item.id === item.id);
    const material = located?.complete && markedClipboard(located.parts.map(part => part.quote));
    if (material) {
      quote.dataset.structuredQuote = '';
      quote.append(...material.content.childNodes);
    } else quote.textContent = markedText(item).replace(/\$(\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\])\$/g, '$1');
    prepareMathContent(quote);
    const form = element('form', 'contentMarkCommentForm');
    const status = element('p', 'fieldError');
    status.setAttribute('role', 'status');
    const classification = element('div', 'contentMarkQueueActions');
    classification.setAttribute('role', 'group');
    classification.setAttribute('aria-label', tx('调整分类', 'Change reading status'));
    const queueStatus = element('p', 'inputHint');
    queueStatus.setAttribute('role', 'status');
    const row = element('div', 'contentMarkDialogActions');
    const save = element('button', 'primaryButton', tx('保存评论', 'Save comment'));
    save.type = 'submit';
    const retry = button(tx('重试加载编辑器', 'Retry loading the editor'), () => mount(), 'textButton');
    row.append(button(tx('取消', 'Cancel'), view.close, 'secondaryButton'), save);
    view.panels.append(quote, form);
    const editor = element('div', 'contentMarkCommentEditor');
    form.append(classification, queueStatus, element('div', 'contentMarkCommentLabel', label), editor, status, retry, row);
    function showClassification() {
      classification.replaceChildren(...readingQueues.filter(queue => queue !== (item.queue || 'reading')).map(queue =>
        button(queueStatusLabel(queue), () => void move(queue), 'secondaryButton')));
    }
    async function move(queue) {
      if (saving) return;
      saving = true;
      save.disabled = true;
      classification.inert = true;
      queueStatus.textContent = '';
      try {
        const result = await mutate({action: 'move', id: item.id, revision: item.revision, queue});
        if (result && view.host) {
          item = result.item;
          showClassification();
          queueStatus.textContent = tx(`已移至「${queueStatusLabel(queue)}」`, `Moved to ${queueStatusLabel(queue)}`);
          classification.inert = false;
          classification.querySelector('button')?.focus({preventScroll: true});
        }
      } catch (error) {
        queueStatus.textContent = error.message;
      } finally {
        saving = false;
        classification.inert = false;
        save.disabled = !session?.ready;
      }
    }
    showClassification();
    function mount() {
      release();
      save.disabled = true;
      retry.hidden = true;
      status.textContent = tx('正在加载大纲编辑器…', 'Loading the outline editor…');
      function fail() {
        if (session !== mounted) return;
        release();
        status.textContent = tx('大纲编辑器载入失败。', 'The outline editor could not be loaded.');
        retry.hidden = false;
      }
      const mounted = outlineFrame({origin: origin(), title: tx('评论大纲', 'Comment outline'), document: outline,
        editable: true, mode: 'comment', language: getLanguage(), onMessage(data) {
          if (session !== mounted) return;
          if (data?.type === 'error') fail();
          else if (data?.type === 'loaded') {
            clearTimeout(mounted.loadTimer);
            mounted.ready = true;
            status.textContent = '';
            save.disabled = saving;
          } else if (data?.type === 'change' && data.document?.format === 'topic-outline-v1' && Array.isArray(data.document.blocks)) {
            outline = data.document;
          } else if (data?.type === 'flushed' && mounted.flush?.id === data.id) mounted.flush.finish();
          else if (data?.type === 'asset') mounted.port.postMessage({type: 'asset-result', id: data.id,
            error: tx('评论编辑器支持文字、公式和列表。', 'Comment editing supports text, equations and lists.')});
        }});
      session = mounted;
      mounted.loadTimer = setTimeout(fail, 20_000);
      editor.replaceChildren(mounted.frame);
    }
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!session?.ready || saving) return;
      saving = true;
      save.disabled = true;
      classification.inert = true;
      status.textContent = '';
      try {
        await flush();
        const value = commentFromOutline(outline);
        if ([...value].length > 8000) throw new Error(tx('评论最多可保存 8000 字符。', 'Comments can contain up to 8,000 characters.'));
        if (value === item.comment) { view.close(); return; }
        const result = await mutate({action: 'comment', id: item.id, revision: item.revision, comment: value});
        if (result && view.host) view.close();
      } catch (error) {
        status.textContent = error.message;
      } finally {
        saving = false;
        classification.inert = false;
        save.disabled = !session?.ready;
      }
    });
    mount();
  }

  function showMenu(x, y, controls) {
    menu.replaceChildren(...controls);
    menu.hidden = false;
    menu.style.left = Math.max(8, Math.min(x, innerWidth - menu.offsetWidth - 8)) + 'px';
    menu.style.top = Math.max(8, Math.min(y, innerHeight - menu.offsetHeight - 8)) + 'px';
    menu.firstElementChild.focus({preventScroll: true});
  }

  function at(event) {
    const target = formulaAt(event.target) || event.target;
    if (!active() || currentModal() || !target.closest('#portalContent,#lessonContent') || target.closest(excluded)) return [];
    return painted.filter(({ranges, formulas, images}) => [...ranges.flatMap(range => [...range.getClientRects()]),
      ...[...formulas, ...images].map(node => node.getBoundingClientRect())]
      .some(rect => event.clientX >= rect.left && event.clientX <= rect.right &&
        event.clientY >= rect.top && event.clientY <= rect.bottom));
  }

  function chooseForMerge({item, complete}) {
    if (merging) return;
    if (!complete) {
      showStatus(tx('有片段未能定位，暂不能合并。', 'Some passages could not be located.'));
      return;
    }
    if (mergeIds.has(item.id)) mergeIds.delete(item.id);
    else {
      const first = items.get(mergeIds.values().next().value);
      if (first && first.kind !== item.kind) {
        showStatus(tx('请选择同类标记。', 'Choose marks of the same type.'));
        return;
      }
      mergeIds.add(item.id);
    }
    paint();
    showStatus(mergeIds.size ? tx(`已选 ${mergeIds.size} 条标记`, `${mergeIds.size} marks selected`) : '');
  }

  async function mergeSelected() {
    if (merging || !active() || mergeIds.size < 2) return;
    const entries = painted.filter(entry => mergeIds.has(entry.item.id));
    if (entries.length !== mergeIds.size || entries.some(entry => !entry.complete)) {
      showStatus(tx('标记位置已更新，请重新选择。', 'Mark locations changed. Select them again.'));
      mergeIds.clear();
      paint();
      return;
    }
    const current = generation;
    const marks = entries.map(({item}) => ({id:item.id, revision:item.revision}));
    const blocks = markedBlocks(entries);
    merging = true;
    menu.hidden = true;
    try {
      const result = await mutate({action:'merge', marks, blocks});
      if (result) {
        mergeIds.clear();
        paint();
        showStatus(tx(`已合并 ${marks.length} 条标记`, `Merged ${marks.length} marks`));
      }
    } catch (error) {
      if (current === generation && active()) {
        mergeIds.clear();
        paint();
        showStatus(error.message);
      }
    } finally { merging = false; }
  }

  const shortcuts = {highlight: 'Control+H', card: 'Control+U', delete: 'Delete Backspace'};
  for (const kind of KINDS) {
    const control = button(labels(kind), () => void apply(kind, selected(), {toggleCovered: true}));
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
    skipPreset = false;
    setPreset(kind);
    try { localStorage.setItem(key(), kind || (enabled ? 'yes' : 'no')); } catch {}
    refresh();
    if (enabled) void load();
  }
  function renderExtension(panel, hide) {
    panel.replaceChildren(...KINDS.map(kind => {
      const control = button(labelFor(kind), () => {
        const current = selected({visibleOnly: true, allowDisabled: true});
        if (current) {
          if (!enabled) setEnabled(true);
          gesture = current;
          void apply(kind, current, {toggleCovered: true});
        } else setEnabled(true, kind);
        hide();
      }, 'secondaryButton');
      control.setAttribute('aria-pressed', String(kind === preset));
      return control;
    }));
    const bookmark = currentPageBookmark();
    const queue = button('', () => {
      if (bookmark?.isConnected) bookmark.click();
      hide();
    }, 'secondaryButton');
    function syncQueue() {
      const included = bookmark?.getAttribute('aria-pressed') === 'true';
      queue.textContent = included ? tx('出列', 'Remove from queue') : tx('入列', 'Add to queue');
      queue.disabled = !bookmark?.isConnected || bookmark.disabled;
    }
    syncQueue();
    if (!bookmark) { panel.append(queue); return; }
    const options = pageQueueExtension(queue, bookmark, hide);
    panel.append(options.item);
    const observer = new MutationObserver(syncQueue);
    observer.observe(bookmark, {attributeFilter: ['aria-pressed', 'disabled']});
    return () => { options.hide(); observer.disconnect(); };
  }
  toggle.addEventListener('click', () => setEnabled(!enabled));
  function finishSelection() {
    if (!preset || skipPreset || pointer != null || pickingWithKeys) return;
    const current = selected({visibleOnly: true});
    if (current) void apply(preset, current);
  }
  function snapNativeSelection() {
    const selection = document.getSelection();
    if (!canSelect() || pointer != null || pickingWithKeys || !selection?.rangeCount || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    const expanded = expandFormulaRange(range);
    if (expanded === range || !anchorRange(expanded)) return;
    const backwards = selection.anchorNode === range.endContainer && selection.anchorOffset === range.endOffset;
    const start = backwards ? 'end' : 'start', end = backwards ? 'start' : 'end';
    selection.setBaseAndExtent(expanded[start + 'Container'], expanded[start + 'Offset'],
      expanded[end + 'Container'], expanded[end + 'Offset']);
  }
  document.addEventListener('selectionchange', () => {
    snapNativeSelection();
    position();
    if (preset) requestAnimationFrame(finishSelection);
  });
  document.addEventListener('reading-selection-change', () => {
    position();
    if (preset) requestAnimationFrame(finishSelection);
  });
  document.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.target.closest?.('.contentMarkActions,.clipperWorkspace,.clipperActions,.questionTools,.toolbarExtensionPanel')) return;
    gesture = null;
    pointer = event.pointerId;
    pointerTarget = event.target;
    skipPreset = event.altKey;
  }, true);
  // Give the clipper the same complete object before its document listener processes the click.
  window.addEventListener('pointerup', event => {
    if (event.button !== 0 || pointer !== event.pointerId || pointerTarget !== event.target ||
        !canSelect() || event.altKey || !document.getSelection()?.isCollapsed || at(event).length) return;
    const accepts = node => node.closest('#portalContent,#lessonContent') && !node.closest(excluded);
    const image = imageSelectionRange(event.target, accepts);
    const range = image || displayFormulaRange(event.target, accepts);
    const pick = range && anchorRange(range);
    if (!pick) return;
    if (image && preset && document.querySelector('[data-question-tool="clipper"][aria-pressed="true"]')) {
      // Keep the clipper's explicit image action while applying the marking preset.
      gesture = newGesture([pick]);
      void apply(preset, gesture);
      return;
    }
    document.getSelection().removeAllRanges();
    document.getSelection().addRange(range);
  }, true);
  document.addEventListener('pointerup', event => {
    if (pointer !== event.pointerId) return;
    pointer = null;
    snapNativeSelection();
    if (preset) requestAnimationFrame(finishSelection);
  }, true);
  document.addEventListener('pointercancel', event => {
    if (pointer === event.pointerId) pointer = null;
  });
  window.addEventListener('scroll', position, {capture: true, passive: true});
  window.addEventListener('resize', position);
  window.addEventListener('hashchange', refresh);
  document.addEventListener('toggle', event => {
    if (active() && event.target.closest?.('#portalContent,#lessonContent')) schedule();
  }, true);
  function handleShortcut(event) {
    if (event.key === 'Escape') {
      menu.hidden = true;
      if (mergeIds.size) {
        mergeIds.clear();
        paint();
        showStatus('');
        return;
      }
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
      if (event.shiftKey) {
        pickingWithKeys = true;
        skipPreset = event.altKey;
      }
      else gesture = null;
    }
    if (event.defaultPrevented || event.isComposing || event.repeat || event.altKey || event.shiftKey ||
        event.target.closest?.(editing) ||
        (event.target.closest?.('.clipperWorkspace') && !event.target.closest('.contentMarkDialog'))) return;
    const controlled = event.ctrlKey || event.metaKey, key = event.key.toLowerCase();
    const kind = controlled ? {h: 'highlight', u: 'card', x: 'delete'}[key] :
      ['delete', 'backspace'].includes(key) ? 'delete' : null;
    const cut = controlled && key === 'x';
    const selection = kind && selected();
    if (!selection) {
      const native = document.getSelection();
      if (!cut || !canSelect() || !native?.rangeCount || native.isCollapsed) return;
      const material = markedClipboard([native.getRangeAt(0)], false);
      if (!material) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const current = generation;
      void writeClipboard(material).then(() => {
        if (generation === current && active()) showStatus(tx('已复制选区。灰显需在同一内容块内选择。',
          'Selection copied. Select within one content block to dim it.'));
      }, error => {
        if (generation === current && active()) showStatus(error.message);
      });
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    void apply(kind, selection, {copy: cut});
  }
  document.addEventListener('keydown', handleShortcut, true);
  document.addEventListener('keyup', event => {
    if (event.key === 'Alt' && !event.altKey) {
      if (mergeIds.size >= 2) void mergeSelected();
      else if (mergeIds.size) {
        mergeIds.clear();
        paint();
        showStatus('');
      }
    }
    if (!pickingWithKeys || event.shiftKey) return;
    pickingWithKeys = false;
    finishSelection();
  }, true);
  window.addEventListener('blur', () => { pointer = null; pickingWithKeys = false; });
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) menu.hidden = true;
    if (event.altKey && document.getSelection()?.isCollapsed) {
      const match = at(event).find(({item}) => !mergeIds.size ||
        item.kind === items.get(mergeIds.values().next().value)?.kind);
      if (match) {
        event.preventDefault();
        event.stopPropagation();
        chooseForMerge(match);
      }
      return;
    }
    if (!document.getSelection()?.isCollapsed || event.ctrlKey || event.metaKey ||
        event.shiftKey) return;
    const marks = at(event).map(({item}) => item);
    if (marks.some(item => item.kind === 'delete')) return;
    const mark = marks.find(item => item.kind === 'card') || marks.find(item => item.kind === 'highlight');
    if (!mark) return;
    event.preventDefault();
    event.stopPropagation();
    comment(mark);
  }, true);
  document.addEventListener('contextmenu', event => {
    const target = formulaAt(event.target) || event.target;
    if (!active() || currentModal() || !target.closest('#portalContent,#lessonContent') || target.closest(excluded)) return;
    const inside = pick => [...pick.range.getClientRects()].some(rect => event.clientX >= rect.left &&
      event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom);
    const imageRange = imageSelectionRange(event.target, image => !image.closest(excluded));
    const native = selectionAnchor() || (imageRange && selectionAnchor({
      rangeCount: 1, isCollapsed: false, getRangeAt: () => imageRange,
    }));
    const selection = native || (preset && gesture?.held ? gesture.picks.map(({pick}) => pick).find(inside) : null);
    const inSelection = selection && inside(selection);
    const hits = at(event);
    const entries = inSelection ? (hits.length ? hits : painted).filter(entry => cutsFor(entry, selection).length) : hits;
    if (!entries.length) return;
    event.preventDefault();
    const controls = entries.flatMap(entry => {
      const {item, complete} = entry;
      const cuts = inSelection ? cutsFor(entry, selection) : [];
      const clear = button((cuts.length ? tx('清除选区内的 ', 'Clear selected ') : tx('清除 ', 'Clear ')) + labels(item.kind), () => {
        menu.hidden = true;
        gesture = null;
        document.getSelection()?.removeAllRanges();
        void mutate(clearCommand(item, cuts)).catch(error => {
          if (active()) showStatus(error.message);
        });
      });
      if (!complete) return [clear];
      const chosen = mergeIds.has(item.id);
      const select = button((chosen ? tx('移出合并 ', 'Remove from merge ') : tx('加入合并 ', 'Select to merge ')) + labels(item.kind), () => {
        menu.hidden = true;
        chooseForMerge(entry);
      });
      select.setAttribute('aria-pressed', String(chosen));
      select.disabled = merging;
      return [clear, select];
    });
    if (mergeIds.size) {
      const commit = button(tx(`合并所选标记（${mergeIds.size}）`, `Merge selected marks (${mergeIds.size})`), () => void mergeSelected());
      commit.disabled = merging || mergeIds.size < 2;
      controls.push(commit, button(tx('取消合并', 'Cancel merge'), () => {
        menu.hidden = true;
        mergeIds.clear();
        paint();
        showStatus('');
      }));
    }
    showMenu(event.clientX, event.clientY, controls);
  });
  const observer = new MutationObserver(records => {
    if (active() && records.some(({target}) =>
      (target.nodeType === Node.ELEMENT_NODE ? target : target.parentElement)?.closest('#portalContent,#lessonContent'))) schedule();
  });
  observer.observe(document.body, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'inert']});
  window.addEventListener('pagehide', () => dialog?.close());
  refresh();
  return {refresh, renderExtension, heldRanges};
}
