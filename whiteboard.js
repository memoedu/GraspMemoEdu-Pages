import {edgeTray, toolStrip, boardCommands, resultEditor, decimalPlaces, toolIcon, submitTools, resultRack, formatChooser,
  recognizeCapture, recognitionCard, recognitionRequest, chooseBoardLanguage, validLanguage, interfaceLabels, numericDisplay, prepareCalculationInk, pageInteractionClip,
  recognitionFeedback, diagnosticOutbox} from './whiteboard-runtime.js?v=37c0a959a3d9496c';
import {observeBoard, boardPreferences, boardOwner, currentBoardPreferences, canRecallWhiteboards,
  recognitionUploadIdentity, setRecognitionUpload, uploadRecognitionDiagnostic} from './whiteboard-account.js?v=37c0a959a3d9496c';
import {boardDraft, whiteboardHistory} from './whiteboard-drafts.js?v=37c0a959a3d9496c';
import {questionToolSession} from './tool-controls.js?v=37c0a959a3d9496c';
export {questionToolSession};
import {createToolSidebar} from './tool-sidebar.js?v=37c0a959a3d9496c';
import {calculate, calculateSelectedFormula, storedExpression, warmCalculator} from './calculator-engine.js?v=37c0a959a3d9496c';
import {assignableVariable, normalizeVariableName, permitsKey, permitsModule} from './calculator-policy.js?v=37c0a959a3d9496c';
import {chooseWhiteboardFolder, whiteboardFolder, saveWhiteboard, restoreWhiteboard} from './whiteboard-archive.js?v=37c0a959a3d9496c';
import {refreshVoiceInput, voiceFieldPending} from './voice-input.js?v=37c0a959a3d9496c';

import {whiteboardDocument} from './whiteboard-editor.js?v=37c0a959a3d9496c';
import {openWhiteboardTutoring, selectTutorContent, tutorAvailable, warmWhiteboardTutoring, whiteboardTutorMode} from './whiteboard-tutor.js?v=37c0a959a3d9496c';
import {boardFormula, formulaLatex, prepareBoardFormula, whiteboardDiagnostic} from './whiteboard-formula.js?v=37c0a959a3d9496c';

const recognitionOutbox = diagnosticOutbox({identity:recognitionUploadIdentity, upload:uploadRecognitionDiagnostic});
if (globalThis.window) {
  window.addEventListener('online', () => void recognitionOutbox.drain());
  window.addEventListener('focus', () => void recognitionOutbox.drain());
  setInterval(() => void recognitionOutbox.drain(), 30000);
}

const languageKey = 'graspmemoedu:whiteboard-language';
const boardLabels = interfaceLabels({'区域识别':'Region recognition','全屏识别':'Full-screen recognition','小数识别':'Decimal recognition',
  '白板语言':'Whiteboard language', '展开白板操作':'Board actions',
  '交换位置':'Swap sides', '识别结果':'Recognition results', '收起':'Close', '全界面批注':'Annotate page'});
let chosenLanguage;
try { chosenLanguage = localStorage.getItem(languageKey); } catch {}
let choosing;
const boardEnglish = initial => validLanguage(chosenLanguage) ? chosenLanguage === 'en' : initial;
const languageListeners = new Set();
export function whiteboardLanguage() {
  return validLanguage(chosenLanguage) ? chosenLanguage : '';
}
export function setWhiteboardLanguage(language) {
  if (!validLanguage(language)) return;
  try { localStorage.setItem(languageKey, language); } catch {}
  changeLanguage(language);
}
function changeLanguage(language) {
  if (!validLanguage(language)) return;
  chosenLanguage = language;
  const field = document.getElementById('whiteboardLanguage');
  if (field) field.value = language;
  for (const change of languageListeners) change(language);
}
addEventListener('storage', event => { if (event.key === languageKey) changeLanguage(event.newValue); });

const boards = new WeakMap();
const pageScenes = new Map();
const whiteboardLayout = {width: 40, height: 66};
let preparedBoard;
let presentedBoard;
let pageAnnotation;
const casPreference = 'graspmemoedu:whiteboard-cas';
const releaseBase = 'https://raw.githubusercontent.com/Rowan-memoedu/AnnotationCapture/release-channel';
const overlayCapability = '<meta name="annotation-whiteboard-selection-actions" content="2">';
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
  if (!html.includes('<meta name="annotation-whiteboard-edge-tools" content="1">')) return;
  if (!html.includes('<meta name="annotation-whiteboard-canvas-return" content="1">')) return;
  if (!html.includes('<meta name="annotation-whiteboard-images" content="1">')) return;
  if (!html.includes('<meta name="annotation-whiteboard-viewport" content="1">')) return;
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

async function recognizeBoardSelection(snapshot, options, signal, feedback) {
  if (typeof snapshot.expression === 'string' && snapshot.expression.length <= 64)
    return {status: 'ready', answer: snapshot.expression};
  const trace = feedback.begin({png:snapshot.png, scope:'region', format:'calculator', screen:false}, 'recognize');
  let response;
  try {
    response = await trace.read(snapshot.png, () => options.recognizeSelection(snapshot.png, signal));
    return response;
  } finally {
    trace.finish(response, signal.aborted ? 'aborted' : response?.status || 'error');
  }
}

function calculateBoardSelection(expression, question, session) {
  return calculateSelectedFormula({expression, config: question.calculate, cas: whiteboardCasEnabled(),
    memory: Object.fromEntries([...session.memory].map(([name, entry]) => [name, entry.value]))});
}


