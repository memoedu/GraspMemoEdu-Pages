import {mountContentOutline, revealOutlineTarget} from './outline-disclosure.js?v=415a09405aa81cce';
import {inspectUrls} from './url-import-input.js?v=415a09405aa81cce';
import {getLanguage, translateMessage} from './i18n.js?v=415a09405aa81cce';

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
const presets = [
  ['quick_browse', '快速浏览', 'Quick browse'],
  ['standard_preprocess', '标准处理', 'Standard processing'],
];
const presetLabel = mode => presets.find(([id]) => id === mode);
const steps = [
  ['spoken_to_written', '口语整理', 'Clean up spoken text'],
  ['translate', '翻译成中文', 'Translate to Chinese'],
  ['structure_body', '强结构化整理', 'Restructure text'],
  ['include_reading_guide', '生成导读卡', 'Generate reading guide'],
];
export const readingHome = '#/free-study/reading';
export const readingHref = params => readingHome + '?' + new URLSearchParams(params);
export const workbenchEntry = (href, canImport = true) => link(canImport ?
  tx('导入与处理', 'Import and process') : tx('处理队列', 'Processing queue'), href, 'secondaryButton');

const importGroups = {
  pending: {title: ['待导入队列', 'Import queue'], empty: ['暂无待导入链接。', 'No links waiting to import.']},
  active: {title: ['处理队列', 'Processing queue'], empty: ['暂无等待或正在处理的任务。', 'No queued or running jobs.']},
};

function pendingImports(data) {
  const recent = new Map();
  for (const job of data.jobs) if (job.link && !recent.has(job.link)) recent.set(job.link, job);
  return data.links.filter(item => !item.import_status).map(item => {
    const last = recent.get(item.id);
    return {...item, failure:last?.status === 'failed' ? last : null};
  });
}

function importRow(item, choice) {
  const row = node('li');
  const label = choice || node('span', 'readingImportUrl', item.url);
  if (!choice) label.title = item.url;
  row.append(label);
  if (item.failure) row.append(node('span', 'readingWorkbenchState', jobState(item.failure)));
  return row;
}

function revealImportSection(key) {
  const section = document.getElementById('reading-import-' + key);
  if (!section) return;
  section.focus({preventScroll:true});
  section.scrollIntoView({block:'start'});
}

export function continueReadingButton({request, signal, current, currentArticle, articleHref, status, label, style = 'primaryButton'}) {
  const control = button(label, style);
  control.addEventListener('click', async () => {
    if (control.disabled) return;
    control.disabled = true;
    status.textContent = tx('正在选篇…', 'Choosing an article…');
    try {
      const {article} = await request('reading-library', {method:'POST', body:{action:'next'}, signal});
      if (!current()) return;
      if (!article) status.textContent = tx('今天没有待选的文章了。', 'No more articles to select today.');
      else if (article === currentArticle) status.textContent = tx('本次选中的是当前文章。', 'Your current article was selected.');
      else location.hash = articleHref(article);
    } catch (error) {
      if (current()) status.textContent = tx('选篇失败，请重试。', 'Could not select an article. Please try again.') + ' ' + translateMessage(error.message);
    } finally {
      control.disabled = false;
    }
  });
  return control;
}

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

function queuedJob(job, {articleHref, topicHref} = {}) {
  const row = node('li', 'readingProcessingJob');
  const source = job.topic ? tx('课程 Topic', 'Course topic') :
    job.link ? tx('链接导入', 'Link import') : tx('阅读库文章', 'Library article');
  const preset = presetLabel(job.options?.preset || job.options?.mode);
  const stepsLabel = preset ? tx(preset[1], preset[2]) : job.link ? tx('原文直接导入', 'Import original') :
    steps.filter(([id]) => job.options?.steps?.includes(id)).map(([, zh, en]) => tx(zh, en)).join(' · ');
  const article = job.result_article || job.article;
  const href = job.topic && topicHref ? topicHref(job) : article && articleHref ? articleHref(article) :
    job.link && articleHref ? job.url : null;
  const title = href ? link(job.title, href, 'readingProcessingJobTitle') : node('span', 'readingProcessingJobTitle', job.title);
  if (href && !article && job.link) { title.target = '_blank'; title.rel = 'noopener noreferrer'; }
  title.title = job.title;
  row.append(title, node('span', 'readingWorkbenchState', jobState(job)),
    node('span', 'readingProcessingJobMeta', [source, stepsLabel].filter(Boolean).join(' · ')));
  return row;
}

