const dbName = 'graspmemoedu-whiteboard';
const folderKey = 'directory';

function directoryHandle(value) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(dbName, 1);
    open.onupgradeneeded = () => open.result.createObjectStore('settings');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction('settings', value ? 'readwrite' : 'readonly');
      const settings = transaction.objectStore('settings');
      const action = value ? settings.put(value, folderKey) : settings.get(folderKey);
      transaction.oncomplete = () => { db.close(); resolve(action.result); };
      transaction.onabort = () => { db.close(); reject(transaction.error); };
    };
  });
}

export async function chooseWhiteboardFolder() {
  if (!window.showDirectoryPicker) throw Error('directory_unsupported');
  const root = await window.showDirectoryPicker({id: 'graspmemoedu-whiteboard', mode: 'readwrite'});
  await directoryHandle(root);
  return root;
}

export async function whiteboardFolder({readOnly = false, ask = false} = {}) {
  const root = await directoryHandle();
  if (!root) return await navigator.storage?.getDirectory?.() || null;
  const descriptor = {mode: readOnly ? 'read' : 'readwrite'};
  let permission = await root.queryPermission(descriptor);
  if (ask && permission === 'prompt') permission = await root.requestPermission(descriptor);
  return permission === 'granted' ? root : null;
}

async function questionFolder(root, key, create) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  const id = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
  const archive = await root.getDirectoryHandle('GraspMemoEdu-Whiteboards', {create});
  return archive.getDirectoryHandle(id, {create});
}

async function write(root, name, data) {
  const file = await root.getFileHandle(name, {create: true});
  const stream = await file.createWritable();
  try {
    await stream.write(data);
    await stream.close();
  } catch (error) {
    try { await stream.abort(); } catch {}
    throw error;
  }
}

export async function saveWhiteboard(root, key, snapshot, registers) {
  const question = await questionFolder(root, key, true);
  const image = `${new Date().toISOString().replaceAll(':', '-')}-${crypto.randomUUID()}.png`;
  await write(question, image, snapshot.png);
  await write(question, 'latest.json', JSON.stringify({image, scene: snapshot.scene, registers: [...registers]}));
}

export async function restoreWhiteboard(root, key) {
  try {
    const question = await questionFolder(root, key, false);
    const file = await (await question.getFileHandle('latest.json')).getFile();
    if (file.size > 24_000_000) throw Error('archive_too_large');
    const saved = JSON.parse(await file.text());
    if (!/^[0-9TZ.-]+-[\da-f-]{36}\.png$/i.test(saved.image || '')) throw Error('invalid_archive');
    try {
      await (await question.getFileHandle(saved.image)).getFile();
      return saved;
    } catch (error) {
      if (error.name === 'NotFoundError') return {...saved, imageMissing: true};
      throw error;
    }
  } catch (error) {
    if (error.name === 'NotFoundError') return null;
    throw error;
  }
}

// The browser exposes the selected directory's name, never its absolute OS path.
export async function whiteboardArchiveLocation() {
  const directory = await directoryHandle();
  return directory ? {directory, label: directory.name} : {directory: null, label: 'OPFS'};
}

const archiveName = 'GraspMemoEdu-Whiteboards';
const questionName = /^[a-f0-9]{64}$/;
const imageName = /^[0-9TZ.-]+-[\da-f-]{36}\.png$/i;
export const archiveBackupLimit = 96 * 1024 * 1024;

export async function archiveDirectory(root, create = false) {
  try { return await root.getDirectoryHandle(archiveName, {create}); }
  catch (error) { if (error.name === 'NotFoundError' && !create) return null; throw error; }
}

export async function archiveFiles(root) {
  const directory = await archiveDirectory(root), files = [];
  if (!directory) return files;
  for await (const [question, folder] of directory.entries()) {
    if (folder.kind !== 'directory' || !questionName.test(question)) continue;
    for await (const [name, handle] of folder.entries()) {
      if (handle.kind === 'file' && (name === 'latest.json' || imageName.test(name))) {
        files.push({path: `${question}/${name}`, file: await handle.getFile()});
      }
    }
  }
  return files.sort((a, b) => a.path.localeCompare(b.path));
}

function encodeFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export async function exportWhiteboardArchive(root) {
  const files = await archiveFiles(root);
  if (files.reduce((total, row) => total + row.file.size, 0) > archiveBackupLimit / 1.4) throw Error('too_large');
  const entries = [];
  for (const {path, file} of files) entries.push([path, await encodeFile(file)]);
  return {format: 'GraspMemoEdu-whiteboard-archive', version: 1, entries};
}

export function validateWhiteboardArchive(data) {
  if (data?.format !== 'GraspMemoEdu-whiteboard-archive' || data.version !== 1 || !Array.isArray(data.entries)) throw Error('invalid');
  const questions = new Map();
  let bytes = 0;
  for (const row of data.entries) {
    if (!Array.isArray(row) || row.length !== 2 || typeof row[0] !== 'string' || typeof row[1] !== 'string') throw Error('invalid');
    const [path, encoded] = row, [question, name, extra] = path.split('/');
    if (extra !== undefined || !questionName.test(question) || !(name === 'latest.json' || imageName.test(name))) throw Error('invalid');
    const decoded = atob(encoded);
    bytes += decoded.length;
    if (bytes > archiveBackupLimit / 1.4) throw Error('too_large');
    const files = questions.get(question) || new Map();
    if (files.has(name)) throw Error('invalid');
    const content = Uint8Array.from(decoded, char => char.charCodeAt(0));
    if (name === 'latest.json') {
      const saved = JSON.parse(new TextDecoder().decode(content));
      if (!imageName.test(saved?.image || '') || !saved.scene || !Array.isArray(saved.registers) || content.length > 24_000_000) throw Error('invalid');
    } else if (decoded.slice(0, 8) !== '\x89PNG\r\n\x1a\n') throw Error('invalid');
    files.set(name, content);
    questions.set(question, files);
  }
  return questions;
}

export async function importWhiteboardArchive(root, questions, active = () => true) {
  const archive = await archiveDirectory(root, true);
  let imported = 0, skipped = 0;
  for (const [question, files] of questions) {
    if (!active()) throw Error('scope');
    const folder = await archive.getDirectoryHandle(question, {create: true});
    // Copy missing files only. Save the index last; interrupted copies can be
    // resumed without replacing an existing drawing or index.
    const ordered = [...files].sort(([a], [b]) => Number(a === 'latest.json') - Number(b === 'latest.json'));
    for (const [name, content] of ordered) {
      if (!active()) throw Error('scope');
      try { await folder.getFileHandle(name); skipped++; continue; }
      catch (error) { if (error.name !== 'NotFoundError') throw error; }
      await write(folder, name, content);
      imported++;
    }
  }
  return {imported, skipped};
}
