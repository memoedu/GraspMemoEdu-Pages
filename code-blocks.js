import {configureOutputPractice, mountOutputPractice, outputLanguages} from './output-practice.js?v=3950eeabce86d051';
import {mountLatexExample, configureTikzPreview} from './latex-practice.js?v=3950eeabce86d051';
export {configureTikzPreview};
import {t} from './i18n.js?v=3950eeabce86d051';
import {mountMermaid} from './vendor/mermaid/index.js?v=3950eeabce86d051';
import {codeLanguage, shellExample} from './shell-examples.js?v=3950eeabce86d051';
import {codeMarkup} from './code-syntax.js?v=3950eeabce86d051';
import {codeDate, codeEditor} from './code-workspace.js?v=3950eeabce86d051';
import {fenced, rememberSourceRun} from './code-assistant.js?v=3950eeabce86d051';
import {copyIntoCodeWorkbench} from './code-workbench.js?v=3950eeabce86d051';
import {verifiedCodeRuns} from './code-run-verifications.js?v=3950eeabce86d051';

const browserLanguages = new Map([
  ['javascript', 'javascript'], ['js', 'javascript'], ['mjs', 'javascript'],
  ['typescript', 'typescript'], ['ts', 'typescript'], ['python', 'python'], ['py', 'python'],
  ['java', 'java'],
  ['html', 'html'], ['css', 'css'],
  ['c', 'c'], ['cpp', 'cpp'], ['c++', 'cpp'], ['cc', 'cpp'], ['cxx', 'cpp'],
]);

export function codeRunCandidate(language, authored, importedKind) {
  const detected = shellExample(language, authored, {withPositions: true});
  const example = importedKind && detected && importedKind !== detected.kind ? {kind: 'ambiguous'} : detected;
  const runtime = example?.shell ? (example.shell === 'bash' ? 'bash' : null) : browserLanguages.get(language);
  return {example, runtime, source: example ? example.source : authored};
}

