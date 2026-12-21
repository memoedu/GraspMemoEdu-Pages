import {clipText as tx, openClipperPopup} from './clipper.js?v=9cf9b7c5599630dc';
import {mountFloating, pauseClipperRecording, prepareClipperFrame, replayRecording, warmFloating} from './clipper-host.js?v=9cf9b7c5599630dc';

const title = () => tx('零碎知识简藏', 'Knowledge Clipper');
const toolName = {
  card: () => tx('制卡', 'Make cards'), excerpt: () => tx('摘录', 'Excerpt'),
  ask: () => tx('快捷问答', 'Quick question'), read: () => tx('词义与朗读', 'Lookup and read aloud'), image:()=>tx('多图','Images'),
};

function create(doc, tag, text, className) {
  const item = doc.createElement(tag);
  if (text) item.textContent = text;
  if (className) item.className = className;
  return item;
}

function button(doc, label, action, className = 'secondaryButton') {
  const control = create(doc, 'button', label, className);
  control.type = 'button';
  control.addEventListener('click', action);
  return control;
}


function installStyles(doc, caption) {
  if (doc === document) return;
  doc.title = caption;
  doc.documentElement.lang = document.documentElement.lang;
  doc.body.classList.add('clipperWindow');
  if (document.body.dataset.subject) doc.body.dataset.subject = document.body.dataset.subject;
  if (doc.head.querySelector('[data-clipper-styles]')) return;
  for (const stylesheet of document.querySelectorAll('link[rel="stylesheet"]')) {
    if (!/(?:styles|subjects|clipper|katex\.min)\.css\b/.test(stylesheet.href)) continue;
    const link = doc.createElement('link');
    link.rel = 'stylesheet';
    link.href = stylesheet.href;
    link.dataset.clipperStyles = '';
    doc.head.append(link);
  }
}

export function createReadingToolWindow(caption, {className = '', onClose, allowPopup = true, newTab = false} = {}) {
  let surface, host, controls, panels;
  let collapsed = false, expanded = false;

  function close() {
    if (!host) return;
    const old = surface;
    surface = null;
    collapsed = expanded = false;
    host?.remove();
    host = controls = panels = null;
    onClose?.();
    old?.close();
  }

  function attach(win) {
    if (win === window) win = null;
    const previous = surface;
    surface = win;
    const doc = win?.document || document;
    installStyles(doc, caption());
    if (!host) {
      host = create(doc, 'section', '', 'clipperWorkspace');
      if (className) host.classList.add(className);
      host.setAttribute('role', 'dialog');
      host.setAttribute('aria-label', caption());
      controls = create(doc, 'header', '', 'clipperWindowBar');
      panels = create(doc, 'div', '', 'clipperPanels');
      host.append(controls, panels);
    }
    if (host.hasAttribute('popover')) host.hidePopover?.();
    host.removeAttribute('popover');
    if (!win && !host.hasAttribute('data-drag-enabled')) {
      host.dataset.dragEnabled = '';
      controls.addEventListener('pointerdown', event => {
        if (surface || expanded || event.button || event.target.closest('button')) return;
        const rect = host.getBoundingClientRect(), startX = event.clientX, startY = event.clientY;
        controls.setPointerCapture(event.pointerId);
        function move(next) {
          host.style.left = Math.min(innerWidth - 100, Math.max(0, rect.left + next.clientX - startX)) + 'px';
          host.style.top = Math.min(innerHeight - 48, Math.max(0, rect.top + next.clientY - startY)) + 'px';
        }
        controls.addEventListener('pointermove', move);
        controls.addEventListener('lostpointercapture', () => controls.removeEventListener('pointermove', move), {once: true});
      });
    }
    doc.body.append(host);
    host.classList.toggle('clipperDock', !win);
    collapsed = expanded = false;
    if (!win && typeof host.showPopover === 'function') {
      host.setAttribute('popover', 'manual');
      try { host.showPopover(); } catch { host.removeAttribute('popover'); }
    }
    win?.addEventListener('pagehide', () => { if (surface === win) close(); }, {once: true});
    renderBar();
    if (previous && previous !== win) previous.close();
  }

  function renderBar() {
    const doc = host.ownerDocument;
    const actions = create(doc, 'div', '', 'clipperButtons');
    const status = create(doc, 'span', '', 'clipperStatus');
    status.setAttribute('role', 'status');
    if (!surface) {
      if (allowPopup) actions.append(button(doc, newTab ? tx('在新标签页打开', 'Open in new tab') : tx('普通窗口', 'Regular window'), () => {
        const win = newTab ? window.open('', '_blank') : openClipperPopup(true);
        if (win) { attach(win); win.focus(); }
        else status.textContent = tx('浏览器拦截了新窗口。', 'Your browser blocked the new window.');
      }, 'textButton'));
      actions.append(button(doc, collapsed ? tx('恢复', 'Restore') : tx('最小化', 'Minimize'), () => {
        collapsed = !collapsed;
        if (collapsed) expanded = false;
        renderBar();
      }, 'textButton'));
      if (!collapsed) actions.append(button(doc, expanded ? tx('还原', 'Restore size') : tx('铺满标签页', 'Fill tab'), () => {
        expanded = !expanded;
        renderBar();
      }, 'textButton'));
    } else {
      actions.append(button(doc, tx('在当前页置顶', 'Keep on top of this tab'), () => attach(null), 'textButton'));
      actions.append(button(doc, tx('全屏', 'Full screen'), async () => {
        try {
          if (doc.fullscreenElement) await doc.exitFullscreen();
          else await host.requestFullscreen();
        } catch {
          status.textContent = tx('此窗口无法全屏。', 'This window could not enter full screen.');
        }
      }, 'textButton'));
    }
    actions.append(button(doc, tx('关闭', 'Close'), close, 'textButton'));
    host.classList.toggle('clipperCollapsed', collapsed);
    host.classList.toggle('clipperExpanded', expanded);
    panels.hidden = collapsed;
    const heading = create(doc, 'h2', caption());
    controls.replaceChildren(heading, actions, status);
  }

  return {attach, close, get host() { return host; }, get panels() { return panels; },
    get surface() { return surface; }, get status() { return controls?.querySelector('[role="status"]'); },
    restore() { if (collapsed) { collapsed = false; renderBar(); } }};
}

