// Store complete exchanges independently. Concurrent tabs can append without
// replacing each other's Topic history or serializing editor/DOM objects.
let database, current;
const temporary = new WeakMap();

function openDatabase() {
  return database ??= new Promise((resolve, reject) => {
    const open = indexedDB.open('GraspMemoEdu.code-assistant', 1);
    open.onupgradeneeded = () => {
      const store = open.result.createObjectStore('turns', {autoIncrement:true});
      store.createIndex('scope', 'scope');
    };
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}

export function newThread(book, name, language) {
  const thread = {id:crypto.randomUUID(), name, language, dialogue:[]};
  book.threads.push(thread);
  return thread;
}

async function restore(book) {
  try {
    const db = await openDatabase();
    const turns = await new Promise((resolve, reject) => {
      const read = db.transaction('turns').objectStore('turns').index('scope').getAll(book.key);
      read.onsuccess = () => resolve(read.result);
      read.onerror = () => reject(read.error);
    });
    const byId = new Map();
    for (const {id, name, language, question, answer, snapshot} of turns) {
      if (!byId.has(id)) {
        const thread = {id, name, language, dialogue:[]};
        byId.set(id, thread);
        book.threads.push(thread);
      }
      book.selected = byId.get(id);
      book.selected.dialogue.push(question, answer);
      book.selected.snapshot = snapshot;
    }
  } catch { book.unavailable = true; }
}

export function topicThreads(key, owner, notify) {
  if (!key) { current = null; return; }
  if (current?.key !== key || current.owner !== owner) {
    const book = current = {owner, key, threads:[]};
    book.ready = restore(book).then(() => book.notify?.());
  }
  if (notify) current.notify = notify;
  return current;
}

export function temporaryThreads(target, owner) {
  if (temporary.get(target)?.owner !== owner) temporary.set(target, {owner, threads:[]});
  return temporary.get(target);
}

export async function recordExchange(book, thread, question, answer) {
  thread.dialogue.push(question, answer);
  if (!book.key) return;
  const {id, name, language, snapshot} = thread;
  try {
    const db = await openDatabase();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('turns', 'readwrite');
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error);
      tx.objectStore('turns').add({scope:book.key, id, name, language, question, answer, snapshot});
    });
  } catch { book.unavailable = true; }
}

// Match the Clipper conversation strip: scrollable tabs, close/undo,
// a pinned new-chat button and a single keyboard stop for the tab list.
export function conversationTabs({book, select, create, label, action, node, panel}) {
  const strip = node('div', 'conversation-tabs');
  const list = node('div', 'clipperTabs');
  list.setAttribute('role', 'tablist');
  list.setAttribute('aria-label', label('代码助手对话', 'Code conversations'));
  panel.id = 'code-conversation-panel';
  panel.setAttribute('role', 'tabpanel');
  const closed = [];
  const undo = action('↶', () => {
    const thread = closed.pop();
    if (thread) select(thread);
  }, 'restore-conversation-tab');
  const add = action('＋', create, 'new-conversation-tab');
  for (const [button, title] of [[undo, label('撤回关闭对话', 'Reopen closed conversation')],
    [add, label('新建对话', 'New conversation')]]) {
    button.title = title;
    button.setAttribute('aria-label', title);
  }
  strip.append(list, undo, add);
  function render(focus = false) {
    const threads = book.threads.filter(item => !closed.includes(item));
    const focused = list.contains(document.activeElement);
    list.replaceChildren();
    undo.hidden = !closed.length;
    let selected;
    threads.forEach((item, i) => {
      const first = item.dialogue[0]?.display || item.waiting?.display || label('新对话', 'New conversation');
      const title = first + ' · ' + item.name;
      const tab = action(title + (item.waiting ? label(' · 回复中', ' · Replying') : ''), () => select(item), '');
      const active = item === book.selected;
      tab.title = title;
      tab.id = 'code-thread-' + item.id;
      tab.tabIndex = active ? 0 : -1;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', panel.id);
      tab.setAttribute('aria-selected', String(active));
      if (active) {
        selected = tab;
        panel.setAttribute('aria-labelledby', tab.id);
      }
      tab.onkeydown = event => {
        const next = {ArrowLeft:(i + threads.length - 1) % threads.length, ArrowRight:(i + 1) % threads.length,
          Home:0, End:threads.length - 1}[event.key];
        if (Number.isInteger(next)) { event.preventDefault(); select(threads[next]); }
      };
      const group = node('div', 'conversation-tab');
      group.append(tab);
      if (threads.length > 1) {
        const close = action('×', () => {
          closed.push(item);
          select(active ? threads[i + 1] || threads[i - 1] : book.selected);
        }, 'close-conversation-tab');
        close.setAttribute('aria-label', label('关闭 ', 'Close ') + title);
        group.append(close);
      }
      list.append(group);
    });
    if (focus || focused) selected?.focus({preventScroll:true});
    selected?.parentElement.scrollIntoView({block:'nearest', inline:'nearest'});
  }
  return {strip, render, add};
}
