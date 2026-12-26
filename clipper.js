import {pendingFocusNext} from './focus-mode.js?v=f7ec9e24cf8c9556';
import {getLanguage} from './i18n.js?v=f7ec9e24cf8c9556';
import {learningSelectionBlock} from './content-report.js?v=f7ec9e24cf8c9556';
import {captureClipboard, copySelection, captureSelection, clipboardSurfaceSelector, formulaAt, formulaSelector, imageSelectionRange, selectionTemplate} from './clipper-selection.js?v=f7ec9e24cf8c9556';
import {currentModal, toolbarAction, toolbarExtension, toolbarExtensionItem} from './question-tools.js?v=f7ec9e24cf8c9556';
import {createVocabulary} from './vocabulary.js?v=f7ec9e24cf8c9556';
import {installVocabularySurface} from './vocabulary-surface.js?v=f7ec9e24cf8c9556';
import {isTerm, languageTag} from './vocabulary-text.js?v=f7ec9e24cf8c9556';
import {clipperAcquisition, textClipperActions} from './clipper-acquisition.js?v=f7ec9e24cf8c9556';
import {createClipperFeedback, speakClipperWord} from './clipper-quick.js?v=f7ec9e24cf8c9556';
import {selectionActions} from './selection-actions.js?v=f7ec9e24cf8c9556';

const FORMULA = formulaSelector;
const EDITING = 'input,textarea,select,dialog,[contenteditable="true"]';
const EXCLUDED = 'script,style,template,[hidden],[inert],button,[role="toolbar"],[data-content-actions],.clipperActions,' + selectionTemplate + ',' + EDITING;
const CONTENT = '#portalContent,#lessonContent,[data-learning-page]';
const TEXT_BLOCK = 'p,li,td,th,pre,blockquote,h1,h2,h3,h4,.courseContent,.answerContent,[data-paragraph]';
const limit = (text, length) => [...text].slice(0, length).join('');
const elementOf = node => node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
export const clipText = (zh, en) => getLanguage() === 'en' ? en : zh;
const enabledKey = owner => 'graspmemoedu:clipper:enabled:' + owner;
export function clipperEnabled(owner) {
  try {return Boolean(owner) && localStorage.getItem(enabledKey(owner)) === 'yes';} catch {return false;}
}
export function setClipperEnabled(owner, enabled) {
  if (!owner) return;
  try {localStorage.setItem(enabledKey(owner), enabled ? 'yes' : 'no');} catch {}
  window.dispatchEvent(new CustomEvent('clipper-toggle', {detail:{owner, enabled}}));
}
export function openClipperPopup(explicit = false) {
  if (!explicit) return null;
  let popup;
  try {
    popup = window.open('', '_blank', 'popup,width=790,height=660');
    if (popup && !popup.closed && popup.document.head && popup.document.body) {
      if(popup.document.compatMode!=='CSS1Compat'){
        popup.document.open();popup.document.write('<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>');popup.document.close();
      }
      return popup;
    }
  } catch {}
  try { popup?.close(); } catch {}
  return null;
}

function usable(node) {
  const el = elementOf(node);
  return el?.closest(CONTENT) && !el.closest(EXCLUDED);
}

function clipRoute() {
  const [path, search] = location.hash.split('?');
  if (!path?.startsWith('#/')) return '#/';
  const kept = new URLSearchParams();
  const full = new URLSearchParams(search);
  for (const key of ['course', 'root', 'section', 'question', 'topic', 'material', 'construction', 'paragraph', 'lute_book', 'page']) {
    const value = full.get(key);
    if (value) kept.set(key, value);
  }
  return limit(path + (kept.size ? '?' + kept : ''), 1020);
}

function capture() {
  const selection = getSelection();
  if (!selection?.rangeCount || selection.isCollapsed) return null;
  return captureRange(selection.getRangeAt(0).cloneRange());
}

