import {getLanguage} from './i18n.js?v=b2f0c8ec9e02f1a3';
import {outlineFrame} from './outline-frame.js?v=b2f0c8ec9e02f1a3';
import {noteAsset} from './topic-note-media.js?v=b2f0c8ec9e02f1a3';

const say = (zh, en) => getLanguage() === 'en' ? en : zh;
const endpoint = 'progressive-reading/topic-notes';
const draftPrefix = 'graspmemoedu:topic-note-draft:';

export function installTopicNotes({button, shell, request, origin, actor, topic, source}) {
  const panel = document.createElement('aside');
  panel.className = 'topicNotesPanel';
  panel.id = 'topicNotesPanel';
  panel.hidden = true;
  const header = document.createElement('header');
  const title = document.createElement('h2');
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'textButton';
  header.append(title, close);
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
  shell.append(panel);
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
    document.body.classList.toggle('topicNotesOpen', open);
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
      if (!session.ready) announce(session, say('编辑器载入失败。', 'Could not load the editor.'), 'retry');
      else if (session.blocked) announce(session, say('笔记在另一处已更新。此页保留你的改动。', 'A newer note exists. Your draft is still here.'), 'copy');
      else if (session.next) void save(session);
      else announce(session, '');
    } else if (data?.type === 'asset' && typeof data.id === 'string' && attached(session)) {
      const owned = () => attached(session) && permitted(session);
      void noteAsset(session.media, request, source, data.action, data.value, owned).then(result => {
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
    session.port?.close();
    session.frame?.remove();
    session.frame = null;
    session.ready = false;
  }
  async function retire(session, sameOwner) {
    if (session.frame) session.frame.hidden = true;
    clearTimeout(session.saveTimer);
    if (sameOwner) await flush(session);
    clearTimeout(session.saveTimer);
    release(session);
    if (sameOwner && session.next) await save(session);
    activeSessions.delete(session);
  }
  async function load(session) {
    announce(session, say('正在打开笔记…', 'Opening notes…'));
    try {
      await retiring.get(session.key);
      if (!attached(session) || !permitted(session)) return;
      const stored = await request(session.path, {fresh: true});
      if (!attached(session) || !permitted(session)) return;
      session.revision = stored.revision;
      const draft = restore(session.key);
      if (draft && JSON.stringify(draft.next) !== JSON.stringify(stored.document)) {
        session.next = draft.next;
        if (draft.attempt?.revision !== stored.revision) {
          session.attempt = draft.attempt;
          session.revision = draft.revision;
          session.blocked = draft.revision !== stored.revision;
        }
      } else if (draft) remember(session);
      const {frame, port} = outlineFrame({origin: origin(), title: say('Topic 大纲笔记', 'Topic outline notes'),
        document: session.next ?? stored.document, editable: true, language: getLanguage(), mode: 'notes',
        onMessage: data => received(session, data)});
      Object.assign(session, {frame, port});
      frame.className = 'topicNotesFrame';
      view.append(frame);
      session.loadTimer = setTimeout(() => {
        announce(session, say('编辑器载入超时。', 'The editor timed out.'), 'retry');
      }, 15_000);
    } catch (error) {
      if (permitted(session)) announce(session, error.message, 'retry');
    }
  }
  function closePanel() {
    if (!current) return;
    const session = current;
    panel.hidden = true;
    label(false);
    button.focus({preventScroll: true});
    void flush(session).then(() => { if (session.next) void save(session); });
  }
  button.addEventListener('click', () => {
    if (!current) return;
    if (!panel.hidden) { closePanel(); return; }
    panel.hidden = false;
    label(true);
    if (!current.frame && !current.opened) {
      current.opened = true;
      activeSessions.add(current);
      void load(current);
    }
  });
  close.addEventListener('click', closePanel);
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
      const key = owner && scope && draftPrefix + JSON.stringify([owner, scope.id]);
      if (key !== current?.key) {
        const old = current;
        current = null;
        panel.hidden = true;
        if (old) {
          const done = retire(old, old.owner === owner);
          retiring.set(old.key, done);
          void done.finally(() => { if (retiring.get(old.key) === done) retiring.delete(old.key); });
        }
        if (key) {
          const query = '?' + new URLSearchParams({subject_id: scope.subject, topic_id: scope.id});
          current = {key, owner, path: endpoint + query, media: endpoint + '/media' + query};
        }
      }
      button.hidden = !current;
      label(!panel.hidden);
    },
  };
}
