import {prepareAudioPlayback} from './audio-playback.js?v=bf1f759d5947c657';
import {codeCopyControls, copySelection} from './code-clipboard.js?v=bf1f759d5947c657';
import {getLanguage} from './i18n.js?v=bf1f759d5947c657';
import {mountTutorPoints} from './clipper-tutor-points.js?v=bf1f759d5947c657';
import {vocabularyChanged} from './vocabulary.js?v=bf1f759d5947c657';
import {isTerm} from './vocabulary-text.js?v=bf1f759d5947c657';

// The distribution contains the same Workflow assembly and chat editor shipped to WebView2.
const base=new URL('./vendor/knowledge-clipper/',import.meta.url);
const frameUrl=new URL('index.html',base);
frameUrl.searchParams.set('v', new URL(import.meta.url).searchParams.get('v'));
const chatUrl = new URL('chat/index.html', base);
chatUrl.search = frameUrl.search;
const readingStyle = new URL('./clipper.css?v=bf1f759d5947c657', import.meta.url);
let activeAudio, audioOwner, pendingAudioOwner, latestPlayback=0, playbackRequest=0;
let rules;
const tx=(zh,en)=>getLanguage()==='en'?en:zh;
function loadRules(request) {
  return rules ||= request('clipper/rules').catch(error => { rules = null; throw error; });
}
export function warmFloating(request, preferences) {
  return Promise.all([preferences(), loadRules(request)]);
}
function stopAudio(){
  if (!activeAudio) return;
  const audio = activeAudio;
  activeAudio = null;
  audioOwner = null;
  audio.pause();
  URL.revokeObjectURL(audio.src);
}
async function startRecording(data, owner, ticket, live) {
  const {blobFrom} = await import(new URL('storage.js', base));
  const {blob} = await prepareAudioPlayback(blobFrom(data.data, data.mime));
  if (ticket !== playbackRequest || !live()) return;
  pendingAudioOwner = null;
  stopAudio();
  audioOwner = owner;
  const audio = new Audio(URL.createObjectURL(blob));
  activeAudio = audio;
  audio.addEventListener('ended', () => { if (activeAudio === audio) stopAudio(); }, {once: true});
  try { await audio.play(); } catch(error) {
    if (activeAudio === audio) stopAudio();
    if (ticket === playbackRequest && live()) throw error;
    return;
  }
  if (!live() && activeAudio === audio) stopAudio();
  return () => { if (activeAudio === audio) stopAudio(); };
}