function captureRange(range) {
  const common = elementOf(range.commonAncestorContainer);
  const root = common?.closest(CONTENT);
  const routeHash = location.hash;
  if (root && usable(range.startContainer) && usable(range.endContainer)) return {range, common, root, routeHash};
  // A drag can start or end outside the reading surface. Keep its actual
  // intersection with mounted content, including selections crossing the page shell.
  const visible = root || [...document.querySelectorAll(CONTENT)].find(node =>
    node.getClientRects().length && !node.closest('[hidden],[inert]') && range.intersectsNode(node) &&
    (range.comparePoint(node, 0) === 0 && range.comparePoint(node, node.childNodes.length) === 0 ||
      [...node.querySelectorAll(clipboardSurfaceSelector)].some(block => range.intersectsNode(block))));
  if (!visible) return null;
  const bounds = document.createRange();
  bounds.selectNodeContents(visible);
  if (range.compareBoundaryPoints(Range.START_TO_START, bounds) < 0) range.setStart(visible, 0);
  if (range.compareBoundaryPoints(Range.END_TO_END, bounds) > 0) range.setEnd(visible, visible.childNodes.length);
  if (range.collapsed) return null;
  return {range, common: elementOf(range.commonAncestorContainer), root: visible, routeHash};
}

function captureSource({range, ranges, common, root, routeHash}) {
  if (!root.isConnected || root.closest('[hidden],[inert]') || (common && !root.contains(common)) ||
      (routeHash !== undefined && routeHash !== location.hash)) return null;
  const parts = (ranges || [range]).map(part => captureSelection(part, root)).filter(Boolean);
  let selection = parts[0];
  if (parts.length > 1) {
    const assets = [];
    const text = parts.map(part => {
      const offset = assets.length;
      assets.push(...part.assets);
      return part.text.replace(/(!\[[^\]]*\]\(clipper-image:)(\d+)(\))/g,
        (_match, start, index, end) => start + (offset + Number(index)) + end);
    }).join('\n\n');
    selection = {text, assets, prefix: '', suffix: '', isImage: false,
      hasCompleteFormula: parts.some(part => part.hasCompleteFormula)};
  }
  if (!selection) return null;
  const title = [...root.querySelectorAll('h1')].find(node => node.getClientRects().length)?.textContent || document.title;
  const language = languageTag(common?.closest('[lang]:not(html,body)')?.lang);
  return {...selection, language, title:limit(title.trim(),400),route:clipRoute()};
}

function select(node) {
  const range = document.createRange();
  if (node.matches(FORMULA)) range.selectNode(node);
  else range.selectNodeContents(node);
  getSelection().removeAllRanges();
  getSelection().addRange(range);
  return range;
}