function watcher({view, request, signal, status, render}) {
  let timer, version = 0, previous, failure = '';
  signal.addEventListener('abort', () => clearTimeout(timer), {once:true});
  const schedule = delay => setTimeout(() => { if (!document.hidden) void load(); }, delay);

  async function load() {
    const current = ++version;
    clearTimeout(timer);
    try {
      const data = await request(endpoint + '?queue=true', {fresh:true, signal});
      if (signal.aborted || current !== version || !view.isConnected) return;
      if (failure && status.textContent === failure) status.textContent = '';
      failure = '';
      const snapshot = JSON.stringify(data);
      if (snapshot !== previous) render(data, {pending:pendingImports(data), active:data.active_jobs});
      previous = snapshot;
      timer = schedule(data.active_jobs.length ? 4000 : 15000);
    } catch (error) {
      if (signal.aborted || current !== version) return;
      failure = translateMessage(error.message);
      status.textContent = failure;
      timer = schedule(10_000);
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void load();
  }, {signal});

  async function submit(body) {
    await request(endpoint, {method:'POST', body, signal});
    await load();
  }
  return {load, submit};
}

export function mountReadingWorkbench({view, request, signal, articleHref, topicHref, incoming, section, canImport}) {
  const heading = node('h1', 'trainingSectionTitle', canImport ? tx('导入与处理', 'Import and process') :
    tx('内容处理', 'Content processing'));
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
  const queueTitle = node('h2', '', tx(...importGroups.pending.title));
  const progress = node('section', 'readingWorkbenchSection');
  const progressTitle = node('h2', '', tx(...importGroups.active.title));
  const jobs = node('ul', 'readingWorkbenchJobs');
  for (const [target, key, heading] of [[queue,'pending',queueTitle], [progress,'active',progressTitle]]) {
    target.id = 'reading-import-' + key;
    target.tabIndex = -1;
    if (key === section) target.dataset.importDestination = '';
    heading.id = target.id + '-title';
    target.setAttribute('aria-labelledby',heading.id);
  }
  progress.append(progressTitle, jobs);
  const selection = new Set();
  const items = node('ul', 'readingWorkbenchLinks');
  const tools = node('div', 'readingQueueActions');
  const mode = node('select');
  const modeLabel = node('label', 'readingWorkbenchChoice', tx('处理模式', 'Processing mode'));
  mode.append(option('original_text', tx('原文直接导入', 'Import original')),
    ...presets.map(([id, zh, en]) => option(id, tx(zh, en))));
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
  const jobOptions = {articleHref, topicHref};
  function render(data, {pending, active}) {
    const groupHeader = roster(data);
    if (group.querySelector('details')?.open) groupHeader.open = true;
    group.replaceChildren(groupHeader);
    available = pending.map(item => item.id);
    for (const id of selection) if (!available.includes(id)) selection.delete(id);
    const focused = items.contains(document.activeElement) && document.activeElement.value;
    items.replaceChildren(...pending.map(item => {
      const choice = check(item.url, item.id);
      choice.input.checked = selection.has(item.id);
      choice.input.addEventListener('change', () => {
        if (choice.input.checked) selection.add(item.id);
        else selection.delete(item.id);
        updateControls();
      });
      return importRow(item, choice.label);
    }));
    if (focused) (Array.from(items.querySelectorAll('input')).find(input => input.value === focused) || queue).focus({preventScroll:true});
    jobs.replaceChildren(...active.map(job => queuedJob(job, jobOptions)));
    if (!pending.length) items.append(node('li', 'inputHint', tx(...importGroups.pending.empty)));
    if (!active.length) jobs.append(node('li', 'inputHint', tx(...importGroups.active.empty)));
    history.replaceChildren();
    if (data.jobs.length) {
      const list = node('ul', 'readingWorkbenchJobs');
      list.append(...data.jobs.map(job => queuedJob(job, jobOptions)));
      history.append(node('h2', '', tx('最近处理', 'Recent jobs')), list);
    }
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
  view.append(heading, status, progress);
  if (canImport) view.append(form, queue);
  view.append(history, group);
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

function renderEdition(edition, result) {
  edition.replaceChildren();
  const guide = node('div', 'readerProse'), text = node('div', 'readerProse courseContent');
  guide.innerHTML = result.guide_html || '';
  text.innerHTML = result.html;
  const style = node('style');
  style.textContent = result.math_css;
  edition.append(style,guide,text);
  mountContentOutline(guide);
  mountContentOutline(text);
  const normalize = value => value.replace(/\s+/gu, ' ').trim();
  for (const anchor of guide.querySelectorAll('a[href^="#pr-"]')) {
    const id = anchor.hash.slice(1), quote = result.guide_targets?.[id];
    const block = text.querySelector('[id="' + CSS.escape(id) + '"]') ||
      (quote && [...text.querySelectorAll('p,li,h1,h2,h3,h4,h5,h6,pre,blockquote')].find(el => normalize(el.textContent) === normalize(quote)));
    anchor.addEventListener('click', event => {
      event.preventDefault();
      if (block) {
        revealOutlineTarget(text, block);
        block.tabIndex = -1;
        block.focus({preventScroll:true});
        block.scrollIntoView({block:'center'});
      }
    });
  }
}

function processingPanel({target, request, signal, onComplete, showEdition = false}) {
  const panel = node('section', 'readingWorkbenchSection');
  const status = node('p', 'inputHint');
  status.setAttribute('role', 'status');
  const details = node('div', 'readingWorkbenchSection');
  const form = node('form', 'readingWorkbenchSection');
  const presetButtons = new Map();
  const presetActions = node('div', 'readingQueueActions');
  if (['article', 'library'].includes(target.kind)) {
    for (const [id, zh, en] of presets) {
      const control = button(tx(zh + '入队', 'Queue ' + en.toLowerCase()));
      control.disabled = true;
      control.addEventListener('click', () => void enqueuePreset(id));
      presetButtons.set(id, control);
      presetActions.append(control);
    }
  }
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
    for (const [id, control] of presetButtons) control.disabled = pending || !data?.total || !data?.can_edit ||
      (data.preset === id && data.steps?.includes('include_reading_guide')) ||
      (id === 'quick_browse' && data.preset === 'standard_preprocess');
    for (const field of [profile, input, language]) field.select.disabled = !selected.some(s => s !== 'include_reading_guide');
    translation.select.disabled = !selected.includes('translate');
  };
  fields.addEventListener('change', update);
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
      if (data.preset && presetLabel(data.preset)) {
        const [, zh, en] = presetLabel(data.preset);
        details.append(node('p','inputHint',tx('当前处理模式：' + zh, 'Current processing mode: ' + en)));
      }
      if (data.jobs.length) details.append(jobList(data.jobs));
      if (data.has_guide && showEdition) {
        if (editionShown && data.edition) renderEdition(edition, data.edition);
        else {
          const read = button(tx('查看导读卡','Read guide'));
          read.addEventListener('click', () => { editionShown = true; void load(); });
          details.append(read);
        }
      }
      if (changed && onComplete && data.counts.completed && !data.counts.running && !data.counts.queued) {
        const reload = button(tx('打开更新后的正文','Open updated content'));
        reload.addEventListener('click', onComplete);
        details.append(reload);
      }
      update();
      if (data.counts.queued || data.counts.running) timer = setTimeout(load, 4000);
    } catch (error) {
      if (!signal.aborted && ticket === sequence) status.textContent = translateMessage(error.message);
    }
  }
  const summarize = result => tx('已提交 ' + result.jobs.length + ' 篇，已具备所选步骤 ' + result.skipped + ' 篇，正在处理 ' + result.busy + ' 篇，无正文 ' + result.empty + ' 篇。',
    result.jobs.length + ' submitted, ' + result.skipped + ' already processed, ' + result.busy + ' in progress, ' + result.empty + ' without reading text.');
  async function enqueuePreset(preset) {
    if (presetButtons.get(preset).disabled) return;
    pending = true;
    update();
    try {
      const result = await request(endpoint,{method:'POST',signal,body:{action:'apply',target,preset}});
      if (signal.aborted) return;
      changed = result.jobs.length > 0 || changed;
      status.textContent = summarize(result);
      await load();
    } catch (error) {
      if (!signal.aborted) status.textContent = translateMessage(error.message);
    } finally { pending = false; update(); }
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
      status.textContent = summarize(result);
      await load();
    } catch (error) {
      if (!signal.aborted) status.textContent = translateMessage(error.message);
    } finally { pending = false; update(); }
  });
  if (presetButtons.size) form.append(presetActions);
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