function styleReadingFrame(frame, panel) {
  const doc = frame.contentDocument;
  if (!doc || ![frameUrl.href, chatUrl.href].includes(doc.URL) || doc.documentElement.classList.contains('clipperReadingFrame')) return;
  const reading = [...document.querySelectorAll('#lessonContent .courseContent,#portalContent .courseContent')]
    .find(node => node.getClientRects().length) || document.body;
  const text = getComputedStyle(reading), theme = panel.ownerDocument.defaultView.getComputedStyle(panel);
  const root = doc.documentElement;
  root.classList.add('clipperReadingFrame');
  root.classList.toggle('clipperChatFrame', doc.URL === chatUrl.href);
  const typography = {font: text.fontFamily, size: text.fontSize, leading: text.lineHeight,
    ink: text.color, heading: theme.getPropertyValue('--ma-navy'), paper: theme.getPropertyValue('--clipper-surface'),
    border: theme.getPropertyValue('--clipper-line'), accent: theme.getPropertyValue('--clipper-accent'),
    tint: theme.getPropertyValue('--clipper-tint')};
  for (const [key, value] of Object.entries(typography)) root.style.setProperty('--reader-' + key, value);
  const link = doc.createElement('link');
  link.rel = 'stylesheet';
  link.href = readingStyle.href;
  doc.head.append(link);
  if (doc.URL === frameUrl.href) {
    const styleEditor = editor => { if (editor?.localName === 'iframe') styleReadingFrame(editor, panel); };
    doc.addEventListener('load', event => styleEditor(event.target), true);
    doc.querySelectorAll('iframe').forEach(styleEditor);
  }
  return link;
}
// One isolated Clipper view owns both messages and the composer. The outer
// document supplies its local bridge without starting the full study app.
export function codeConversation(container, submit) {
  const host = createFrame();
  host.className = 'codeChatHost';
  host.title = tx('代码助手对话', 'Code conversation');
  host.style.visibility = 'hidden';
  const listeners = new Set(), entries = new WeakMap();
  const limit = 1800;
  const model = {id:'code', name:tx('代码助手', 'Code assistant'), efforts:[]};
  let draftId = crypto.randomUUID(), thread, placeholder, inner, styled, focusPending;
  function notify(data) {
    listeners.forEach(receive => receive({data}));
  }
  function publish() {
    const messages = thread.dialogue.map(message);
    if (thread.waiting) messages.push(message(thread.waiting));
    // Keep the next draft editable during a reply, but withhold the send target.
    notify({draftId, conversationId:thread.id, study:true, messages, total:messages.length,
      tabs:[{id:thread.id, title:host.title}], cards:[], model:model.id, models:thread.waiting ? [] : [model], types:[], attachments:[],
      proposals:[], exportStatus:{}, input:thread.draft || '', busy:false,
      status:thread.waiting ? tx('正在回答…', 'Thinking…') : ''});
  }
  function send(text) {
    if (host.inert || thread.waiting || !text?.trim() || text.length > limit || !host.isConnected) return;
    const previous = thread.draft;
    // A fresh draft on the same conversation resets Clipper's controlled value
    // without replacing the focused textarea or its transcript.
    thread.draft = '';
    draftId = crypto.randomUUID();
    if (submit(text) === false) {
      thread.draft = previous;
      publish();
    }
  }
  function receive({command, conversationId, text, input, clientCommandId}) {
    if (command === 'ready') publish();
    if (conversationId === thread.id) {
      if (command === 'input') thread.draft = text;
      if (command === 'send') {
        send(input);
        focusPending = document.activeElement;
      }
    }
    if (clientCommandId) notify({kind:'commandAcknowledged', requestId:clientCommandId});
  }
  function syncPrompt() {
    const field = inner?.querySelector('.composer textarea');
    // Clipper mounts a new panel on tab changes. Don't focus the outgoing
    // field, or reveal the default workspace while the first view is loading.
    if (!styled || !field || !inner.getElementById('conversation-' + thread.id)) return;
    if (field.placeholder !== placeholder) {
      field.maxLength = limit;
      field.placeholder = placeholder;
      field.setAttribute('aria-label', placeholder);
    }
    const headers = '.message-body [data-streamdown="code-block-header"]:not(:has(.sourceCodeAction))';
    for (const header of inner.querySelectorAll(headers)) {
      const block = header.closest('[data-streamdown="code-block"]');
      if (block) codeCopyControls(header, () => block.querySelector('pre code'), block.dataset.language);
    }
    const button = inner.querySelector('.composer-actions button.primary');
    if (button && getLanguage() === 'en' && button.textContent !== 'Send') button.textContent = 'Send';
    host.inert = false;
    host.style.visibility = 'visible';
    if (focusPending && !field.disabled) {
      if (focusPending === document.activeElement) field.focus({preventScroll:true});
      focusPending = null;
    }
  }
  function connect() {
    const doc = host.contentDocument;
    doc.body.style.cssText = 'margin:0';
    host.contentWindow.knowledgeClipperEditor = {
      addEventListener: (_, fn) => listeners.add(fn),
      removeEventListener: (_, fn) => listeners.delete(fn),
      postMessage: receive,
    };
    const frame = doc.createElement('iframe');
    frame.title = host.title;
    frame.style.cssText = 'display:block;width:100%;height:100vh;min-height:0;border:0';
    frame.addEventListener('load', () => {
      const failed = () => host.replaceWith(tx('对话加载失败，请重新打开代码助手。', 'Chat failed to load. Reopen the assistant.'));
      const style = styleReadingFrame(frame, container);
      if (!style || !frame.contentDocument.getElementById('root')) return failed();
      inner = frame.contentDocument;
      inner.documentElement.classList.add('codeChatThread');
      inner.addEventListener('copy', copySelection, true);
      style.onload = () => {
        styled = true;
        syncPrompt();
      };
      style.onerror = failed;
      new MutationObserver(syncPrompt).observe(inner.getElementById('root'), {
        childList:true, subtree:true, attributes:true, attributeFilter:['disabled'],
      });
      inner.addEventListener('keydown', event => {
        if (event.key === 'Escape') container.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true}));
        if (event.key !== 'Enter' || !event.target.matches('.composer textarea')) return;
        event.stopPropagation();
        if (event.isComposing || event.keyCode === 229 || event.shiftKey) return;
        event.preventDefault();
        send(event.target.value);
      }, true);
      syncPrompt();
    }, {once:true});
    frame.src = chatUrl;
    doc.body.replaceChildren(frame);
  }
  function message(entry) {
    if (entries.has(entry)) return entries.get(entry);
    const {role, display, text} = entry;
    const raw = display || text;
    // Normalize bracket math only outside fenced and inline code.
    const displayText = raw.replace(/(`+|~{3,})[\s\S]*?\1|\\\((.+?)\\\)|\\\[([\s\S]+?)\\\]/g,
      (all, code, inline, block) => code ? all : inline ? '$' + inline + '$' : '\n$$\n' + block + '\n$$\n');
    const result = {id:crypto.randomUUID(), role, parts:[{kind:'text', text:raw, displayText}],
      status:'completed', typeId:'fast-answer', createdAt:new Date().toISOString()};
    entries.set(entry, result);
    return result;
  }
  return {
    render(item, hint) {
      // The bridge delivers tab changes asynchronously. Keep the old panel
      // painted but never submit its text against the new code snapshot.
      if (item !== thread) host.inert = true;
      thread = item;
      placeholder = hint;
      if (!host.parentNode) {
        host.addEventListener('load', connect, {once:true});
        container.append(host);
      } else {
        publish();
        syncPrompt();
      }
    },
    focus() {
      focusPending = document.activeElement;
      syncPrompt();
    },
  };
}

// Populate a new editor through the shared editing commands. Reopening a local
// draft must preserve subsequent edits, added cards and export receipts.
async function seedCards(frame, owner, source, live) {
  const editor = frame.contentWindow.knowledgeClipperEditor;
  let view;
  const receive = event => { if (event.data?.draftId) view = event.data; };
  editor.addEventListener('message', receive);
  try {
    await editor.postMessage({command:'ready'});
    for (const [index, card] of source.cards.entries()) {
      if (!live()) return;
      if (index) await editor.postMessage({command:'addCard'});
      await editor.postMessage({command:'editCard', cardId:view.cards[index].id,
        typeId:card.type_id, front:card.front, back:card.back});
      if (view.cards[index].front !== card.front || view.cards[index].back !== card.back) {
        throw new Error(tx('卡片载入失败，请从队列重新打开。', 'Reopen this draft from the queue.'));
      }
    }
    const db = await archive(owner);
    try { await db.put('meta', 'queue:' + source.id, view.draftId); }
    finally { db.close(); }
  } finally { editor.removeEventListener('message', receive); }
}

async function archive(owner){const {localArchive}=await import(new URL('storage.js',base));return localArchive(owner);}
async function play(owner, key, enabled = true, live = () => true) {
  const ticket = enabled ? ++playbackRequest : null;
  if (enabled) pendingAudioOwner = owner;
  let db;
  try {
    db = await archive(owner);
    const data = await db.get('recordings', key);
    if (!data) throw new Error(tx('原录音已不可用。','The original recording is unavailable.'));
    if (!live() || (enabled && ticket !== playbackRequest)) return false;
    await db.put('meta', 'lastRecording', key);
    if (enabled) {
      try { await startRecording(data, owner, ticket, live); }
      catch { throw new Error(tx('浏览器暂停了播放，可点「播放原录音」。','Press Play recording to start audio.')); }
    }
    return true;
  } finally {
    db?.close();
    if (ticket === playbackRequest) pendingAudioOwner = null;
  }
}
export async function playVocabularyRecording(data, live) {
  if (!live()) return;
  const ticket = ++playbackRequest;
  pendingAudioOwner = null;
  return startRecording(data, null, ticket, live);
}
export function pauseClipperRecording(owner) {
  if (owner && owner === pendingAudioOwner) {
    playbackRequest++;
    pendingAudioOwner = null;
  }
  if (owner && owner === audioOwner) stopAudio();
}
export async function replayRecording(owner){
  if(!owner)return;
  const db=await archive(owner);
  try{const key=await db.get('meta','lastRecording');if(key)await play(owner,key);}
  finally{db.close();}
}

export async function captureMarkedImages(assets) {
  const {images} = await collect({assets});
  return images.map(image => image.data);
}
export async function clipperPng(input){
  const bitmap = input instanceof Blob ? await createImageBitmap(input) : null;
  const image = bitmap || input;
  try {
    if (!bitmap && !image.complete) await image.decode();
    const width = bitmap ? image.width : image.naturalWidth;
    const height = bitmap ? image.height : image.naturalHeight;
    if (!width || !height || width * height > 24000000) {
      throw new Error(tx('图片无法读取或尺寸过大。','Image unavailable or too large.'));
    }
    if (bitmap && input.type === 'image/png') return input;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d').drawImage(image, 0, 0);
    try { return await new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(), 'image/png')); }
    catch { throw new Error(tx('当前图片来源不允许读取。可选择本地图片继续。','This image cannot be read. Choose a local image to continue.')); }
  } finally { bitmap?.close(); }
}

async function collect(source){
  async function image(data, bytes) {
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return {data, role: 'question', hash: [...new Uint8Array(digest)].map(v=>v.toString(16).padStart(2,'0')).join('')};
  }
  let images = [];
  if (source.tutorImages?.length) {
    // The tutor-context endpoint already validated these PNGs and encoded them for transport.
    images = await Promise.all(source.tutorImages.map(data =>
      image(data, Uint8Array.from(atob(data), char => char.charCodeAt(0)))));
  } else if (source.assets?.length) {
    const {encoded} = await import(new URL('storage.js',base));
    images = await Promise.all(source.assets.map(async asset => {
      const blob = await clipperPng(asset);
      const [data, bytes] = await Promise.all([encoded(blob), blob.arrayBuffer()]);
      return image(data, bytes);
    }));
  }
  const resolve=value=>(value||'').replace(/\(clipper-image:(\d+)\)/g,(all,id)=>images[id]?'(asset:'+images[id].hash+')':all);
  return {images,source:{title:source.title,route:source.route,text:resolve(source.text),prefix:resolve(source.prefix),suffix:resolve(source.suffix),isImage:source.isImage,
    tutor:source.tutor,tutorTask:source.tutorTask,wholeBlock:source.wholeBlock}};
}
function createFrame() {
  const frame = document.createElement('iframe');
  frame.title = tx('零碎知识简藏操作页','Knowledge Clipper workspace');
  frame.className = 'clipperFeatureFrame';
  frame.allow = 'clipboard-read; clipboard-write; autoplay';
  frame.src = frameUrl;
  return frame;
}

export function prepareClipperFrame() {
  const frame = createFrame();
  frame.hidden = true;
  frame.addEventListener('load', () => {
    frame.contentWindow.postMessage({kind: 'knowledge-clipper:warm'}, frameUrl.origin);
  }, {once: true});
  document.body.append(frame);
  return frame;
}

let clozeFrame;
export async function splitClipperCloze(source, {from, to}) {
  clozeFrame ??= new Promise((resolve, reject) => {
    const frame = createFrame();
    frame.hidden = true;
    const failed = () => {
      frame.remove();
      reject(new Error(tx('挖空工具加载失败，请重试。', 'The cloze tool could not load. Try again.')));
    };
    frame.addEventListener('load', () => {
      clearTimeout(timer);
      const split = frame.contentWindow?.knowledgeClipperSplitCloze;
      if (split) resolve(split);
      else failed();
    }, {once: true});
    const timer = setTimeout(failed, 15000);
    document.body.append(frame);
  }).catch(error => { clozeFrame = undefined; throw error; });
  try {
    return await (await clozeFrame)(source, from, to - from);
  } catch (error) {
    throw new Error(String(error.message || error).split('\n')[0]
      .replace(/^System\.IO\.InvalidDataException: /, ''));
  }
}

export async function mountFloating(session,{request,identity,preferences,language}){
  const {background, report} = session;
  const owner=identity(), epoch=session.kind==='read'?++latestPlayback:latestPlayback;
  const live=()=>!!owner&&identity()===owner&&!session.closed;
  if(!live())return;
  let prefs, defaults, material, source, prepareFirstQuestion;
  let seed = session.source.cards?.length > 0;
  async function localDraft() {
    if (!seed) return;
    const db = await archive(owner);
    try {
      const id = await db.get('meta', 'queue:' + session.source.id);
      if (id && await db.get('sessions', id)) { savedId = id; seed = false; }
    } finally { db.close(); }
  }
  const startup = Promise.all([warmFloating(request, preferences), collect(session.source), localDraft()])
    .then(([[settings, rules], captured]) => {
      prefs = settings; defaults = rules; material = captured; source = material.source;
      prepareFirstQuestion = Boolean(source.tutor);
    });
  const frame = session.frame || createFrame();
  const layout = session.panel?.ownerDocument.createElement('div');
  if (layout) {
    layout.className = 'clipperFrameLayout';
  }
  let channel, savedId = session.savedId ?? null, tutor, connectedDocument, frameLoad = 0, recording, state;
  function reportState(update, done) {
    state = {...state, ...update};
    report({...state, done, savedId, replay: recording && livePlayback() ? () => play(owner, recording, true, livePlayback) : null});
  }
  const livePlayback = () => owner === identity() && epoch === latestPlayback;
  const tutorPoints=()=>tutor??=mountTutorPoints(layout,{archive:()=>archive(owner),request,live,language,
    timeout:prefs.values.contentTimeoutSeconds*1000+5000,studyAuthoring:prefs.studyAuthoring,
    cardsPerPoint:prefs.values.studyCardsPerPoint});
  session.pause=()=>pauseClipperRecording(owner);
  session.dispose=()=>{if (!background) session.pause();channel?.close();tutor?.dispose();frame.remove();};
  const operation=async(name,data)=>{
    if(!live())throw new Error(tx('账号已切换。','Your account changed.'));
    if(name==='play'){
      recording = data.key;
      return livePlayback() ? play(owner, data.key, data.play, livePlayback) : false;
    }
    if (background && name === 'progress') { session.ready(); reportState(data, false); return true; }
    if (background && name === 'complete') { reportState(data, true); session.finish(); return true; }
    if(name==='settings'){window.location.hash='#/settings/knowledge-clipper';return true;}
    if(name==='checkpoint'){savedId=data;return true;}
    if(name==='resume'){
      savedId=data.id;source=data.source;prepareFirstQuestion=false;
      if(tutor||source.tutor)void tutorPoints().restore(savedId,source);
      frame.src=frameUrl;return true;
    }
    if(name==='save'){
      const origin={text:source.text.slice(0,18000),context:(data.context||'').slice(0,18000),title:source.title,route:source.route};
      const {context,...item}=data;
      if (session.kind === 'read' && !session.source.hasVocabularyCard && isTerm(origin.text) &&
          ['language-en', 'language-zh'].includes(item.type_id)) {
        item.vocabulary_language = session.source.language || 'und';
      }
      await request('clipper/items',{method:'POST',body:{...item,source:origin},timeout:90000});
      if (item.vocabulary_language) vocabularyChanged();
      return true;
    }
    if(name==='reference')return request('clipper/reference',{method:'POST',body:{url:data},timeout:14000});
    if(!['model','lookup','ocr','speech'].includes(name))throw new Error('Unsupported clipper operation');
    const seconds=name==='ocr'?prefs.values.mineruTimeoutSeconds:prefs.values.contentTimeoutSeconds;
    const response=request('clipper/workflow',{method:'POST',body:{operation:name,input:data},timeout:seconds*1000+5000});
    // The shared editor automatically sends the first turn of a new Ask session.
    if(name==='model'&&prepareFirstQuestion&&savedId){
      prepareFirstQuestion=false;
      const firstId=savedId,firstSource=source;
      queueMicrotask(()=>{if(live()&&savedId===firstId)tutorPoints().start(firstId,firstSource,material.images);});
    }
    return response;
  };
  const connect = async () => {
    const frameDocument = frame.contentDocument;
    if (frameDocument?.URL !== frameUrl.href || connectedDocument === frameDocument) return;
    connectedDocument = frameDocument;
    if (!background) styleReadingFrame(frame, session.panel);
    const loading=++frameLoad;
    try { await startup; } catch { return; }
    if(!live()||loading!==frameLoad)return;
    channel?.close();const pair=new MessageChannel();const port=pair.port1;channel=port;
    port.onmessage=async({data})=>{
      if(!live()||!data||typeof data.id!=='number')return;
      try{const result=await operation(data.op,data.input);if(live())port.postMessage({id:data.id,result});}
      catch(e){if(live())port.postMessage({id:data.id,error:e.message});}
    };
    if (seed) {
      const editor = frame.contentWindow.knowledgeClipperEditor;
      const initialize = ({data}) => {
        if (!data?.draftId || data.busy || !data.cards?.length) return;
        editor.removeEventListener('message', initialize);
        seed = false;
        frame.inert = true;
        seedCards(frame, owner, session.source, live).catch(error => {
          if (live()) frame.contentDocument.querySelector('#notice').textContent = error.message;
        }).finally(() => { frame.inert = false; });
      };
      editor.addEventListener('message', initialize);
    }
    frame.contentWindow.postMessage({kind:'knowledge-clipper:open',owner,language:language(),images:savedId?[]:material.images,
      options:{action:session.kind,source,values:session.source.originalExcerpt?{...prefs.values,quickExcerpt:true}:prefs.values,
        model:source.tutor && !savedId && material.images.length ? prefs.imageModel : prefs.model,
        imageModel:prefs.imageModel,defaults:defaults.rules,overrides:prefs.rules,savedId,background,
        tutorTask:source.tutorTask, dialogue: savedId ? undefined : session.source.dialogue}},
      frameUrl.origin,[pair.port2]);
  };
  frame.addEventListener('load', connect);
  if (layout) {
    session.panel.append(layout);
    if (frame.isConnected) layout.moveBefore(frame, null);
    else layout.append(frame);
    frame.hidden = false;
  }
  if (frame.contentDocument?.URL === frameUrl.href && frame.contentDocument.readyState === 'complete') void connect();
  await startup;
}
