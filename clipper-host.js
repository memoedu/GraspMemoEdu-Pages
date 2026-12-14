import {getLanguage} from './i18n.js?v=1e7cee3afba1f534';
import {mountTutorPoints} from './clipper-tutor-points.js?v=1e7cee3afba1f534';

// The distribution contains the same Workflow assembly and chat editor shipped to WebView2.
const base=new URL('./vendor/knowledge-clipper/',import.meta.url);
const frameUrl=new URL('index.html',base);
frameUrl.searchParams.set('v', new URL(import.meta.url).searchParams.get('v'));
const chatUrl = new URL('chat/index.html', base);
chatUrl.search = frameUrl.search;
const readingStyle = new URL('./clipper.css?v=1e7cee3afba1f534', import.meta.url);
let activeAudio, audioOwner, latestPlayback=0;
let rules;
const tx=(zh,en)=>getLanguage()==='en'?en:zh;
function loadRules(request) {
  return rules ||= request('clipper/rules').catch(error => { rules = null; throw error; });
}
export function warmFloating(request, preferences) {
  return Promise.all([preferences(), loadRules(request)]);
}
function stopAudio(){activeAudio?.pause();if(activeAudio?.src)URL.revokeObjectURL(activeAudio.src);activeAudio=null;}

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
}
// Each assistant owns its own host. The same packaged thread renders both the study
// editor and code conversations, without exposing editor controls or sharing listeners.
export function codeConversation(container) {
  const messages = [], listeners = new Set(), draftId = crypto.randomUUID();
  let host;
  function publish() {
    const data = {draftId, study:true, messages:[...messages], total:messages.length, cards:[], models:[], types:[],
      attachments:[], proposals:[], exportStatus:{}, input:'', busy:false, status:''};
    listeners.forEach(receive => receive({data}));
  }
  function mount() {
    host = createFrame();
    host.className = 'codeChatHost';
    host.title = tx('代码助手对话', 'Code conversation');
    host.addEventListener('load', connect, {once:true});
    container.prepend(host);
  }
  function connect() {
    const doc = host.contentDocument;
    doc.body.style.cssText = 'display:block;margin:0;padding:0';
    host.contentWindow.knowledgeClipperEditor = {
      addEventListener: (_, fn) => listeners.add(fn),
      removeEventListener: (_, fn) => listeners.delete(fn),
      postMessage: message => { if (message.command === 'ready') publish(); },
    };
    const frame = doc.createElement('iframe');
    frame.title = host.title;
    frame.style.cssText = 'display:block;width:100%;height:100vh;border:0';
    frame.addEventListener('load', () => {
      styleReadingFrame(frame, container);
      const inner = frame.contentDocument;
      inner.documentElement.classList.add('codeChatThread');
      const resize = new ResizeObserver(() => {
        const height = inner.querySelector('.viewport')?.offsetHeight;
        if (!height) return;
        const follow = container.scrollHeight - container.clientHeight - container.scrollTop < 60;
        host.style.height = height + 'px';
        if (follow) container.scrollTop = container.scrollHeight;
      });
      resize.observe(inner.body);
      inner.addEventListener('keydown', event => {
        if (event.key === 'Escape') container.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true}));
      });
    });
    frame.src = chatUrl;
    doc.body.replaceChildren(frame);
  }
  function message({role, display, text}) {
    const raw = display || text;
    // Normalize bracket math only outside fenced and inline code.
    const displayText = raw.replace(/(`+|~{3,})[\s\S]*?\1|\\\((.+?)\\\)|\\\[([\s\S]+?)\\\]/g,
      (all, code, inline, block) => code ? all : inline ? '$' + inline + '$' : '\n$$\n' + block + '\n$$\n');
    return {id:crypto.randomUUID(), role, parts:[{kind:'text', text:raw, displayText}],
      status:'completed', typeId:'fast-answer', createdAt:new Date().toISOString()};
  }
  // Notebooks append one turn. A thread switch replaces the whole transcript
  // in one update, keeping the chat iframe and its listeners intact.
  return turn => {
    if (Array.isArray(turn)) {
      messages.length = 0;
      for (const entry of turn) messages.push(message(entry));
    } else messages.push(message(turn));
    if (!host && messages.length) mount();
    else if (host) {
      host.hidden = !messages.length;
      publish();
    }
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
async function play(owner,key,enabled=true){
  const db=await archive(owner);
  try{
    const data=await db.get('recordings',key);
    if(!data)throw new Error(tx('原录音已不可用。','The original recording is unavailable.'));
    await db.put('meta','lastRecording',key);
    if(enabled){
      const {blobFrom}=await import(new URL('storage.js',base));stopAudio();audioOwner=owner;
      const audio=new Audio(URL.createObjectURL(blobFrom(data.data,data.mime)));activeAudio=audio;
      try {await audio.play();}catch{throw new Error(tx('浏览器暂停了播放，可点「播放原录音」。','Press Play recording to start audio.'));}
    }
    return true;
  }finally{db.close();}
}
export function pauseClipperRecording(owner) {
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
  const {background, earlySpeech, report} = session;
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
    report({...state, done, savedId, replay: recording && livePlayback() ? () => play(owner, recording) : null});
  }
  const livePlayback = () => owner === identity() && epoch === latestPlayback;
  const tutorPoints=()=>tutor??=mountTutorPoints(layout,{archive:()=>archive(owner),request,live,language,
    timeout:prefs.values.contentTimeoutSeconds*1000+5000,studyAuthoring:prefs.studyAuthoring});
  session.pause=()=>pauseClipperRecording(owner);
  session.dispose=()=>{if (!background) session.pause();channel?.close();tutor?.dispose();frame.remove();};
  const operation=async(name,data)=>{
    if(!live())throw new Error(tx('账号已切换。','Your account changed.'));
    if(name==='play'){
      recording = data.key;
      const spoke = await earlySpeech;
      return livePlayback() ? play(owner, data.key, data.play && !spoke) : false;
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
      await request('clipper/items',{method:'POST',body:{...item,source:origin},timeout:90000});
      return true;
    }
    if(name==='reference')return request('clipper/reference',{method:'POST',body:{url:data},timeout:14000});
    if(!['model','ocr','speech'].includes(name))throw new Error('Unsupported clipper operation');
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
