import {clipText as tx} from './clipper.js?v=2593fac9a82b3365';
import {displayFormulaRange, formulaAt, imageSelectionRange} from './clipper-selection.js?v=2593fac9a82b3365';
import {prepareMathContent} from './math-presentation.js?v=2593fac9a82b3365';
import {createReadingToolWindow} from './clipper-workspace.js?v=2593fac9a82b3365';
import {currentModal, toolbarExtensionItem} from './question-tools.js?v=2593fac9a82b3365';
import {selectionActions} from './selection-actions.js?v=2593fac9a82b3365';
import {automaticContext, clozeSourceRoute, coversSelection, cutsFor, editing, excluded, hasLegacyReadingLocation, markedBlocks, markedClipboard, markedPageContext, markedText, markingRange, pageMarkCommands, resolveMarks, selectionAnchor, snapshot} from './content-mark-anchors.js?v=2593fac9a82b3365';
import {annotationChange, markMergeChoice, markMergeActions} from './mark-history.js?v=2593fac9a82b3365';
import {prepareReadingAppearance, resetReadingAppearance} from './progressive-marking.js?v=2593fac9a82b3365';
import {bookmarkQueueExtension, currentPageBookmark} from './progressive-reading.js?v=2593fac9a82b3365';
import {queueStatusLabel, readingQueueOptions, readingQueues} from './reading-queue.js?v=2593fac9a82b3365';
import {getLanguage} from './i18n.js?v=2593fac9a82b3365';
import {commentFromOutline, outlineFrame, outlineFromComment} from './outline-frame.js?v=2593fac9a82b3365';
import {mountTutorPoints} from './clipper-tutor-points.js?v=2593fac9a82b3365';

const CARD_QUEUE = 'clipper/flashcard-queue';
const cardQueueHref = mark => '#/free-study/reading?' + new URLSearchParams({cards: '1', card: mark});
const ENDPOINT = 'clipper/content-marks';
const KINDS = ['highlight', 'card', 'cloze', 'delete'];
const COMMENT_PARAGRAPH = 'p,li,td,th,pre,blockquote,figure,figcaption,h1,h2,h3,h4,h5,h6,summary,[data-paragraph]';
const labels = kind => ({highlight: tx('高亮', 'Highlight'), card: tx('制卡', 'Make cards'), cloze: tx('挖空', 'Cloze'),
  delete: tx('删除', 'Delete')})[kind];
const queueActionLabel = () => tx('调整分类', 'Change reading status');
const markQueue = item => item.queue || 'reading';
const moveCommand = ({id, revision}, queue) => ({action: 'move', id, revision, queue});
const movedLabel = queue => tx(`已移至「${queueStatusLabel(queue)}」`, `Moved to ${queueStatusLabel(queue)}`);
function markQueueOptions(marks, move) {
  return readingQueueOptions(move, {queues: readingQueues.filter(queue => marks.some(item => markQueue(item) !== queue))});
}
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
  const host = paragraph?.matches('.sourceCodeBlock > pre') ? paragraph.parentElement : paragraph;
  return block.contains(host) ? host : block.contains(paragraph) ? paragraph : block;
}

async function writeClipboard(material, topicCut) {
  if (!material.content || !globalThis.ClipboardItem || !navigator.clipboard.write) {
    await navigator.clipboard.writeText(material.text);
    return;
  }
  await navigator.clipboard.write([new ClipboardItem({
    'text/plain': new Blob([material.text], {type: 'text/plain'}),
    'text/html': new Blob([topicCut ? '<span class="graspmemoedu-topic-cut"></span>' : '',
      material.content.innerHTML], {type: 'text/html'}),
  })]);
}

