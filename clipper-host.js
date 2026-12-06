import {getLanguage} from './i18n.js?v=b2bc865163109772';
import {mountTutorPoints} from './clipper-tutor-points.js?v=b2bc865163109772';
import {markedClipboard, markedPageContext, markedText, resolveMarks} from './content-mark-anchors.js?v=b2bc865163109772';

// The distribution contains the same Workflow assembly and chat editor shipped to WebView2.
const base=new URL('./vendor/knowledge-clipper/',import.meta.url);
const frameUrl=new URL('index.html',base);
frameUrl.searchParams.set('v', new URL(import.meta.url).searchParams.get('v'));
const chatUrl = new URL('chat/index.html', base);
const readingStyle = new URL('./clipper.css?v=b2bc865163109772', import.meta.url);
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

export async function mountMarkedMemoryPoints(layout, {item, request, identity, live, language}) {
  const owner = identity();
  const current = () => live() && owner === identity();
  const guardedRequest = async (...args) => {
    if (!current()) throw new Error(tx('账号已切换。', 'Your account changed.'));
    const result = await request(...args);
    if (!current()) throw new Error(tx('账号已切换。', 'Your account changed.'));
    return result;
  };
  const resolved = resolveMarks([item])[0];
  const pageContext = markedPageContext(resolved);
  const quote = resolved?.complete && markedClipboard(resolved.parts.map(part => part.quote))?.content;
  const prefs = await guardedRequest('clipper/settings');
  const loadImages = async () => {
    if (!(item.fragments ?? [item]).some(part => part.block.startsWith('images/'))) return [];
    if (!resolved?.complete) throw new Error(tx('引用的图片未找到，请回到原文重选。', 'A quoted image is unavailable. Select it again.'));
    const {images} = await collect({assets: resolved.images});
    return images.map(image => image.data);
  };
  const flow = mountTutorPoints(layout, {archive: () => archive(owner), request: guardedRequest, live: current, language,
    timeout: prefs.values.contentTimeoutSeconds * 1000 + 5000, studyAuthoring: prefs.studyAuthoring, loadImages, pageContext,
    codeQuote: quote && quote.querySelector('pre') ? quote : null});
  const {anchor, id, route, snapshot} = item;
  const draft = item.fragments ? [id, item.revision].join(':') : [id, snapshot, anchor.start, anchor.end].join(':');
  const source = {text: markedText(item), title: document.title, route, markId: id, tutor: true};
  void flow.restore(draft, source).then(restored => {
    if (!restored && current()) flow.start(draft, source, []);
  });
  return flow.dispose;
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

export async function mountFloating(session,{request,identity,preferences,language}){
  const {background, earlySpeech, report} = session;
  const owner=identity(), epoch=session.kind==='read'?++latestPlayback:latestPlayback;
  const live=()=>!!owner&&identity()===owner&&!session.closed;
  if(!live())return;
  let prefs, defaults, material, source, prepareFirstQuestion;
  const startup = Promise.all([warmFloating(request, preferences), collect(session.source)])
    .then(([[settings, rules], captured]) => {
      prefs = settings; defaults = rules; material = captured; source = material.source;
      prepareFirstQuestion = Boolean(source.tutor);
    });
  const frame = session.frame || createFrame();
  const layout = session.panel?.ownerDocument.createElement('div');
  if (layout) {
    layout.className = 'clipperFrameLayout';
    layout.append(frame);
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
    frame.contentWindow.postMessage({kind:'knowledge-clipper:open',owner,language:language(),images:savedId?[]:material.images,
      options:{action:session.kind,source,values:session.source.originalExcerpt?{...prefs.values,quickExcerpt:true}:prefs.values,
        model:source.tutor && !savedId && material.images.length ? prefs.imageModel : prefs.model,
        imageModel:prefs.imageModel,defaults:defaults.rules,overrides:prefs.rules,savedId,background,
        tutorTask:source.tutorTask}},
      frameUrl.origin,[pair.port2]);
  };
  frame.addEventListener('load', connect);
  if (layout) session.panel.append(layout);
  else if (frame.contentDocument?.URL === frameUrl.href && frame.contentDocument.readyState === 'complete') void connect();
  await startup;
}
