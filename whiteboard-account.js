const extension = 'gdejildelbenfhefjohighebigmnmame';
const editors = new Set();
export const boardOwner = () => owner || 'guest';
let historyAllowed = false;
export const canRecallWhiteboards = () => historyAllowed;
let owner, generation = 0, transport, diagnosticTransport, preferences = {}, pending = {}, request;
const uploadKey = () => 'graspmemoedu:recognition-upload:' + owner;
export function recognitionUploadIdentity() {
  let consent;
  try { consent = owner && localStorage.getItem(uploadKey()) || undefined; } catch {}
  return {owner, auto:!!consent, consent};
}
export function setRecognitionUpload(enabled) {
  if (!owner) return false;
  try {
    if (enabled === true) localStorage.setItem(uploadKey(), crypto.randomUUID());
    else localStorage.removeItem(uploadKey());
  }
  catch { return false; }
  return recognitionUploadIdentity().auto;
}
export function uploadRecognitionDiagnostic({id, envelope, owner:expected, automatic, consent}) {
  if (!diagnosticTransport || !owner || expected !== owner || (automatic && (!consent || recognitionUploadIdentity().consent!==consent)))
    throw Error('Whiteboard identity or upload preference changed.');
  return diagnosticTransport('whiteboard/feedback', {method:'POST', body:{id,envelope,automatic}, timeout:125000});
}
const preferenceKey = () => 'graspmemoedu:whiteboard-prefs:' + owner;
const getSaved = () => {
  try { return JSON.parse(localStorage.getItem(preferenceKey())) || {}; } catch { return {}; }
};
function saveLocal() {
  try { localStorage.setItem(preferenceKey(), JSON.stringify({preferences, pending})); } catch {}
}
const send = async message => {
  if (location.origin !== 'https://memoedu.github.io' || !location.pathname.startsWith('/GraspMemoEdu-Pages/')) return;
  try { return await globalThis.chrome?.runtime?.sendMessage(extension, {board: 1, ...message}); } catch {}
};
// The extension keeps the personal API key and returns only transcription.
export async function personalBoardRecognition(body,signal) {
  signal?.throwIfAborted();
  const response=await send({personalRecognition:body});
  signal?.throwIfAborted();
  if(!response?.personal) return null;
  if(response.error) throw Error(response.error);
  if(typeof response.data?.latex!=="string") throw Error("Invalid personal recognition response.");
  return {status:"ready",answer:response.data.latex,...response.data};
}
function apply() {
  for (const editor of editors) editor(preferences);
}

export function setBoardIdentity(access, call) {
  historyAllowed = access?.role === 'account' && access.is_advanced_learner === true;
  const next = access?.learner_id || '';
  diagnosticTransport = next ? call : undefined;
  const remote = next && access?.role === 'account' ? call : undefined;
  if (owner === next && transport === remote) return;
  owner = next;
  generation++;
  request = null;
  transport = remote;
  const saved = getSaved();
  preferences = saved.preferences || {};
  pending = saved.pending || {};
  apply();
  if (transport) queueMicrotask(() => synchronize(true));
}

export const currentBoardPreferences = () => ({...preferences});
export function boardPreferences(changes) {
  Object.assign(preferences, changes);
  Object.assign(pending, changes);
  apply();
  saveLocal();
  void synchronize(false);
}

export function observeBoard(editor) {
  editors.add(editor);
  editor(preferences);
  return () => editors.delete(editor);
}

async function synchronize(link) {
  if (!transport || request) return;
  const epoch = generation;
  const changes = {...pending};
  request = epoch;
  try {
    const grant = link && (await send({probe:true}))?.connect === true;
    if (generation !== epoch) return;
    const result = await transport('whiteboard/account', {method:'POST', body:{changes,grant}, timeout:11000});
    if (generation !== epoch) return;
    for (const key of Object.keys(changes)) if (pending[key] === changes[key]) delete pending[key];
    preferences = {...result.preferences,...pending};
    apply();
    saveLocal();
    if (grant && result.grant) await send({grant:result.grant});
    if (Object.keys(pending).length) queueMicrotask(() => synchronize(false));
  } catch { /* Retry dirty fields on reconnect. Writing never waits on a server. */ }
  finally { if (request === epoch) request = null; }
}

if (globalThis.window?.addEventListener) {
  window.addEventListener('online', () => synchronize(true));
  window.addEventListener('focus', () => synchronize(true));
}