export function holdWhiteboard(workspace) {
  const board = presentedBoard;
  if (!board?.connected() || workspace && boards.get(workspace) !== board) return;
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

function boardStatus(parent, local, onDismiss = () => {}) {
  const notice = node('div', 'whiteboardNotice');
  const status = node('output', 'whiteboardStatus');
  status.setAttribute('role', 'status');
  const close = node('button', 'whiteboardNoticeClose', '×');
  close.type = 'button';
  close.setAttribute('aria-label', local('关闭提示','Dismiss notice'));
  let timer;
  function dismiss() {
    clearTimeout(timer);
    status.textContent = '';
    notice.hidden = true;
    onDismiss();
  }
  close.addEventListener('click', dismiss);
  const observer = new MutationObserver(() => {
    clearTimeout(timer);
    notice.hidden = !status.textContent;
    if (!notice.hidden) timer = setTimeout(dismiss, 3000);
  });
  observer.observe(status, {childList:true, characterData:true, subtree:true});
  notice.hidden = true;
  notice.append(status, close);
  parent.append(notice);
  return status;
}

function reportBoardNotice(status, local, text) {
  if (status?.classList.contains('whiteboardStatus') && status.isConnected) {
    status.textContent = text;
    return;
  }
  const output = boardStatus(document.body, local, () => output.parentElement.remove());
  output.parentElement.classList.add('whiteboardGlobalNotice');
  output.textContent = text;
}

export async function showQuestionWhiteboardHistory({anchor, source = anchor, english, status, context}) {
  const ctx = context();
  const options = ctx?.whiteboard, owner = boardOwner();
  if (!options?.questionKey || !canRecallWhiteboards()) return;
  const local = (zh,en) => boardLabels.local(zh,en,boardEnglish(english));
  const valid = () => owner === boardOwner() && canRecallWhiteboards() &&
    context()?.whiteboard?.key === options.key && options.isCurrent();
  try {
    const entries = await whiteboardHistory(options.questionKey, options.key);
    if (!valid()) return;
    const dialog = node('dialog','whiteboardHistory');
    dialog.append(node('h2','',local('白板历史记录','Whiteboard history')));
    for (const entry of entries) {
      const kind = entry.layer ? local('全界面批注','Page annotation') : local('分栏白板','Split whiteboard');
      const date = entry.updated ? new Date(entry.updated).toLocaleString(english?'en':'zh-CN') : local('旧版记录','Earlier record');
      const button = node('button','secondaryButton',`${kind} · ${date}`);
      button.type = 'button';
      button.addEventListener('click', async () => {
        dialog.close();
        if (!valid()) return;
        try {
          if (entry.layer) {
            const board = togglePageAnnotation({key:options.key, anchor, source, english, status, context, recall:true});
            await board.recall(entry, options.questionKey, valid);
          } else {
            const launcher = ctx.workspace.querySelector('[data-question-tool=whiteboard]');
            if (!launcher) return;
            pageAnnotation?.hide(false);
            const board = boards.get(ctx.workspace) || openWhiteboard(ctx.workspace,launcher,ctx.question,options,ctx.session,english,false);
            await board.recall(entry,options.questionKey,valid);
          }
        } catch { reportBoardNotice(status,local,local('无法调取白板记录，请重试。','Could not open the whiteboard record. Try again.')); }
      });
      dialog.append(button);
    }
    if (!entries.length) dialog.append(node('p','',local('暂无旧白板。','No earlier whiteboards.')));
    const close = node('button','secondaryButton',local('关闭','Close'));
    close.type = 'button'; close.addEventListener('click',()=>dialog.close());
    dialog.append(close);
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    document.body.append(dialog);
    dialog.showModal();
  } catch { reportBoardNotice(status,local,local('无法读取白板历史记录。','Could not read whiteboard history.')); }
}

function bridge(frame, {onTop, onPass, onRecognize, onClose, onSelection, onSelectionAction, onGeometry, onEscape, onReferenceWidth, referenceViewportWidth, draft} = {}) {
  const channel = new MessageChannel();
  const pending = new Map();
  let sequence = 0;
  let resolveReady, rejectReady, unsubscribe;
  const capabilities = new Set();
  const ready = new Promise((resolve, reject) => { resolveReady = resolve; rejectReady = reject; });
  void ready.catch(() => {});
  const timeout = setTimeout(() => rejectReady(Error('load')), 12000);
  frame.addEventListener('load', () => {
    // This frame is an opaque-origin sandbox containing only the bundled editor.
    frame.contentWindow.postMessage({type: 'annotation-whiteboard:v1', watch:true, edgeTools: "host", language: chosenLanguage, overlay: Boolean(onEscape), pageAnnotationShortcut: true, referenceViewportWidth}, '*', [channel.port2]);
  }, {once: true});
  channel.port1.onmessage = ({data}) => {
    if (data?.ready === 1) {
      clearTimeout(timeout);
      for (const name of data.capabilities || []) capabilities.add(name);
      resolveReady();
      if (capabilities.has('preferences')) unsubscribe = observeBoard(prefs => void client.send('preferences',prefs).catch(()=>{}));
    }
    if (data?.preferences) boardPreferences(data.preferences);
    draft?.receive(data);
    if (data?.selection) onSelection?.(data.selection);
    if (data?.selectionAction) onSelectionAction?.(data.selectionAction);
    if (data?.geometry) onGeometry?.(data.geometry);
    if (data?.referenceViewportWidth > 0) onReferenceWidth?.(data.referenceViewportWidth);
    if (data?.escape === true) (onEscape || onClose)?.();
    if (typeof data?.topEdge === 'boolean') onTop?.(data.topEdge, data.inCanvas === true);
    if (typeof data?.pass === 'boolean') onPass?.(data.pass);
    if (data?.recognize && document.activeElement === frame) onRecognize?.();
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
  const client = {
    supports:name => capabilities.has(name),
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
      unsubscribe?.();
      draft?.dispose();
      clearTimeout(timeout);
      rejectReady(Error('closed'));
      channel.port1.close();
      for (const task of pending.values()) { clearTimeout(task.timer); task.reject(Error('closed')); }
      pending.clear();
    },
  };
  return client;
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

// The interaction, icons and copy/pin controls come from the same release as
// the editor. Only access checks, grading and calculator policy belong here.
// The site's toolbar observer watches hidden/disabled. Only publish transitions.
function setToolState(element, key, value) {
  if (element[key] !== Boolean(value)) element[key] = Boolean(value);
}

function floatingBoardTools({container, frame, header, context, english, status, port,
  dismiss, submit, extra, onCapture, isBusy, setEnglish, archiveKey = key => key, archived, voicePending}) {
  english = boardEnglish(english);
  const local = (zh, en) => boardLabels.local(zh, en, english);
  const commands = node('div', 'whiteboardCommands');
  container.append(commands);
  commands.append(header);
  const tray = edgeTray(commands, 'top', local('展开白板操作', 'Board actions'));
  const strip = toolStrip(commands);
  const pins = resultRack(container, english);
  let pending, formulaPreparation;
  function warmFormula() {
    if (!formulaPreparation) formulaPreparation = prepareBoardFormula().catch(() => { formulaPreparation = undefined; });
  }
  const report = text => { status.textContent = text; };
  const control = (parent, zh, en, click, icon) => {
    const b = node('button', '', local(zh, en));
    b.type = 'button';
    parent.append(b);
    if (icon) toolIcon(b, icon);
    b.addEventListener('click', () => { void click(); });
    return b;
  };
  function shelf(trigger, open) {
    const pane = node('div');
    commands.append(pane);
    strip.extend(trigger, pane, open);
    return pane;
  }
  const read = control(header, '识别', 'Recognize', () => actions.start('recognize'), 'ocr');
  const feedback = recognitionFeedback({header, container, local, identity:recognitionUploadIdentity,
    upload:uploadRecognitionDiagnostic, enqueue:record => recognitionOutbox.enqueue(record), report,
    source:'GraspMemoEdu', version:new URL(import.meta.url).searchParams.get('v') || 'development', reveal:() => tray.near(true)});
  const format = node('div', 'inkDetail inkShelf');
  format.hidden = true;
  commands.append(format);
  const more = control(header, '更多', 'More', () => {}, 'setting');
  const options = shelf(more, true);
  const common = {local, preferences: currentBoardPreferences, save: boardPreferences, report};
  const typeset = async latex => (await boardFormula(latex, latex)).formula.svg;
  const canCas = ctx => canCalculate(ctx) && whiteboardCasEnabled() && permitsModule(ctx?.question?.calculate, 'symbolic');
  const canCalculate = ctx => permitsKey(ctx?.question?.calculate, 'evaluate');
  const compute = (ctx, expression, cas, places) => calculateSelectedFormula({
    expression, config: ctx.question.calculate, cas: cas && whiteboardCasEnabled() && permitsModule(ctx.question.calculate, 'symbolic'),
    exact: true, decimalPlaces: places, latex: true,
    memory: Object.fromEntries([...ctx.session.memory].map(([key, entry]) => [key, entry.value]))});
  const current = ctx => !!ctx?.whiteboard?.editable && ctx.whiteboard.isCurrent() && context()?.whiteboard === ctx.whiteboard;
  const editing = node('div', 'inkShelf');
  editing.hidden = true;
  commands.append(editing);
  let editingContext, editingFields;
  const review = resultEditor(editing, {...common, typeset, back,
    calculate: async (source, places) => {
      const ctx = editingContext;
      if (!current(ctx) || !canCalculate(ctx)) throw Error(local('本题未开放计算。','Calculation is unavailable.'));
      const value = await compute(ctx, source, true, places);
      if (!current(ctx) || value.nonZero?.length) throw Error(local('请检查原式。','Check the expression.'));
      const latex = value.label && value.latex ? `${value.label} = ${value.latex}` : value.latex;
      return {text:value.text, latex:numericDisplay(value.text) ? undefined : latex};
    },
    fill: async (op, text) => {
      if (!current(op.ctx) || (op.revision !== undefined && op.revision !== await port.send('revision'))) {
        report(local('笔迹或页面已变化，请重新识别。','The ink or page changed. Recognize again.'));
        return false;
      }
      return fill(op, undefined, text);
    },
    pin: card => pin({...card, ctx:editingContext, fields:editingFields}),
    insert: text => insert(editingContext, [{text,latex:/\\[a-zA-Z]+/.test(text) ? text : undefined}])});
  const actions = boardCommands(strip, {...common, submit, recognize:read, more:options, run:{
    capture,
    expression: () => edit({ctx:context(), fields:answerFields(context()), text:''}),
    language: () => pick(true), settings: settings,
    export: async () => {
      if (isBusy()) return;
      const scene = await port.send('scene');
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([JSON.stringify(scene)], {type:'application/json'}));
      link.download = 'whiteboard.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    },
  }});
  if (extra) options.append(...extra);
  let knownFields = [], knownContext;
  function closeReview() {
    review.close();
    editing.hidden = true;
    editingContext = editingFields = undefined;
  }
  function edit(card, canFill = false) {
    if (pending || isBusy() || !current(card.ctx)) return;
    strip.hide();
    format.hidden = true;
    editing.hidden = false;
    editingContext = card.ctx;
    editingFields = card.fields;
    review.open(card.text, card, {canFill, canCalculate:canCalculate(card.ctx)});
    tray.near(true);
    review.editor.focus({preventScroll:true});
  }
  const switchLocale = value => {
    english = value === 'en';
    setEnglish(english);
    container.lang = value;
    boardLabels.apply(container, english);
    pins.setEnglish(english);
    if (frame.isConnected) void port.send('language', value).catch(() => {});
    format.hidden = true;
    strip.hide();
  };
  languageListeners.add(switchLocale);
  async function pick(force = false) {
    if (validLanguage(chosenLanguage) && !force) return;
    if (choosing) return;
    choosing = true;
    try {
      const value = await chooseBoardLanguage(container, chosenLanguage);
      if (!value) return;
      setWhiteboardLanguage(value);
    } finally { choosing = false; }
  }
  const close = control(header, '收起', 'Close', dismiss);
  toolIcon(close, 'close');
  for (const event of ['pointerover','focusin','pointerdown']) {
    submit.addEventListener(event, refresh, {capture:true});
  }
  function refresh() {
    void feedback.refresh().catch(()=>{});
    const ctx = context();
    const available = current(ctx);
    // Start loading the existing SVG renderer while the visible board is being used.
    if (available && ctx.whiteboard.recognizeSelection && container.getClientRects().length) warmFormula();
    setToolState(read, 'hidden', !ctx?.whiteboard?.recognizeSelection);
    setToolState(read, 'disabled', !available || !!pending || isBusy());
    if (!ctx?.whiteboard?.tutor) setToolState(submit, 'disabled', !available || !ctx?.whiteboard?.canFill || !!pending || isBusy());
    setToolState(close, 'disabled', isBusy());
    const fields = answerFields(ctx);
    const changed = knownContext !== ctx?.whiteboard || fields.length !== knownFields.length ||
      fields.some((field, i) => field !== knownFields[i]);
    if (changed) {
      if (knownContext !== ctx?.whiteboard) closeReview();
      if (ctx?.whiteboard && knownContext !== ctx.whiteboard) pins.clear();
      knownContext = ctx?.whiteboard || knownContext;
      knownFields = fields;
    }
    actions.fields(fields.length, changed);
    actions.update({canSubmit:!!ctx?.whiteboard?.canFill, canCalculate:canCalculate(ctx), canCas:canCas(ctx)});
    if ((!actions.sending.pane.hidden || !actions.reading.pane.hidden) && (isBusy() || pending || !available)) strip.hide();
    for (const button of options.querySelectorAll('[data-ink-action="expression"],[data-ink-action="settings"]'))
      setToolState(button, 'disabled', !available || !!pending || isBusy());
    setToolState(more, 'hidden', false);
  }
  function reset() {
    pending?.abort();
    pending = undefined;
    closeReview();
    format.hidden = true;
    strip.hide();
    tray.hide();
  }
  function back() {
    reset();
    // An aborted attempt no longer owns the toolbar in its finally block.
    refresh();
    frame.focus({preventScroll: true});
  }
  function settings() {
    if (pending || read.disabled || read.hidden) return;
    closeReview();
    strip.hide();
    const ctx = context();
    const select = formatChooser(format, {preferences:currentBoardPreferences(), english, save:boardPreferences,
      canCalculate:canCalculate(ctx), canCas:permitsModule(ctx.question.calculate, 'symbolic'), cancel:back, report});
    const autoUpload = node('input');
    autoUpload.type = 'checkbox';
    autoUpload.checked = recognitionUploadIdentity().auto;
    autoUpload.disabled = !recognitionUploadIdentity().owner;
    const uploadLabel = node('label');
    uploadLabel.append(autoUpload, local('自动上传识别日志（加密）', 'Automatically upload recognition logs (encrypted)'));
    uploadLabel.title = local('仅上传本次实际识别的图片、结果和操作状态。仅对本浏览器及当前身份生效。',
      'Only actual recognition images, results and operation status are uploaded for this browser and identity.');
    autoUpload.addEventListener('change', () => {
      autoUpload.checked = setRecognitionUpload(autoUpload.checked);
      void recognitionOutbox.drain();
    });
    format.lastElementChild.before(uploadLabel);
    if (permitsModule(ctx.question.calculate, 'symbolic')) {
      const cas = node('input');
      cas.type = 'checkbox';
      cas.checked = whiteboardCasEnabled();
      cas.addEventListener('change', () => { setWhiteboardCasEnabled(cas.checked); refresh(); });
      const label = node('label');
      label.append(cas,local('符号化简','Symbolic simplification'));
      format.lastElementChild.before(label);
    }
    format.hidden = false;
    tray.near(true);
    select.focus({preventScroll: true});
  }
  function escape() {
    if (strip.hide()) return;
    if (!format.hidden || !editing.hidden || pending) back();
    else dismiss();
  }
  commands.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !e.defaultPrevented && !e.isComposing) {
      e.preventDefault();
      escape();
    }
  });
  async function capture(request) {
    if (pending || isBusy()) return;
    const ctx = context();
    const options = ctx?.whiteboard;
    if (!current(ctx) || !options.recognizeSelection || (request.intent === 'submit' && !options.canFill)) return;
    if (voicePending?.()) return report(local('请先结束录音并等待转写完成。', 'Stop recording and wait for the transcript before submitting.'));
    const fields = answerFields(ctx);
    const attempt = new AbortController();
    const active = () => pending === attempt && current(ctx) && !attempt.signal.aborted;
    closeReview();
    format.hidden = true;
    strip.hide();
    tray.hide();
    onCapture?.();
    pending = attempt;
    refresh();
    try {
      await port.send('lock', true);
      const snapshot = await port.send('snapshot', {transparent:true});
      // Retry a failed warmup while the learner chooses the region.
      warmFormula();
      const valid = async () => active() && snapshot.revision === await port.send('revision') && active();
      await recognizeCapture({...request, english, container, frame, signal:attempt.signal, snapshot, valid, feedback,
        preferences:currentBoardPreferences(), save:boardPreferences, target:actions.target,
        canCalculate:canCalculate(ctx), canCas:canCas(ctx), report, pin, close:dismiss,
        read: async ({png, format:type, decimalPlaces:places, screen}, trace) => {
          const allowed = () => !type.startsWith('calculator') || canCalculate(ctx) && (type !== 'calculatorCas' || canCas(ctx));
          if (!allowed()) throw Error(local('本题未开放计算。','Calculation is unavailable.'));
          const {outputFormat, multipleFormulas} = recognitionRequest(type);
          const calculationPng = await prepareCalculationInk(png, type, screen);
          if (!active() || !allowed()) throw Error(local('题目已变化，请重新识别。','The question changed. Recognize again.'));
          const execute = () => options.recognizeSelection(calculationPng, attempt.signal, outputFormat, multipleFormulas);
          const response = await (trace ? trace.read(calculationPng, execute) : execute());
          if (!active() || !allowed()) throw Error(local('题目已变化，请重新识别。','The question changed. Recognize again.'));
          if (response.status !== 'ready') throw Error(response.feedback || local('请重新框选。', 'Select the ink again.'));
          const card = await recognitionCard(response, type, (...args) => compute(ctx, ...args), places);
          return {...card, ctx, fields, revision:snapshot.revision};
        },
        fill: async card => {
          if (!canFill(card)) {
            report(local('请核对答题框和识别结果数量。','Check the answer fields and result count.'));
            return false;
          }
          const root = await whiteboardFolder({ask:true});
          if (!root) throw Error(local('请先选择并授权本机归档目录。','Choose and authorize a local archive folder first.'));
          if (!await valid()) return false;
          await saveWhiteboard(root, archiveKey(options.key), snapshot, ctx.session.memory);
          if (!await valid()) return false;
          archived?.(snapshot);
          return fill(card, undefined, card.text, attempt);
        }});
    } catch (error) { if (active()) report(error.message); }
    finally {
      if (pending === attempt) {
        pending = undefined;
        refresh();
        if (current(ctx)) frame.focus({preventScroll:true});
      }
      if (!pending && frame.isConnected) void port.send('lock', !context()?.whiteboard?.editable).catch(() => {});
    }
  }
  const fieldIndex = () => actions.target.selectedIndex - 1;
  function canFill({fields,displayParts,review}) {
    return !review && fields.length > 0 && (fieldIndex() >= 0 || fields.length === 1 || fields.length === displayParts.length);
  }
  function fill(op, index, text = op.text, attempt) {
    const {ctx, fields, displayParts} = op;
    const now = answerFields(ctx);
    if (!current(ctx) || isBusy() || pending !== attempt || !fields.length ||
        fields.length !== now.length || fields.some((field, i) => field !== now[i])) {
      report(local('答题框已变更，请重新识别。', 'The fields changed. Try again.'));
      return false;
    }
    const target = fieldIndex();
    const matched = fields.length === displayParts.length;
    const value = index === undefined ? text : displayParts[index].text;
    if (fields.length === 1 && fields[0].matches('.choiceList')) {
      const choices = [...fields[0].querySelectorAll('input[type=radio]')];
      const selected = choices.filter(input => input.closest('label')?.querySelector('.choiceLetter')?.textContent.trim() === value.trim().toUpperCase());
      if (selected.length !== 1 || !/^[a-z]$/i.test(value.trim()) || selected[0].matches(':disabled')) {
        report(local('请确认一个有效的选项字母。','Check the option letter.'));
        return false;
      }
      const radio = selected[0];
      if (!radio.checked) {
        if (choices.some(item => item.checked) && !confirm(local('替换已选答案？','Replace the selected option?'))) return false;
        if (!current(ctx) || !radio.isConnected) return false;
        radio.checked = true;
        radio.dispatchEvent(new Event('input', {bubbles:true}));
        radio.dispatchEvent(new Event('change', {bubbles:true}));
      }
      const hidden = radio.closest('.questionInteraction')?.querySelector('textarea.structuredAnswer');
      const ok = radio.isConnected && radio.checked && hidden && JSON.parse(hidden.value || '{}').selected === radio.value;
      report(ok ? local('已填入，请核对后提交。','Filled. Review before submitting.') :
        local('请核对页面中的答案。','Please check the answers on the page.'));
      return !!ok;
    }
    let pairs;
    if (target >= 0 || fields.length === 1) pairs = [[fields[Math.max(0,target)], value]];
    else if (matched && index !== undefined) pairs = [[fields[index], value]];
    else if (matched && text === op.text) pairs = fields.map((field,i) => [field, displayParts[i].text]);
    else {
      report(local('请在识别预览中指定答题框。','Choose a field in the recognition preview.'));
      return false;
    }
    if (pairs.some(([field,entry]) => !entry.trim() || (field.maxLength >= 0 && entry.length > field.maxLength) ||
        (field.tagName === 'INPUT' && /[\r\n]/.test(entry)))) {
      report(local('结果不适合此答题框，请编辑后再填入。','Edit the result to fit the selected field.'));
      return false;
    }
    if (pairs.some(([field, entry]) => field.value && field.value !== entry) &&
        !confirm(local('替换答题框中的已有内容？', 'Replace the existing answer?'))) return false;
    for (const [field, entry] of pairs) {
      if (!current(ctx) || !field.isConnected || field.disabled || field.readOnly) break;
      field.value = entry;
      field.dispatchEvent(new Event('input', {bubbles:true}));
      field.dispatchEvent(new Event('change', {bubbles:true}));
    }
    const ok = pairs.every(([field, entry]) => field.isConnected && field.value === entry);
    report(ok ? local('已填入，请核对后提交。','Filled. Review before submitting.') :
      local('请核对页面中的答案。', 'Please check the answers on the page.'));
    return ok;
  }
  async function insert(ctx, parts) {
    if (!current(ctx) || isBusy()) return;
    try {
      for (const part of parts) {
        const formula = part.latex && await boardFormula(part.text, part.latex).catch(() => null);
        if (!current(ctx) || isBusy()) return;
        await port.send(formula ? 'insertFormula' : 'insert', formula || part.text);
      }
    } catch { report(local('无法写回。', 'Could not insert.')); }
  }
  function pin(card) {
    const available = !card.review && card.fields.length > 0;
    pins.pin({...card, typeset, edit: () => edit(card, available),
      fill:available ? () => fill(card) : undefined, fillPart:available ? index => fill(card,index) : undefined,
      insert: () => insert(card.ctx, card.displayParts)});
  }
  function answerFields(ctx) {
    if (!ctx?.whiteboard?.canFill || !ctx.workspace) return [];
    // Structured answers have a hidden JSON control. Only write to the
    // mounted fields so the question component performs its normal updates.
    const fields = ctx.workspace.querySelectorAll([
      'textarea#answerInput', 'input#answerInput', 'textarea#trainingAnswer', 'input#trainingAnswer',
      'textarea#reviewAnswerInput', 'textarea#atomicAnswer', 'textarea.passageBlankText[data-blank-id]',
      'textarea.answerInput[data-blank-id]', 'input[type=text][data-blank-id]', '[data-blank-id] input[type=text]',
      'textarea#answerInputWritten','textarea#trainingAnswerWritten','textarea#reviewAnswerInputWritten','textarea#atomicAnswerWritten',
    ].join(','));
    const inputs = [...fields].filter(field => field.getClientRects().length && !field.matches(':disabled,[readonly],[hidden]') &&
      !field.closest('[inert],[hidden]') && !field.questionControl && ['text','textarea'].includes(field.type));
    if (inputs.length) return inputs;
    const choices = [...ctx.workspace.querySelectorAll('.questionInteraction[data-question-type=choice] .choiceList[role=radiogroup]')]
      .filter(group => group.getClientRects().length && !group.closest('[hidden],[inert]') && group.querySelector('input[type=radio]:enabled'));
    return choices.length === 1 ? choices : [];
  }
  return {near: tray.near, reset, refresh, escape, choose: () => actions.start('recognize'), submit: () => actions.start('submit'),
    tray, strip, close, controls: options, header, busy: () => !!pending, pick, feedback,
    dispose: () => { reset(); feedback.dispose(); languageListeners.delete(switchLocale); }};
}