export function createClipperWorkspace({request,identity,preferences,language}) {
  let current, standby, disposed = false;
  const jobs = new Set();
  const sessions = [];
  const view = createReadingToolWindow(title, {onClose() {
    for (const session of sessions) {session.closed=true;session.dispose?.();}
    sessions.length = 0;
    current = null;
    prepare();
  }});
  const close = view.close;

  function show(session) {
    if(current!==session)current?.pause?.();
    current = session;
    const panels = view.panels, doc = panels.ownerDocument;
    const nav = create(doc, 'nav', '', 'clipperTabs');
    if (sessions.length > 1) {
      nav.setAttribute('aria-label', tx('已打开的剪藏', 'Open clips'));
      for (const record of sessions) {
        const entry = button(doc, toolName[record.kind]() + ' · ' + [...record.source.text].slice(0, 12).join(''),
          () => show(record), 'textButton');
        entry.setAttribute('aria-pressed', String(record === session));
        nav.append(entry);
      }
    }
    panels.querySelector(':scope > nav')?.remove();panels.prepend(nav);
    if(!session.panel.isConnected)panels.append(session.panel);
    for(const item of sessions)item.panel.hidden=item!==session;
  }

  function open(kind, source, opened, savedId) {
    if (view.surface?.closed) close();
    if (!view.host) view.attach(opened === undefined ? openClipperPopup() : opened);
    else if (opened) {
      if (!view.surface) view.attach(opened);
      else opened.close();
    }
    view.restore();
    const existing = source.cards && sessions.find(item => item.source.id === source.id);
    if (existing) { show(existing); return; }
    if (sessions.length >= 24) {
      show(current);
      view.status.textContent = tx(
        '当前窗口的剪藏已满，保存草稿并关闭窗口后可重新打开。', 'Save your drafts and close this window to start a new clip.');
      return;
    }
    const doc = view.panels.ownerDocument;
    const panel = create(doc, 'section', '', 'clipperPanel');
    const frame = doc === document && typeof panel.moveBefore === 'function' ? standby : null;
    if (frame) standby = null;
    const session = {kind, source, panel, frame, savedId, closed: false};
    sessions.push(session);
    show(session);
    view.surface?.focus();
    session.panel.classList.add('clipperSharedPanel');
    mountFloating(session,{request,identity,preferences,language}).catch(error=>{
      if (!session.closed) {
        session.dispose?.();
        session.panel.replaceChildren(create(doc, 'p', error.message, 'fieldError'));
      }
    });
  }

  function discardWarmFrame() {
    standby?.remove();
    standby = null;
  }

  function prepare() {
    if (disposed || standby) return;
    standby = prepareClipperFrame();
    void warmFloating(request, preferences).catch(() => {});
  }

  async function quick(kind, source, settings, earlySpeech, report) {
    if (jobs.size >= 4) throw new Error(tx('有四个剪藏正在处理，请稍后再试。', 'Four clips are running. Try again shortly.'));
    const frame = standby || prepareClipperFrame();
    standby = null;
    const session = {kind, source, frame, background: true, earlySpeech, report, closed: false};
    jobs.add(session);
    let timer;
    try {
      const done = new Promise(resolve => { session.finish = resolve; });
      const startup = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(tx('剪藏启动超时。','Clipper startup timed out.'))), 45000);
      });
      session.ready = () => clearTimeout(timer);
      const work = mountFloating(session,{request,identity,preferences:()=>settings,language}).then(() => done);
      await Promise.race([work, startup]);
    } finally {
      clearTimeout(timer);
      session.closed = true;
      session.dispose?.();
      jobs.delete(session);
      prepare();
    }
  }

  function dispose() {
    disposed = true;
    discardWarmFrame();
    pauseClipperRecording(identity());
    close();
    for (const session of jobs) {
      session.closed = true;
      session.dispose?.();
      session.finish();
    }
    window.removeEventListener('pagehide', dispose);
  }
  window.addEventListener('pagehide', dispose);
  return {open, close, dispose, quick, prepare,
    pause:()=>pauseClipperRecording(identity()),replay:()=>replayRecording(identity()),warm:()=>warmFloating(request,preferences)};
}