export function installContentMarking({request, identity, scope, origin, toggle, extension, appearance, readingSelection, topicCut}) {
  const supported = Boolean(globalThis.CSS?.highlights && globalThis.Highlight && globalThis.crypto?.subtle);
  const {element: actions, place} = selectionActions('marking', 0, 'contentMarkActions');
  const contextMenu = element('div', 'contentMarkContextMenu');
  const menu = element('div', 'contentMarkActions contentMarkMenu');
  const contextQueues = element('div', 'toolbarExtensionPanel');
  contextQueues.setAttribute('role', 'group');
  contextMenu.append(menu, contextQueues);
  const notice = element('div', 'contentMarkStatus');
  notice.setAttribute('role', 'status');
  contextMenu.hidden = true;
  document.body.append(contextMenu, notice);
  let owner, route, connection, generation = 0, enabled = false, loading;
  let reading, sources = [], prepared = false, concealed = new Set();
  let items = new Map(), painted = [], mediaStyles = new Map(), frame = 0, notifyTimer, dialog;
  let gesture, queueGesture, pointer, pointerTarget, pickingWithKeys = false, writingPage = false;
  let attemptedImages;
  const uploading = new Set();
  const mergeIds = new Set();
  const commentRows = new Map();
  let merging = false;
  const active = () => supported && Boolean(owner) && owner === identity() && connection === scope() && route === routeOf();
  const canSelect = (allowDisabled = false) => active() && (enabled || allowDisabled) &&
    !currentModal() && !document.body.hasAttribute('data-tutor-selecting');
  const anchorRange = range => selectionAnchor({rangeCount: 1, isCollapsed: range.collapsed, getRangeAt: () => range});
  const newGesture = picks => ({picks: picks.map(pick => ({pick, id: crypto.randomUUID(), step: 0})), intent: 0, held: false});
  function releaseGesture() {
    const held = gesture?.held;
    gesture = null;
    if (held) document.dispatchEvent(new Event('marking-selection-released'));
  }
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
  function selected({allowDisabled = false} = {}) {
    if (!canSelect(allowDisabled) || readingSelection.dragging) return null;
    const visible = visibleSelection();
    if (!visible) return heldRanges() ? gesture : null;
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
    const contexts = resolveMarks([...items.values()].flatMap(item => item.context ? [item.context] : []),
      reading ? {root: reading.root} : undefined);
    for (const [priority, kind] of ['context', ...KINDS, 'merge'].entries()) {
      const entries = kind === 'context' ? contexts : painted.filter(({item}) => kind === 'merge' ? mergeIds.has(item.id) : item.kind === kind);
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
      prepareReadingAppearance({...reading, marks: [...items.values()].filter(item => concealed.has(item.id))});
      reading.root.removeAttribute('data-reading-pending');
    }
    paint();
    position();
  }

  function schedule() {
    if (frame) return;
    frame = requestAnimationFrame(() => { frame = 0; refresh(); });
  }

  function resetQueueOptions() {
    if (!queueGesture) return;
    queueGesture = null;
    actions.className = 'contentMarkActions';
    actions.setAttribute('aria-label', tx('标记', 'Mark text'));
    actions.replaceChildren(...markButtons);
  }

  function contextTargets(current, kind = 'cloze') {
    const targets = [];
    if (!current || current.held) return targets;
    for (const {item, parts} of painted) {
      if (!item.can_context || item.kind !== kind) continue;
      if (kind === 'cloze') {
        const selected = current.picks.map(({pick}) => pick);
        if (parts.length === (item.fragments?.length || 1) && parts.every(part => selected.some(pick =>
            pick.block === part.key && pick.anchor.start <= part.start && pick.anchor.end >= part.end))) {
          targets.push({item, fragments: selected});
        }
        continue;
      }
      const fragments = new Map();
      for (const {pick} of current.picks) {
        for (const part of parts) {
          if (!pick.range.intersectsNode(part.block)) continue;
          const projected = part.key === pick.block ? pick : selectionAnchor({
            rangeCount: 1, isCollapsed: false, getRangeAt: () => pick.range,
          }, part.key);
          if (!projected || projected.block !== part.key || projected.anchor.start > part.start ||
              projected.anchor.end < part.end) continue;
          fragments.set(JSON.stringify([part.key, projected.anchor.start, projected.anchor.end]), projected);
        }
      }
      if (fragments.size) targets.push({item, fragments: [...fragments.values()]});
    }
    return targets;
  }

  async function setContext(targets) {
    if (!targets.length) return;
    const started = generation;
    releaseGesture();
    document.getSelection()?.removeAllRanges();
    readingSelection.clear();
    hideMenu();
    position();
    try {
      const saved = await queueMutation(async send => {
        const commands = await Promise.all(targets.map(async ({item, fragments}) => {
          const contexts = await Promise.all(fragments.map(async ({block, text, anchor}) =>
            ({block, anchor, snapshot: await snapshot(text)})));
          return {action: 'context', id: item.id, revision: item.revision, fragments: contexts};
        }));
        return send(commands);
      });
      if (saved?.length) showStatus(targets[0].fragments.length
        ? tx('已设置上下文。', 'Context saved.') : tx('已清除上下文。', 'Context cleared.'));
    } catch (error) {
      if (started === generation && active()) showStatus(error.message);
    }
  }

  function position() {
    const current = selected();
    if (queueGesture !== current) resetQueueOptions();
    if (!queueGesture && contextTargets(current).length) {
      contextButton.textContent = tx('上下文', 'Context');
      if (!contextButton.isConnected) actions.append(contextButton);
    } else contextButton.remove();
    if (!queueGesture && contextTargets(current, 'highlight').length) {
      excerptButton.textContent = tx('高亮引文', 'Highlight excerpt');
      if (!excerptButton.isConnected) actions.append(excerptButton);
    } else excerptButton.remove();
    const anchor = contextMenu.hidden && current &&
      (current.control?.getBoundingClientRect() || current.picks.at(-1).pick.range.getBoundingClientRect());
    place(anchor, Boolean(current?.control));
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
      void resumeImages();
      return {pageState: Object.fromEntries(targets.map((target, index) => [target, results[index].page_state]))};
    }).catch(error => {
      if (current === generation && enabled) showStatus(error.message);
      return {error};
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
      const ownerChanged = owner !== nextOwner || connection !== nextConnection;
      owner = nextOwner;
      route = nextRoute;
      connection = nextConnection;
      reading = nextReading;
      sources = nextSources;
      prepared = false;
      concealed = new Set(reading?.marks.filter(item => item.kind === 'delete').map(item => item.id));
      generation++;
      attemptedImages = null;
      releaseGesture();
      pointer = null;
      pickingWithKeys = false;
      mergeIds.clear();
      extension.hide();
      loading = null;
      items.clear();
      contextMenu.hidden = true;
      contextQueues.replaceChildren();
      dialog?.close();
      showStatus('');
      if (ownerChanged) {
        let saved;
        try { saved = owner && localStorage.getItem(key()); } catch {}
        enabled = saved === 'yes' || KINDS.includes(saved);
      }
      if (owner && reading) items = new Map(reading.marks.map(item => [item.id, item]));
      else if (owner) void load();
    }
    const label = tx('标记', 'Mark text');
    toggle.hidden = !owner;
    extension.item.hidden = !owner;
    toggle.title = label;
    toggle.setAttribute('aria-label', label);
    toggle.setAttribute('aria-pressed', String(enabled));
    actions.setAttribute('aria-label', queueGesture ? queueActionLabel() : label);
    KINDS.forEach((kind, index) => { markButtons[index].textContent = labelFor(kind); });
    redraw();
    void resumeImages();
  }

  function receive(result) {
    for (const id of [...(result.merged || []), ...(result.removed || [])]) items.delete(id);
    for (const restored of result.restored || []) items.set(restored.id, restored);
    if (result.cleared) items.delete(result.cleared);
    if (result.item) items.set(result.item.id, result.item);
  }

  function cardContext(entry) {
    return {title: [...document.title].slice(0, 400).join(''), page: markedPageContext(entry),
      language: getLanguage() === 'en' ? 'en' : 'zh'};
  }

  async function uploadImages({mark, version}) {
    const entry = painted.find(({item}) => item.id === mark);
    if (!entry?.complete || !entry.images.length || uploading.has(version)) return;
    const context = cardContext(entry);
    const onAccount = connection;
    uploading.add(version);
    try {
      const {captureMarkedImages} = await import('./clipper-host.js?v=2593fac9a82b3365');
      const images = await captureMarkedImages(entry.images);
      if (scope() !== onAccount) return;
      await request(CARD_QUEUE, {method: 'POST', body: {action: 'images', mark, version, images, context}});
    } catch {
      // The queue keeps the source link available so an interrupted image upload can be retried.
    } finally {
      uploading.delete(version);
    }
  }

  async function resumeImages() {
    const source = new URLSearchParams(location.hash.split('?')[1]).get('card_source');
    if (!source || source === attemptedImages || !painted.some(entry => entry.item.id === source && entry.complete)) return;
    attemptedImages = source;
    const started = generation;
    try {
      const result = await request(CARD_QUEUE + '?' + new URLSearchParams({mark: source}));
      if (started === generation && result.status === 'images') {
        await uploadImages({mark: source, version: result.version});
      }
    } catch {}
  }

  function queueMutation(run) {
    const current = generation;
    const live = () => current === generation && active();
    return annotationChange(async browser => {
      if (!live()) return;
      await loading;
      if (!live()) return;
      return run(async (commands, pageState, context) => {
        if (!live() || !commands.length) return [];
        let result;
        try {
          result = await request(ENDPOINT, {method: 'POST', body: {action: 'batch', browser, commands, page_state: pageState, card_context: context}});
        } catch (error) {
          if (live() && error.status === 409) await load();
          throw error;
        }
        if (!live()) return [];
        result.results.forEach(receive);
        redraw();
        result.card_images?.forEach(uploadImages);
        return result.results;
      });
    });
  }

  const mutate = command => queueMutation(async send => (await send([command]))[0]);

  function showQueueOptions(panel, ids, close) {
    const marks = () => ids.map(id => items.get(id)).filter(item => item?.kind === 'highlight');
    const choices = markQueueOptions(marks(), async queue => {
      choices.forEach(choice => { choice.disabled = true; });
      try {
        const results = await queueMutation(send =>
          send(marks().filter(item => markQueue(item) !== queue).map(item => moveCommand(item, queue))));
        if (results?.length) showStatus(movedLabel(queue));
        if (panel.firstElementChild === choices[0]) close();
      } catch (error) {
        if (panel.firstElementChild === choices[0]) showQueueOptions(panel, ids, close);
        if (active()) showStatus(error.message);
      }
    });
    panel.setAttribute('aria-label', queueActionLabel());
    panel.replaceChildren(...choices);
  }

  function replay(action) {
    const learner = owner, source = connection;
    const live = () => learner === owner && source === connection && active();
    return annotationChange(async browser => {
      if (!live()) return;
      try {
        await loading;
        if (!live()) return;
        const result = await request(ENDPOINT, {method: 'POST', body: {action, browser}});
        if (!live()) return;
        if (!result.changed) {
          showStatus(action === 'undo' ? tx('没有可撤销的标记操作。', 'No mark changes to undo.') :
            tx('没有可重做的标记操作。', 'No mark changes to redo.'));
          return;
        }
        releaseGesture();
        mergeIds.clear();
        contextMenu.hidden = true;
        contextQueues.replaceChildren();
        dialog?.close();
        if (!result.bookmarks) {
          const removed = result.removed.filter(id => concealed.has(id));
          const restored = result.restored.filter(item => concealed.has(item.id));
          if (reading && (removed.length || restored.length)) {
            receive({removed, restored});
            resetReadingAppearance(reading.root);
            prepared = false;
            redraw();
          }
          await load();
          result.card_images?.forEach(uploadImages);
        }
        document.dispatchEvent(new CustomEvent('mark-history-change', {detail: {bookmarks: result.bookmarks}}));
        if (live()) showStatus(action === 'undo' ? tx('已撤销标记操作。', 'Mark change undone.') :
          tx('已重做标记操作。', 'Mark change redone.'));
      } catch (error) {
        if (live()) {
          if (error.status === 409) await load();
          showStatus(error.message);
        }
      }
    });
  }

  async function apply(kind, current, {copy = false, noteCut = false, toggleCovered = false, focusQueues = false} = {}) {
    if (!current) return;
    if (current.picks.length > 16) {
      showStatus(tx('一次最多标记 16 段，请分批选择。', 'Select up to 16 passages at a time.'));
      return;
    }
    const generationAtSelection = generation;
    const intent = ++current.intent;
    try {
      resetQueueOptions();
      // Start the clipboard operation during the trusted event. Serialize its result with the page writes.
      const ranges = current.picks.map(({pick}) => pick.range);
      const clipboard = copy ? writeClipboard(markedClipboard(ranges) ||
        {text: current.picks.map(({pick}) => pick.anchor.exact).join('\n\n')}, noteCut)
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
          if (current === gesture && intent === current.intent) releaseGesture();
          await send(existing.flatMap(entry => {
            const cuts = current.picks.flatMap(({pick}) => cutsFor(entry, pick));
            return cuts.length ? [clearCommand(entry.item, cuts)] : [];
          }));
          return [];
        }
        const commands = await Promise.all(current.picks.map(async record => {
          const {pick} = record;
          record.digest ||= snapshot(pick.text);
          const source = pick.sourceRoute || route;
          return {action: 'mark', route: source, block: pick.block,
            ...(kind === 'cloze' ? {automatic: automaticContext(pick), source_route: clozeSourceRoute(pick.block, source),
              title: [...document.title].slice(0, 400).join('')} : {}),
            snapshot: await record.digest, kind, anchor: pick.anchor, selection: record.id, step: record.step + 1};
        }));
        const context = kind === 'card' ? cardContext(resolveMarks(
          [{...commands[0], kind}], reading ? {root: reading.root} : undefined)[0]) : undefined;
        const results = await send(commands, undefined, context);
        results.forEach((_, index) => current.picks[index].step++);
        return results.map(({item}) => item?.id).filter(Boolean);
      });
      if (current !== gesture || intent !== current.intent) return;
      const marked = [...new Set(results ?? [])].map(id => items.get(id)).filter(Boolean);
      if (!marked.length) return;
      if (kind !== 'highlight' || !toggleCovered) return;
      queueGesture = current;
      actions.className = 'toolbarExtensionPanel';
      showQueueOptions(actions, marked.map(item => item.id), () => {
        releaseGesture();
        position();
        if (focusQueues) toggle.focus();
      });
      position();
      if (focusQueues) actions.querySelector('button')?.focus({preventScroll: true});
    } catch (error) {
      if (generation === generationAtSelection && active()) showStatus(error.message);
    }
  }

  function openDialog(title, windowOptions) {
    dialog?.close();
    const view = createReadingToolWindow(() => title, {...windowOptions, className: 'contentMarkDialog', onClose() {
      if (dialog === view) dialog = null;
      view.dispose?.();
      position();
    }});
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
    const view = openDialog(tx('追加注释评论', 'Add an annotation comment'), {allowPopup: false});
    const cardController = new AbortController();
    let cardTree, cardTimer;
    view.dispose = () => { release(); cardController.abort(); clearTimeout(cardTimer); cardTree?.dispose(); };
    const quote = element('blockquote', item.kind === 'card' ? 'atomicSourceMark' : '');
    const located = painted.find(entry => entry.item.id === item.id);
    const material = located?.complete && markedClipboard(located.parts.map(part => part.quote), {forQuote: true});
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
    classification.setAttribute('aria-label', queueActionLabel());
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
      if (item.kind === 'card') {
        const link = element('a', 'textButton', tx('在制卡队列中查看', 'Open in flashcard queue'));
        link.href = cardQueueHref(item.id);
        classification.replaceChildren(link);
        return;
      }
      if (item.kind === 'cloze') {
        classification.textContent = tx('挖空卡 · 个人复习', 'Cloze · Personal review');
        return;
      }
      classification.replaceChildren(...markQueueOptions([item], move));
    }
    async function move(queue) {
      if (saving) return;
      saving = true;
      save.disabled = true;
      classification.inert = true;
      queueStatus.textContent = '';
      try {
        const result = await mutate(moveCommand(item, queue));
        if (result && view.host) {
          item = result.item;
          showClassification();
          queueStatus.textContent = movedLabel(queue);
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
    if (item.kind === 'card') {
      const panel = element('section', 'contentMarkStudy');
      const feedback = element('p', 'inputHint', tx('正在加载制卡内容…', 'Loading flashcards…'));
      feedback.setAttribute('role', 'status');
      const tree = element('div', 'flashcardQueuePoints');
      panel.append(feedback, tree);
      view.panels.insertBefore(panel, form);
      const {signal} = cardController;
      const live = () => !signal.aborted && Boolean(view.host) && active();
      let loadedVersion;
      const post = (body, options = {}) => request(CARD_QUEUE, {method: 'POST', body, signal, ...options});
      async function loadCards() {
        clearTimeout(cardTimer);
        try {
          const data = await request(CARD_QUEUE + '?' + new URLSearchParams({mark: item.id}), {signal});
          if (!live()) return;
          if (data.status === 'ready') {
            feedback.textContent = '';
            if (cardTree && loadedVersion === data.version) cardTree.updateQueued(data.card_details || data.saved);
            else {
              cardTree?.dispose(); tree.replaceChildren(); loadedVersion = data.version;
              cardTree = mountTutorPoints(tree, {request, live, language: getLanguage,
                saveQueued: (selected, signal, options, timeout) => post({action: 'generate', mark: item.id, version: data.version,
                  points: selected, ...options}, {signal, timeout})});
              cardTree.openQueued(data.version, data.chunks, data.card_details || data.saved);
            }
          } else {
            cardTree?.dispose(); cardTree = null; tree.replaceChildren();
            const message = {legacy: tx('旧标记 · 待提取', 'Existing mark · needs extraction'),
              images: tx('等待原文图片', 'Waiting for source images'), pending: tx('等待提取', 'Waiting to extract'),
              running: tx('正在提取记忆点', 'Extracting memory points'), failed: tx('提取失败', 'Extraction failed')}[data.status];
            feedback.textContent = [message, data.error].filter(Boolean).join(' · ');
            if (['legacy', 'failed'].includes(data.status)) {
              const retry = button(data.status === 'legacy' ? tx('提取记忆点', 'Extract memory points') : tx('重试提取', 'Retry extraction'), async () => {
                retry.disabled = true;
                try {
                  await post({action: 'retry', mark: item.id, version: data.version, language: getLanguage() === 'en' ? 'en' : 'zh'});
                  if (live()) void loadCards();
                } catch (error) { if (live()) feedback.textContent = error.message; }
                finally { retry.disabled = false; }
              }, 'secondaryButton');
              tree.append(retry);
            }
          }
        } catch (error) {
          if (!live()) return;
          feedback.textContent = error.message;
          if (error.status === 404) return;
        }
        if (live()) cardTimer = setTimeout(loadCards, 5000);
      }
      void loadCards();
    }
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

  function hideMenu() {
    if (contextMenu.hidden) return;
    contextMenu.hidden = true;
    contextQueues.replaceChildren();
    position();
  }

  function showMenu(x, y, controls, highlight) {
    menu.replaceChildren(...controls);
    contextQueues.hidden = !highlight;
    if (highlight) showQueueOptions(contextQueues, [highlight.id], hideMenu);
    else contextQueues.replaceChildren();
    contextMenu.hidden = false;
    position();
    contextMenu.style.left = Math.max(8, Math.min(x, document.documentElement.clientWidth - contextMenu.offsetWidth - 8)) + 'px';
    contextMenu.style.top = Math.max(8, Math.min(y, innerHeight - contextMenu.offsetHeight - 8)) + 'px';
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
    hideMenu();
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
  const excerptButton = button('', () => void setContext(contextTargets(selected(), 'highlight')));
  const contextButton = button('', () => void setContext(contextTargets(selected())));
  const markButtons = KINDS.map(kind => {
    const control = button(labels(kind), event =>
      void apply(kind, selected(), {toggleCovered: true, focusQueues: event.detail === 0}));
    if (shortcuts[kind]) control.setAttribute('aria-keyshortcuts', shortcuts[kind]);
    return control;
  });
  actions.append(...markButtons);
  actions.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      releaseGesture();
      document.getSelection()?.removeAllRanges();
      toggle.focus();
      position();
    }
  });
  function setEnabled(value) {
    if (!active()) return;
    enabled = value;
    releaseGesture();
    try { localStorage.setItem(key(), enabled ? 'yes' : 'no'); } catch {}
    refresh();
    if (enabled) void load();
  }

  async function applyPage(kind) {
    if (!canSelect(true) || writingPage) return;
    const root = reading?.root || [...document.querySelectorAll('#lessonContent #stepCard, #portalContent')]
      .find(container => !container.closest('[hidden],[inert]') && container.getClientRects().length);
    if (!root) return;
    const started = generation;
    const firstBlock = root.querySelector('[data-marking-block]');
    writingPage = true;
    try {
      await queueMutation(async send => {
        if (!root.isConnected || (firstBlock && !root.contains(firstBlock))) return [];
        const state = await load();
        if (started !== generation || !active() || (firstBlock && !root.contains(firstBlock))) return [];
        if (state?.error) throw state.error;
        const pageState = state?.pageState;
        if (!pageState || Object.values(pageState).some(version => !version)) {
          throw new Error(tx('无法核对页面已有标记，请刷新后重试。', 'Could not verify existing marks. Reload and try again.'));
        }
        const commands = await pageMarkCommands(root, kind, route, painted);
        if (!commands.length) showStatus(tx('当前页面没有未标记的内容。', 'There is no unmarked content on this page.'));
        const context = kind === 'card' && commands.length ? cardContext(resolveMarks(
          [commands[0]], {root})[0]) : undefined;
        return send(commands, pageState, context);
      });
    } catch (error) {
      if (started === generation && active()) showStatus(error.message);
    } finally {
      writingPage = false;
    }
  }

  function renderExtension(panel, hide) {
    const topicPage = !reading || reading.sourceRoute.startsWith('#/topic/');
    panel.replaceChildren(...KINDS.map(kind => toolbarExtensionItem(topicPage ? labels(kind) : labelFor(kind), () => {
      if (kind === 'cloze') {
        const selection = selected({allowDisabled: true});
        if (!enabled) setEnabled(true);
        if (selection) void apply(kind, selection, {toggleCovered: true});
        else showStatus(tx('请框选要挖空的内容，再点「挖空」。', 'Select the text to hide, then choose Cloze.'));
      } else void applyPage(kind);
      hide();
    })));
    const bookmark = currentPageBookmark();
    const queue = toolbarExtensionItem('', () => {
      if (bookmark?.isConnected) bookmark.click();
      hide();
    });
    function syncQueue() {
      const included = bookmark?.getAttribute('aria-pressed') === 'true';
      queue.textContent = included ? tx('出列', 'Remove from queue') : tx('入列', 'Add to queue');
      queue.disabled = !bookmark?.isConnected || bookmark.disabled;
    }
    syncQueue();
    if (!bookmark) { panel.append(queue); return; }
    const options = bookmarkQueueExtension(queue, bookmark, hide);
    panel.append(options.item);
    const observer = new MutationObserver(syncQueue);
    observer.observe(bookmark, {attributeFilter: ['aria-pressed', 'disabled']});
    return () => { options.hide(); observer.disconnect(); };
  }
  toggle.addEventListener('click', () => setEnabled(!enabled));
  function snapNativeSelection() {
    const selection = document.getSelection();
    if (!canSelect() || pointer != null || pickingWithKeys || !selection?.rangeCount || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    const adjusted = markingRange(range);
    if (adjusted === range || !anchorRange(adjusted)) return;
    const backwards = selection.anchorNode === range.endContainer && selection.anchorOffset === range.endOffset;
    const start = backwards ? 'end' : 'start', end = backwards ? 'start' : 'end';
    selection.setBaseAndExtent(adjusted[start + 'Container'], adjusted[start + 'Offset'],
      adjusted[end + 'Container'], adjusted[end + 'Offset']);
  }
  document.addEventListener('selectionchange', () => {
    snapNativeSelection();
    position();
  });
  document.addEventListener('reading-selection-change', () => {
    position();
  });
  document.addEventListener('pointerdown', event => {
    if (!contextMenu.contains(event.target)) hideMenu();
    if (event.button !== 0 || event.target.closest?.('.contentMarkActions,.clipperWorkspace,.clipperActions,.questionTools,.toolbarExtensionPanel')) return;
    releaseGesture();
    pointer = event.pointerId;
    pointerTarget = event.target;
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
    document.getSelection().removeAllRanges();
    document.getSelection().addRange(range);
  }, true);
  document.addEventListener('pointerup', event => {
    if (pointer !== event.pointerId) return;
    pointer = null;
    snapNativeSelection();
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
      hideMenu();
      if (mergeIds.size) {
        mergeIds.clear();
        paint();
        showStatus('');
        return;
      }
      if (!dialog && !currentModal() && !event.isComposing && !event.target.closest?.('.toolbarExtension,.clipperWorkspace,' + editing)) {
        releaseGesture();
        resetQueueOptions();
        place(null);
      }
    }
    if (!event.target.closest?.(editing) && /^(Arrow|Home$|End$|Page)/.test(event.key)) {
      if (event.shiftKey) pickingWithKeys = true;
      else releaseGesture();
    }
    if (event.defaultPrevented || event.isComposing || event.repeat || event.altKey || event.shiftKey ||
        event.target.closest?.(editing) ||
        (event.target.closest?.('.clipperWorkspace') && !event.target.closest('.contentMarkDialog'))) return;
    const controlled = event.ctrlKey || event.metaKey, key = event.key.toLowerCase();
    if (controlled && (key === 'z' || key === 'y') && active() && !currentModal()) {
      event.preventDefault();
      event.stopImmediatePropagation();
      void replay(key === 'z' ? 'undo' : 'redo');
      return;
    }
    const kind = controlled ? {h: 'highlight', u: 'card', x: 'delete'}[key] :
      ['delete', 'backspace'].includes(key) ? 'delete' : null;
    const cut = controlled && key === 'x';
    const noteCut = cut && topicCut();
    const selection = kind && selected({allowDisabled: noteCut});
    if (!selection) {
      const native = document.getSelection();
      if (!cut || !canSelect(noteCut) || !native?.rangeCount || native.isCollapsed) return;
      const material = markedClipboard([native.getRangeAt(0)], {knownContent: false});
      if (!material) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const current = generation;
      void writeClipboard(material, noteCut).then(() => {
        if (generation === current && active()) showStatus(tx('已复制选区。灰显需在同一内容块内选择。',
          'Selection copied. Select within one content block to dim it.'));
      }, error => {
        if (generation === current && active()) showStatus(error.message);
      });
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    void apply(kind, selection, {copy: cut, noteCut});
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
    if (!event.shiftKey) pickingWithKeys = false;
  }, true);
  window.addEventListener('blur', () => { pointer = null; pickingWithKeys = false; });
  document.addEventListener('click', event => {
    if (!contextMenu.contains(event.target)) hideMenu();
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
    const mark = marks.find(item => item.kind === 'cloze') || marks.find(item => item.kind === 'card') || marks.find(item => item.kind === 'highlight');
    if (!mark) return;
    event.preventDefault();
    event.stopPropagation();
    comment(mark);
  }, true);
  document.addEventListener('contextmenu', event => {
    if (contextMenu.contains(event.target)) { event.preventDefault(); return; }
    const target = formulaAt(event.target) || event.target;
    if (!active() || currentModal() || !target.closest('#portalContent,#lessonContent') || target.closest(excluded)) return;
    const inside = pick => [...pick.range.getClientRects()].some(rect => event.clientX >= rect.left &&
      event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom);
    const imageRange = imageSelectionRange(event.target, image => !image.closest(excluded));
    const native = selectionAnchor() || (imageRange && selectionAnchor({
      rangeCount: 1, isCollapsed: false, getRangeAt: () => imageRange,
    }));
    const selection = native;
    const inSelection = selection && inside(selection);
    const hits = at(event);
    const entries = inSelection ? (hits.length ? hits : painted).filter(entry => cutsFor(entry, selection).length) : hits;
    if (!entries.length) return;
    event.preventDefault();
    const controls = entries.flatMap(entry => {
      const {item, complete} = entry;
      const cuts = inSelection ? cutsFor(entry, selection) : [];
      const clear = button((cuts.length ? tx('清除选区内的 ', 'Clear selected ') : tx('清除 ', 'Clear ')) + labels(item.kind), () => {
        releaseGesture();
        document.getSelection()?.removeAllRanges();
        hideMenu();
        void mutate(clearCommand(item, cuts)).catch(error => {
          if (active()) showStatus(error.message);
        });
      });
      if (!complete) return [clear];
      return [clear, markMergeChoice({button, text: tx, label: labels(item.kind), chosen: mergeIds.has(item.id),
        busy: merging, choose() { hideMenu(); chooseForMerge(entry); }})];
    });
    const targets = inSelection ? contextTargets({picks: [{pick: selection}]}) : [];
    const excerpts = inSelection ? contextTargets({picks: [{pick: selection}]}, 'highlight') : [];
    if (excerpts.length) controls.push(button(tx('高亮引文', 'Highlight excerpt'), () => void setContext(excerpts)));
    if (targets.length) controls.push(button(tx('上下文', 'Context'), () => void setContext(targets)));
    const contextual = entries.filter(({item}) => item.contexts?.length);
    if (contextual.length) controls.push(button(tx('清除上下文', 'Clear context'), () =>
      void setContext(contextual.map(({item}) => ({item, fragments: []})))));
    if (mergeIds.size) {
      controls.push(...markMergeActions({button, text: tx, count: mergeIds.size, busy: merging,
        merge: () => void mergeSelected(), cancel() {
          hideMenu();
          mergeIds.clear();
          paint();
          showStatus('');
        }}));
    }
    if (queueGesture) releaseGesture();
    showMenu(event.clientX, event.clientY, controls, hits.find(({item}) => item.kind === 'highlight')?.item);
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
