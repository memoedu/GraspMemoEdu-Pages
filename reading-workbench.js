import {getLanguage, translateMessage} from './i18n.js?v=c47628341c385392';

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
  const label = node('label', '', tx('材料链接（每行一个）', 'Material links, one per line'));
  const urls = node('textarea');
  urls.rows = 3;
  urls.required = true;
  urls.maxLength = 100_000;
  if (incoming && /^https?:\/\//u.test(incoming)) urls.value = incoming;
  label.append(urls);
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
    const values = urls.value.split(/\r?\n/u).map(value => value.trim()).filter(Boolean);
    if (!values.length || values.length > 50) {
      status.textContent = tx('请填写 1 到 50 个链接。', 'Enter 1 to 50 links.');
      return;
    }
    void write({action:'add', urls:values}, tx('链接已加入待导入队列。', 'Links added to the import queue.'), () => { urls.value = ''; });
  });
  const submit = ids => write({action:'import', ids, mode:mode.value}, tx('已提交导入任务。', 'Import jobs submitted.'));
  selected.addEventListener('click', () => submit([...selection]));
  all.addEventListener('click', () => submit(null));
  queue.append(queueTitle, items, tools);
  view.classList.add('readingWorkbench');
  view.append(heading, form, status, queue, group, history);
  return watch.load();
}

export function readingProcessing({item, request, signal, view, onComplete}) {
  const panel = node('details', 'readingWorkbenchProcessing');
  const summary = node('summary', '', tx('处理设置', 'Processing settings'));
  const status = node('p', 'inputHint');
  status.setAttribute('role', 'status');
  const body = node('div', 'readingWorkbenchSection');
  const form = node('form', 'readingWorkbenchSection');
  const fields = node('fieldset', 'readingWorkbenchSteps');
  const selected = new Set(['include_reading_guide']);
  const profile = node('select');
  profile.append(option('auto', tx('自动识别', 'Auto detect')), option('natural_language', tx('通用文章', 'General article')),
    option('math_lecture', tx('数学讲义', 'Mathematics')), option('literature', tx('文学', 'Literature')));
  const profileLabel = node('label', 'readingWorkbenchChoice', tx('内容类型', 'Content profile'));
  profileLabel.append(profile);
  const submit = button(tx('提交处理', 'Submit processing'), 'primaryButton', 'submit');
  let loaded = false;
  let changed = false;
  const watch = watcher({view, request, signal, status, article:item.id, render(data) {
    fields.replaceChildren(node('legend', '', tx('处理步骤', 'Processing steps')));
    for (const [id, zh, en] of steps) {
      const choice = check(tx(zh, en), id);
      choice.input.disabled = id !== 'include_reading_guide' && !data.can_edit;
      choice.input.checked = selected.has(id) && !choice.input.disabled;
      if (choice.input.disabled) selected.delete(id);
      choice.input.addEventListener('change', () => {
        if (choice.input.checked) selected.add(id);
        else selected.delete(id);
        profile.disabled = ![...selected].some(step => step !== 'include_reading_guide');
        submit.disabled = !selected.size || data.jobs.some(openJob);
      });
      fields.append(choice.label);
    }
    profile.disabled = ![...selected].some(step => step !== 'include_reading_guide');
    submit.disabled = !selected.size || data.jobs.some(openJob);
    body.replaceChildren(roster(data));
    if (!data.can_edit) body.append(node('p', 'inputHint', tx('改写正文的步骤需要阅读组编辑权限。',
      'Steps that change the article require editing permission.')));
    if (data.jobs.length) body.append(jobList(data.jobs.slice(0, 4)));
    if (changed && data.jobs[0]?.status === 'completed') {
      const reload = button(tx('查看处理结果', 'View processed article'), 'primaryButton');
      reload.addEventListener('click', onComplete);
      body.append(reload);
    }
  }});
  panel.addEventListener('toggle', () => {
    if (panel.open && !loaded) {
      loaded = true;
      void watch.load();
    }
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled || !selected.size) return;
    submit.disabled = true;
    status.textContent = '';
    try {
      changed = true;
      await watch.submit({action:'process', article:item.id, steps:[...selected], content_profile:profile.value});
      if (!signal.aborted) status.textContent = tx('已提交给 Mac 处理。', 'Submitted for processing on Mac.');
    } catch (error) {
      if (!signal.aborted) status.textContent = translateMessage(error.message);
      submit.disabled = false;
    }
  });
  submit.disabled = true;
  form.append(fields, profileLabel, submit, status);
  panel.dataset.contentActions = '';
  panel.append(summary, form, body);
  return panel;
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
