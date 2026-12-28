// Backups contain only existing user data. Never copy identity tokens, terminal
// bindings, cached server responses or pending submission/request records.
const prefix = 'graspmemoedu:';
const devicePreferences = new Set([
  ...['ui-language', 'appearance', 'page-style', 'autocomplete', 'typo-report-settings', 'selection-report-prompt',
    'topic-notes:color-cut', 'whiteboard-language', 'whiteboard-cas', 'whiteboard-tutor'].map(key => prefix + key),
  'notebook-theme', 'gme-reading-appearance', 'gme-reading-appearance-literature',
  'gme-reading-guide-width', 'gme-literature-voice', 'grasp-jp-romaji-live-convert', 'graspMemoEdu.optionCodeBlocks',
]);
const learnerPreferences = ['daily-goal', 'marking:enabled', 'clipper:enabled', 'extreme-focus',
  'course-topic-limit', 'hide-locked', 'hide-completed'];
const tuple = value => { try { const parsed = JSON.parse(value); return Array.isArray(parsed) ? parsed : []; } catch { return []; } };
const same = (value, expected) => expected.every((item, i) => value[i] === item);
const ownerTuple = ({origin, learner}) => [origin, learner];
const scoped = (key, start, owner) => key.startsWith(start) && same(tuple(key.slice(start.length)), owner);

export function portableKey(key, kind, scope) {
  const {origin, learner, role} = scope;
  if (typeof key !== 'string' || !learner || !origin) return false;
  if (kind === 'local') {
    if (devicePreferences.has(key) || key.startsWith('gme-literature-position-')) return true;
    if (learnerPreferences.some(name => key === prefix + name + ':' + learner)) return true;
    if (role === 'guest' && [ `avatar:${origin}:${learner}`, `${prefix}whiteboard-prefs:${learner}` ].includes(key)) return true;
    if (key === `${prefix}guest-demo:${origin}:${learner}`) return true;
    if (key.startsWith(`${prefix}catalog-root:${learner}:`) || scoped(key, prefix + 'careless:', [learner])) return true;
    if (scoped(key, prefix + 'focus-paused-topics:', ownerTuple(scope)) || scoped(key, prefix + 'topic-edit:', ownerTuple(scope))) return true;
    if (key.startsWith('topic-code-workbench:')) {
      const [actor, topic] = tuple(key.slice('topic-code-workbench:'.length));
      return typeof topic === 'string' && same(tuple(actor), ownerTuple(scope));
    }
    return key.startsWith(`${prefix}training:${learner}:draft:`) || key.startsWith(`${prefix}training:${learner}:proof-marks:`)
      || key.startsWith(`${prefix}papers:${learner}:draft:`);
  }
  if (kind !== 'session') return false;
  if (key.startsWith(`${prefix}draft:${origin}:${learner}:`)) return true;
  for (const type of ['review', 'atomic']) {
    const start = `${prefix}${type}:${origin}:${learner}:`;
    if (key.startsWith(start) && key.slice(start.length).includes(':draft:') && !key.endsWith(':submission')) return true;
  }
  if (key.startsWith(prefix + 'topic-note-draft:')) {
    const [actor, topic] = tuple(key.slice((prefix + 'topic-note-draft:').length));
    return typeof topic === 'string' && same(tuple(actor), ownerTuple(scope));
  }
  return key.startsWith(`${prefix}construction-practice:${learner}:`)
    || (key.startsWith(prefix + 'source-reader:') && key.includes(`:answer:${learner}:`));
}

export function storageEntries(storage, kind, scope) {
  return Array.from({length: storage.length}, (_, i) => storage.key(i))
    .filter(key => portableKey(key, kind, scope)).map(key => [key, storage.getItem(key)])
    .filter(([, value]) => value !== null);
}

const databases = {
  boards: {name: 'graspmemoedu-board-drafts', store: 'latest', owns: (key, value, scope) =>
    typeof key === 'string' && tuple(key)[0] === scope.learner && value?.version === 1 &&
    Number.isSafeInteger(value.revision) && value.revision > 0 && Array.isArray(value.objects) &&
    value.objects.every(row => typeof row?.key === 'string' && row.item && typeof row.item === 'object')},
  conversations: {name: 'GraspMemoEdu.code-assistant', store: 'turns', owns: (key, value, scope) =>
    scope.role === 'account' && same(tuple(value?.scope), ownerTuple(scope)) &&
    typeof value.id === 'string' && typeof value.name === 'string' && typeof value.language === 'string' &&
    value.question?.role === 'user' && typeof value.question.text === 'string' &&
    value.answer?.role === 'assistant' && typeof value.answer.text === 'string'},
};