export function installClipper({request, identity, markedRange, readingSelection}) {
  const label = () => clipText('零碎知识简藏', 'Knowledge Clipper');
  const toggle = toolbarAction('clipper', 'M7 3h10l2 2v16l-7-4-7 4V5a2 2 0 0 1 2-2zM9 8h6M9 11h6');
  toggle.classList.add('clipperToggle');
  const acquisition = clipperAcquisition({text: clipText, onOpen: openSource, pageImage, externalSource, readingSelection,
    currentSelection: () => {
      const answer = document.activeElement;
      if (answer?.matches('textarea.answerInput') && answer.closest(CONTENT) && answer.selectionEnd > answer.selectionStart) {
        const selected = answer.value.slice(answer.selectionStart, answer.selectionEnd).trim();
        if (selected) return {source: externalSource(selected), anchor: () => answer.getBoundingClientRect(), answerField: true};
      }
      const picked = capture() || readingSelection.capture();
      return picked ? {source: captureSource(picked), anchor: () => anchor(picked)} : null;
    }});
  function explainMarking() {
    feedback.begin(() => toggle.getBoundingClientRect(), false)({dismiss: true, text: clipText(
      '点击正文中的词，或划选短语后点「词」。', 'Click a word or select a phrase and choose Word.')});
  }
  const extension = toolbarExtension(toggle, (panel, hide) => {
    acquisition.render(panel, hide);
    const words = toolbarExtensionItem(clipText('点词标注', 'Mark words'), () => {
      hide(true);
      if (!enabled) setClipperEnabled(owner, true);
      showSelection();
      if (selection && invokeWord(true)) return;
      explainMarking();
    });
    words.dataset.action = 'word';
    panel.append(words);
  }, {clickToOpen: false});
  let prefs, pending, imageSelection;
  let owner, enabled = false, selection, app, hover, loading = false, frame = 0;
  const surface = selectionActions('clipper', 1, 'clipperActions');
  const {element: actions} = surface;
  const feedback = createClipperFeedback();
  const vocabulary = createVocabulary({request: guardedRequest, preferences, openSource, route: clipRoute});
  const wordSurface = installVocabularySurface({service: vocabulary, route: clipRoute, identity, tx: clipText,
    blocked: () => acquisition.selecting || tutorSelecting() || readingSelection.enabled || readingSelection.dragging});
  let feedbackRevision = 0, workspaceModule;
  function clearFeedback() { feedbackRevision++; feedback.hide(); }
  function anchor(picked) {
    return picked?.ranges ? picked.anchor?.getBoundingClientRect() :
      [...(picked?.range.getClientRects() || [])].at(-1);
  }
  function guardedRequest(...args) {
    const scope = owner;
    const current = () => scope && scope === owner && identity() === scope;
    if (!current()) throw new Error(clipText('账号已切换。', 'Your account changed.'));
    return request(...args).then(value => {
      if (!current()) throw new Error(clipText('账号已切换。', 'Your account changed.'));
      return value;
    });
  }

  async function preferences() {
    if(prefs)return prefs;
    if(!pending){
      const task=guardedRequest('clipper/settings').then(value=>{
        if(task!==pending)throw new Error(clipText('设置已更新，请重新选择。','Settings changed. Select again.'));
        prefs=value;return value;
      }).finally(()=>{if(task===pending)pending=null;});
      pending=task;
    }
    return pending;
  }
  function sync() {
    toggle.title = label();
    toggle.setAttribute('aria-label', label());
    toggle.setAttribute('aria-pressed', String(enabled));
    if (toggle.hidden === Boolean(owner)) toggle.hidden = !owner;
    if (extension.item.hidden === Boolean(owner)) extension.item.hidden = !owner;
    actions.setAttribute('aria-label', label());
    renderActions();
  }

  function captureHeld() {
    if (!getSelection()?.isCollapsed) return null;
    const ranges = markedRange?.();
    const first = ranges?.length && captureRange(ranges[0]);
    return first && {...first, ranges, anchor: ranges.at(-1), held: true};
  }

  function positionSelection() {
    const rect = selection && !currentModal() && (selection.ranges ? selection.anchor?.getBoundingClientRect() : selection.range.getBoundingClientRect());
    surface.place(rect, Boolean(selection?.ranges && !selection.held));
    feedback.place();
  }

  function showSelection() {
    if (!enabled || !owner || acquisition.selecting || tutorSelecting() || currentModal() ||
        readingSelection.dragging) selection = null;
    else {
      const native = capture();
      if (native || imageSelection) readingSelection.clear();
      const next = native || imageSelection || readingSelection.capture() || captureHeld();
      if (next || selection?.ranges || !actions.contains(document.activeElement)) selection = next;
      if (next && prefs?.workflow[next.image ? 'image' : 'text'].some(entry => prefs.values[entry.quickSetting])) app?.prepare();
    }
    renderActions();
    positionSelection();
  }

  function queueSelection() {
    if (!owner || frame) return;
    frame = requestAnimationFrame(() => { frame = 0; showSelection(); });
  }

  function preload() {
    workspaceModule ??= import('./clipper-workspace.js?v=f7ec9e24cf8c9556').catch(error => { workspaceModule = null; throw error; });
    return workspaceModule.then(module => {
      if (!app) app = module.createClipperWorkspace({request: guardedRequest, identity:()=>owner, preferences, language:getLanguage});
      return app;
    });
  }

  function canMark(picked) {
    if (!picked?.range || picked.ranges || picked.image) return false;
    const blocked = FORMULA + ',img,svg,button:not(.readingWord,.constructionWord),input,textarea,[contenteditable=true],.luteBookReader,[data-no-vocabulary]';
    const {range} = picked;
    if (elementOf(range.commonAncestorContainer)?.closest(blocked) || !isTerm(range.toString().trim())) return false;
    return range.startContainer === range.endContainer && range.startContainer.nodeType === Node.TEXT_NODE ||
      !range.cloneContents().querySelector(blocked);
  }
  function renderActions(){
    const image=!!selection?.image;
    // Text actions are available locally. Only execution needs the account's quick-action settings.
    const definitions = !enabled ? [] : image ?
      (prefs?.values.clipboardImageDotEnabled ? prefs.workflow.image : []) :
      (prefs?.workflow.text ?? textClipperActions);
    const word = enabled && canMark(selection);
    const signature=definitions.map(d=>d.id).join(',')+getLanguage()+Boolean(word);
    if(actions.dataset.signature===signature)return;
    actions.dataset.signature=signature;
    actions.replaceChildren(...definitions.map(def=>{
      const button=document.createElement('button');button.type='button';button.dataset.action=def.id;
      button.textContent=clipText(def.label,def.englishLabel);button.onclick=()=>invoke(def.id);return button;
    }));
    if (word) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.action = 'word';
      button.textContent = clipText('词', 'Word');
      button.title = clipText('标注生词或短语', 'Mark a word or phrase');
      button.addEventListener('click', event => invokeWord(event.detail === 0));
      actions.append(button);
    }
  }
  function invokeWord(keyboard) {
    if (!canMark(selection) || selection.routeHash !== location.hash) return false;
    const {range, common} = selection;
    const paragraph = common.closest('.readingArticle p,.readingArticle [data-paragraph]');
    if (paragraph?.querySelector('.readingWord,.constructionWord')) {
      // Dictionary buttons contain authored text but are intentionally absent
      // from the clipboard serializer. Preserve them in manually selected phrases.
      const prefix = range.cloneRange(), suffix = range.cloneRange();
      prefix.selectNodeContents(paragraph);
      suffix.selectNodeContents(paragraph);
      prefix.setEnd(range.startContainer, range.startOffset);
      suffix.setStart(range.endContainer, range.endOffset);
      return wordSurface.select({text: range.toString().trim(), title: limit(document.title, 400),
        prefix: prefix.toString().slice(-4000), suffix: suffix.toString().slice(0, 4000),
        assets: [], isImage: false, route: clipRoute()}, range, keyboard);
    }
    const source = captureSource(selection);
    if (!source || source.assets.length || source.hasCompleteFormula) return false;
    return wordSurface.select(source, selection.range, keyboard);
  }
  const tutorSelecting = () => document.body.hasAttribute('data-tutor-selecting');
  function externalSource(value) {
    const isImage = value instanceof Blob;
    return {title: document.title, route: clipRoute(), text: isImage ? label() : limit(value, 18000),
      assets: isImage ? [value] : [], isImage};
  }
  function pageImage(target) {
    const range = imageSelectionRange(target, usable);
    if (!range) return null;
    const picked = captureRange(range);
    const source = picked && captureSource(picked);
    return source?.assets.length ? {source: {...source, isImage: true}, anchor: () => anchor(picked)} : null;
  }
  async function openSource(id, source, rect) {
    if (!owner || owner !== identity()) return;
    const initialOwner = owner, route = location.hash;
    const settings = prefs ?? await preferences();
    if (owner !== initialOwner || owner !== identity() || route !== location.hash) return;
    const entry = settings.workflow[source.isImage ? 'image' : 'text'].find(item => item.id === id);
    if (id === 'read' && isTerm(source.text)) {
      source = {...source, hasVocabularyCard: source.hasVocabularyCard ||
        Boolean(vocabulary.index.find(source.text, source.language))};
    }
    const quick = id === 'excerpt' && source.originalExcerpt || entry?.quickSetting && settings.values[entry.quickSetting];
    if (quick) {
      const scope = owner, page = location.hash;
      const revision = ++feedbackRevision;
      const reading = id === 'read' && settings.values.languageAutoRead;
      if (reading) app?.pause();
      const update = feedback.begin(rect, reading);
      let earlySpeech;
      if (reading && !source.isImage) {
        try {
          earlySpeech = speakClipperWord(source, settings.values, settings.bindings.speech);
        } catch { /* The workflow can still synthesize the recording through the selected service. */ }
      }
      const current = () => scope === owner && scope === identity() && revision === feedbackRevision && page === location.hash;
      try {
        const workspace = await preload();
        if (scope !== owner || scope !== identity()) return;
        await workspace.quick(id, source, settings, earlySpeech, state => {
          if (!current()) return;
          const error = state.error || state.speechError;
          const result = state.replayOnly ? clipText('已复用历史记录', 'Reused reading history') :
            state.receipt ? clipText('已保存到个人自由学习', 'Saved to personal study') : state.status;
          const text = error || state.lookup?.meaningZh || (reading && state.lookupError) || (state.done ? result : null);
          update({text, play: reading && state.replay, dismiss: state.done && !reading && !error,
            open: error && state.savedId ? () => workspace.open(id, source, undefined, state.savedId) : null});
        });
      } catch (error) {
        if (current()) update({text: error.message});
      }
      return;
    }
    if (loading) return;
    clearFeedback();
    const scope = owner;
    loading = true;
    try {
      const workspace = await preload();
      if (scope === owner && owner === identity() && route === location.hash) workspace.open(id, source);
    } finally { loading = false; }
  }
  function invoke(id, originalExcerpt = false) {
    const source = selection && captureSource(selection);
    const picked = selection;
    if (source) return openSource(id, {...source, originalExcerpt}, () => anchor(picked))
      .catch(error => feedback.begin(() => anchor(picked), false)({text: error.message}));
  }
  function refresh() {
    const next = identity();
    if (owner !== next) {
      acquisition.stop();
      extension.hide();
      clearFeedback(); app?.dispose(); app=null; prefs=pending=null; imageSelection=null;
      owner = next;
      enabled = clipperEnabled(owner);
    }
    wordSurface.refresh(owner, enabled);
    sync();
    showSelection();
    if (owner && (enabled || toggle.getClientRects().length) && !prefs) void preferences().then(() => { sync(); showSelection(); }).catch(() => {});
    if (owner && (enabled || toggle.getClientRects().length)) {
      const scope = owner;
      void preload().then(workspace => {
        if (scope === owner && scope === identity()) workspace.prepare();
      }).catch(() => {});
      if (enabled) window.speechSynthesis?.getVoices();
    }
  }
  const updateEnabled = value => {
    enabled = value;
    if (!enabled) { clearFeedback(); app?.close(); }
    refresh();
  };
  for (const event of ['pointerenter', 'focusin']) {
    extension.item.addEventListener(event, () => {
      if (owner) void preload().then(workspace => workspace.prepare()).catch(() => {});
    });
  }
  toggle.addEventListener('click', () => {
    setClipperEnabled(owner, !enabled);
    if (enabled && !selection) explainMarking();
  });
  window.addEventListener('clipper-toggle', event => {
    if (owner && event.detail?.owner === owner) updateEnabled(event.detail.enabled);
  });
  window.addEventListener('storage', event => {
    if (owner && event.key === enabledKey(owner)) updateEnabled(clipperEnabled(owner));
  });
  actions.addEventListener('focusout', queueSelection);
  window.addEventListener('copy', event => copySelection(event, () => {
    if (currentModal() || elementOf(event.target)?.closest('dialog')) return;
    const source = capture() || captureHeld() || readingSelection.capture();
    if (!source || !source.root.isConnected || source.root.closest('[hidden],[inert]')) return;
    return captureClipboard(source.ranges || [source.range], source.root, {knownContent: Boolean(source.ranges)});
  }), {capture: true});
  document.addEventListener('selectionchange', queueSelection);
  document.addEventListener('reading-selection-change', queueSelection);
  document.addEventListener('marking-selection-released', queueSelection);
  document.addEventListener('pointerover', event => { hover = event.target; }, true);
  document.addEventListener('pointerdown', event => {
    if (!feedback.contains(event.target) && !event.target.closest('[data-selection-actions]')) clearFeedback();
    if (imageSelection && !event.target.closest('.questionTools,.toolbarExtensionPanel,[data-selection-actions]')) {
      imageSelection = null;
      showSelection();
    }
  }, true);
  document.addEventListener('pointerup', event => {
    if(enabled && !acquisition.selecting && !tutorSelecting() && getSelection()?.isCollapsed){
      const range=imageSelectionRange(event.target,usable);
      if(!range)return;
      const captured=captureRange(range);
      if(captured){imageSelection={...captured,image:elementOf(event.target).closest('img')};showSelection();}
    }
  }, true);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') clearFeedback();
    if(enabled&&owner&&!event.isComposing&&!elementOf(event.target)?.closest(EDITING)&&prefs){
      const match=(key)=>{
        const parts=(key||'').toLowerCase().split('+'), last=parts.pop();
        return event.altKey===parts.includes('alt')&&event.shiftKey===parts.includes('shift')&&event.ctrlKey===parts.includes('ctrl')&&
          event.metaKey===parts.includes('meta')&&(event.key.toLowerCase()===last||({'《':'Comma','<':'Comma','/':'Slash'})[last]===event.code);
      };
      if(match(prefs.values.originalExcerptHotkey)&&selection){event.preventDefault();void invoke('excerpt',true);return;}
      if(match(prefs.values.replayLastHotkey)){event.preventDefault();void preload().then(workspace=>workspace.replay());return;}
    }
    if ((!enabled && !readingSelection.enabled) || !owner || !event.altKey || !event.shiftKey || event.ctrlKey || event.metaKey ||
        event.isComposing || elementOf(event.target)?.closest(EDITING) || currentModal()) return;
    if (event.code === 'KeyS') {
      const at = [getSelection()?.anchorNode, event.target, hover].find(usable);
      const fallback = [...document.querySelectorAll('[data-help-block]')]
        .find(node => usable(node) && node.getClientRects().length);
      const block = formulaAt(at) || learningSelectionBlock(at) || elementOf(at)?.closest(TEXT_BLOCK) || fallback;
      if (block) { event.preventDefault(); select(block); }
    } else if (enabled && event.code === 'KeyC') {
      showSelection();
      if (!actions.hidden) { event.preventDefault(); actions.firstElementChild.focus({preventScroll: true}); }
    }
  }, true);
  window.addEventListener('hashchange', () => {
    acquisition.stop();
    if (!pendingFocusNext()) extension.hide();
    clearFeedback();
    imageSelection = null;
    selection = null;
    surface.place(null);
  });
  window.addEventListener('resize', positionSelection);
  window.addEventListener('scroll', () => { if (selection?.ranges) queueSelection(); else positionSelection(); }, {capture: true, passive: true});
  const invalidate=()=>{prefs=pending=null;refresh();};
  window.addEventListener('clipper-settings-changed',invalidate);
  try {const channel=new BroadcastChannel('clipper-settings');channel.onmessage=invalidate;window.addEventListener('pagehide',()=>channel.close(),{once:true});}catch{}
  refresh();
  return {extension, refresh, vocabulary, warmAsk: () => preload().then(workspace => workspace.warm()),
    sourceRoute: clipRoute,
    openAsk: source => openSource('ask', {route: clipRoute(), title: document.title, ...source})};
}