export async function codeRunKey(runtime, source) {
  const bytes = new TextEncoder().encode(JSON.stringify([runtime, source]));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(hash)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

function hasRunInput(runtime, source) {
  return runtime && source?.trim() && source.length <= 48_000;
}

export async function planCodeRun(runtime, source) {
  if (!hasRunInput(runtime, source)) return null;
  const module = ['java', 'c', 'cpp'].includes(runtime)
    ? await import('./code-completion.js?v=3950eeabce86d051') : undefined;
  const completion = module?.codeCompletion(runtime);
  const type = completion?.classify(source) || 'as-written';
  const complete = (input, selected) => input.length <= 48_000 && selected !== 'as-written'
    ? completion.complete(input, selected) : input;
  const program = complete(source, type);
  if (program.length > 48_000) return null;
  return {type, program, complete, editorSource: runtime === 'java' ? module.javaEditorSource : undefined,
    classify: input => input.length <= 48_000 ? completion?.classify(input) : null};
}

export async function prepareCodeRun(runtime, source) {
  if (!hasRunInput(runtime, source)) return null;
  const receipt = verifiedCodeRuns[await codeRunKey(runtime, source)];
  if (!receipt) return null;
  const plan = await planCodeRun(runtime, source);
  if (!plan || plan.type !== receipt.type || await codeRunKey(runtime, plan.program) !== receipt.program) return null;
  return plan;
}

function element(tag, className, label) {
  const node = document.createElement(tag);
  node.className = className;
  if (label) node.textContent = label;
  return node;
}

function action(parent, label, handler) {
  const button = element('button', 'sourceCodeAction', t(label));
  button.type = 'button';
  button.addEventListener('click', handler);
  parent.append(button);
  return button;
}

function copyAction(parent, current, status, language) {
  action(parent, 'code.copy', async () => {
    const {source, node} = current();
    try {
      await navigator.clipboard.writeText(fenced(source, language));
      status.textContent = t('code.copied');
    } catch {
      if (node instanceof HTMLTextAreaElement || typeof node.select === 'function') {
        node.focus();
        node.select();
        status.textContent = t('code.copyManually');
        return;
      }
      const selected = document.createRange();
      selected.selectNodeContents(node);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(selected);
      status.textContent = t('code.copyManually');
    }
  });
}

function prepareDiagram(pre, code) {
  const diagram = element('div', 'local-mermaid');
  diagram.append(element('div', 'mermaid-output'));
  pre.before(diagram);
  diagram.append(pre);
  code.classList.add('mermaid-source');
  return diagram;
}

function runExample(block, example, execute) {
  if (example?.kind !== 'transcript') return execute();
  if (block.querySelector(':scope > .sourceCodeCommandPreview')) return;
  const dialog = element('dialog', 'sourceCodeDialog sourceCodeCommandPreview');
  const title = element('h2', '', t('code.commandPreview'));
  dialog.setAttribute('aria-label', title.textContent);
  const snippet = element('pre', '');
  snippet.textContent = example.source;
  snippet.tabIndex = 0;
  const controls = element('div', 'sourceCodeActions');
  const cancel = action(controls, 'code.close', () => dialog.close());
  action(controls, 'code.runCommand', () => {
    dialog.close();
    dialog.remove();
    void execute();
  });
  dialog.addEventListener('close', () => dialog.remove(), {once: true});
  dialog.append(title, element('p', '', t('code.commandPreviewHint')), snippet, controls);
  block.append(dialog);
  dialog.showModal();
  cancel.focus();
}

let javaExecutor;
let personalCode;
const codeBlocks = new WeakMap();

async function highlightCode(code, language, source, example) {
  const markup = await codeMarkup(source, language, example);
  if (markup != null && code.textContent === source && !code.querySelector('[data-control], .passageBlank')) code.innerHTML = markup;
}

export function configureJavaExamples(execute) {
  javaExecutor = execute;
  configureOutputPractice(execute);
}

export function configurePersonalCode(options) {
  personalCode = options;
}

export function bindTopicCode(root, topicId, page, part) {
  const occurrences = new Map();
  for (const block of root.querySelectorAll('.sourceCodeBlock')) {
    const code = codeBlocks.get(block);
    if (!code || code.bound) continue;
    const anchor = block.closest('[id^="node-"]');
    const nodeId = anchor && root.contains(anchor) ? anchor.id : '';
    // Imported nodes carry a durable author ID. For legacy HTML, fingerprint
    // the original code so insertions elsewhere in the page don't shift it.
    const identity = JSON.stringify([nodeId, code.language, nodeId ? '' : code.source]);
    const occurrence = (occurrences.get(identity) || 0) + 1;
    occurrences.set(identity, occurrence);
    code.bound = true;
    code.enable(() => crypto.subtle.digest('SHA-256',
      new TextEncoder().encode(JSON.stringify([page, part, identity, occurrence]))).then(hash =>
      [...new Uint8Array(hash)].map(byte => byte.toString(16).padStart(2, '0')).join('')), topicId);
  }
}

function personalControls({block, header, pre, source, language, status, start, getCurrent, sourceChanged, analysisLayout}, blockKey, topicId) {
  const owner = personalCode?.identity();
  const isCurrent = () => block.isConnected && owner === personalCode?.identity();
  const controls = element('div', 'sourceCodeEditingActions');
  controls.dataset.contentActions = '';
  const versions = element('select', 'sourceCodeVersions');
  versions.setAttribute('aria-label', t('code.versions'));
  const original = new Option(t('code.original'), '');
  versions.append(original);
  versions.hidden = true;
  let editor, selected, before, busy, canEdit = false;
  const items = new Map();
  const privateView = element('pre', 'sourceCodePrivate');
  privateView.dataset.contentActions = '';
  privateView.hidden = true;
  privateView.tabIndex = 0;
  pre.after(privateView);
  function update() {
    controls.hidden = !canEdit && !editor;
    pre.classList.toggle('sourceCodeOriginalHidden', Boolean(editor || selected));
    privateView.hidden = Boolean(editor || !selected);
    privateView.textContent = selected?.source || '';
    edit.hidden = !canEdit || Boolean(editor);
    history.hidden = !canEdit;
    versions.hidden = !canEdit || !items.size;
    more.hidden = !canEdit || !before;
    save.hidden = done.hidden = !editor;
    save.disabled = Boolean(busy) || Boolean(editor && editor.value.length > 48000);
    done.disabled = Boolean(busy);
    versions.disabled = Boolean(editor || busy);
    history.disabled = Boolean(busy);
    more.disabled = Boolean(busy);
    block.querySelector('.sourceCodeTerminal')?.toggleAttribute('hidden', Boolean(editor || selected));
    sourceChanged(getCurrent().source);
  }
  function feedback(error, fallback) {
    status.textContent = error?.code === 'invalid_code_source' ? error.message : t(fallback);
  }
  const edit = action(controls, 'code.edit', () => {
    editor = codeEditor(getCurrent().source, {language, rows: 8, maxLength: 48000, analysisLayout});
    editor.element.classList.add('sourceCodeEditor');
    editor.element.dataset.contentActions = '';
    privateView.after(editor.element);
    editor.input.addEventListener('input', update);
    update();
    editor.focus();
  });
  const save = action(controls, 'code.saveVersion', async () => {
    if (!isCurrent()) return;
    if (!personalCode?.account()) return personalCode?.login();
    const source = editor.value;
    busy = true; update();
    try {
      const key = await blockKey();
      if (!isCurrent()) return;
      const saved = await personalCode.request('personal-code', {method: 'POST', body: {
        topic_id: topicId, block: key, language, source,
      }});
      if (!isCurrent()) return;
      addVersion(saved);
      selected = saved;
      versions.value = String(saved.id);
      status.textContent = t('code.versionSaved');
      // Preserve any text typed while the save was in flight.
      if (editor.value === saved.source) closeEditor();
    } catch (error) {
      if (isCurrent()) feedback(error, 'code.saveUnavailable');
    } finally { busy = false; update(); }
  });
  function closeEditor() {
    editor.remove();
    editor = null;
    update();
    edit.focus();
  }
  const done = action(controls, 'code.cancelEdit', closeEditor);
  const history = action(controls, 'code.versions', () => void loadVersions());
  const more = action(controls, 'code.moreVersions', () => void loadVersions(before));
  more.hidden = true;
  controls.append(versions);
  versions.addEventListener('change', () => {
    selected = items.get(versions.value);
    status.textContent = '';
    update();
  });
  function addVersion(item) {
    const id = String(item.id);
    if (items.has(id)) return;
    items.set(id, item);
    const option = new Option(t('code.savedVersion', {id, date: codeDate(item)}), id);
    const next = [...versions.options].find(entry => entry.value && Number(entry.value) < item.id);
    versions.add(option, next || null);
  }
  async function loadVersions(cursor) {
    if (!canEdit || !isCurrent()) return;
    if (!personalCode?.account()) return personalCode?.login();
    busy = true; update();
    status.textContent = t('code.loadingVersions');
    try {
      const query = new URLSearchParams({topic_id: topicId, block: await blockKey()});
      if (!isCurrent()) return;
      if (cursor) query.set('before', cursor);
      const data = await personalCode.request('personal-code?' + query, {fresh: true});
      if (!isCurrent()) return;
      data.items.forEach(addVersion);
      before = data.before;
      status.textContent = items.size ? '' : t('code.noSavedCode');
      update();
      if (!editor && !versions.hidden) versions.focus();
    } catch (error) {
      if (isCurrent()) feedback(error, 'code.versionsUnavailable');
    } finally { busy = false; update(); }
  }
  header.prepend(controls);
  start(() => editor ? {source: editor.value, node: editor}
    : selected ? {source: selected.source, node: privateView} : {source, node: pre});
  update();
  return enabled => { canEdit = enabled; update(); };
}

let runnerModule;
async function loadRunner() {
  try {
    return await (runnerModule ??= import('./code-runner.js?v=3950eeabce86d051'));
  } catch (error) {
    runnerModule = undefined;
    throw error;
  }
}

export function mountCodeBlocks(root, {staticReading = false, whenVisible, signal} = {}) {
  let diagramQueue = Promise.resolve();
  for (const pre of root.querySelectorAll('pre')) {
    if (pre.closest('.local-mermaid,.sourceCodeBlock')) continue;
    let code = pre.querySelector(':scope > code');
    const displayed = codeLanguage([...(code?.classList || []), ...pre.classList]);
    const language = displayed?.toLowerCase();
    if (language === 'mermaid' && code) {
      const diagram = prepareDiagram(pre, code);
      if (whenVisible) {
        const container = element('div');
        diagram.before(container);
        container.append(diagram);
        whenVisible(container, () => {
          diagramQueue = diagramQueue.then(async () => {
            if (container.isConnected && !signal?.aborted) await mountMermaid(container);
          }).catch(() => {});
        });
      }
      continue;
    }

    const source = (code || pre).textContent;
    const next = pre.nextElementSibling;
    const outputCode = next?.matches('pre') && (next.querySelector(':scope > code') || next);
    const outputLanguage = outputCode && codeLanguage([...outputCode.classList, ...next.classList]);
    const pairedOutput = outputLanguage && shellExample(outputLanguage, outputCode.textContent)?.kind === 'output'
      ? outputCode.textContent : null;
    if (!code && language && language !== 'mermaid') {
      code = element('code', '');
      code.append(...pre.childNodes);
      pre.append(code);
    }
    const block = element('div', 'sourceCodeBlock');
    const header = element('div', 'sourceCodeHeader');
    header.dataset.contentActions = '';
    const actions = element('div', 'sourceCodeActions');
    if (displayed) header.append(element('div', 'sourceCodeLanguage', displayed));
    header.append(actions);
    const status = element('div', 'sourceCodeStatus');
    status.setAttribute('role', 'status');
    status.dataset.contentActions = '';
    let current = () => ({source, node: code || pre});
    let workspaceTopic, workspaceKey;
    // Outside a Topic there is no author block ID. Distinguish identical
    // examples by their occurrence on this route, using the original text.
    function unboundKey() {
      let occurrence = 0;
      for (const other of document.querySelectorAll('.sourceCodeBlock')) {
        if (other === block) break;
        const candidate = codeBlocks.get(other);
        if (candidate?.language === (language || 'text') && candidate.source === source) occurrence++;
      }
      return codeRunKey('snippet', [location.hash, language, source, occurrence]);
    }
    copyAction(actions, () => current(), status, displayed);
    action(actions, 'code.sendToWorkbench', () => copyIntoCodeWorkbench(
      workspaceTopic, current().source, language, workspaceKey || unboundKey));
    const {example, runtime, source: runSource} = codeRunCandidate(language, source, pre.dataset.shellExample);
    const shell = example?.shell;
    if (example?.kind === 'ambiguous') status.textContent = t('code.commandAmbiguous');
    let plan, activeType, activeSource = source, practiceCurrent;
    function pairOutput(outputPre, expected, stdin = '') {
      if (practiceCurrent || !expected?.trim() || expected.length > 8000 || source.length > 16000 || !outputLanguages.has(runtime)) return;
      practiceCurrent = mountOutputPractice({block, pre, outputPre, actions, runtime, source: runSource, expected, stdin, services: personalCode});
      const before = current; current = () => practiceCurrent() || before();
    }
    function sourceChanged(next) {
      if (!plan || next === activeSource) return;
      activeSource = next;
      activeType = next === source ? plan.type : plan.classify(next) || 'as-written';
    }
    function withRunSource(execute) {
      const active = current().source;
      const activeExample = active === source ? example : shellExample(language, active);
      const input = activeExample ? activeExample.source : active;
      if (!input?.trim()) {
        status.textContent = t(activeExample?.kind === 'ambiguous' ? 'code.commandAmbiguous' : 'code.emptySource');
        return;
      }
      const program = active === source ? plan.program : plan.complete(input, activeType);
      return runExample(block, activeExample, () => {
        rememberSourceRun(block, active);
        execute(program);
      });
    }
    let run, setEditing;
    async function addRun() {
      if (runtime === 'java' && (!javaExecutor || !personalCode?.account())) return;
      const selected = await prepareCodeRun(runtime, runSource);
      if (!selected) return;
      const runner = await loadRunner();
      await runner.prepareRunner(runtime);
      if (!block.isConnected || run) return;
      plan = selected;
      activeType = selected.type;
      activeSource = source;
      sourceChanged(current().source);
      run = action(actions, 'code.run', () => withRunSource(initialSource => {
        status.textContent = '';
        runner.openRunner(block, runtime, withRunSource, javaExecutor, initialSource, {onResult(result) {
          if (result.program === plan.program && !result.stderr) pairOutput(result.panel, result.stdout, result.stdin);
        }});
      }));
      run.classList.add('sourceCodeRun');
      setEditing?.(true);
    }
    function prepareRun() {
      void addRun().catch(() => {
        status.textContent = t('code.runnerUnavailable');
        const retry = action(actions, 'code.retry', () => {
          retry.remove();
          status.replaceChildren();
          prepareRun();
        });
      });
    }
    if (!staticReading) queueMicrotask(prepareRun);
    if (!staticReading && shell && runSource?.trim() && /Windows/i.test(navigator.userAgent)) {
      action(actions, 'code.terminal', () => runExample(block, example, async () => {
        try {
          const terminal = await import('./code-terminal.js?v=3950eeabce86d051');
          await terminal.sendToTerminal(block, shell, runSource, status);
        } catch { status.textContent = t('code.terminalUnavailable'); }
      })).classList.add('sourceCodeTerminal');
      const settings = action(actions, 'code.terminalSettings', async () => {
        const terminal = await import('./code-terminal.js?v=3950eeabce86d051');
        terminal.openTerminalSettings(block, shell);
      });
      settings.setAttribute('aria-label', t('code.terminalSettings'));
    }
    block.append(header);
    pre.before(block);
    block.append(pre, status);
    pre.tabIndex = 0;
    pre.setAttribute('aria-label', t('code.source', {language: displayed || ''}).trim());
    if (language === 'latex' || language === 'tikz') {
      current = mountLatexExample(block, pre, source, actions, personalCode, language);
      continue;
    }
    if (pairedOutput) pairOutput(next, pairedOutput);
    if ((code || displayed) && example?.kind !== 'output' && !/^(?:output\d*|no-highlight)$/.test(language || '')) {
      codeBlocks.set(block, {source, language: language || 'text', enable(blockKey, topicId) {
        workspaceTopic = topicId;
        workspaceKey = blockKey;
        const setPersonalEditing = personalControls({block, header, pre, source, language: language || 'text', status, getCurrent: () => current(),
          sourceChanged, analysisLayout: input => plan?.editorSource?.(input, activeType), start: getter => { current = () => practiceCurrent?.() || getter(); }}, blockKey, topicId);
        setEditing = enabled => {
          setPersonalEditing(enabled);
        };
        setEditing(Boolean(run));
        if (staticReading) queueMicrotask(prepareRun);
      }});
    }
    if (!staticReading && code && language && source.length <= 150_000) {
      void highlightCode(code, language, source, example).catch(() => {});
    }
  }
  if (whenVisible) return;
  // Readers often assemble content before attaching it to the page.
  queueMicrotask(async () => {
    if (!root.isConnected) return;
    await mountMermaid(root);
    if (staticReading) return;
    for (const details of root.querySelectorAll('.local-mermaid > details:not([data-source-copy])')) {
      const source = details.querySelector('code.mermaid-source');
      if (!source) continue;
      details.dataset.sourceCopy = '';
      const controls = element('div', 'sourceCodeActions');
      const status = element('span', 'sourceCodeStatus');
      status.setAttribute('role', 'status');
      status.dataset.contentActions = '';
      copyAction(controls, () => ({source: source.textContent, node: source}), status, 'mermaid');
      controls.append(status);
      source.parentElement.before(controls);
    }
  });
}
