import {createToolSidebar} from './tool-sidebar.js?v=5c5437d7e0ea05f0';
import {calculate, calculateSelectedFormula, storedExpression, warmCalculator} from './calculator-engine.js?v=5c5437d7e0ea05f0';
import {assignableVariable, normalizeVariableName, permitsKey, permitsModule} from './calculator-policy.js?v=5c5437d7e0ea05f0';
import {chooseWhiteboardFolder, whiteboardFolder, saveWhiteboard, restoreWhiteboard} from './whiteboard-archive.js?v=5c5437d7e0ea05f0';
import {refreshVoiceInput, voiceFieldPending} from './voice-input.js?v=5c5437d7e0ea05f0';
import {whiteboardDocument} from './whiteboard-editor.js?v=5c5437d7e0ea05f0';
import {openWhiteboardTutoring, selectTutorContent, tutorAvailable, warmWhiteboardTutoring, whiteboardTutorMode} from './whiteboard-tutor.js?v=5c5437d7e0ea05f0';
import {boardFormula, formulaLatex, whiteboardDiagnostic} from './whiteboard-formula.js?v=5c5437d7e0ea05f0';

const boards = new WeakMap();
const work = new Map();
const pageScenes = new Map();
const whiteboardLayout = {width: 40, height: 66};
let preparedBoard;
let presentedBoard;
let pageAnnotation;
const casPreference = 'graspmemoedu:whiteboard-cas';
const releaseBase = 'https://raw.githubusercontent.com/Rowan-memoedu/AnnotationCapture/release-channel';
const overlayCapability = '<meta name="annotation-whiteboard-selection-actions" content="1">';
const responsivePaperCapability = '<meta name="annotation-whiteboard-responsive-paper" content="1">';
let editorRequest, editorCheckedAt = 0, editorDigest, editorHtml = whiteboardDocument;

async function releasedEditor(overlay = false) {
  if (!editorRequest && Date.now() - editorCheckedAt > 60000) {
    editorCheckedAt = Date.now();
    editorRequest = refreshEditor().catch(() => {}).finally(() => { editorRequest = undefined; });
  }
  // The annotation layer must be writable even while a remote update is pending.
  if (!overlay) await editorRequest;
  const capability = overlay ? overlayCapability : responsivePaperCapability;
  return editorHtml.includes(capability) ? editorHtml : whiteboardDocument;
}

async function refreshEditor() {
  const options = {credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(3500)};
  const response = await fetch(releaseBase + '/current.json', {...options, cache: 'no-cache'});
  if (!response.ok) return;
  const release = await response.json();
  const asset = release.whiteboard;
  if (release.schema !== 1 || asset?.protocol !== 1 || !/^[a-f0-9]{40}$/.test(asset.source) ||
      !/^[a-f0-9]{64}$/.test(asset.sha256) || !Number.isInteger(asset.size) ||
      asset.size <= 0 || asset.size > 4 * 1024 * 1024 || asset.sha256 === editorDigest) return;
  const url = releaseBase + '/web/' + asset.source + '/whiteboard.html';
  if (asset.url !== url) return;
  const assetResponse = await fetch(url, options);
  if (!assetResponse.ok) return;
  const bytes = await assetResponse.arrayBuffer();
  if (bytes.byteLength !== asset.size) return;
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    byte => byte.toString(16).padStart(2, '0')).join('');
  if (hash !== asset.sha256) return;
  const html = new TextDecoder('utf-8', {fatal: true}).decode(bytes);
  // Older releases cannot reopen a scene containing pasted images.
  if (!html.includes('<meta name="annotation-whiteboard-images" content="1">')) return;
  if (!html.includes('insertFormula') && whiteboardDocument.includes('insertFormula')) return;
  editorHtml = html;
  editorDigest = hash;
}

export function whiteboardCasEnabled() {
  try { return localStorage.getItem(casPreference) !== 'off'; } catch { return true; }
}

export function setWhiteboardCasEnabled(enabled) {
  try { localStorage.setItem(casPreference, enabled ? 'on' : 'off'); } catch { /* Keep storage failures local to this preference. */ }
}

function recognizeBoardSelection(snapshot, options, signal) {
  return typeof snapshot.expression === 'string' && snapshot.expression.length <= 64
    ? {status: 'ready', answer: snapshot.expression}
    : options.recognizeSelection(snapshot.png, signal);
}

function calculateBoardSelection(expression, question, session) {
  return calculateSelectedFormula({expression, config: question.calculate, cas: whiteboardCasEnabled(),
    memory: Object.fromEntries([...session.memory].map(([name, entry]) => [name, entry.value]))});
}

export function questionToolSession(key) {
  if (key && work.has(key)) return work.get(key);
  const session = {saved: new Map(), history: [], degrees: false, memory: new Map()};
  if (key) {
    work.set(key, session);
    if (work.size > 64) work.delete(work.keys().next().value);
  }
  return session;
}

export function holdWhiteboard() {
  const board = presentedBoard;
  if (!board?.connected()) return;
  void board.checkpoint();
  return (workspace, launcher, question, options, session, english) => {
    if (!workspace || !options) {
      board.dispose();
      return;
    }
    if (boards.get(workspace) === board && board.options.key === options.key) {
      configureWhiteboard(workspace, options);
      return;
    }
    // Retire the old dock and present its replacement in the same render.
    board.dispose();
    boards.get(workspace)?.dispose();
    openWhiteboard(workspace, launcher, question, options, session, english);
  };
}

export function configureWhiteboard(workspace, options) {
  const board = boards.get(workspace);
  if (!board) return;
  if (options?.key !== board.options.key) board.dispose();
  else { board.stopTutorSelection(); board.options = options; board.refresh(); }
}

