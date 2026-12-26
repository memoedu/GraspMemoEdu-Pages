import {toolbarExtensionItem} from './question-tools.js?v=2593fac9a82b3365';
import {selectionActions} from './selection-actions.js?v=2593fac9a82b3365';

const textActions = {
  read: ['读', 'Read'], card: ['卡', 'Card'], excerpt: ['摘', 'Excerpt'], ask: ['问', 'Ask'],
};
const actions = {...textActions, image: ['图', 'Images']};
export const textClipperActions = Object.entries(textActions).map(([id, [label, englishLabel]]) =>
  ({id, label, englishLabel}));

async function captureScreen(isCurrent) {
  const stream = await navigator.mediaDevices.getDisplayMedia({video: true, audio: false});
  const video = document.createElement('video');
  try {
    if (!isCurrent()) return;
    video.muted = true;
    video.srcObject = stream;
    await video.play();
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    return await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  } finally {
    stream.getTracks().forEach(track => track.stop());
    video.srcObject = null;
  }
}

export function clipperAcquisition({text, onOpen, pageImage, externalSource, currentSelection, readingSelection}) {
  let attempt, frame = 0;
  const note = document.createElement('div');
  note.className = 'clipperCaptureHint';
  note.dataset.contentActions = '';
  note.hidden = true;
  const status = document.createElement('span');
  status.setAttribute('role', 'status');
  const cancel = document.createElement('button');
  const screenshot = document.createElement('button');
  const confirm = document.createElement('button');
  const floating = document.createElement('button');
  for (const button of [cancel, screenshot, confirm, floating]) {
    button.type = 'button';
    button.className = 'textButton';
  }
  const surface = selectionActions('clipper-confirm', -1, 'clipperConfirmActions');
  floating.textContent = '✓';
  surface.element.append(floating);
  note.append(status, confirm, screenshot, cancel);
  document.body.append(note);

  function stop() {
    const former = attempt;
    attempt = null;
    former?.controller.abort();
    former?.release();
    cancelAnimationFrame(frame);
    frame = 0;
    surface.place(null);
    note.hidden = true;
  }

  function candidate() {
    if (!attempt || readingSelection.dragging) return null;
    const picked = attempt.external || currentSelection();
    const source = picked?.source;
    if (!source || (attempt.id === 'image' && !source.assets.length)) return null;
    return {...picked, source: attempt.id === 'image' ? {...source, isImage: true} : source};
  }

  function update() {
    frame = 0;
    if (!attempt) return;
    const picked = candidate();
    confirm.disabled = !picked;
    surface.place(picked?.anchor?.());
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  function accept(picked = candidate()) {
    if (!picked) return;
    const {id} = attempt;
    stop();
    void onOpen(id, picked.source, picked.anchor).catch(error => {
      if (attempt) return;
      status.textContent = error.message;
      confirm.hidden = screenshot.hidden = true;
      note.hidden = false;
    });
  }
  for (const button of [confirm, floating]) button.addEventListener('click', () => accept());
  confirm.addEventListener('pointerdown', event => event.preventDefault());
  cancel.addEventListener('click', stop);
  screenshot.addEventListener('click', async () => {
    const pending = attempt;
    if (!pending) return;
    try {
      const blob = await captureScreen(() => attempt === pending);
      if (blob && attempt === pending) {
        pending.external = {source: externalSource(blob)};
        status.textContent = text('已取得截图。按 Enter 确认。', 'Screenshot ready. Press Enter to confirm.');
        update();
      }
    } catch (error) {
      if (attempt === pending && error.name !== 'NotAllowedError')
        status.textContent = text('截图未能打开。可继续选择或粘贴。', 'Screen capture is unavailable. Select or paste content.');
    }
  });

  function start(id) {
    stop();
    const controller = new AbortController();
    const release = readingSelection.begin();
    attempt = {id, controller, release};
    const {signal} = controller;
    const editing = 'input,textarea,select,[contenteditable="true"],dialog';
    const editingTarget = event => event.target.closest?.(editing);
    const instructions = text('在本页选择内容，或粘贴图文。按 Enter 或点 ✓ 确认，Esc 取消。',
      'Select page content or paste text or an image. Confirm with Enter or ✓. Press Esc to cancel.');
    status.textContent = instructions;
    cancel.textContent = text('取消', 'Cancel');
    screenshot.textContent = text('截图', 'Capture screen');
    confirm.textContent = text('确认', 'Confirm');
    floating.setAttribute('aria-label', confirm.textContent);
    floating.title = confirm.textContent;
    confirm.hidden = false;
    screenshot.hidden = !navigator.mediaDevices?.getDisplayMedia;
    note.hidden = false;

    document.addEventListener('selectionchange', schedule, {signal});
    document.addEventListener('select', schedule, {signal, capture: true});
    document.addEventListener('reading-selection-change', schedule, {signal});
    document.addEventListener('pointerdown', event => {
      if (!event.target.closest('.clipperCaptureHint,[data-selection-actions],.questionTools,.toolbarExtensionPanel')) {
        attempt.external = null;
        status.textContent = instructions;
      }
      schedule();
    }, {signal, capture: true});
    document.addEventListener('pointerup', schedule, {signal});
    document.addEventListener('click', event => {
      const picked = pageImage(event.target);
      if (!picked || !getSelection()?.isCollapsed) return;
      event.preventDefault();
      event.stopPropagation();
      readingSelection.clear();
      attempt.external = picked;
      update();
    }, {signal, capture: true});
    window.addEventListener('keydown', event => {
      if (event.isComposing) return;
      if (event.key === 'Escape') { stop(); return; }
      if (event.key !== 'Enter' || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
          event.target.closest?.('button,a,summary')) return;
      const picked = candidate();
      if (!picked || (editingTarget(event) && !picked.answerField)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      accept(picked);
    }, {signal, capture: true});
    document.addEventListener('paste', event => {
      if (editingTarget(event)) return;
      const clipboard = event.clipboardData;
      const image = [...(clipboard?.files || [])].find(file => file.type.startsWith('image/'));
      const value = image || (id !== 'image' && clipboard?.getData('text/plain').trim());
      if (!value) return;
      event.preventDefault();
      attempt.external = {source: externalSource(value)};
      status.textContent = image ? text('已粘贴图片。按 Enter 确认。', 'Image pasted. Press Enter to confirm.') :
        text('已粘贴文字。按 Enter 确认。', 'Text pasted. Press Enter to confirm.');
      update();
    }, {signal, capture: true});
    window.addEventListener('resize', schedule, {signal});
    window.addEventListener('scroll', schedule, {signal, capture: true, passive: true});
    update();
  }

  return {
    stop,
    get selecting() { return Boolean(attempt); },
    render(panel, hide) {
      panel.replaceChildren(...Object.entries(actions).map(([id, names]) => {
        const button = toolbarExtensionItem(text(...names), () => { hide(); start(id); });
        button.dataset.action = id;
        return button;
      }));
    },
  };
}
