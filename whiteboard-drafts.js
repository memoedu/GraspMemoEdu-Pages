import {inkJournal, wheel} from './whiteboard-runtime.js?v=37c0a959a3d9496c';
import {boardOwner, canRecallWhiteboards} from './whiteboard-account.js?v=37c0a959a3d9496c';
import {whiteboardFolder, restoreWhiteboard} from './whiteboard-archive.js?v=37c0a959a3d9496c';

let db;
async function database() {
  if (!globalThis.indexedDB) return;
  db ||= new Promise((resolve, reject) => {
    const open = indexedDB.open('graspmemoedu-board-drafts', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('latest');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => resolve(open.result);
  }).catch(error => { db = null; throw error; });
  return db;
}

async function draft(key, changes) {
  const storage = await database();
  if (!storage) return;
  return new Promise((resolve, reject) => {
    const transaction = storage.transaction('latest', changes ? 'readwrite' : 'readonly');
    const store = transaction.objectStore('latest');
    const read = store.get(key);
    let result;
    transaction.oncomplete = () => resolve(result);
    transaction.onabort = () => reject(transaction.error || Error('draft'));
    read.onsuccess = () => {
      result = read.result;
      if (!changes) return;
      if ((result?.revision ?? 0) !== changes.expected || (result && result.version !== 1)) {
        transaction.abort();
        return;
      }
      if (changes.backup && result?.objects?.length) store.put(result, changes.backup);
      result = {revision:changes.expected+1, objects:changes.objects, version:1, updated:Date.now()};
      store.put(result,key);
    };
  });
}

function questionOf(id, layer) {
  try {
    const parts = JSON.parse(id);
    if (parts[0] === 'question-attempt') return parts[1];
    // Earlier full-page drafts included the hash route and owner in their ID.
    if (layer && parts.length === 3 && parts[0] === boardOwner() && typeof parts[2] === 'string') return parts[2];
  } catch {}
  return id;
}

export async function whiteboardHistory(questionKey, currentKey) {
  if (!questionKey || !canRecallWhiteboards()) return [];
  const owner = boardOwner(), storage = await database();
  if (!storage) return [];
  const rows = await new Promise((resolve, reject) => {
    const request = storage.transaction('latest').objectStore('latest').openCursor();
    const entries = [];
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return resolve(entries);
      try {
        const [savedOwner, id, layer] = JSON.parse(cursor.key);
        if (savedOwner === owner && id !== currentKey && questionOf(id, layer) === questionKey && cursor.value.objects?.length)
          entries.push({id:cursor.key, layer, updated:cursor.value.updated || 0});
      } catch { /* Ignore unrelated legacy keys. */ }
      cursor.continue();
    };
  });
  if (owner !== boardOwner() || !canRecallWhiteboards()) return [];
  // Older submissions also stored their complete scene in the archive folder.
  // Keep those available when there is no corresponding local legacy draft.
  try {
    const root = await whiteboardFolder({readOnly:true});
    if (root) for (const layer of [false,true]) {
      if (rows.some(row => row.layer === layer && !row.updated)) continue;
      const archiveKey = layer ? JSON.stringify(['page-annotation',questionKey]) : questionKey;
      const saved = await restoreWhiteboard(root,archiveKey);
      if (saved?.scene?.items?.length) rows.push({id:JSON.stringify([owner,questionKey,layer]),layer,updated:0,archive:true});
    }
  } catch { /* A revoked archive directory must not hide local drafts. */ }
  return owner === boardOwner() && canRecallWhiteboards() ? rows.sort((a,b) => b.updated-a.updated) : [];
}

export function boardDraft(id, layer, host, message) {
  const key = JSON.stringify([boardOwner(), id, !!layer]);
  let editor, scale, raf, error, enabled = false, revision = 0;
  const controller = new AbortController();
  const {signal} = controller;
  const journal = inkJournal({
    layer,host,message:() => {error=true;message('write');},
    missing:count => {if (count) message('missing',count);},
    transform:positions => {void editor.send('viewport', positions).catch(()=>{});},
    persist:async (patch,objects) => {
      if(error || !globalThis.indexedDB) throw Error('draft');
      revision = (await draft(key, {expected:patch.expected, objects})).revision;
      return revision;
    },
  });
  function position() {
    if (!raf && layer && enabled) raf=requestAnimationFrame(()=>{raf=0;journal.view();});
  }
  if (layer) {
    window.addEventListener('scroll',position,{capture:true,passive:true,signal});
    window.addEventListener('resize',position,{signal});
    const observer = new ResizeObserver(position);
    observer.observe(document.body);
    signal.addEventListener('abort',()=>observer.disconnect());
  }
  return {
    position,
    flush: () => journal.flush(),
    dispose(){controller.abort();cancelAnimationFrame(raf);},
    async restore(port) {
      editor=port;
      await editor.ready;
      if (!editor.supports('viewport')) return false;
      let saved;
      try {
        saved = await draft(key);
        if (saved) {
          revision = saved.revision;
          await port.send('restore',journal.scene(saved));
        }
      } catch {error=true;message('read');}
      enabled=true;
      position();
      return !!saved;
    },
    async recall(entry, questionKey) {
      const owner = boardOwner();
      const [savedOwner, savedId, savedLayer] = JSON.parse(entry.id);
      const permitted = () => canRecallWhiteboards() && owner === boardOwner() && savedOwner === owner &&
        savedLayer === !!layer && questionOf(savedId, savedLayer) === questionKey && questionOf(id, layer) === questionKey;
      if (!permitted() || !enabled || error || signal.aborted) throw Error('history');
      await journal.flush();
      let saved;
      if (entry.archive) {
        const root = await whiteboardFolder({readOnly:true});
        const archive = root && await restoreWhiteboard(root,layer ? JSON.stringify(['page-annotation',questionKey]) : questionKey);
        const scene = archive?.scene;
        if (scene?.version === 1) saved = {objects:scene.items.map((item,index)=>({key:scene.keys?.[index] || crypto.randomUUID(),item}))};
      } else saved = await draft(entry.id);
      if (!permitted() || signal.aborted || !saved?.objects?.length) throw Error('history');
      const backup = JSON.stringify([owner, JSON.stringify(['question-attempt', questionKey, crypto.randomUUID()]), !!layer]);
      const restored = await draft(key, {expected:revision, objects:saved.objects, backup});
      revision = restored.revision;
      if (!permitted() || signal.aborted) throw Error('history');
      await editor.send('restore', journal.scene(restored));
      if (layer) journal.relocate();
      position();
    },
    receive(data) {
      if(data.inkScale) {scale=data.inkScale;journal.scale(scale);}
      if(data.change && enabled) journal.change(data.change);
      if(data.wheel && layer) wheel(data.wheel,host);
      if(data.pass !== undefined && layer) host.style.pointerEvents=data.pass?'none':'';
    },
  };
}
