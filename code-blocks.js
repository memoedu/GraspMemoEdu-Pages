import {t} from './i18n.js?v=9136a257ee1d07a0';
import {mountMermaid} from './vendor/mermaid/index.js?v=9136a257ee1d07a0';

const languageClass = /^language-([a-z0-9_+#.-]+)$/i;
const shellLanguages = new Map([
  ['bash', 'bash'], ['sh', 'bash'], ['shell', 'bash'], ['shellscript', 'bash'],
  ['powershell', 'powershell'], ['pwsh', 'powershell'], ['ps1', 'powershell'],
  ['cmd', 'cmd'], ['dos', 'cmd'], ['bat', 'cmd'], ['batch', 'cmd'],
]);

const browserLanguages = new Map([
  ['javascript', 'javascript'], ['js', 'javascript'], ['mjs', 'javascript'],
  ['typescript', 'typescript'], ['ts', 'typescript'], ['python', 'python'], ['py', 'python'],
  ['html', 'html'], ['css', 'css'], ...[...shellLanguages].filter(([, shell]) => shell === 'bash'),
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

let highlightRuntime;
export function mountCodeBlocks(root) {
  for (const pre of root.querySelectorAll('pre')) {
    if (pre.closest('.local-mermaid,.sourceCodeBlock')) continue;
    const code = pre.querySelector(':scope > code');
    const displayed = [...(code?.classList || []), ...pre.classList]
      .map(value => languageClass.exec(value)?.[1]).find(Boolean);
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
    const runtime = browserLanguages.get(language);
    if (runtime && source.trim()) {
      const run = action(actions, 'code.run', async () => {
        try {
          const runner = await import('./code-runner.js?v=9136a257ee1d07a0');
          runner.openRunner(block, runtime, source);
        } catch { status.textContent = t('code.runnerUnavailable'); }
      });
      run.classList.add('sourceCodeRun');
    }
    const shell = shellLanguages.get(language);
    if (shell && source.trim() && /Windows/i.test(navigator.userAgent)) {
      action(actions, 'code.terminal', async () => {
        try {
          const terminal = await import('./code-terminal.js?v=9136a257ee1d07a0');
          await terminal.sendToTerminal(block, shell, source, status);
        } catch { status.textContent = t('code.terminalUnavailable'); }
      });
      const settings = action(actions, 'code.terminalSettings', async () => {
        const terminal = await import('./code-terminal.js?v=9136a257ee1d07a0');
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
      highlightRuntime ||= import('./vendor/code-blocks/highlight.js?v=9136a257ee1d07a0');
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