export function checkpointWhiteboard(root) {
  const board = presentedBoard;
  return board?.connected() && root.contains(board.element) ? board.checkpoint() : undefined;
}

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function bridge(frame, {onSelection, onSelectionAction, onGeometry, onEscape, onReferenceWidth, referenceViewportWidth} = {}) {
  const channel = new MessageChannel();
  const pending = new Map();
  let sequence = 0;
  let resolveReady, rejectReady;
  const ready = new Promise((resolve, reject) => { resolveReady = resolve; rejectReady = reject; });
  void ready.catch(() => {});
  const timeout = setTimeout(() => rejectReady(Error('load')), 12000);
  frame.addEventListener('load', () => {
    // This frame is an opaque-origin sandbox containing only the bundled editor.
    frame.contentWindow.postMessage({type: 'annotation-whiteboard:v1', overlay: Boolean(onEscape), pageAnnotationShortcut: true, referenceViewportWidth}, '*', [channel.port2]);
  }, {once: true});
  channel.port1.onmessage = ({data}) => {
    if (data?.ready === 1) { clearTimeout(timeout); resolveReady(); }
    if (data?.selection) onSelection?.(data.selection);
    if (data?.selectionAction) onSelectionAction?.(data.selectionAction);
    if (data?.geometry) onGeometry?.(data.geometry);
    if (data?.referenceViewportWidth > 0) onReferenceWidth?.(data.referenceViewportWidth);
    if (data?.escape === true) onEscape?.();
    if (data?.annotatePage === true && document.activeElement === frame) {
      window.dispatchEvent(new Event('graspmemoedu:annotate-page', {cancelable: true}));
    }
    const task = pending.get(data?.id);
    if (!task) return;
    pending.delete(data.id);
    clearTimeout(task.timer);
    if (data.failed) task.reject(Error('editor'));
    else task.resolve(data.result);
  };
  return {
    async send(command, value) {
      await ready;
      return new Promise((resolve, reject) => {
        const id = ++sequence;
        const timer = setTimeout(() => { pending.delete(id); reject(Error('editor')); }, 8000);
        pending.set(id, {resolve, reject, timer});
        channel.port1.postMessage({id, command, value});
      });
    },
    ready,
    dispose() {
      clearTimeout(timeout);
      rejectReady(Error('closed'));
      channel.port1.close();
      for (const task of pending.values()) { clearTimeout(task.timer); task.reject(Error('closed')); }
      pending.clear();
    },
  };
}

function editorFrame(title) {
  const frame = node('iframe');
  frame.inert = true;
  frame.title = title;
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.referrerPolicy = 'no-referrer';
  return frame;
}

function mountEditor(frame, target, english, overlay = false) {
  void releasedEditor(overlay).then(html => {
    if (!target.isConnected) return;
    frame.srcdoc = english ? html.replace('lang="zh-CN"', 'lang="en"') : html;
    target.prepend(frame);
  });
}

export function pageAnnotationActive(anchor) {
  return pageAnnotation?.entrance?.anchor === anchor;
}

export function syncPageAnnotation() {
  const entrance = pageAnnotation?.entrance;
  if (!entrance) return;
  if (pageAnnotation.route !== location.hash || !entrance.anchor.getClientRects().length) pageAnnotation.hide(false);
  else pageAnnotation.position();
}

export function togglePageAnnotation({key, anchor, source = anchor, english, status, context}) {
  const route = location.hash;
  const sceneKey = JSON.stringify([route, key]);
  if (pageAnnotation?.sceneKey === sceneKey && pageAnnotationActive(anchor)) {
    pageAnnotation.hide();
    return;
  }
  if (pageAnnotation && (pageAnnotation.sceneKey !== sceneKey || pageAnnotation.english !== english)) pageAnnotation.dispose();
  pageAnnotation ??= createPageAnnotation(route, sceneKey, english);
  pageAnnotation.show({anchor, source, status, context});
}

function annotationReferenceWidth() {
  const current = presentedBoard?.referenceViewportWidth();
  if (current > 0) return current;
  const width = document.documentElement.clientWidth;
  // Match the default dock geometry when the whiteboard is closed.
  const share = document.querySelector('.toolSidebarDock:not([hidden])') ? Math.min(40, whiteboardLayout.width) : whiteboardLayout.width;
  const dock = matchMedia('(width < 1100px)').matches ? Math.min(510, width - 16) : width * share / 100;
  return Math.floor(dock) - 2;
}

const fullscreenToolSelector = 'button[data-question-tool="whiteboard"], button[data-question-tool="code-workbench"]';

