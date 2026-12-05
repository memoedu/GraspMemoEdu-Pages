import {inspectUrls} from './url-import-input.js?v=9011f5efe7f7cd21';
import {getLanguage, translateMessage} from './i18n.js?v=9011f5efe7f7cd21';

function node(tag, className = '', text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function link(text, href, className) {
  const anchor = node('a', className, text);
  anchor.href = href;
  return anchor;
}

const endpoint = 'reading-workbench';
const tx = (zh, en) => getLanguage() === 'en' ? en : zh;
const steps = [
  ['spoken_to_written', '口语整理', 'Clean up spoken text'],
  ['translate', '翻译成中文', 'Translate to Chinese'],
  ['structure_body', '强结构化整理', 'Restructure text'],
  ['include_reading_guide', '生成导读卡', 'Generate reading guide'],
];
const openJob = job => ['queued', 'running'].includes(job.status);
export const workbenchEntry = href => link(tx('导入与处理', 'Import and process'), href, 'secondaryButton');

function button(text, css = 'secondaryButton', type = 'button') {
  const control = node('button', css, text);
  control.type = type;
  return control;
}

function option(value, caption) {
  const item = node('option', '', caption);
  item.value = value;
  return item;
}

function check(caption, value) {
  const label = node('label', 'readingWorkbenchChoice');
  const input = node('input');
  input.type = 'checkbox';
  input.value = value;
  label.append(input, node('span', '', caption));
  return {label, input};
}

function jobState(job) {
  if (job.status === 'failed') {
    const errors = {
      source_unavailable: tx('未能取得公开正文', 'Public article unavailable'),
      edition_changed: tx('正文已更新，请重新提交', 'The edition changed. Submit again.'),
      editor_required: tx('编辑权限已变更', 'Editor permission changed'),
      topic_forbidden: tx('课程访问权限已变更','Course access changed'),
      member_disabled: tx('请求账号已停用', 'Requesting account disabled'),
      attached_media: tx('当前版本的附件尚不能安全地随正文重新处理', 'This edition’s attachments cannot yet be carried into a rewrite'),
    };
    return errors[job.error] || tx('处理失败，可重试', 'Processing failed. You can retry.');
  }
  return {
    queued: tx('等待 Mac 处理', 'Waiting for Mac'),
    running: tx('Mac 正在处理', 'Processing on Mac'),
    completed: tx('已完成', 'Completed'),
  }[job.status];
}

function roster(data) {
  const details = node('details', 'readingWorkbenchRoster');
  details.append(node('summary', '', tx('查看阅读组编辑成员', 'View reading group editors')));
  const names = node('ul');
  for (const editor of data.editors) names.append(node('li', '', editor));
  details.append(data.editors.length ? names : node('p', 'inputHint', tx('暂无编辑成员。', 'No editors yet.')));
  return details;
}

function jobList(jobs, articleHref) {
  const list = node('ul', 'readingWorkbenchJobs');
  for (const job of jobs) {
    const item = node('li');
    const title = job.result_article && articleHref ? link(job.title, articleHref(job.result_article)) : node('span', '', job.title);
    item.append(title, node('span', 'readingWorkbenchState', jobState(job)));
    list.append(item);
  }
  return list;
}

function watcher({view, request, signal, status, article, render}) {
  const query = article ? '?' + new URLSearchParams({article}) : '';
  let timer, version = 0;
  signal.addEventListener('abort', () => clearTimeout(timer), {once:true});

  async function load() {
    const current = ++version;
    clearTimeout(timer);
    try {
      const data = await request(endpoint + query, {fresh:true, signal});
      if (signal.aborted || current !== version || !view.isConnected) return;
      render(data);
      if (data.jobs.some(openJob)) timer = setTimeout(load, 4000);
    } catch (error) {
      if (signal.aborted || current !== version) return;
      status.textContent = translateMessage(error.message);
      timer = setTimeout(load, 10_000);
    }
  }

  async function submit(body) {
    await request(endpoint, {method:'POST', body, signal});
    await load();
  }
  return {load, submit};
}

export function mountReadingWorkbench({view, request, signal, articleHref, incoming}) {
  const heading = node('h1', 'trainingSectionTitle', tx('导入与处理', 'Import and process'));
  const status = node('p', 'inputHint');
  status.setAttribute('role', 'status');
  const form = node('form', 'readingWorkbenchAdd');
  const label = node('label', '', tx('材料链接', 'Material links'));
  const urls = node('textarea');
  urls.rows = 3;
  urls.required = true;
  urls.maxLength = 100_000;
  if (incoming && /^https?:\/\//u.test(incoming)) urls.value = incoming;
  urls.placeholder = tx('粘贴正文、Markdown 链接或网址', 'Paste text, Markdown links or URLs');
  const preview = node('p','inputHint');
  preview.setAttribute('aria-live','polite');
  function previewLinks() {
    const {urls: found, duplicates} = inspectUrls(urls.value);
    preview.textContent = urls.value.trim() ? tx('识别到 ' + found.length + ' 个链接，重复 ' + duplicates + ' 个。',
      found.length + ' links, ' + duplicates + ' duplicates.') : '';
  }
  urls.addEventListener('input', previewLinks);
  previewLinks();
  label.append(urls,preview);
  const add = button(tx('加入待导入队列', 'Add to import queue'), 'primaryButton', 'submit');
  form.append(label, add);
  const group = node('div');
  const queue = node('section', 'readingWorkbenchSection');
  const queueTitle = node('h2', '', tx('待导入队列', 'Import queue'));
  const selection = new Set();
  const items = node('ul', 'readingWorkbenchLinks');
  const tools = node('div', 'readingQueueActions');
  const mode = node('select');
  const modeLabel = node('label', 'readingWorkbenchChoice', tx('处理模式', 'Processing mode'));
  mode.append(option('original_text', tx('原文直接导入', 'Import original')),
    option('standard_preprocess', tx('标准处理', 'Standard processing')));
  modeLabel.append(mode);
  const selected = button(tx('导入所选', 'Import selected'), 'primaryButton');
  const all = button(tx('导入全部待处理项', 'Import all pending links'));
  selected.disabled = all.disabled = true;
  tools.append(modeLabel, selected, all);
  const history = node('section', 'readingWorkbenchSection');
  let available = [];
  let writing = false;
  function updateControls() {
    selected.disabled = writing || !selection.size;
    all.disabled = writing || !available.length;
    add.disabled = writing;
  }
  function render(data) {
    const groupHeader = roster(data);
    if (group.querySelector('details')?.open) groupHeader.open = true;
    group.replaceChildren(groupHeader);
    const links = new Map();
    for (const job of data.jobs) if (job.link && !links.has(job.link)) links.set(job.link, job);
    available = data.links.filter(item => !links.has(item.id) || !openJob(links.get(item.id))).map(item => item.id);
    for (const id of selection) if (!available.includes(id)) selection.delete(id);
    items.replaceChildren(...data.links.map(item => {
      const li = node('li');
      const job = links.get(item.id);
      const choice = check(item.url, item.id);
      choice.input.checked = selection.has(item.id);
      choice.input.disabled = !available.includes(item.id);
      choice.input.addEventListener('change', () => {
        if (choice.input.checked) selection.add(item.id);
        else selection.delete(item.id);
        updateControls();
      });
      li.append(choice.label);
      if (job) li.append(node('span', 'readingWorkbenchState', jobState(job)));
      return li;
    }));
    if (!data.links.length) items.append(node('li', 'inputHint', tx('暂无待导入链接。', 'No links waiting to import.')));
    history.replaceChildren();
    if (data.jobs.length) history.append(node('h2', '', tx('最近处理', 'Recent jobs')), jobList(data.jobs, articleHref));
    updateControls();
  }
  const watch = watcher({view, request, signal, status, render});
  async function write(body, message, done = () => {}) {
    if (writing) return;
    writing = true;
    status.textContent = '';
    updateControls();
    try {
      await watch.submit(body);
      if (!signal.aborted) {
        done();
        status.textContent = message;
      }
    } catch (error) {
      if (!signal.aborted) status.textContent = translateMessage(error.message);
    } finally {
      writing = false;
      updateControls();
    }
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    const values = inspectUrls(urls.value).urls;
    if (!values.length || values.length > 50) {
      status.textContent = tx('请填写 1 到 50 个链接。', 'Enter 1 to 50 links.');
      return;
    }
    void write({action:'add', urls:values}, tx('链接已加入待导入队列。', 'Links added to the import queue.'), () => { urls.value = ''; previewLinks(); });
  });
  const submit = ids => write({action:'import', ids, mode:mode.value}, tx('已提交导入任务。', 'Import jobs submitted.'));
  selected.addEventListener('click', () => submit([...selection]));
  all.addEventListener('click', () => submit(null));
  queue.append(queueTitle, items, tools);
  view.classList.add('readingWorkbench');
  view.append(heading, form, status, queue, group, history);
  return watch.load();
}

function selectChoice(caption, values) {
  const label = node('label', 'readingWorkbenchChoice', caption);
  const select = node('select');
  for (const [value, zh, en] of values) select.append(option(value, tx(zh, en)));
  label.append(select);
  return {label, select};
}

export function bindProcessingTarget(element, target, title) {
  element.dataset.processingTarget = JSON.stringify(target);
  element.dataset.processingTitle = title;
  return element;
}

function processingPanel({target, request, signal, onComplete, showEdition = false}) {
  const panel = node('section', 'readingWorkbenchSection');
  const status = node('p', 'inputHint');
  status.setAttribute('role', 'status');
  const details = node('div', 'readingWorkbenchSection');
  const form = node('form', 'readingWorkbenchSection');
  const fields = node('fieldset', 'readingWorkbenchSteps');
  const submit = button(tx('提交处理', 'Submit processing'), 'primaryButton', 'submit');
  submit.disabled = true;
  const advanced = node('details', 'readingWorkbenchOptions');
  const profile = selectChoice(tx('内容类型', 'Content profile'), [
    ['auto','自动识别','Auto detect'], ['natural_language','通用文章','General article'],
    ['math_lecture','数学讲义','Mathematics'], ['literature','文学','Literature']]);
  const input = selectChoice(tx('输入形式', 'Input form'), [
    ['auto','自动识别','Auto detect'], ['written','书面材料','Written text'], ['spoken_transcript','口述转写','Transcript']]);
  const language = selectChoice(tx('原文语言', 'Source language'), [
    ['auto','自动识别','Auto detect'], ['zh','中文','Chinese'], ['en','英文','English'],
    ['bilingual','已有中外文对照','Bilingual'], ['other','其他语言','Other language']]);
  const translation = selectChoice(tx('翻译方式', 'Translation style'), [
    ['terminology','保留原文术语','Keep source terminology'], ['plain','普通翻译','Plain translation']]);
  advanced.append(node('summary','',tx('处理选项','Processing options')), profile.label, input.label, language.label, translation.label);
  const edition = node('div', 'processingEdition');
  const choices = new Map();
  fields.append(node('legend', '', tx('处理步骤', 'Processing steps')));
  for (const [id, zh, en] of steps) {
    const choice = check(tx(zh, en), id);
    choice.input.checked = id === 'include_reading_guide';
    choices.set(id, choice);
    fields.append(choice.label);
  }
  const selection = () => [...choices].filter(([, c]) => c.input.checked && !c.input.disabled).map(([id]) => id);
  let data, pending = false, timer, sequence = 0, changed = false, editionShown = false;
  const update = () => {
    const selected = selection();
    submit.disabled = pending || !data?.total || !selected.length;
    for (const field of [profile, input, language]) field.select.disabled = !selected.some(s => s !== 'include_reading_guide');
    translation.select.disabled = !selected.includes('translate');
  };
  fields.addEventListener('change', update);
  function renderEdition(result) {
    edition.replaceChildren();
    const guide = node('div', 'readerProse'), text = node('div', 'readerProse courseContent');
    guide.innerHTML = result.guide_html || '';
    text.innerHTML = result.html;
    const style = node('style');
    style.textContent = result.math_css;
    edition.append(style,guide,text);
    const normalize = value => value.replace(/\s+/gu, ' ').trim();
    for (const anchor of guide.querySelectorAll('a[href^="#pr-"]')) {
      const id = anchor.hash.slice(1), quote = result.guide_targets?.[id];
      const block = text.querySelector('[id="' + CSS.escape(id) + '"]') ||
        (quote && [...text.querySelectorAll('p,li,h1,h2,h3,h4,h5,h6,pre,blockquote')].find(el => normalize(el.textContent) === normalize(quote)));
      anchor.addEventListener('click', event => {
        event.preventDefault();
        if (block) {
          block.tabIndex = -1;
          block.focus({preventScroll:true});
          block.scrollIntoView({block:'center'});
        }
      });
    }
  }
  async function load() {
    clearTimeout(timer);
    const ticket = ++sequence;
    try {
      const result = await request(endpoint,{method:'POST',body:{action:'inspect',target,with_edition:editionShown},signal});
      if (signal.aborted || ticket !== sequence) return;
      data = result;
      for (const [id, choice] of choices) {
        choice.input.disabled = id !== 'include_reading_guide' && !data.can_edit;
        if (choice.input.disabled) choice.input.checked = false;
        choice.label.querySelector('small')?.remove();
        if (data.steps?.includes(id)) choice.label.append(node('small','inputHint',tx('已具备','Already present')));
      }
      const group = roster(data);
      group.open = !!details.querySelector('details')?.open;
      details.replaceChildren(group);
      if (!data.can_edit) details.append(node('p','inputHint',tx('改写正文的步骤需要编辑权限。','Editing permission is required to change the text.')));
      if (target.kind === 'library' || target.kind === 'course') {
        details.prepend(node('p','inputHint',tx('所选目录包含 ' + data.total + ' 篇可访问材料。','This selection contains ' + data.total + ' accessible items.')));
      }
      if (data.jobs.length) details.append(jobList(data.jobs));
      if (data.has_edition && showEdition) {
        if (editionShown && data.edition) renderEdition(data.edition);
        else {
          const read = button(tx('阅读处理版','Read processed edition'));
          read.addEventListener('click', () => { editionShown = true; void load(); });
          details.append(read);
        }
      } else if (changed && onComplete && data.counts.completed && !data.counts.running && !data.counts.queued) {
        const reload = button(tx('查看处理结果','View processed article'));
        reload.addEventListener('click', onComplete);
        details.append(reload);
      }
      update();
      if (data.counts.queued || data.counts.running) timer = setTimeout(load, 4000);
    } catch (error) {
      if (!signal.aborted && ticket === sequence) status.textContent = translateMessage(error.message);
    }
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;
    pending = true;
    update();
    try {
      const result = await request(endpoint,{method:'POST',signal,body:{action:'apply',target,steps:selection(),
        content_profile:profile.select.value,input_form:input.select.value,source_language:language.select.value,
        translation_mode:translation.select.value}});
      if (signal.aborted) return;
      changed = result.jobs.length > 0;
      status.textContent = tx('已提交 ' + result.jobs.length + ' 篇，已具备所选步骤 ' + result.skipped + ' 篇，正在处理 ' + result.busy + ' 篇，无正文 ' + result.empty + ' 篇。',
        result.jobs.length + ' submitted, ' + result.skipped + ' already processed, ' + result.busy + ' in progress, ' + result.empty + ' without reading text.');
      await load();
    } catch (error) {
      if (!signal.aborted) status.textContent = translateMessage(error.message);
    } finally { pending = false; update(); }
  });
  form.append(fields,advanced,submit,status);
  panel.append(form,details,edition);
  signal.addEventListener('abort', () => clearTimeout(timer), {once:true});
  return {panel, load};
}