export function pageAnnotationActive(anchor) {
  return pageAnnotation?.entrance?.anchor === anchor;
}

export function syncPageAnnotation(next) {
  const entrance = pageAnnotation?.entrance;
  if (!entrance) return;
  const key = entrance.context?.()?.whiteboard?.key;
  const question = entrance.context?.()?.whiteboard?.questionKey;
  if ((question || pageAnnotation.sceneKey.startsWith('["question-attempt",')) && next?.context()?.whiteboard?.questionKey &&
      (next.key !== pageAnnotation.sceneKey || !entrance.anchor.getClientRects().length || pageAnnotation.route !== location.hash)) {
    pageAnnotation.dispose();
    togglePageAnnotation(next);
  } else if (pageAnnotation.route !== location.hash || !entrance.anchor.getClientRects().length ||
      (question && key !== pageAnnotation.sceneKey)) pageAnnotation.hide(false);
  else pageAnnotation.position();
}

export function togglePageAnnotation({key, anchor, source = anchor, english, status, context, recall = false}) {
  const route = location.hash;
  const sceneKey = context?.()?.whiteboard?.questionKey ? key : JSON.stringify([boardOwner(), route, key]);
  if (!recall && pageAnnotation?.sceneKey === sceneKey && pageAnnotationActive(anchor)) {
    pageAnnotation.hide();
    return;
  }
  if (pageAnnotation && (pageAnnotation.sceneKey !== sceneKey || pageAnnotation.route !== route || pageAnnotation.english !== boardEnglish(english))) pageAnnotation.dispose();
  pageAnnotation ??= createPageAnnotation(route, sceneKey, english);
  pageAnnotation.show({anchor, source, status, context});
  return pageAnnotation;
}

