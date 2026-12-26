import {clipText as tx} from './clipper.js?v=5c5437d7e0ea05f0';

export function createClipperFeedback() {
  const panel = document.createElement('div');
  panel.className = 'clipperQuickFeedback';
  panel.hidden = true;
  const message = document.createElement('span');
  message.setAttribute('role', 'status');
  const replay = document.createElement('button'), draft = document.createElement('button');
  for (const button of [replay, draft]) {
    button.type = 'button';
    button.className = 'textButton';
    button.hidden = true;
  }
  replay.textContent = tx('重读', 'Replay');
  draft.textContent = tx('打开草稿', 'Open draft');
  panel.append(message, replay, draft);
  document.body.append(panel);
  let anchor, timer;

  function hide() {
    clearTimeout(timer);
    anchor = null;
    panel.hidden = true;
  }

  function place() {
    if (panel.hidden) return;
    const rect = anchor?.();
    panel.classList.toggle('clipperQuickUnanchored', !rect);
    if (!rect) return;
    if (rect.bottom < 0 || rect.top > innerHeight) { hide(); return; }
    const width = panel.offsetWidth, height = panel.offsetHeight;
    const left = Math.min(document.documentElement.clientWidth - width - 8, rect.right - width);
    panel.style.left = Math.max(8, left) + 'px';
    panel.style.top = (rect.top >= height + 12 ? rect.top - height - 6 : rect.bottom + 6) + 'px';
  }

  panel.addEventListener('pointerdown', event => event.preventDefault());
  return {
    hide, place, contains: target => panel.contains(target),
    begin(rect, reading) {
      clearTimeout(timer);
      anchor = rect;
      replay.hidden = draft.hidden = true;
      const update = ({text, play, open, dismiss}) => {
        if (text != null) message.textContent = text;
        replay.hidden = !play;
        replay.onclick = play ? () => void play().catch(error => { message.textContent = error.message; place(); }) : null;
        draft.hidden = !open;
        draft.onclick = open ? () => { hide(); open(); } : null;
        if (dismiss) timer = setTimeout(hide, 3000);
        place();
      };
      panel.hidden = false;
      update({text: reading ? tx('正在查词义…', 'Looking up meaning…') : tx('正在处理…', 'Working…')});
      return update;
    },
  };
}