export function readingProcessing({item, request, signal, onComplete}) {
  const panel = node('details', 'readingWorkbenchProcessing');
  panel.dataset.contentActions = '';
  panel.append(node('summary', '', tx('处理设置', 'Processing settings')));
  let current;
  panel.addEventListener('toggle', () => {
    if (panel.open && !current) {
      current = processingPanel({target:{kind:'article',id:item.id},request,signal,onComplete});
      panel.append(current.panel);
      void current.load();
    }
  });
  return panel;
}

export function installContentProcessing({button: launch, request, actor, route}) {
  const item = node('div', 'contentProcessingTool');
  const hint = node('span', 'processingPickHint');
  hint.setAttribute('role','status');
  hint.hidden = true;
  item.append(launch,hint);
  let picking = false, session, owner, originHash;
  const direct = () => {
    const {path, params} = route();
    const match = /^\/topic\/([^/]+)(?:\/content)?$/.exec(path);
    const topic = match ? decodeURIComponent(match[1]) : path.endsWith('/reading') && params.get('topic');
    if (topic) return {kind:'topic',id:topic};
    if (path.endsWith('/reading') && params.has('article')) return {kind:'article',id:params.get('article')};
    return null;
  };
  function stopPicking() {
    picking = false;
    document.body.classList.remove('processingPick');
    if (!hint.hidden) hint.hidden = true;
    launch.setAttribute('aria-pressed','false');
  }
  function open(target, title) {
    stopPicking();
    session?.close();
    const dialog = node('dialog','processingDialog');
    dialog.dataset.noToolRelocation = '';
    const heading = node('h2','',title || tx('内容处理','Process content'));
    heading.id = 'contentProcessingTitle';
    dialog.setAttribute('aria-labelledby',heading.id);
    const dismiss = button(tx('关闭','Close'));
    const header = node('header','processingDialogHeader');
    header.append(heading,dismiss);
    const controller = new AbortController();
    const processing = processingPanel({target,request,signal:controller.signal,showEdition:true,
      onComplete:target.kind === 'article' ? () => location.reload() : null});
    const close = () => {
      if (session?.dialog === dialog) session = null;
      controller.abort();
      if (dialog.open) dialog.close();
    };
    dismiss.addEventListener('click',close);
    dialog.addEventListener('close',() => {
      controller.abort();
      if (session?.dialog === dialog) session = null;
      dialog.remove();
      if (launch.isConnected && !item.hidden) launch.focus({preventScroll:true});
    },{once:true});
    dialog.append(header,processing.panel);
    document.body.append(dialog);
    session = {dialog,close};
    owner = actor();
    originHash = location.hash;
    dialog.showModal();
    void processing.load();
  }
  const refresh = () => {
    if ((picking || session) && (owner !== actor() || originHash !== location.hash)) {
      stopPicking();
      if (session?.dialog.open) session.close();
    }
    const hidden = !actor() || !(direct() || document.querySelector('[data-processing-target]'));
    if (hidden !== item.hidden) item.hidden = hidden;
    const label = tx('内容处理','Process content');
    if (launch.title !== label) { launch.title = label; launch.setAttribute('aria-label',label); }
  };
  launch.addEventListener('click',() => {
    if (picking) { stopPicking(); return; }
    const target = direct();
    if (target) { open(target, document.querySelector('.readerHeading h1,#lessonTitle,.portalPageTitle')?.textContent); return; }
    picking = true; owner = actor(); originHash = location.hash;
    hint.textContent = tx('选择要处理的课程、章节或材料','Select a course, chapter or article');
    hint.hidden = false;
    document.body.classList.add('processingPick');
    launch.setAttribute('aria-pressed','true');
  });
  document.addEventListener('click',event => {
    if (!picking) return;
    const target = event.target.closest('[data-processing-target]');
    if (!target || target.matches(':disabled')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    open(JSON.parse(target.dataset.processingTarget),target.dataset.processingTitle);
  },true);
  document.addEventListener('keydown',event => { if (picking && event.key === 'Escape') { event.preventDefault(); stopPicking(); launch.focus(); } });
  window.addEventListener('hashchange',refresh);
  return {item,refresh};
}

export function connectLinkQueue(root, {request, signal, status, scope}) {
  const menu = node('div', 'readingWorkbenchMenu');
  const action = button(tx('加入渐进阅读待导入队列', 'Add to progressive reading import queue'));
  menu.hidden = true;
  menu.append(action);
  scope.append(menu);
  let target;
  let previous;
  function close(restore = false) {
    menu.hidden = true;
    if (restore && previous?.isConnected) previous.focus({preventScroll:true});
  }
  root.addEventListener('contextmenu', event => {
    const anchor = event.target.closest?.('a[href]');
    if (!anchor || anchor.dataset.readerPage !== undefined || anchor.getAttribute('href').startsWith('#')) return;
    const url = new URL(anchor.href, document.baseURI);
    if (!['http:', 'https:'].includes(url.protocol) || url.origin === location.origin) return;
    event.preventDefault();
    previous = anchor;
    target = url.href;
    menu.hidden = false;
    const rect = anchor.getBoundingClientRect();
    menu.style.left = Math.max(0, Math.min(event.clientX || rect.left, innerWidth - menu.offsetWidth)) + 'px';
    menu.style.top = Math.max(0, Math.min(event.clientY || rect.bottom, innerHeight - menu.offsetHeight)) + 'px';
    action.focus({preventScroll:true});
  }, {signal});
  document.addEventListener('pointerdown', event => {
    if (!menu.contains(event.target)) close();
  }, {signal});
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden) close(true);
  }, {signal});
  action.addEventListener('click', async () => {
    close(true);
    try {
      await request(endpoint, {method:'POST', body:{action:'add', urls:[target]}, signal});
      if (!signal.aborted) status.textContent = tx('链接已加入待导入队列。', 'Link added to the import queue.');
    } catch (error) {
      if (!signal.aborted) status.textContent = translateMessage(error.message);
    }
  }, {signal});
  signal.addEventListener('abort', () => menu.remove(), {once:true});
}
