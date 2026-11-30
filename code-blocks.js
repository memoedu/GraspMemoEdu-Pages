import {t} from './i18n.js?v=4cfa841ebe3dca5c';
import {mountMermaid} from './vendor/mermaid/index.js?v=4cfa841ebe3dca5c';
import {codeLanguage, shellExample} from './shell-examples.js?v=4cfa841ebe3dca5c';

const browserLanguages = new Map([
  ['javascript', 'javascript'], ['js', 'javascript'], ['mjs', 'javascript'],
  ['typescript', 'typescript'], ['ts', 'typescript'], ['python', 'python'], ['py', 'python'],
  ['java', 'java'],
  ['html', 'html'], ['css', 'css'],
  ['c', 'c'], ['cpp', 'cpp'], ['c++', 'cpp'], ['cc', 'cpp'],
]);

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

function copyAction(parent, source, node, status) {
  action(parent, 'code.copy', async () => {
    try {
      await navigator.clipboard.writeText(source);
      status.textContent = t('code.copied');
    } catch {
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
let javaExecutor;

export function configureJavaExamples(execute) {
  javaExecutor = execute;
}

export function mountCodeBlocks(root) {
  for (const pre of root.querySelectorAll('pre')) {
    if (pre.closest('.local-mermaid,.sourceCodeBlock')) continue;
    const code = pre.querySelector(':scope > code');
    const displayed = codeLanguage([...(code?.classList || []), ...pre.classList]);
    const language = displayed?.toLowerCase();
    if (language === 'mermaid' && code) {
      prepareDiagram(pre, code);
      continue;
    }

    const source = (code || pre).textContent;
    const block = element('div', 'sourceCodeBlock');
    const header = element('div', 'sourceCodeHeader');
    const actions = element('div', 'sourceCodeActions');
    if (displayed) header.append(element('div', 'sourceCodeLanguage', displayed));
    header.append(actions);
    const status = element('div', 'sourceCodeStatus');
    status.setAttribute('role', 'status');
    status.dataset.contentActions = '';
    copyAction(actions, source, code || pre, status);
    const detected = shellExample(language, source);
    const importedKind = pre.dataset.shellExample;
    const example = importedKind && detected && importedKind !== detected.kind
      ? {kind: 'ambiguous'} : detected;
    const shell = example?.shell;
    const runtime = shell ? (shell === 'bash' ? shell : null) : browserLanguages.get(language);
    const runSource = example ? example.source : source;
    if (example?.kind === 'ambiguous') status.textContent = t('code.commandAmbiguous');
    if (runtime && runSource?.trim()) {
      const run = action(actions, 'code.run', () => runExample(block, example, async () => {
        try {
          const runner = await import('./code-runner.js?v=4cfa841ebe3dca5c');
          runner.openRunner(block, runtime, runSource, javaExecutor);
        } catch { status.textContent = t('code.runnerUnavailable'); }
      }));
      run.classList.add('sourceCodeRun');
    }
    if (shell && runSource?.trim() && /Windows/i.test(navigator.userAgent)) {
      action(actions, 'code.terminal', () => runExample(block, example, async () => {
        try {
          const terminal = await import('./code-terminal.js?v=4cfa841ebe3dca5c');
          await terminal.sendToTerminal(block, shell, runSource, status);
        } catch { status.textContent = t('code.terminalUnavailable'); }
      }));
      const settings = action(actions, 'code.terminalSettings', async () => {
        const terminal = await import('./code-terminal.js?v=4cfa841ebe3dca5c');
        terminal.openTerminalSettings(block, shell);
      });
      settings.setAttribute('aria-label', t('code.terminalSettings'));
    }
    block.append(header);
    pre.before(block);
    block.append(pre, status);
    pre.tabIndex = 0;
    pre.setAttribute('aria-label', t('code.source', {language: displayed || ''}).trim());
    if (code && language && source.length <= 150_000) {
      highlightRuntime ||= import('./vendor/code-blocks/highlight.js?v=4cfa841ebe3dca5c');
      void highlightRuntime.then(({highlight}) => {
        const markup = highlight(source, language);
        if (markup !== null) code.innerHTML = markup;
      }).catch(() => {});
    }
  }
  // Readers often assemble content before attaching it to the page.
  queueMicrotask(async () => {
    if (!root.isConnected) return;
    await mountMermaid(root);
    for (const details of root.querySelectorAll('.local-mermaid > details:not([data-source-copy])')) {
      const source = details.querySelector('code.mermaid-source');
      if (!source) continue;
      details.dataset.sourceCopy = '';
      const controls = element('div', 'sourceCodeActions');
      const status = element('span', 'sourceCodeStatus');
      status.setAttribute('role', 'status');
      status.dataset.contentActions = '';
      copyAction(controls, source.textContent, source, status);
      controls.append(status);
      source.parentElement.before(controls);
    }
  });
}