function createPageAnnotation(route, sceneKey, english) {
  const local = (zh, en) => english ? en : zh;
  const layer = node('div', 'pageAnnotationLayer');
  const popover = typeof layer.showPopover === 'function';
  if (popover) layer.setAttribute('popover', 'manual');
  const frame = editorFrame(local('全界面批注画布', 'Page annotation canvas'));
  const signal = new AbortController();
  const saved = pageScenes.get(sceneKey);
  const referenceViewportWidth = saved?.referenceViewportWidth ?? annotationReferenceWidth();
  const port = bridge(frame, {onEscape: () => hide(), referenceViewportWidth,
    onSelection: selectionChanged, onSelectionAction: selectionAction});
  let ready = false, selected, pending, message = '';
  const archiveKey = key => JSON.stringify(['page-annotation', key]);

  function selectionChanged({id, count}) {
    pending?.abort();
    pending = undefined;
    selected = count ? id : undefined;
    message = '';
    refreshActions();
  }

  function refreshActions() {
    if (!ready) return;
    const context = state.entrance?.context?.();
    const options = context?.whiteboard;
    const actions = options ? {id: selected, message, busy: Boolean(pending),
      submit: Boolean(options.editable && options.submit && options.isCurrent()),
      calculate: Boolean(options.editable && options.recognizeSelection && options.isCurrent() &&
        permitsKey(context.question.calculate, 'evaluate'))} : null;
    void port.send('selectionActions', actions).catch(() => {});
  }

  async function selectionAction({action, id}) {
    const entrance = state.entrance;
    const context = entrance?.context?.();
    const options = context?.whiteboard;
    if (!ready || pending || id !== selected || !options?.editable || !options.isCurrent()) return;
    if (action === 'submit' ? !options.submit : action !== 'calculate' || !permitsKey(context.question.calculate, 'evaluate')) return;
    const attempt = new AbortController();
    pending = attempt;
    const active = () => pending === attempt && state.entrance === entrance && selected === id && options.isCurrent();
    message = action === 'submit' ? local('正在识别作答…', 'Reading your answer…') : local('正在识别并计算…', 'Reading and calculating…');
    refreshActions();
    try {
      const snapshot = await port.send('snapshotSelection');
      if (!active()) return;
      if (!snapshot?.png || snapshot.id !== id) throw Error(local('请重新圈选可见内容。', 'Select visible content again.'));
      if (action === 'submit') {
        const root = await whiteboardFolder({ask: true});
        if (!active()) return;
        if (!root) throw Error(local('请先选择并授权本机归档目录。', 'Choose and authorize a local archive folder first.'));
        const archive = saveWhiteboard(root, archiveKey(options.key), snapshot, context.session.memory);
        const [saved, outcome] = await Promise.allSettled([archive, options.submit(snapshot.png, archive, attempt.signal)]);
        if (saved.status === 'rejected') throw saved.reason;
        if (outcome.status === 'rejected') throw outcome.reason;
        const feedback = outcome.value;
        if (pending !== attempt || state.entrance !== entrance || selected !== id) return;
        if (!feedback) hide(false);
        else message = feedback;
      } else {
        const response = await recognizeBoardSelection(snapshot, options, attempt.signal);
        if (!active()) return;
        if (response.status !== 'ready') throw Error(response.feedback || local('未识别到清晰公式。', 'No clear formula was recognized.'));
        if (response.calculatorSupported === false) throw Error(local('已识别原式：', 'Formula recognized: ') + response.answer);
        const result = await calculateBoardSelection(response.answer, context.question, context.session);
        if (!active()) return;
        const conditions = result.nonZero?.map(divisor => '(' + divisor + ') ≠ 0').join(', ');
        const answer = result.label ? result.text.slice(result.label.length + 3) : result.text;
        message = response.answer.split(';', 1)[0].trim() + ' = ' + answer +
          (conditions ? ' · ' + local('条件：', 'Conditions: ') + conditions : '');
      }
    } catch (error) {
      if (active()) message = error.message || local('白板操作暂未完成，请重试。', 'The whiteboard action could not complete. Try again.');
    } finally {
      if (pending === attempt) { pending = undefined; refreshActions(); }
    }
  }
  const state = {route, sceneKey, english, entrance: undefined, position, show, hide, dispose};

  function position() {
    if (!state.entrance) return;
    const cutouts = new Set([state.entrance.anchor]);
    if (document.fullscreenElement) {
      for (const button of document.querySelectorAll(fullscreenToolSelector)) {
        if (!state.entrance.anchor.contains(button) && button.getClientRects().length)
          cutouts.add(button);
      }
    }
    // Preserve access to the launcher and to fullscreen tool selections while
    // keeping the rest of the page available for drawing.
    const holes = [...cutouts].map(element => {
      const {left, top, right, bottom} = element.getBoundingClientRect();
      return `${left}px ${top}px, ${left}px ${bottom}px, ${right}px ${bottom}px,
        ${right}px ${top}px, ${left}px ${top}px, 0 0`;
    });
    layer.style.clipPath = `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${holes.join(', ')})`;
    refreshActions();
  }

  const observer = new ResizeObserver(position);
  function show(entrance) {
    hide(false);
    state.entrance = entrance;
    entrance.status.textContent = '';
    entrance.anchor.setAttribute('data-page-annotation-active', '');
    entrance.source.setAttribute('aria-pressed', 'true');
    if (popover && !layer.matches(':popover-open')) layer.showPopover();
    layer.setAttribute('data-active', '');
    observer.observe(entrance.anchor);
    position();
    if (ready) focus();
  }

  function focus() {
    frame.focus({preventScroll: true});
    void port.send('focusCanvas').catch(() => {});
  }

  function hide(restoreFocus = true) {
    const entrance = state.entrance;
    if (!entrance) return;
    state.entrance = undefined;
    pending?.abort();
    pending = undefined;
    message = '';
    refreshActions();
    observer.disconnect();
    entrance.anchor.removeAttribute('data-page-annotation-active');
    entrance.source.setAttribute('aria-pressed', 'false');
    layer.removeAttribute('data-active');
    if (popover && layer.matches(':popover-open')) layer.hidePopover();
    if (restoreFocus) (entrance.anchor.querySelector('[data-toolbar-extension-trigger]') || entrance.source).focus({preventScroll: true});
  }

  function dispose() {
    hide(false);
    signal.abort();
    const finish = () => { port.dispose(); layer.remove(); };
    if (ready) {
      pageScenes.delete(sceneKey);
      pageScenes.set(sceneKey, {referenceViewportWidth, scene: port.send('scene').catch(() => null).finally(finish)});
      if (pageScenes.size > 64) pageScenes.delete(pageScenes.keys().next().value);
    } else finish();
    if (pageAnnotation === state) pageAnnotation = undefined;
  }

  addEventListener('keydown', event => {
    if (!state.entrance || event.key !== 'Escape' || event.isComposing) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    hide();
  }, {capture: true, signal: signal.signal});
  addEventListener('click', event => {
    if (state.entrance && document.fullscreenElement && event.target.closest?.(fullscreenToolSelector))
      hide(false);
  }, {capture: true, signal: signal.signal});
  addEventListener('scroll', position, {capture: true, signal: signal.signal});
  addEventListener('resize', position, {signal: signal.signal});
  addEventListener('hashchange', syncPageAnnotation, {signal: signal.signal});
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) hide(false);
    else position();
  }, {signal: signal.signal});
  document.body.append(layer);
  mountEditor(frame, layer, english, true);
  void Promise.all([port.ready, saved?.scene]).then(async ([, scene]) => {
    if (signal.signal.aborted) return;
    if (scene) await port.send('restore', scene);
    if (signal.signal.aborted) return;
    ready = true;
    frame.inert = false;
    refreshActions();
    if (state.entrance) focus();
  }).catch(() => {
    if (signal.signal.aborted) return;
    const entrance = state.entrance;
    dispose();
    if (entrance) entrance.status.textContent = local('全界面批注载入失败，请重试。', 'Page annotations could not load. Try again.');
  });
  return state;
}

export function prepareWhiteboard(workspace, launcher, question, options, session, english, priority = false) {
  if (!workspace?.isConnected || !launcher.isConnected || boards.has(workspace)) return;
  const previous = presentedBoard;
  if (previous && !previous.connected()) {
    const reopen = previous.options.key === options.key && previous.route === location.hash;
    previous.dispose();
    if (reopen) {
      openWhiteboard(workspace, launcher, question, options, session, english);
      return;
    }
  }
  if (preparedBoard?.connected() && !priority) return;
  preparedBoard?.dispose();
  preparedBoard = openWhiteboard(workspace, launcher, question, options, session, english, false);
}