function annotationReferenceWidth() {
  const current = presentedBoard?.referenceViewportWidth();
  if (current > 0) return current;
  // A stable scrollbar gutter is included in clientWidth but excluded from
  // the containing block used by the fixed dock.
  const width = document.documentElement.offsetWidth || document.documentElement.clientWidth;
  // Match the default dock geometry when the whiteboard is closed.
  const share = document.querySelector('.toolSidebarDock:not([hidden])') ? Math.min(40, whiteboardLayout.width) : whiteboardLayout.width;
  const dock = matchMedia('(width < 1100px)').matches ? Math.min(510, width - 16) : width * share / 100;
  return Math.floor(dock) - 2;
}

const fullscreenToolSelector = 'button[data-question-tool="whiteboard"], button[data-question-tool="code-workbench"]';

function createPageAnnotation(route, sceneKey, english) {
  english = boardEnglish(english);
  const local = (zh, en) => boardLabels.local(zh, en, english);
  const layer = node('div', 'pageAnnotationLayer');
  const popover = typeof layer.showPopover === 'function';
  if (popover) layer.setAttribute('popover', 'manual');
  const frame = editorFrame(local('全界面批注画布', 'Page annotation canvas'));
  const signal = new AbortController();
  const saved = pageScenes.get(sceneKey);
  const referenceViewportWidth = saved?.referenceViewportWidth ?? annotationReferenceWidth();
  const draft = boardDraft(sceneKey, true, layer, reason => {
    if(state.entrance) status.textContent = reason === 'missing'
      ? local('有笔迹无法定位，已保留原稿。','Some strokes could not be matched. The original is saved.')
      : local('页面笔迹无法保存或恢复，请保留当前页面。','Cannot save or recover annotations. Keep this page open.');
  });
  const port = bridge(frame, {onPass: value => pass(value), onEscape: () => floating.escape(), referenceViewportWidth,draft,
    onTop: (...args) => floating.near(...args), onRecognize: () => floating.choose(),
    onSelection: selectionChanged, onSelectionAction: selectionAction});
  let ready = false, selected, pending, message = '';
  const header = node('header');
  const submit = node('button', 'primary whiteboardSubmit', local('提交', 'Submit'));
  submit.type = 'button';
  const split = node('button', '', local('分栏','Split view'));
  const pointer = node('button', '', local('指针','Pointer'));
  split.type = pointer.type = 'button';
  toolIcon(split, 'browser');
  toolIcon(pointer, 'position');
  let permanent = false;
  function pass(temporary) {
    const passing = !!state.entrance && (permanent || temporary);
    layer.toggleAttribute('data-passing', passing);
    pointer.setAttribute('aria-pressed',String(passing));
  }
  pointer.addEventListener('click', () => { permanent = !permanent; pass(false); });
  split.addEventListener('click', () => {
    const ctx = state.entrance?.context?.();
    const launcher = ctx?.workspace?.querySelector('[data-question-tool=whiteboard]');
    if (!launcher || !ctx.whiteboard?.isCurrent() || pending || floating.busy()) return;
    hide(false);
    if (!ctx.workspace.classList.contains('whiteboardOpen'))
      openWhiteboard(ctx.workspace, launcher, ctx.question, ctx.whiteboard, ctx.session, english);
  });
  header.append(split, pointer, submit);
  toolIcon(submit, submitTools.submit[0]);
  const status = boardStatus(layer,local,()=>{message='';});
  const history = node('button', '', local('历史记录','History'));
  history.type = 'button';
  history.addEventListener('click',()=>{
    const entrance=state.entrance;
    if (entrance) void showQuestionWhiteboardHistory({...entrance,english});
  });
  const floating = floatingBoardTools({container:layer, frame, header, english, status, port, submit,
    context: () => state.entrance?.context?.(), dismiss: () => hide(),
    onCapture: () => { message = ''; }, extra:[history],
    archiveKey: key => JSON.stringify(['page-annotation', key]),
    isBusy: () => !ready || !!pending, setEnglish: value => { english = value; }});
  submit.addEventListener('click', () => { void floating.submit(); });

  function selectionChanged({id, count}) {
    pending?.abort();
    pending = undefined;
    selected = count ? id : undefined;
    message = '';
    status.textContent = '';
    refreshActions();
  }

  function refreshActions() {
    if (!ready) return;
    const context = state.entrance?.context?.();
    const options = context?.whiteboard;
    const current = Boolean(options?.editable && options.isCurrent?.());
    setToolState(split, 'hidden', !context?.workspace?.querySelector('[data-question-tool=whiteboard]'));
    setToolState(split, 'disabled', !current || !!pending);
    floating.refresh();
    setToolState(submit, 'hidden', !options?.canFill);
    setToolState(history,'hidden', !options?.questionKey || !canRecallWhiteboards());
    if (message && status.textContent !== message) status.textContent = message;
    const actions = options ? {id: selected, message, busy: Boolean(pending),
      copy: current && port.supports('place'),
      calculate: Boolean(current && options.recognizeSelection &&
        permitsKey(context.question.calculate, 'evaluate'))} : null;
    void port.send('selectionActions', actions).catch(() => {});
  }

  async function selectionAction({action, id}) {
    const entrance = state.entrance;
    const context = entrance?.context?.();
    const options = context?.whiteboard;
    if (!ready || pending || floating.busy() || id !== selected || !options?.editable || !options.isCurrent?.()) return;
    if (action === 'copy') {
      const snapshot = await port.send('snapshotSelection');
      if (!snapshot || snapshot.id !== selected || state.entrance !== entrance || !options.isCurrent()) return;
      const target = context.workspace;
      const launcher = target?.querySelector('[data-question-tool=whiteboard]');
      if (!launcher) return;
      const board = boards.get(target) || openWhiteboard(target, launcher, context.question,options,context.session,english,false);
      try {
        await board.place(snapshot.scene,()=>state.entrance === entrance && selected === id && options.isCurrent());
        hide(false);
      } catch {message = local('请重新圈选。','Select the ink again.');refreshActions();}
      return;
    }
    if (action !== 'calculate' || !permitsKey(context.question.calculate, 'evaluate')) return;
    const attempt = new AbortController();
    pending = attempt;
    const active = () => pending === attempt && state.entrance === entrance && selected === id && options.isCurrent();
    message = local('正在识别并计算…', 'Reading and calculating…');
    refreshActions();
    try {
      const snapshot = await port.send('snapshotSelection');
      if (!active()) return;
      if (!snapshot?.png || snapshot.empty || snapshot.id !== id) throw Error(local('请重新圈选可见内容。', 'Select visible content again.'));
      const response = await recognizeBoardSelection(snapshot, options, attempt.signal, floating.feedback);
      if (!active()) return;
      if (response.status !== 'ready') throw Error(response.feedback || local('未识别到清晰公式。', 'No clear formula was recognized.'));
      if (response.calculatorSupported === false) throw Error(local('已识别原式：', 'Formula recognized: ') + response.answer);
      const result = await calculateBoardSelection(response.answer, context.question, context.session);
      if (!active()) return;
      const conditions = result.nonZero?.map(divisor => '(' + divisor + ') ≠ 0').join(', ');
      const answer = result.label ? result.text.slice(result.label.length + 3) : result.text;
      message = response.answer.split(';', 1)[0].trim() + ' = ' + answer +
        (conditions ? ' · ' + local('条件：', 'Conditions: ') + conditions : '');
    } catch (error) {
      if (active()) message = error.message || local('白板操作暂未完成，请重试。', 'The whiteboard action could not complete. Try again.');
    } finally {
      if (pending === attempt) { pending = undefined; refreshActions(); }
    }
  }
  const state = {route, sceneKey, get english() { return english; }, entrance: undefined, position, show, hide, dispose,
    async recall(entry, questionKey, valid) {
      await restored;
      if (!ready || !state.entrance || !valid()) throw Error('changed');
      frame.inert=true;
      try { await draft.recall(entry,questionKey); } finally {frame.inert=false;}
    },
    async place(scene, valid) {
      await restored;
      if (!ready || !state.entrance || !valid()) throw Error('changed');
      await port.send('place',scene);
    }};

  function position() {
    if (!state.entrance) return;
    draft.position();
    const cutouts = new Set(state.entrance.anchor.closest('.inkEdgeTray') ? [] : [state.entrance.anchor]);
    if (document.fullscreenElement) {
      for (const button of document.querySelectorAll(fullscreenToolSelector)) {
        if (!state.entrance.anchor.contains(button) && button.getClientRects().length)
          cutouts.add(button);
      }
    }
    const direct = Boolean(state.entrance.context?.()?.whiteboard?.questionKey);
    if (direct) for (const panel of document.querySelectorAll('.historyPanel,.reviewHistory')) cutouts.add(panel);
    layer.toggleAttribute('data-direct-clicks',direct);
    const clip = pageInteractionClip(layer,layer.getBoundingClientRect(),[...cutouts],direct) || 'none';
    layer.style.clipPath = direct ? 'none' : clip;
    frame.style.clipPath = direct ? clip : 'none';
    refreshActions();
  }

  const observer = new ResizeObserver(position);
  function show(entrance) {
    hide(false);
    state.entrance = entrance;
    status.textContent = '';
    entrance.status.textContent = '';
    entrance.anchor.setAttribute('data-page-annotation-active', '');
    entrance.source.setAttribute('aria-pressed', 'true');
    if (popover && !layer.matches(':popover-open')) layer.showPopover();
    layer.setAttribute('data-active', '');
    observer.observe(entrance.anchor);
    position();
    if (validLanguage(chosenLanguage)) {
      if (ready) focus();
    } else {
      void floating.pick().then(() => {
        if (ready && state.entrance === entrance) focus();
      });
    }
  }

  function focus() {
    if (layer.querySelector('dialog[open]')) return;
    frame.focus({preventScroll: true});
    void port.send('focusCanvas').catch(() => {});
  }

  function hide(restoreFocus = true) {
    const entrance = state.entrance;
    if (!entrance) return;
    state.entrance = undefined;
    permanent = false;
    pass(false);
    floating.reset();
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
    floating.dispose();
    const finish = () => { port.dispose(); layer.remove(); };
    if (ready) {
      pageScenes.delete(sceneKey);
      pageScenes.set(sceneKey, {referenceViewportWidth, scene: port.send('scene').then(async scene => {
        await draft.flush().catch(()=>{});
        return scene;
      }).catch(() => null).finally(finish)});
      if (pageScenes.size > 64) pageScenes.delete(pageScenes.keys().next().value);
    } else finish();
    if (pageAnnotation === state) pageAnnotation = undefined;
  }

  addEventListener('pointermove', event => {
    if (layer.hasAttribute('data-passing') && !event.buttons) floating.near(event.clientY <= 32);
  }, {signal:signal.signal, passive:true});
  addEventListener('keyup', event => { if (event.code === 'Space' && state.entrance) pass(false); }, {signal:signal.signal});
  addEventListener('keydown', event => {
    // Saving a preference disables its button and may move focus to body.
    // Let the modal handle Escape even when the key target is outside it.
    if (choosing || !state.entrance || event.key !== 'Escape' || event.isComposing || layer.querySelector('.inkCapture[open]') ||
        (!layer.hasAttribute('data-passing') && event.target.closest?.('.inkEdgeTray'))) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (layer.hasAttribute('data-passing')) { permanent = false; pass(false); }
    else floating.escape();
  }, {capture: true, signal: signal.signal});
  addEventListener('click', event => {
    if (state.entrance && document.fullscreenElement && event.target.closest?.(fullscreenToolSelector))
      hide(false);
  }, {capture: true, signal: signal.signal});
  addEventListener('scroll', position, {capture: true, signal: signal.signal});
  addEventListener('resize', position, {signal: signal.signal});
  addEventListener('hashchange', () => syncPageAnnotation(), {signal: signal.signal});
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) hide(false);
    else position();
  }, {signal: signal.signal});
  document.body.append(layer);
  mountEditor(frame, layer, english, true);
  const restored = Promise.all([port.ready, saved?.scene]).then(async ([, scene]) => {
    const fresh = await draft.restore(port);
    if (signal.signal.aborted) return;
    if (scene && !fresh) await port.send('restore', scene);
    if (signal.signal.aborted) return;
    ready = true;
    frame.inert = false;
    refreshActions();
    if (state.entrance) focus();
  }).catch(() => {
    if (signal.signal.aborted) return;
    const entrance = state.entrance;
    dispose();
    if (entrance) reportBoardNotice(entrance.status,local,local('全界面批注载入失败，请重试。', 'Page annotations could not load. Try again.'));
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
  english = boardEnglish(english);
  const local = (zh, en) => boardLabels.local(zh, en, english);
  const panel = node('section', 'whiteboardPanel');
  panel.hidden = true;
  const header = node('header');

  const frame = editorFrame(local('批注画布', 'Annotation canvas'));
  let geometry, tutorSelection, tutorRequest, referenceViewportWidth;
  const draft = boardDraft(options.key, false, frame, () => {status.textContent = ioError();});
  const port = bridge(frame, {onSelection: selectionChanged, draft, onTop: (...args) => floating.near(...args),
    onRecognize: () => floating.choose(), onClose: () => floating.escape(), onGeometry: value => {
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
  const status = boardStatus(panel,local);
  const ioError = () => local('无法读写白板。请检查目录授权或重试。', 'Could not access the whiteboard. Check folder access or try again.');
  const loading = local('正在打开白板…', 'Opening whiteboard…');
  let ready = false, loadFailed = false, busy = false, closed = false, shown = false, used = false, hydrated = false;
  let selected, identified, selectionBusy = false, voiceSubstitute = false;
  let selectionOcr, selectionLatex, selectionResult;
  let writeQueue = Promise.resolve(), pendingWrites = 0;
  const state = {options, dispose, toggle, refresh, stopTutorSelection, element: panel, checkpoint,
    async recall(entry, questionKey, valid) {
      await restored;
      if (!valid() || closed || !ready || busy) throw Error('changed');
      show(true);
      frame.inert=true;
      try { await draft.recall(entry,questionKey); } finally {frame.inert=false;}
    },
    async place(scene,valid) {
      await restored;
      if (!valid() || closed || !ready || !port.supports('place')) throw Error('changed');
      show(true);
      await port.send('place',scene);
      status.textContent = local('单击放置选区，Esc 取消。','Click to place the copy, Esc to cancel.');
    },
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

  const annotate = control(header, '全界面批注', 'Annotate page', () =>
    togglePageAnnotation({key: state.options.key, anchor: annotate, english, status,
      context: () => ({workspace, whiteboard: state.options, question, session})}));
  annotate.setAttribute('aria-pressed', 'false');
  annotate.classList.add('whiteboardPageAnnotation');
  annotate.setAttribute('aria-keyshortcuts', 'Alt+W');
  header.prepend(annotate);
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
  const insertExpression = control(math, '写入白板', 'Add to board', () => writeBoard(expression.value,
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
  const copyPage = control(selectionTools,'复制到页面','Copy to page',async () => {
    const snapshot = await port.send('snapshotSelection');
    if (!snapshot || snapshot.id !== selected || closed || !state.options.isCurrent?.()) return;
    const context = () => ({workspace,session,question,whiteboard:state.options,english});
    const anchor = workspace.querySelector('[data-question-tool=whiteboard]') || launcher;
    show(false);
    togglePageAnnotation({key:state.options.key,anchor,english,status,context});
    try {await pageAnnotation.place(snapshot.scene,()=>!closed && state.options.isCurrent() && selected===snapshot.id);}
    catch {status.textContent = local('请重新圈选。','Select the ink again.');}
  });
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
  math.append(selectionTools);
  math.append(result);
  panel.append(surface);
  toolIcon(annotate,'screen');
  toolIcon(folder,'file');
  toolIcon(sidebar.swap,'size');
  for (const [button,icon] of [[insertExpression,'paste'],[evaluateButton,'formula'],[manualStore,'save'],[identify,'ocr'],
    [copyPage,'copy'],[insertSelection,'paste'],[storeSelection,'save'],[substitute,'regex']]) {
    if (button) toolIcon(button,icon);
  }
  const history = node('button','',local('历史记录','History'));
  history.type='button';
  history.addEventListener('click',()=>void showQuestionWhiteboardHistory({anchor:launcher,english,status,
    context:()=>({workspace,whiteboard:state.options,question,session})}));
  const floating = floatingBoardTools({container:panel, frame, header, english, status, port, submit,
    context: () => ({workspace, whiteboard: state.options, question, session}),
    dismiss: () => toggle(), extra:[sidebar.swap, folder, history, math],
    isBusy: () => !ready || busy || selectionBusy || !!tutorRequest || !!tutorSelection,
    setEnglish: value => { english = value; },
    voicePending: () => voiceFieldPending(expression) || voiceFieldPending(variable),
    archived: snapshot => { session.whiteboardScene = snapshot.scene; hydrated = true; }});
  const dismiss = floating.close;
  show(initiallyOpen);

  function selectionChanged({id, count}) {
    if (closed) return;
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
    const active = selected !== undefined && state.options.editable && Boolean(state.options.isCurrent?.());
    const canRecognize = Boolean((stores || evaluates) && state.options.recognizeSelection);
    const hasFormula = active && identified === selected;
    const disabled = busy || pendingWrites > 0 || selectionBusy || !!selectionOcr || !!tutorSelection || !!tutorRequest || !ready;
    selectionTools.hidden = !active;
    if (manualStore) manualStore.hidden = active;
    variable.toggleAttribute('data-whiteboard-voice-selection', active && stores);
    identify.hidden = !canRecognize;
    identify.disabled = disabled || !active || !canRecognize;
    copyPage.hidden = !port.supports('place');
    copyPage.disabled = disabled || !active;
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
    if (focus) floating.tray.hide();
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
      const response = await recognizeBoardSelection(snapshot, state.options, attempt.signal, floating.feedback);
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
      floating.reset();
      stopTutorSelection();
      tutorRequest?.abort();
      if (presentedBoard === state) presentedBoard = undefined;
    }
    workspace.classList.toggle('whiteboardOpen', value);
    panel.hidden = !value;
    sidebar.show(value);
    if (shown) {
      fitDock();
      if (changed) void floating.pick();
    }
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
    setToolState(history,'hidden',!state.options.questionKey || !canRecallWhiteboards());
    const tutoring = Boolean(state.options.tutor);
    for (const control of math.querySelectorAll('button, input')) {
      control.disabled = busy || pendingWrites > 0 || !!tutorSelection || !ready || !state.options.editable;
    }
    const primaryLabel = tutoring ? tutorSelection ? local('确定', 'Confirm') : local('解惑', 'Explain this') : local('提交', 'Submit');
    if (submit.getAttribute('aria-label') !== primaryLabel) {
      submit.textContent = primaryLabel;
      toolIcon(submit,tutoring ? 'help' : submitTools.submit[0]);
    }
    submit.classList.add('primary');
    submit.classList.toggle('whiteboardTutor', tutoring);
    floating.refresh();
    submit.toggleAttribute('aria-busy', Boolean(tutorRequest));
    const canSelectContent = tutoring && (!state.options.tutor.question || whiteboardTutorMode() === 'selection');
    submit.disabled = busy || Boolean(tutorRequest) || (!ready && !canSelectContent) ||
      (!tutoring && (floating.busy() || !state.options.canFill || !state.options.editable));
    folder.disabled = busy || !ready;
    dismiss.disabled = busy;
    if (ready && !busy && !floating.busy()) void port.send('lock', !state.options.editable || !!tutorSelection || !!tutorRequest).catch(() => {});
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
    if (!state.options.tutor) return floating.submit();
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
    await session.whiteboardCapture;
    const recovered = await draft.restore(port);
    if (recovered) hydrated = true;
    const [root] = await Promise.all([whiteboardFolder({readOnly: true}), session.whiteboardCapture]);
    if (closed) return;
    let imageMissing = false;
    if (!recovered && session.whiteboardScene) {
      await port.send('restore', session.whiteboardScene);
      hydrated = true;
    }
    else if (root) {
      const saved = await restoreWhiteboard(root, state.options.key);
      if (saved && !closed) {
        // A newer local draft takes precedence over the last exported scene.
        // The register list is independent and remains in the archive.
        if (!recovered) await port.send('restore', saved.scene);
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
    status.textContent = imageMissing ? local('已恢复笔迹，原归档的 PNG 文件已缺失。', 'Work restored. The original PNG is missing.') : '';
  }

  function dispose() {
    if (closed) return;
    cancelSelectionOcr();
    floating.dispose();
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
        .then(async scene => { session.whiteboardScene = scene; await draft.flush(); })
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
    if (shown && !tutorSelection && !tutorRequest && document.activeElement === launcher)
      frame.focus({preventScroll: true});
  }).catch(() => {
    if (closed) return;
    loadFailed = true;
    if (!tutorSelection && !tutorRequest) {
      status.textContent = local('白板载入失败，收起后重试。', 'Could not load the whiteboard. Close and reopen it to retry.');
    }
  });
  return state;
}
