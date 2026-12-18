import {questionToolTransitionPending} from './question-tools.js?v=9932d3ea9d2b00b3';
import {createToolSidebar} from './tool-sidebar.js?v=9932d3ea9d2b00b3';
import {getLanguage} from './i18n.js?v=9932d3ea9d2b00b3';
import {outlineFrame, topicCutColorEnabled, topicCutColorPreference} from './outline-frame.js?v=9932d3ea9d2b00b3';
import {noteAsset} from './topic-note-media.js?v=9932d3ea9d2b00b3';

const say = (zh, en) => getLanguage() === 'en' ? en : zh;
const endpoint = 'progressive-reading/topic-notes';
const draftPrefix = 'graspmemoedu:topic-note-draft:';

export function installTopicNotes({button, request, origin, actor, topic, source, fetchGuideAsset}) {
  const panel = document.createElement('aside');
  panel.className = 'topicNotesPanel';
  panel.id = 'topicNotesPanel';
  panel.hidden = true;
  const header = document.createElement('header');
  const title = document.createElement('h2');
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'textButton';
  const sidebar = createToolSidebar({panel, local: say, onDismiss: () => closePanel(false)});
  header.append(title, sidebar.swap, close);
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'textButton';
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.className = 'textButton';
  const view = document.createElement('div');
  view.className = 'topicNotesOutline';
  panel.append(header, status, retry, copy, view);
  button.setAttribute('aria-controls', panel.id);

  let current, previousActor;
  const memory = new Map(), retiring = new Map();
  const activeSessions = new Set();
  const ownerKey = () => {
    const owner = actor();
    return owner && JSON.stringify([origin(), owner]);
  };
  const permitted = session => ownerKey() === session.owner;
  const attached = session => current === session;
  const announce = (session, text, action = '') => {
    if (!attached(session)) return;
    status.textContent = text;
    status.hidden = !text;
    retry.hidden = action !== 'retry';
    copy.hidden = action !== 'copy';
  };
  const label = open => {
    const text = say('笔记', 'Notes');
    button.title = text;
    button.setAttribute('aria-label', text);
    button.setAttribute('aria-expanded', String(open));
    panel.setAttribute('aria-label', text);
    title.textContent = text;
    sidebar.refreshLabels();
    close.textContent = say('关闭', 'Close');
    retry.textContent = say('重试', 'Retry');
    copy.textContent = say('下载草稿', 'Download draft');
  };
  function remember(session) {
    const draft = session.next ? {next: session.next, revision: session.revision, attempt: session.attempt} : null;
    if (draft) memory.set(session.key, draft);
    else memory.delete(session.key);
    try {
      if (draft) sessionStorage.setItem(session.key, JSON.stringify(draft));
      else sessionStorage.removeItem(session.key);
      session.checkpointed = true;
    } catch { session.checkpointed = !draft; }
  }
  function restore(key) {
    try { return memory.get(key) ?? JSON.parse(sessionStorage.getItem(key)); }
    catch { return memory.get(key); }
  }
  function clearDrafts() {
    memory.clear();
    try {
      for (const key of Object.keys(sessionStorage)) if (key.startsWith(draftPrefix)) sessionStorage.removeItem(key);
    } catch { /* The browser can disable storage. */ }
  }
  addEventListener('beforeunload', event => {
    if ([...activeSessions].some(session => session.modified || (session.next && !session.checkpointed))) {
      event.preventDefault();
      event.returnValue = '';
    }
  });
  addEventListener('online', () => {
    if (current?.next) void save(current);
  });
  addEventListener('storage', event => {
    if ((event.key === topicCutColorPreference || event.key === null) && current?.frame) {
      current.port.postMessage({type: 'color-topic-cuts', enabled: topicCutColorEnabled()});
    }
  });

  async function save(session) {
    if (session.saving || session.blocked || !permitted(session)) return session.saving;
    session.saving = (async () => {
      while (session.next && permitted(session)) {
        const attempt = session.attempt ??= {revision: crypto.randomUUID(), document: session.next};
        remember(session);
        announce(session, say('正在保存…', 'Saving…'));
        try {
          const reply = await request(session.path, {method: 'POST', body: {revision: attempt.revision,
            expected_revision: session.revision, document: attempt.document}, timeout: 15_000});
          if (!permitted(session)) return;
          session.revision = reply.revision;
          session.attempt = null;
          if (session.next === attempt.document) session.next = null;
          remember(session);
        } catch (error) {
          session.blocked = error.status === 409;
          announce(session, error.message, session.blocked ? 'copy' : 'retry');
          return;
        }
      }
      announce(session, say('已保存', 'Saved'));
    })().finally(() => { session.saving = null; });
    return session.saving;
  }
  function received(session, data) {
    if (data?.type === 'flushed') {
      if (session.flushing?.id === data.id) session.flushing.finish();
      return;
    }
    if (!permitted(session)) return;
    if (data?.type === 'change' && data.document?.format === 'topic-outline-v1' && Array.isArray(data.document.blocks)) {
      session.modified = false;
      session.next = data.document;
      remember(session);
      clearTimeout(session.saveTimer);
      if (!session.blocked) {
        announce(session, say('正在保存…', 'Saving…'));
        session.saveTimer = setTimeout(() => void save(session), 350);
      }
    } else if (data?.type === 'checkpoint') {
      session.modified = data.pending === true;
    } else if (data?.type === 'loaded' || data?.type === 'error') {
      clearTimeout(session.loadTimer);
      session.ready = data.type === 'loaded';
      if (!session.ready) failed(session, say('编辑器载入失败。', 'Could not load the editor.'));
      else if (session.blocked) announce(session, say('笔记在另一处已更新。此页保留你的改动。', 'A newer note exists. Your draft is still here.'), 'copy');
      else if (session.next && session.opened) void save(session);
      else announce(session, '');
    } else if (data?.type === 'asset' && typeof data.id === 'string' && attached(session)) {
      const owned = () => attached(session) && permitted(session);
      void noteAsset(session.media, request, source, data.action, data.value, owned,
        value => fetchGuideAsset(value, session.subject)).then(result => {
        if (owned()) session.port.postMessage({type: 'asset-result', id: data.id, result});
      }, () => {
        if (owned()) session.port.postMessage({type: 'asset-result', id: data.id,
          error: say('未能保存或读取图片，请重试。', 'Could not save or load this image. Try again.')});
      });
    }
  }
  function flush(session) {
    if (!session.ready) return Promise.resolve();
    if (session.flushing) return session.flushing.done;
    const id = crypto.randomUUID();
    const done = new Promise(resolve => {
      const finish = () => {
        clearTimeout(timer);
        session.flushing = null;
        resolve();
      };
      const timer = setTimeout(finish, 900);
      session.flushing = {id, finish};
      session.port.postMessage({type: 'flush', id});
    });
    session.flushing.done = done;
    return done;
  }
  function release(session) {
    clearTimeout(session.loadTimer);
    session.loading?.abort();
    session.loading = null;
    session.port?.close();
    session.frame?.remove();
    session.frame = null;
    session.ready = false;
  }
  async function retire(session, sameOwner) {
    if (session.frame) session.frame.hidden = true;
    clearTimeout(session.saveTimer);
    if (sameOwner && session.opened) await flush(session);
    clearTimeout(session.saveTimer);
    release(session);
    if (sameOwner && session.opened && session.next) await save(session);
    activeSessions.delete(session);
  }
  function failed(session, message) {
    release(session);
    announce(session, message, 'retry');
  }
  async function load(session) {
    const loading = new AbortController();
    session.loading = loading;
    // Start fetching the static editor while the single Topic snapshot is read.
    const {frame, port, open} = outlineFrame({origin: origin(), title: say('Topic 大纲笔记', 'Topic outline notes'),
      editable: true, language: getLanguage(), mode: 'notes', onMessage: data => {
        if (!loading.signal.aborted) received(session, data);
      }});
    Object.assign(session, {frame, port});
    frame.className = 'topicNotesFrame';
    view.append(frame);
    announce(session, say('正在打开笔记…', 'Opening notes…'));
    session.loadTimer = setTimeout(() => {
      if (attached(session) && permitted(session)) {
        failed(session, say('笔记载入超时。', 'Notes took too long to open.'));
      }
    }, 20_000);
    try {
      const pending = retiring.get(session.key);
      if (pending) await pending;
      if (loading.signal.aborted || !attached(session) || !permitted(session)) return;
      const stored = await request(session.path, {fresh: true, signal: loading.signal});
      if (loading.signal.aborted || !attached(session) || !permitted(session)) return;
      Object.assign(session, {revision: stored.revision, next: null, attempt: null, blocked: false});
      const draft = restore(session.key);
      if (draft && JSON.stringify(draft.next) !== JSON.stringify(stored.document)) {
        session.next = draft.next;
        if (draft.attempt?.revision !== stored.revision) {
          session.attempt = draft.attempt;
          session.revision = draft.revision;
          session.blocked = draft.revision !== stored.revision;
        }
      } else if (draft) remember(session);
      open(session.next ?? stored.document);
    } catch (error) {
      if (!loading.signal.aborted && attached(session) && permitted(session)) failed(session, error.message);
    }
  }
  function closePanel(returnFocus = true) {
    if (!current) return;
    const session = current;
    panel.hidden = true;
    sidebar.show(false);
    label(false);
    if (returnFocus) button.focus({preventScroll: true});
    void flush(session).then(() => { if (session.next) void save(session); });
  }
  button.addEventListener('click', () => {
    if (!current) return;
    if (!panel.hidden) { closePanel(); return; }
    panel.hidden = false;
    sidebar.show(true);
    label(true);
    if (!current.opened) {
      current.opened = true;
      activeSessions.add(current);
      if (current.ready && current.next && !current.blocked) void save(current);
    }
    if (!current.frame) void load(current);
  });
  close.addEventListener('click', () => closePanel());
  retry.addEventListener('click', () => {
    if (!current) return;
    if (current.ready) void save(current);
    else {
      release(current);
      void load(current);
    }
  });
  copy.addEventListener('click', () => {
    if (!current?.next) return;
    const href = URL.createObjectURL(new Blob([JSON.stringify(current.next, null, 2)], {type: 'application/json'}));
    const link = document.createElement('a');
    link.href = href;
    link.download = 'topic-notes-draft.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  });
  return {
    refresh() {
      const owner = ownerKey();
      if (previousActor && previousActor !== owner) clearDrafts();
      previousActor = owner;
      const scope = topic();
      if (!scope && current && permitted(current) && questionToolTransitionPending()) return;
      const key = owner && scope && draftPrefix + JSON.stringify([owner, scope.id]);
      if (key !== current?.key || (key && (scope.subject !== current.subject || scope.course !== current.course))) {
        const old = current;
        const keepOpen = key && old && permitted(old) && !panel.hidden && questionToolTransitionPending();
        current = null;
        if (!keepOpen) {
          panel.hidden = true;
          sidebar.show(false);
        }
        if (old) {
          const done = retire(old, old.owner === owner);
          retiring.set(old.key, done);
          void done.finally(() => { if (retiring.get(old.key) === done) retiring.delete(old.key); });
        }
        if (key) {
          const query = '?' + new URLSearchParams({subject_id: scope.subject, topic_id: scope.id,
            ...(scope.course ? {course_id: scope.course} : {})});
          current = {key, owner, subject: scope.subject, course: scope.course, path: endpoint + query, media: endpoint + '/media' + query};
          if (keepOpen) {
            current.opened = true;
            activeSessions.add(current);
          }
          void load(current);
        }
      }
      button.hidden = !current;
      label(!panel.hidden);
    },
  };
}
