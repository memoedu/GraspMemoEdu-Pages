import {inkJournal, wheel} from './whiteboard-runtime.js?v=ff3efbad21a26939';
import {boardOwner} from './whiteboard-account.js?v=ff3efbad21a26939';

let db;
async function draft(key, changes) {
  if (!globalThis.indexedDB) return;
  db ||= new Promise((resolve, reject) => {
    const open = indexedDB.open('graspmemoedu-board-drafts', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('latest');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => resolve(open.result);
  }).catch(error => { db = null; throw error; });
  const database = await db;
  return new Promise((resolve, reject) => {
    const transaction = database.transaction('latest', changes ? 'readwrite' : 'readonly');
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
      result = {revision:changes.expected+1, objects:changes.objects, version:1};
      store.put(result,key);
    };
  });
}

export function boardDraft(id, layer, host, message) {
  const key = JSON.stringify([boardOwner(), id, !!layer]);
  let editor, scale, raf, error, enabled = false;
  const controller = new AbortController();
  const {signal} = controller;
  const journal = inkJournal({
    layer,host,message:() => {error=true;message('write');},
    missing:count => {if (count) message('missing',count);},
    transform:positions => {void editor.send('viewport', positions).catch(()=>{});},
    persist:async (patch,objects) => {
      if(error || !globalThis.indexedDB) throw Error('draft');
      return (await draft(key, {expected:patch.expected, objects})).revision;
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
    dispose(){controller.abort();cancelAnimationFrame(raf);},
    async restore(port) {
      editor=port;
      await editor.ready;
      if (!editor.supports('viewport')) return false;
      let saved;
      try {
        saved = await draft(key);
        if (saved) await port.send('restore',journal.scene(saved));
      } catch {error=true;message('read');}
      enabled=true;
      position();
      return !!saved;
    },
    receive(data) {
      if(data.inkScale) {scale=data.inkScale;journal.scale(scale);}
      if(data.change && enabled) journal.change(data.change);
      if(data.wheel && layer) wheel(data.wheel,host);
      if(data.pass !== undefined && layer) host.style.pointerEvents=data.pass?'none':'';
    },
  };
}
