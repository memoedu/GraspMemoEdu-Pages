import {boardOwner} from './whiteboard-account.js?v=53e97191c53f9d34';

const svgNamespace = 'http://www.w3.org/2000/svg';

const modalSelector = globalThis.CSS?.supports?.('selector(dialog:modal)') ? 'dialog:modal' : 'dialog[open]';

export function currentModal() {
  const dialogs = document.querySelectorAll(modalSelector);
  return dialogs[dialogs.length - 1];
}

export function icon(path) {
  const svg = document.createElementNS(svgNamespace, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const line = document.createElementNS(svgNamespace, 'path');
  line.setAttribute('d', path);
  svg.append(line);
  return svg;
}

export function toolbarAction(id, path) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'questionToolButton';
  button.dataset.questionTool = id;
  button.tabIndex = -1;
  button.append(icon(path));
  return button;
}

const work = new Map();
export function questionToolSession(key) {
  if (key) key = JSON.stringify([boardOwner(), key]);
  if (key && work.has(key)) return work.get(key);
  const session = {saved: new Map(), history: [], degrees: false, memory: new Map()};
  if (key) {
    work.set(key, session);
    if (work.size > 64) work.delete(work.keys().next().value);
  }
  return session;
}