async function openDatabase(spec) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(spec.name, 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(spec.store, spec.store === 'turns' ? {autoIncrement: true} : undefined);
      if (spec.store === 'turns') store.createIndex('scope', 'scope');
    };
    request.onsuccess = () => { request.result.onversionchange = () => request.result.close(); resolve(request.result); };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(Error('database_blocked'));
  });
}

async function transaction(spec, mode, run) {
  const db = await openDatabase(spec);
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(spec.store, mode);
      let result;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(tx.error || Error('transaction_aborted'));
      run(tx.objectStore(spec.store), value => { result = value; });
    });
  } finally { db.close(); }
}

async function databaseEntries(spec, scope) {
  return transaction(spec, 'readonly', (store, done) => {
    const rows = [], request = store.openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return done(rows);
      if (spec.owns(cursor.key, cursor.value, scope)) rows.push([cursor.key, cursor.value]);
      cursor.continue();
    };
  });
}

export async function collectLocalData(scope, local = localStorage, session = sessionStorage) {
  const storage = {local: storageEntries(local, 'local', scope), session: storageEntries(session, 'session', scope)};
  const records = {};
  for (const [name, spec] of Object.entries(databases)) records[name] = await databaseEntries(spec, scope);
  return {format: 'GraspMemoEdu-local-data', version: 1, scope, storage, records};
}

export function validateLocalData(data, scope) {
  if (data?.format !== 'GraspMemoEdu-local-data' || data.version !== 1 ||
      !same([data.scope?.origin, data.scope?.learner, data.scope?.role], [scope.origin, scope.learner, scope.role])) throw Error('scope');
  for (const kind of ['local', 'session']) {
    const entries = data.storage?.[kind];
    if (!Array.isArray(entries) || !entries.every(row => Array.isArray(row) && row.length === 2 &&
        portableKey(row[0], kind, scope) && typeof row[1] === 'string') || new Set(entries.map(row => row[0])).size !== entries.length) throw Error('invalid');
  }
  for (const [name, spec] of Object.entries(databases)) {
    const rows = data.records?.[name];
    if (!Array.isArray(rows) || !rows.every(row => Array.isArray(row) && row.length === 2 && spec.owns(row[0], row[1], scope))) throw Error('invalid');
  }
  return data;
}

// Preserve already present drafts. Conversation keys are browser-generated;
// compare complete exchanges rather than reusing keys from a different device.
async function mergeRecords(name, spec, rows, scope, active) {
  return transaction(spec, 'readwrite', (store, done) => {
    const request = store.openCursor(), existing = new Set();
    let added = 0;
    request.onsuccess = () => {
      if (!active()) { store.transaction.abort(); return; }
      const cursor = request.result;
      if (cursor) {
        if (name === 'boards') existing.add(cursor.key);
        else if (spec.owns(cursor.key, cursor.value, scope)) existing.add(JSON.stringify(cursor.value));
        cursor.continue();
        return;
      }
      for (const [key, value] of rows) {
        const identity = name === 'boards' ? key : JSON.stringify(value);
        if (existing.has(identity)) continue;
        existing.add(identity);
        if (name === 'boards') store.add(value, key);
        else store.add(value);
        added++;
      }
      done(added);
    };
  });
}

export async function importLocalData(data, scope, {local = localStorage, session = sessionStorage, active = () => true} = {}) {
  validateLocalData(data, scope);
  let imported = 0, skipped = 0;
  // Each database transaction is atomic; storage writes are individually
  // checkpointed. Retrying after an interruption skips committed entries.
  for (const [name, spec] of Object.entries(databases)) {
    if (!active()) throw Error('scope');
    const added = await mergeRecords(name, spec, data.records[name], scope, active);
    imported += added; skipped += data.records[name].length - added;
  }
  for (const [kind, storage] of [['local', local], ['session', session]]) {
    if (!active()) throw Error('scope');
    for (const [key, value] of data.storage[kind]) {
      // Settings are explicitly restored; draft and edit conflicts keep the current copy.
      if (storage.getItem(key) !== null && !devicePreferences.has(key)) { skipped++; continue; }
      storage.setItem(key, value); imported++;
    }
  }
  const styles = new Map(data.storage.local);
  const styleKey = prefix + 'page-style';
  if (!styles.has(styleKey)) {
    const theme = [styles.get(prefix + 'appearance'), styles.get('notebook-theme')]
      .find(value => ['light', 'dark'].includes(value));
    if (theme) {
      let previous;
      try { previous = JSON.parse(local.getItem(styleKey)); } catch { /* Invalid old preferences fall back to defaults. */ }
      local.setItem(styleKey, JSON.stringify({theme, font: previous?.font ?? 'default', size: previous?.size ?? '100'}));
    }
  }
  return {imported, skipped};
}

export function entryCount(data) {
  return [...Object.values(data.storage), ...Object.values(data.records)].reduce((total, rows) => total + rows.length, 0);
}
