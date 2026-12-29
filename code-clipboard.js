import {t} from './i18n.js?v=45a78857c840f639';

const asElement = node => node?.nodeType === 1 ? node : node?.parentElement;

// A drag over a whole inline snippet can end in the adjacent prose nodes.
function isCodeRange(range) {
  if (asElement(range.commonAncestorContainer)?.closest('pre,code')) return true;
  const {startContainer: start, startOffset: from, endContainer: end, endOffset: to} = range;
  const first = start.nodeType === Node.TEXT_NODE
    ? (from === start.length ? start.nextSibling : start) : start.childNodes[from];
  const last = end.nodeType === Node.TEXT_NODE
    ? (to === 0 ? end.previousSibling : end) : end.childNodes[to - 1];
  return asElement(first)?.closest('code')?.contains(last);
}

// The chat renderer uses a span per line, with a lone newline placeholder
// on empty lines. A range inside one line already has the right plain text.
function codeRangeText(range) {
  const root = range.commonAncestorContainer;
  if (root.matches?.('pre,code') && root.closest('[data-streamdown="code-block-body"]')) {
    const fragment = range.cloneContents();
    const code = fragment.querySelector('code') || fragment;
    if (code.children.length) {
      return [...code.children].map(line => line.textContent === '\n' ? '' : line.textContent).join('\n');
    }
  }
  return range.toString();
}

export function copySelection(event, fallback) {
  if (event.defaultPrevented || !event.clipboardData ||
      asElement(event.target)?.closest('input,textarea,select,[contenteditable="true"]')) return;
  const selection = event.target.ownerDocument?.getSelection();
  const range = selection?.rangeCount && !selection.isCollapsed ? selection.getRangeAt(0) : null;
  const material = range && isCodeRange(range) ? {text: codeRangeText(range)} : fallback?.();
  if (!material) return;
  event.clipboardData.setData('text/plain', material.text);
  if (material.content) event.clipboardData.setData('text/html', material.content.innerHTML);
  event.preventDefault();
  // A later copy listener can overwrite this event's clipboard with rendered glyphs.
  event.stopImmediatePropagation();
}

export function fenced(source, language = '') {
  let width = 3;
  for (const match of source.matchAll(/`{3,}/g)) width = Math.max(width, match[0].length + 1);
  const fence = '`'.repeat(width);
  return fence + language + '\n' + source + '\n' + fence;
}

// Resolve the current source on click. Highlighting can replace a chat block's
// line nodes, and the conversation lives in a different document.
export function codeCopyControls(parent, current, language) {
  const doc = parent.ownerDocument;
  const button = doc.createElement('button');
  button.type = 'button';
  button.className = 'sourceCodeAction';
  button.textContent = t('code.copy');
  const status = doc.createElement('span');
  status.setAttribute('role', 'status');
  status.className = 'sourceCodeStatus';
  button.addEventListener('click', async () => {
    const code = current();
    if (!code) return;
    const range = doc.createRange();
    range.selectNodeContents(code);
    try {
      await navigator.clipboard.writeText(fenced(codeRangeText(range), language));
      status.textContent = t('code.copied');
    } catch {
      const selection = doc.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = t('code.copyManually');
    }
  });
  const open = doc.createElement('button');
  open.type = 'button';
  open.className = 'sourceCodeAction';
  open.textContent = t('code.sendToWorkbench');
  open.addEventListener('click', async () => {
    const code = current();
    if (!code) return;
    const range = doc.createRange();
    range.selectNodeContents(code);
    const source = codeRangeText(range);
    const {copyIntoCodeWorkbench} = await import('./code-workbench.js?v=45a78857c840f639');
    await copyIntoCodeWorkbench(null, source, language);
  });
  parent.append(button, open, status);
}