export function installContentProcessing({button: launch, extend, request, actor, canRead, route, readerHref}) {
  const extension = extend(launch, renderExtension);
  const {item} = extension;
  item.classList.add('contentProcessingTool');
  const hint = node('span', 'processingPickHint');
  hint.setAttribute('role','status');
  hint.hidden = true;
  item.append(hint);
  let picking = false, session, owner, originHash, resume, toolbarContext;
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
    launch.setAttribute('aria-pressed', String(Boolean(session?.dialog.open)));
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
      onComplete:['article', 'topic'].includes(target.kind) ? () => location.reload() : null});
    const close = () => {
      if (session?.dialog === dialog) {
        session = null;
        launch.setAttribute('aria-pressed', 'false');
      }
      controller.abort();
      if (dialog.open) dialog.close();
    };
    dismiss.addEventListener('click',close);
    dialog.addEventListener('close',() => {
      controller.abort();
      if (session?.dialog === dialog) {
        session = null;
        launch.setAttribute('aria-pressed', 'false');
      }
      dialog.remove();
      if (launch.isConnected && !item.hidden) launch.focus({preventScroll:true});
    },{once:true});
    dialog.append(header,processing.panel);
    document.body.append(dialog);
    session = {dialog,close};
    owner = actor();
    originHash = location.hash;
    dialog.showModal();
    launch.setAttribute('aria-pressed', 'true');
    void processing.load();
  }
  const refresh = () => {
    const context = JSON.stringify([actor(),canRead(),getLanguage(),location.hash]);
    if (context !== toolbarContext) {
      toolbarContext = context;
      extension.hide();
      resume?.controller.abort();
      resume = null;
    }
    if ((picking || session) && (owner !== actor() || originHash !== location.hash)) {
      stopPicking();
      if (session?.dialog.open) session.close();
    }
    const hidden = !actor() || !(canRead() || direct() || document.querySelector('[data-processing-target]'));
    if (hidden !== item.hidden) item.hidden = hidden;
    const label = tx('内容处理','Process content');
    if (launch.title !== label) { launch.title = label; launch.setAttribute('aria-label',label); }
  };
  function processSelection() {
    extension.hide();
    if (picking) { stopPicking(); return; }
    const target = direct();
    if (target) { open(target, document.querySelector('.readerHeading h1,#lessonTitle,.portalPageTitle')?.textContent); return; }
    if (!document.querySelector('[data-processing-target]')) return;
    picking = true; owner = actor(); originHash = location.hash;
    hint.textContent = tx('选择要处理的课程、章节或材料','Select a course, chapter or article');
    hint.hidden = false;
    document.body.classList.add('processingPick');
    launch.setAttribute('aria-pressed','true');
  }

  function renderExtension(panel, hide) {
    panel.replaceChildren();
    panel.classList.add('readingImportExtension');
    if (direct() || document.querySelector('[data-processing-target]')) {
      const process = button(direct() ? tx('处理当前内容', 'Process this item') :
        tx('选择目录层级', 'Select a directory level'));
      process.onclick = processSelection;
      panel.append(process);
    }
    const controller = new AbortController();
    if (canRead()) {
      const directory = link(tx('阅读页面', 'Reading page'), readingHome, 'secondaryButton');
      directory.addEventListener('click', hide);
      if (!resume) {
        const lifetime = new AbortController(), status = node('p','inputHint');
        status.setAttribute('role','status');
        const reader = actor(), hash = location.hash;
        const next = continueReadingButton({request, signal:lifetime.signal, status,
          current:() => !lifetime.signal.aborted && actor() === reader && location.hash === hash && canRead(),
          currentArticle:route().params.get('article'), label:tx('继续阅读', 'Continue reading'), style:'secondaryButton',
          articleHref:article => readerHref(readingHref({queue:'reading',source:'all',view:'topic',article}))});
        resume = {controller:lifetime, next, status};
      }
      const title = node('strong','readingExtensionTitle',tx('渐进阅读','Progressive reading'));
      const actions = node('div','readingExtensionActions');
      actions.append(directory, resume.next);
      panel.append(title, actions, resume.status);
    }
    const feedback = node('p','inputHint');
    feedback.setAttribute('role','status');
    const current = direct();
    const quickControls = [];
    if (current?.kind === 'article' && canRead()) {
      const actions = node('div','readingExtensionActions');
      for (const [preset, zh, en] of presets) {
        const control = button(tx(zh + '入队', 'Queue ' + en.toLowerCase()));
        control.disabled = true;
        quickControls.push(control);
        control.onclick = async () => {
          control.disabled = true;
          try {
            const result = await request(endpoint, {method:'POST', signal:controller.signal, body:{action:'apply', target:current, preset}});
            feedback.textContent = result.jobs.length ? tx('已加入处理队列。', 'Added to processing queue.') :
              result.busy ? tx('已有处理任务。', 'Already queued or running.') : tx('已有该处理版本。', 'Already processed.');
            await watch.load();
          } catch (error) {
            if (!controller.signal.aborted) feedback.textContent = translateMessage(error.message);
          } finally { control.disabled = false; }
        };
        actions.append(control);
      }
      panel.append(actions);
    }
    const previews = {};
    for (const key of canRead() ? ['active', 'pending'] : ['active']) {
      const group = importGroups[key];
      const section = node('section','readingExtensionSection');
      const href = readingHref({workbench:key});
      const jump = link(tx(...group.title),href,'textButton');
      jump.addEventListener('click', event => {
        hide();
        if (location.hash === href) { event.preventDefault(); revealImportSection(key); }
      });
      const list = node('ul','readingExtensionItems');
      list.setAttribute('aria-label',tx(...group.title));
      list.append(node('li','inputHint',tx('正在读取…','Loading…')));
      section.append(jump,list);
      panel.append(section);
      previews[key] = {jump,list};
    }
    panel.append(feedback);
    const watch = watcher({view:panel, request, signal:controller.signal, status:feedback, render(data, groups) {
      for (const control of quickControls) control.disabled = !data.can_edit;
      for (const [key, {jump,list}] of Object.entries(previews)) {
        const rows = groups[key], group = importGroups[key];
        jump.textContent = tx(...group.title) + ' (' + rows.length + ')';
        list.replaceChildren(...rows.map(row => key === 'active' ? queuedJob(row) : importRow(row)));
        list.tabIndex = rows.length > 3 ? 0 : -1;
        if (!rows.length) list.append(node('li','inputHint',tx(...group.empty)));
      }
    }});
    void watch.load();
    return () => { controller.abort(); panel.replaceChildren(); };
  }
  launch.addEventListener('click',event => {
    if (event.pointerType === 'touch' || (event.detail && matchMedia('(hover: none)').matches)) return;
    if (picking || direct() || document.querySelector('[data-processing-target]')) processSelection();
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
