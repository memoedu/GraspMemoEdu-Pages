import {t} from './i18n.js?v=cf40e4e92f7b0c91';
import {mountMermaid} from './vendor/mermaid/index.js?v=cf40e4e92f7b0c91';
import {codeLanguage, shellExample} from './shell-examples.js?v=cf40e4e92f7b0c91';
import {codeDate, codeEditor} from './code-workspace.js?v=cf40e4e92f7b0c91';
import {verifiedCodeRuns} from './code-run-verifications.js?v=cf40e4e92f7b0c91';

const browserLanguages = new Map([
  ['javascript', 'javascript'], ['js', 'javascript'], ['mjs', 'javascript'],
  ['typescript', 'typescript'], ['ts', 'typescript'], ['python', 'python'], ['py', 'python'],
  ['java', 'java'],
  ['html', 'html'], ['css', 'css'],
  ['c', 'c'], ['cpp', 'cpp'], ['c++', 'cpp'], ['cc', 'cpp'],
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

function copyAction(parent, current, status) {
  action(parent, 'code.copy', async () => {
    const {source, node} = current();
    try {
      await navigator.clipboard.writeText(source);
      status.textContent = t('code.copied');
    } catch {
      if (node instanceof HTMLTextAreaElement) {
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

let highlightRuntime;
let syntaxWorker;
let syntaxSequence = 0;
const syntaxRequests = new Map();
let javaExecutor;
let personalCode;
const codeBlocks = new WeakMap();

function syntaxMarkup(source, language, example) {
  if (syntaxWorker === null) return Promise.resolve(null);
  if (!syntaxWorker) {
    syntaxWorker = new Worker(new URL('./vendor/code-blocks/syntax.js?v=cf40e4e92f7b0c91', import.meta.url),
      {type: 'module'});
    syntaxWorker.addEventListener('message', ({data}) => syntaxRequests.get(data.id)?.(data.markup));
    syntaxWorker.addEventListener('error', () => {
      syntaxWorker.terminate();
      syntaxWorker = null;
      for (const complete of syntaxRequests.values()) complete(null);
    });
  }
  const id = ++syntaxSequence;
  return new Promise(resolve => {
    const timer = setTimeout(() => syntaxRequests.get(id)?.(null), 5000);
    syntaxRequests.set(id, markup => {
      clearTimeout(timer);
      syntaxRequests.delete(id);
      resolve(markup);
    });
    syntaxWorker.postMessage({id, source, language, example});
  });
}

async function highlightCode(code, language, source, example) {
  if (example?.kind === 'output' || example?.kind === 'ambiguous' ||
      /^(?:text|plain-?text|no-highlight|(?:input|output)\d*)$/.test(language)) return;
  let markup;
  try {
    markup = await syntaxMarkup(source, language, example);
  } catch { /* The fallback also works on browsers without the richer syntax engine. */ }
  if (markup == null && example?.kind !== 'transcript') {
    highlightRuntime ||= import('./vendor/code-blocks/highlight.js?v=cf40e4e92f7b0c91');
    markup = (await highlightRuntime).highlight(source, language);
  }
  if (markup != null && code.textContent === source) code.innerHTML = markup;
}

export function configureJavaExamples(execute) {
  javaExecutor = execute;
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

function personalControls({block, header, pre, source, language, status, start, getCurrent}, blockKey, topicId) {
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
  }
  function feedback(error, fallback) {
    status.textContent = error?.code === 'invalid_code_source' ? error.message : t(fallback);
  }
  const edit = action(controls, 'code.edit', () => {
    editor = codeEditor(getCurrent().source, {rows: 8, maxLength: 48000});
    editor.classList.add('sourceCodeEditor');
    editor.dataset.contentActions = '';
    privateView.after(editor);
    editor.addEventListener('input', update);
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
    return await (runnerModule ??= import('./code-runner.js?v=cf40e4e92f7b0c91'));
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
    if (!code && language && language !== 'mermaid') {
      code = element('code', '', source);
      pre.replaceChildren(code);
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
    if (!staticReading) copyAction(actions, () => current(), status);
    const {example, runtime, source: runSource} = codeRunCandidate(language, source, pre.dataset.shellExample);
    const shell = example?.shell;
    if (example?.kind === 'ambiguous') status.textContent = t('code.commandAmbiguous');
    function withRunSource(execute) {
      const active = current().source;
      const activeExample = active === source ? example : shellExample(language, active);
      const input = activeExample ? activeExample.source : active;
      if (!input?.trim()) {
        status.textContent = t(activeExample?.kind === 'ambiguous' ? 'code.commandAmbiguous' : 'code.emptySource');
        return;
      }
      return runExample(block, activeExample, () => execute(input));
    }
    let run, setEditing;
    async function addRun() {
      if (!runtime || !runSource?.trim() || runSource.length > 48_000 ||
          runtime === 'java' && (!javaExecutor || !personalCode?.account())) return;
      if (!Object.hasOwn(verifiedCodeRuns, await codeRunKey(runtime, runSource))) return;
      const runner = await loadRunner();
      await runner.prepareRunner(runtime);
      if (!block.isConnected || run) return;
      run = action(actions, 'code.run', () => withRunSource(initialSource => {
        status.textContent = '';
        runner.openRunner(block, runtime, withRunSource, javaExecutor, initialSource, () => {
          run?.remove();
          run = undefined;
          setEditing?.(false);
        });
      }));
      run.classList.add('sourceCodeRun');
      setEditing?.(true);
    }
    const prepareRun = () => { void addRun().catch(() => { status.textContent = t('code.runnerUnavailable'); }); };
    if (!staticReading) queueMicrotask(prepareRun);
    if (!staticReading && shell && runSource?.trim() && /Windows/i.test(navigator.userAgent)) {
      action(actions, 'code.terminal', () => runExample(block, example, async () => {
        try {
          const terminal = await import('./code-terminal.js?v=cf40e4e92f7b0c91');
          await terminal.sendToTerminal(block, shell, runSource, status);
        } catch { status.textContent = t('code.terminalUnavailable'); }
      })).classList.add('sourceCodeTerminal');
      const settings = action(actions, 'code.terminalSettings', async () => {
        const terminal = await import('./code-terminal.js?v=cf40e4e92f7b0c91');
        terminal.openTerminalSettings(block, shell);
      });
      settings.setAttribute('aria-label', t('code.terminalSettings'));
    }
    block.append(header);
    pre.before(block);
    block.append(pre, status);
    pre.tabIndex = 0;
    pre.setAttribute('aria-label', t('code.source', {language: displayed || ''}).trim());
    if ((code || displayed) && example?.kind !== 'output' && !/^(?:output\d*|no-highlight)$/.test(language || '')) {
      codeBlocks.set(block, {source, language: language || 'text', enable(blockKey, topicId) {
        if (staticReading) {
          copyAction(actions, () => current(), status);
        }
        setEditing = personalControls({block, header, pre, source, language: language || 'text', status, getCurrent: () => current(),
          start: getter => { current = getter; }}, blockKey, topicId);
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
      copyAction(controls, () => ({source: source.textContent, node: source}), status);
      controls.append(status);
      source.parentElement.before(controls);
    }
  });
}