export function openWhiteboard(workspace, launcher, question, options, session, english, initiallyOpen = true) {
  const previous = boards.get(workspace);
  if (previous) {
    if (!initiallyOpen) return previous;
    if (!previous.unopenedFailure()) return previous.toggle(launcher);
    previous.dispose();
  }
  const local = (zh, en) => english ? en : zh;
  const panel = node('section', 'whiteboardPanel');
  panel.hidden = true;
  const header = node('header');
  header.append(node('strong', '', local('白板', 'Whiteboard')));
  const frame = editorFrame(local('批注画布', 'Annotation canvas'));
  let geometry, tutorSelection, tutorRequest, referenceViewportWidth;
  const port = bridge(frame, {onSelection: selectionChanged, onGeometry: value => {
    geometry = value;
    tutorSelection?.repaint();
  }, onReferenceWidth: width => { referenceViewportWidth = width; }});
  const sidebar = createToolSidebar({panel, local, dockParent: workspace,
    preference: whiteboardLayout, onDismiss: () => show(false)});
  function fitDock() {
    const rail = workspace.querySelector('.questionToolRow');
    sidebar.setMobileClearance(rail && matchMedia('(width < 1100px)').matches
      ? Math.ceil(rail.getBoundingClientRect().bottom) : 0);
  }
  const workspaceObserver = new ResizeObserver(() => {
    if (workspace.getClientRects().length) { fitDock(); return; }
    if (workspace.isConnected) show(false);
    else {
      // Release the dock space while leaving the board available for the existing rerender handoff.
      workspaceObserver.disconnect();
      removeEventListener('resize', fitDock);
      stopTutorSelection();
      sidebar.show(false);
    }
  });
  header.append(sidebar.swap);
  const status = node('p', 'whiteboardStatus');
  status.setAttribute('role', 'status');
  const ioError = () => local('无法读写白板。请检查目录授权或重试。', 'Could not access the whiteboard. Check folder access or try again.');
  const loading = local('正在打开白板…', 'Opening whiteboard…');
  let ready = false, loadFailed = false, busy = false, closed = false, shown = false, used = false, hydrated = false;
  let selected, identified, selectionBusy = false, voiceSubstitute = false;
  let selectionOcr, selectionLatex, selectionResult;
  let writeQueue = Promise.resolve(), pendingWrites = 0;
  const state = {options, dispose, toggle, refresh, stopTutorSelection, element: panel, checkpoint,
    route: location.hash, connected: () => workspace.isConnected,
    referenceViewportWidth: () => frame.clientWidth && (referenceViewportWidth || frame.clientWidth),
    unopenedFailure: () => !shown && loadFailed};
  boards.set(workspace, state);

  function control(parent, zh, en, handler, className = 'secondaryButton') {
    const button = node('button', className, local(zh, en));
    button.type = 'button';
    button.addEventListener('click', () => { void handler(); });
    parent.append(button);
    return button;
  }
  const folder = control(header, '归档目录', 'Archive folder', async () => {
    if (busy || !ready) return;
    busy = true;
    refresh();
    try {
      await chooseWhiteboardFolder();
      if (closed) return;
      const snapshot = hydrated ? null : await port.send('snapshot');
      if (snapshot?.empty) await loadSaved();
      status.textContent = local('归档目录已授权。', 'Archive folder authorized.');
    } catch (error) {
      if (error.name !== 'AbortError') status.textContent = error.message === 'directory_unsupported'
        ? local('请使用桌面版 Chrome 选择本机目录。', 'Use desktop Chrome to choose a local folder.') : ioError();
    } finally {
      busy = false;
      if (!closed) refresh();
    }
  });
  const submit = control(header, '提交', 'Submit', primaryAction, 'primaryButton');
  submit.classList.add('whiteboardSubmit');
  const dismiss = control(header, '收起', 'Close', () => toggle());
  const annotate = control(header, '全界面批注', 'Annotate page', () =>
    togglePageAnnotation({key: state.options.key, anchor: annotate, english, status,
      context: () => ({whiteboard: state.options, question, session})}));
  annotate.setAttribute('aria-pressed', 'false');
  annotate.classList.add('whiteboardPageAnnotation');
  annotate.setAttribute('aria-keyshortcuts', 'Alt+W');
  annotate.title = 'Alt + W';
  const surface = node('div', 'whiteboardSurface'), overlay = node('div', 'tutorBoardOverlay');
  overlay.hidden = true;
  surface.append(overlay);
  mountEditor(frame, surface, english);

  const math = node('div', 'whiteboardMath');
  const expression = node('input');
  expression.type = 'text';
  expression.maxLength = 1024;
  expression.dataset.whiteboardExpression = 'true';
  expression.setAttribute('aria-label', local('白板表达式或语音草稿', 'Whiteboard expression or voice draft'));
  expression.placeholder = local('输入或录音输入表达式', 'Enter or dictate an expression');
  expression.value = session.whiteboardExpression || '';
  expression.addEventListener('input', () => { session.whiteboardExpression = expression.value; });
  expression.addEventListener('whiteboard-dictation', ({detail}) => {
    if (!busy && ready && state.options.editable && detail?.trim()) {
      void writeBoard(detail, '', 'dictation');
    }
  });
  math.append(expression);
  function writeBoard(text, latex, source) {
    if (!text.trim() || busy || !state.options.isCurrent()) return;
    ++pendingWrites;
    refresh();
    writeQueue = writeQueue.then(async () => {
      if (closed || busy || !state.options.isCurrent()) return;
      let format = 'text';
      try {
        const entry = await boardFormula(text, latex);
        if (closed || busy || !state.options.isCurrent()) return;
        if (entry) format = 'formula';
        await port.send(entry ? 'insertFormula' : 'insert', entry || text);
        status.textContent = '';
        whiteboardDiagnostic('write', 'ready', {source, format});
      } catch {
        status.textContent = local('无法写入白板，请核对公式格式后重试。', 'The board could not write this. Check the formula and try again.');
        whiteboardDiagnostic('write', 'error', {source, format});
      }
    }).finally(() => {
      --pendingWrites;
      if (!closed) refresh();
    });
    return writeQueue;
  }
  control(math, '写入白板', 'Add to board', () => writeBoard(expression.value,
    expression.value.trim() === session.whiteboardNotation?.text ? session.whiteboardNotation.latex : '', 'input'));
  const variable = node('input');
  variable.type = 'text';
  variable.maxLength = 48;
  variable.placeholder = 'A';
  variable.dataset.whiteboardVariable = '';
  variable.setAttribute('aria-label', local('变量名', 'Variable name'));
  const stores = permitsKey(question.calculate, 'memory_registers');
  const evaluates = permitsKey(question.calculate, 'evaluate');
  function operand(field = expression) {
    const start = field.selectionStart ?? 0;
    const end = field.selectionEnd ?? start;
    return {start, end, value: (start === end ? field.value : field.value.slice(start, end)).trim()};
  }
  const result = node('output');
  result.setAttribute('aria-live', 'polite');
  const showMemory = fallback => {
    result.textContent = [...session.memory].map(([key, entry]) => key + ' = ' + entry.text).join(' · ') || fallback || '';
  };
  async function calculateOperand(value, register, selectionArithmetic = false) {
    const memory = Object.fromEntries([...session.memory].map(([key, entry]) => [key, entry.value]));
    try {
      return await calculate({config: question.calculate, module: 'expression', operation: 'evaluate',
        input: {expression: value}, memory, selectionArithmetic});
    } catch (error) {
      if (!register) throw error;
      return {text: value, symbolic: await storedExpression(value, question.calculate, register, memory)};
    }
  }
  function remember(name, calculation) {
    const value = calculation.numeric ?? calculation.complex ?? calculation.array ?? calculation.symbolic;
    if (value == null) throw Error('register');
    session.memory.set(name, {value, text: calculation.text});
    showMemory();
  }
  async function evaluate(store = false) {
    const part = operand();
    const original = expression.value;
    if (!part.value) return;
    const name = normalizeVariableName(variable.value);
    if (store && !assignableVariable(name)) {
      result.textContent = local('请输入可用的变量名。', 'Enter a valid variable name.');
      return;
    }
    try {
      const calculated = await calculateOperand(part.value, store ? name : null);
      if (closed || busy || expression.value !== original) return;
      if (store) {
        remember(name, calculated);
        if (part.start !== part.end) {
          expression.setRangeText(name, part.start, part.end, 'end');
          expression.dispatchEvent(new Event('input'));
        }
      } else await writeBoard(part.value + ' = ' + calculated.text, '', 'input_calculation');
      showMemory(calculated.text);
    } catch { result.textContent = local('无法计算或储存这段表达式。', 'This expression could not be evaluated or stored.'); }
  }
  const evaluateButton = evaluates && control(math, '计算', 'Evaluate', () => selected === undefined ? evaluate() : evaluateSelection());
  const manualStore = stores && control(math, '储存／换元', 'Store / substitute', () => evaluate(true));
  const selectionTools = node('div', 'whiteboardSelection');
  selectionTools.hidden = true;
  const identify = control(selectionTools, '识别圈选公式', 'Recognize selected formula', recognizeSelected);
  const selectedFormula = node('input');
  let latexOnly;
  const notationRequired = () => local('已识别原式。请改成计算器支持的表达式后再计算或赋值。', 'Formula recognized. Edit it into calculator notation to evaluate or assign it.');
  selectedFormula.maxLength = 1024;
  selectedFormula.setAttribute('aria-label', local('圈选公式识别结果', 'Recognized formula'));
  selectedFormula.setAttribute('data-no-voice', '');
  selectionTools.append(selectedFormula);
  const selectionEquation = node('input', 'whiteboardEquation');
  selectionEquation.readOnly = true;
  selectionEquation.setAttribute('aria-label', local('计算结果等式', 'Calculated equation'));
  selectionTools.append(selectionEquation);
  const insertSelection = control(selectionTools, '写入白板', 'Add to board', () => {
    if (selectionResult && identified === selected) return writeBoard(selectionResult.text, selectionResult.latex, 'selection_calculation');
  });
  selectedFormula.addEventListener('input', () => {
    selectionLatex = undefined;
    selectionResult = undefined;
    selectionMessage.textContent = '';
    refreshSelection();
  });
  const storeSelection = control(selectionTools, '赋值', 'Assign', () => applySelection(false));
  const substitute = control(selectionTools, '赋值并换元', 'Assign and replace', () => applySelection(true));
  const selectionMessage = node('output');
  selectionMessage.setAttribute('aria-live', 'polite');
  selectionTools.append(selectionMessage);
  if (stores) {
    math.append(variable);
    showMemory();
  }
  if (stores || evaluates) math.append(selectionTools);
  math.append(result);
  panel.append(header, surface, math, status);
  show(initiallyOpen);

  function selectionChanged({id, count}) {
    if (!(stores || evaluates) || !state.options.recognizeSelection || closed) return;
    cancelSelectionOcr();
    selected = count ? id : undefined;
    identified = undefined;
    selectedFormula.value = '';
    selectionLatex = selectionResult = undefined;
    latexOnly = undefined;
    voiceSubstitute = false;
    selectionMessage.textContent = '';
    refresh();
  }

  function cancelSelectionOcr() {
    selectionOcr?.abort();
    selectionOcr = undefined;
  }

  function refreshSelection() {
    if (!(stores || evaluates)) return;
    const active = selected !== undefined && state.options.editable;
    const hasFormula = active && identified === selected;
    const disabled = busy || pendingWrites > 0 || selectionBusy || !!selectionOcr || !!tutorSelection || !!tutorRequest || !ready;
    selectionTools.hidden = !active;
    if (manualStore) manualStore.hidden = active;
    variable.toggleAttribute('data-whiteboard-voice-selection', active && stores);
    identify.disabled = disabled || !active;
    selectedFormula.hidden = !hasFormula;
    selectionEquation.hidden = insertSelection.hidden = !hasFormula || !selectionResult;
    selectionEquation.value = selectionResult?.text || '';
    insertSelection.disabled = disabled || !selectionResult;
    storeSelection.hidden = substitute.hidden = !stores || !hasFormula;
    selectedFormula.disabled = storeSelection.disabled = substitute.disabled = disabled || !hasFormula;
    if (evaluateButton) evaluateButton.disabled ||= selectionBusy || !!selectionOcr;
    submit.disabled ||= selectionBusy || pendingWrites > 0;
  }

  async function recognizeSelected(focus = true) {
    if (busy || selectionBusy || selectionOcr || selected === undefined || !state.options.isCurrent()) return;
    const id = selected;
    const attempt = new AbortController();
    selectionOcr = attempt;
    const current = () => selectionOcr === attempt && !closed && selected === id && state.options.isCurrent();
    selectionMessage.textContent = local('正在识别圈选公式…', 'Reading the selected formula…');
    refresh();
    let recognized = false;
    const started = performance.now();
    const diagnostic = (outcome, details = {}) => whiteboardDiagnostic('selection_recognition', outcome,
      {ms: Math.round(performance.now() - started), ...details});
    try {
      const snapshot = await port.send('snapshotSelection');
      if (!current()) return;
      if (!snapshot?.png || snapshot.id !== id) throw Error(local('请重新圈选一段可见公式。', 'Select a visible formula again.'));
      const response = await recognizeBoardSelection(snapshot, state.options, attempt.signal);
      if (!current()) return;
      if (response.status === 'insufficient') {
        diagnostic('insufficient');
        selectionMessage.textContent = response.feedback || local('未识别到清晰公式。', 'No clear formula was recognized.');
        return;
      }
      if (response.status !== 'ready' || typeof response.answer !== 'string' || !response.answer.trim()) {
        throw Error(response.feedback || local('未识别到清晰公式。', 'No clear formula was recognized.'));
      }
      selectedFormula.value = response.answer;
      selectionResult = undefined;
      selectionLatex = response.sourceLatex;
      if (selectionLatex || response.calculatorSupported === false) {
        session.whiteboardNotation = {text: response.answer.trim(), latex: selectionLatex || response.answer};
      }
      diagnostic('ready', {source: snapshot.expression ? 'board_text' : 'gateway', hasLatex: Boolean(selectionLatex),
        calculatorSupported: response.calculatorSupported !== false});
      latexOnly = response.calculatorSupported === false ? response.answer : undefined;
      identified = id;
      selectionMessage.textContent = latexOnly ? notationRequired() : voiceSubstitute ? local('核对公式后，按 Enter 确认赋值并换元。', 'Check the formula, then press Enter to assign and replace.') :
        local('核对公式后，输入或读出变量名。', 'Check the formula, then type or say the variable name.');
      recognized = true;
    } catch (error) {
      if (current()) {
        diagnostic('error');
        selectionMessage.textContent = error.message || ioError();
      }
    } finally {
      if (selectionOcr === attempt) {
        selectionOcr = undefined;
        if (!closed) refresh();
      }
    }
    if (recognized && focus && stores && shown && selected === id && !voiceFieldPending(variable)) {
      variable.focus();
      variable.select();
    }
  }

  async function evaluateSelection() {
    if (busy || selectionBusy || selectionOcr || selected === undefined || !state.options.isCurrent()) return;
    const id = selected;
    if (identified !== id) await recognizeSelected(false);
    if (closed || selected !== id || identified !== id || !state.options.isCurrent()) return;
    if (selectedFormula.value.trim() === latexOnly) {
      selectionMessage.textContent = notationRequired();
      return;
    }
    const part = operand(selectedFormula);
    selectionResult = undefined;
    selectionBusy = true;
    refresh();
    try {
      const value = await calculateBoardSelection(part.value, question, session);
      if (closed || selected !== id || !state.options.isCurrent()) return;
      const answer = value.label ? value.text.slice(value.label.length + 3) : value.text;
      const leftText = part.value.split(';', 1)[0].trim();
      const text = leftText + ' = ' + answer;
      const original = leftText === selectedFormula.value.trim() ? selectionLatex : '';
      const [left, right, ...divisors] = await Promise.all([
        formulaLatex(leftText, original, true), formulaLatex(answer, '', true),
        ...(value.nonZero || []).map(divisor => formulaLatex('(' + divisor + ') ≠ 0', '', true)),
      ]);
      if (closed || selected !== id || !state.options.isCurrent()) return;
      const conditions = value.nonZero?.map(divisor => '(' + divisor + ') ≠ 0').join(', ');
      const condition = divisors.filter(Boolean).join(',\\;');
      const parens = original?.includes('\\begin{pmatrix}') && !original.includes('\\begin{bmatrix}');
      const rightLatex = parens ? right.replaceAll('{bmatrix}', '{pmatrix}') : right;
      selectionResult = {text, latex: left && rightLatex ? left + ' = ' + rightLatex + (condition ? '\\quad ' + condition : '') : ''};
      selectionMessage.textContent = conditions ? local('条件：' + conditions, 'Conditions: ' + conditions) : '';
      whiteboardDiagnostic('selection_calculation', 'ready', {matrix: Array.isArray(value.array) || answer.startsWith('['),
        conditional: Boolean(conditions)});
      showMemory(value.text);
    } catch (error) {
      if (!closed && selected === id) {
        whiteboardDiagnostic('selection_calculation', 'error',
          {reason: typeof error.code === 'string' ? error.code : 'unexpected'});
        selectionMessage.textContent = error.code === 'expression_required' ?
        local('请选择等式或不等式中要计算的一段。', 'Select the part of the equation or inequality to evaluate.') :
        error.code === 'matrix_dimensions' ? local('向量或矩阵的维度不匹配。', 'The vector or matrix dimensions do not match.') :
        local('无法计算，请核对识别结果和题目的计算器设置。', 'Check the recognized formula and question calculator settings.');
      }
    } finally {
      selectionBusy = false;
      if (!closed) refresh();
    }
  }

  async function applySelection(replace) {
    if (busy || selectionBusy || selected === undefined || identified !== selected || !state.options.isCurrent()) return;
    const id = selected;
    const name = normalizeVariableName(variable.value);
    const original = selectedFormula.value;
    if (original.trim() === latexOnly) {
      selectionMessage.textContent = notationRequired();
      return;
    }
    const part = operand(selectedFormula);
    if (!assignableVariable(name) || !part.value || /[=<>≤≥≠]/u.test(part.value)) {
      selectionMessage.textContent = local('请输入变量名。识别结果含等号或不等号时，请选中其中一段表达式。',
        'Enter a variable name. For an equation or inequality, select the expression to store.');
      return;
    }
    selectionBusy = true;
    refresh();
    try {
      const calculation = await calculateOperand(part.value, name, true);
      if (closed || selected !== id || !state.options.isCurrent()) return;
      if ((calculation.numeric ?? calculation.complex ?? calculation.array ?? calculation.symbolic) == null) throw Error('register');
      if (replace) {
        const text = part.start === part.end ? name : original.slice(0, part.start) + name + original.slice(part.end);
        if (!await port.send('replaceSelection', {id, text})) {
          throw Error(local('选区已变化或公式过长，请重新圈选。', 'The selection changed or the formula is too long. Select it again.'));
        }
      }
      remember(name, calculation);
      if (replace) status.textContent = local('已换元，可在画布撤销。', 'Replaced on the board. Use canvas undo to revert.');
      else selectionMessage.textContent = local('已赋值。', 'Assigned.');
    } catch (error) {
      if (!closed && selected === id) selectionMessage.textContent = error.message === 'register' ?
        local('无法储存这段表达式。请核对识别结果。', 'Check the recognized expression before assigning.') :
        local('无法完成赋值或换元，请核对表达式和圈选范围。', 'Check the expression and selection before assigning or replacing.');
    } finally {
      selectionBusy = false;
      if (!closed) refresh();
    }
  }

  variable.addEventListener('whiteboard-dictation', ({detail}) => {
    if (selected === undefined) return;
    const spoken = detail.trim().replace(/[。.!！?？]+$/u, '');
    const command = spoken.match(/^(赋值给|设为|换元为|替换成)\s*([A-Za-z][A-Za-z0-9_]*|\p{Script=Greek})$/u) ||
      spoken.match(/^(用)\s*([A-Za-z][A-Za-z0-9_]*|\p{Script=Greek})\s*换元$/u);
    if (command) {
      voiceSubstitute = ['换元为', '替换成', '用'].includes(command[1]);
      variable.value = command[2];
    } else if (/^([A-Za-z][A-Za-z0-9_]*|\p{Script=Greek})$/u.test(spoken)) {
      variable.value = spoken;
    } else return;
    if (identified !== selected) void recognizeSelected();
    else selectionMessage.textContent = voiceSubstitute ? local('按 Enter 确认赋值并换元。', 'Press Enter to assign and replace.') :
      local('按 Enter 确认赋值。', 'Press Enter to assign.');
  });
  variable.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing || selected === undefined) return;
    event.preventDefault();
    if (identified === selected) void applySelection(voiceSubstitute);
    else void recognizeSelected();
  });

  function show(value) {
    const changed = shown !== value;
    shown = value;
    if (shown) {
      workspaceObserver.observe(workspace);
      addEventListener('resize', fitDock);
      used = true;
      presentedBoard = state;
      if (preparedBoard === state) preparedBoard = undefined;
      if (evaluates) {
        const mode = whiteboardCasEnabled() && permitsModule(question.calculate, 'symbolic') ? 'symbolic' : 'expression';
        void warmCalculator(mode).catch(() => {});
      }
    } else {
      workspaceObserver.disconnect();
      removeEventListener('resize', fitDock);
      stopTutorSelection();
      tutorRequest?.abort();
      if (presentedBoard === state) presentedBoard = undefined;
    }
    workspace.classList.toggle('whiteboardOpen', value);
    panel.hidden = !value;
    sidebar.show(value);
    if (shown) fitDock();
    const button = workspace.querySelector('[data-question-tool=whiteboard]') || launcher;
    button.setAttribute(button.hasAttribute('data-toolbar-extension-trigger') ? 'aria-pressed' : 'aria-expanded', String(value));
    if (changed) refreshVoiceInput();
  }

  function toggle(button) {
    if (closed || busy) return;
    if (shown && loadFailed) dispose();
    else show(!shown);
    if (!shown) (button || workspace.querySelector('[data-question-tool=whiteboard]') || launcher).focus();
  }

  function refresh() {
    const tutoring = Boolean(state.options.tutor);
    for (const control of math.querySelectorAll('button, input')) {
      control.disabled = busy || pendingWrites > 0 || !!tutorSelection || !ready || !state.options.editable;
    }
    submit.textContent = tutoring ? tutorSelection ? local('确定', 'Confirm') : local('解惑', 'Explain this') : local('提交', 'Submit');
    submit.classList.toggle('whiteboardTutor', tutoring);
    submit.toggleAttribute('aria-busy', Boolean(tutorRequest));
    const canSelectContent = tutoring && (!state.options.tutor.question || whiteboardTutorMode() === 'selection');
    submit.disabled = busy || Boolean(tutorRequest) || (!ready && !canSelectContent) ||
      (!tutoring && (!state.options.submit || !state.options.editable));
    folder.disabled = busy || !ready;
    dismiss.disabled = busy;
    if (ready && !busy) void port.send('lock', !state.options.editable || !!tutorSelection || !!tutorRequest).catch(() => {});
    refreshSelection();
    refreshVoiceInput();
  }

  function stopTutorSelection() {
    if (!tutorSelection) return;
    tutorSelection.dispose();
    tutorSelection = undefined;
    void port.send('reportGeometry', false).catch(() => {});
    status.textContent = '';
  }

  async function checkpoint() {
    if (busy || !ready || !shown) return;
    try { session.whiteboardScene = await port.send('scene'); } catch { /* The current grade can proceed if the editor closed. */ }
  }

  async function primaryAction() {
    if (!state.options.tutor) return submitBoard();
    if (busy || tutorRequest || !state.options.isCurrent()) return;
    const current = state.options;
    if (!tutorAvailable()) {
      status.textContent = local('请登录后使用零碎知识简藏解惑。', 'Sign in to use Knowledge Clipper.');
      return;
    }
    const root = () => workspace.firstElementChild;
    const mode = tutorSelection || !current.tutor.question || whiteboardTutorMode() === 'selection' ? 'selection' : 'direct';
    if (!ready && mode === 'direct') return;
    warmWhiteboardTutoring();
    const hint = count => {
      status.textContent = count ? local(`已选 ${count} 处，点击「确定」解惑。按 Esc 取消。`, `${count} selected. Confirm to ask or press Esc to cancel.`)
        : local('点击整块或拖动框选正文、题面、答案或白板。按 Esc 取消。', 'Click a block or drag over content or the board. Press Esc to cancel.');
    };
    if (mode === 'selection' && !tutorSelection) {
      cancelSelectionOcr();
      tutorSelection = selectTutorContent({scope: workspace, root, surface: frame, overlay, geometry: () => geometry,
        question: current.tutor.question, local, change: hint, cancel: () => { stopTutorSelection(); refresh(); submit.focus(); }});
      actionsForGeometry();
      refresh();
      return;
    }
    const selection = tutorSelection?.value();
    if (selection && !selection.board && !selection.blocks.some(block => block.text || block.assets.length)) {
      status.textContent = local('请先选择要解惑的内容。', 'Select something to ask about first.');
      return;
    }
    const controller = new AbortController();
    tutorRequest = controller;
    status.textContent = local('正在准备解惑内容…', 'Preparing your question…');
    refresh();
    try {
      await openWhiteboardTutoring({mode, root: root(), ...current.tutor, snapshot: () => port.send('snapshot'),
        selection, language: english ? 'en' : 'zh', signal: controller.signal});
      stopTutorSelection();
      status.textContent = '';
    } catch (error) {
      if (!controller.signal.aborted) status.textContent = error.message || ioError();
    } finally {
      tutorRequest = undefined;
      if (!closed) refresh();
    }
  }

  function actionsForGeometry() {
    void port.send('reportGeometry', true).catch(() => {
      if (tutorSelection) status.textContent = local('白板选区尚不可用，可先选择页面内容。', 'The board region is unavailable. You can still select page content.');
    });
  }

  async function loadSaved() {
    const [root] = await Promise.all([whiteboardFolder({readOnly: true}), session.whiteboardCapture]);
    if (closed) return;
    let imageMissing = false;
    if (session.whiteboardScene) {
      await port.send('restore', session.whiteboardScene);
      hydrated = true;
    }
    else if (root) {
      const saved = await restoreWhiteboard(root, state.options.key);
      if (saved && !closed) {
        await port.send('restore', saved.scene);
        hydrated = true;
        imageMissing = saved.imageMissing;
        if (Array.isArray(saved.registers)) {
          for (const item of saved.registers) {
            if (!Array.isArray(item)) continue;
            const [name, entry] = item;
            if (assignableVariable(name) && typeof entry?.text === 'string' && !session.memory.has(name)) session.memory.set(name, entry);
          }
          if (stores) result.textContent = [...session.memory].map(([name, entry]) => name + ' = ' + entry.text).join(' · ');
        }
      }
    }
    if (tutorSelection || tutorRequest) return;
    status.textContent = imageMissing ? local('已恢复笔迹，原归档的 PNG 文件已缺失。', 'Work restored. The original PNG is missing.')
      : root || !state.options.submit ? '' : local('选择本机归档目录后即可保存白板。', 'Choose a local archive folder to save whiteboards.');
  }

  async function submitBoard() {
    if (busy || !ready || !state.options.editable || !state.options.submit) return;
    if (selectionBusy || voiceFieldPending(expression) || voiceFieldPending(variable)) {
      status.textContent = local('请先结束录音并等待转写完成。', 'Stop recording and wait for the transcript before submitting.');
      return;
    }
    const current = state.options;
    cancelSelectionOcr();
    busy = true;
    refresh();
    try {
      if (!current.isCurrent()) return;
      const root = await whiteboardFolder({ask: true});
      if (!root) {
        status.textContent = local('请先选择并授权本机归档目录。', 'Choose and authorize a local archive folder first.');
        return;
      }
      if (closed || !state.options.submit || !current.isCurrent()) return;
      await port.send('lock', true);
      const snapshot = await port.send('snapshot');
      session.whiteboardScene = snapshot.scene;
      if (snapshot.empty) {
        status.textContent = local('白板上还没有作答。', 'There is no answer on the whiteboard yet.');
        return;
      }
      if (closed || !state.options.submit || !current.isCurrent()) return;
      status.textContent = local('正在保存白板并识别作答…', 'Saving the board and reading your work…');
      const archive = saveWhiteboard(root, current.key, snapshot, session.memory);
      const [saved, outcome] = await Promise.allSettled([archive, current.submit(snapshot.png, archive)]);
      if (saved.status === 'rejected') throw saved.reason;
      hydrated = true;
      if (closed || !state.options.submit || !current.isCurrent()) return;
      if (outcome.status === 'rejected') throw outcome.reason;
      status.textContent = outcome.value || '';
    } catch (error) { status.textContent = error.message || ioError(); }
    finally {
      busy = false;
      if (!closed) refresh();
    }
  }

  function dispose() {
    if (closed) return;
    cancelSelectionOcr();
    tutorRequest?.abort();
    closed = true;
    if (preparedBoard === state) preparedBoard = undefined;
    boards.delete(workspace);
    show(false);
    // Keep the frame attached until the unsent scene has been read.
    const finish = () => { port.dispose(); sidebar.remove(); };
    if (used && ready && !busy && frame.isConnected) {
      const capture = port.send('scene')
        .catch(async () => (await port.send('snapshot')).scene)
        .then(scene => { session.whiteboardScene = scene; })
        .catch(() => {}).finally(finish);
      session.whiteboardCapture = capture;
    } else finish();
  }

  status.textContent = loading;
  refresh();
  const restored = loadSaved().catch(() => { if (!tutorSelection && !tutorRequest) status.textContent = ioError(); });
  void Promise.all([port.ready, restored]).then(() => {
    if (closed) return;
    ready = true;
    frame.inert = false;
    refresh();
    if (!state.options.submit && shown && !tutorSelection && !tutorRequest &&
        document.activeElement === launcher) expression.focus({preventScroll: true});
  }).catch(() => {
    if (closed) return;
    loadFailed = true;
    if (!tutorSelection && !tutorRequest) {
      status.textContent = local('白板载入失败，收起后重试。', 'Could not load the whiteboard. Close and reopen it to retry.');
    }
  });
  return state;
}
