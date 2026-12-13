import {notebookEditor} from './notebook-editor.js?v=880d156d2189877e';
import {codeConversation} from './clipper-host.js?v=880d156d2189877e';
import {askModel, completeCode, reviewCode, dialogueCards, fenced} from './code-assistant.js?v=880d156d2189877e';
import {t} from './i18n.js?v=880d156d2189877e';
import {renderSavedOutputs} from './notebook-output.js?v=880d156d2189877e';
import {decodeNotebook, downloadNotebook, editedNotebook, fetchNotebook, importNotebook, joined, notebookHref, notebookPath,
  sourceBytes} from './notebook-source.js?v=880d156d2189877e';

function node(tag, className = '', text) {
  const item = document.createElement(tag);
  item.className = className;
  if (text !== undefined) item.textContent = text;
  return item;
}

function button(text, action, primary = false) {
  const item = node('button', primary ? 'primaryButton' : 'secondaryButton', text);
  item.type = 'button';
  item.addEventListener('click', action);
  return item;
}

function iconButton(symbol, label, action) {
  const control = button(symbol, action);
  control.className = 'notebookIcon';
  control.title = label;
  control.setAttribute('aria-label', label);
  return control;
}

function link(label, href) {
  const item = node('a', '', label);
  item.href = href;
  return item;
}

const status = () => {
  const item = node('p', 'notebookStatus');
  item.setAttribute('role', 'status');
  return item;
};


async function library(root, request, isCurrent) {
  const form = node('form', 'notebookActions');
  const upload = node('input');
  upload.type = 'file';
  upload.accept = '.ipynb';
  upload.id = 'importNotebookFile';
  upload.className = 'notebookFileInput';
  const fileLabel = node('label', 'secondaryButton', t('code.uploadNotebook'));
  fileLabel.htmlFor = upload.id;
  const url = node('input', 'answerInput');
  url.type = 'url';
  url.placeholder = t('code.notebookUrl');
  url.setAttribute('aria-label', url.placeholder);
  url.required = true;
  const importButton = node('button', 'primaryButton', t('code.fromUrl'));
  importButton.type = 'submit';
  const notice = status();
  const list = node('ul', 'notebookLibrary');
  form.append(url, importButton, upload, fileLabel);
  root.replaceChildren(form, notice, list);
  async function add(file) {
    upload.disabled = importButton.disabled = true;
    notice.textContent = '正在导入…';
    try {
      const item = await importNotebook(request, await file());
      if (isCurrent()) location.hash = notebookHref(item.id);
    } catch (error) {
      notice.textContent = error.message;
      upload.value = '';
    } finally { upload.disabled = importButton.disabled = false; }
  }
  upload.addEventListener('change', () => { if (upload.files.length) void add(() => ({file: upload.files[0]})); });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (url.value.trim()) void add(() => fetchNotebook(url.value));
  });
  try {
    const {items} = await request(notebookPath, {fresh: true});
    if (!isCurrent()) return;
    for (const item of items) {
      const row = node('li');
      const open = link(item.name, notebookHref(item.id));
      open.className = 'notebookEntry';
      row.append(open, node('span', '', t('code.cellCount', {count:item.cells})));
      list.append(row);
    }
    if (!items.length && !notice.textContent) notice.textContent = t('code.notebookEmpty');
  } catch (error) { notice.textContent = error.message; }
}

function openNotebook(root, request, data, isCurrent, embedded = null) {
  const sourceQuery = embedded ? '?topic=' + encodeURIComponent(embedded.topic) : '?id=' + data.id;
  const origin = embedded?.first ?? 0;
  const book = data.book ?? decodeNotebook(data.original);
  const originally = new Map(data.markdown.map(cell => [cell.index, cell]));
  const reading = data.reading && new Map(data.reading.map(cell => [cell.index, cell]));
  let useReading = Boolean(reading) && (embedded?.reading ?? true);
  const suppliedLanguage = book.metadata?.kernelspec?.language ?? book.metadata?.language_info?.name;
  const editable = typeof suppliedLanguage === 'string' && suppliedLanguage ? suppliedLanguage : 'python';
  const python = editable.toLowerCase() === 'python';
  const screen = node('div', 'notebookScreen');
  screen.dataset.theme = document.documentElement.dataset.theme || 'light';
  const header = node('header', 'notebookHeader');
  const title = node('h1', '', data.name);
  const actions = node('div', 'notebookToolbar');
  const notice = status();
  const workspace = node('div', 'notebookWorkspace');
  const rail = node('nav', 'notebookRail');
  rail.setAttribute('aria-label', '笔记本侧栏');
  const notebook = node('section', 'notebookCanvas');
  notebook.setAttribute('aria-label', '正文和代码单元格');
  const assistant = node('aside', 'notebookAssistant');
  assistant.setAttribute('aria-label', '代码助手');
  const history = node('div', 'notebookConversation');
  history.setAttribute('aria-live', 'polite');
  const contextLabel = node('p', 'notebookContext');
  const ask = node('form', 'notebookPrompt');
  const prompt = node('textarea', 'answerInput');
  prompt.rows = 3;
  prompt.maxLength = 1800;
  prompt.placeholder = '询问选中的代码单元格';
  prompt.setAttribute('aria-label', prompt.placeholder);
  const send = node('button', 'notebookIcon', '➤');
  send.type = 'submit';
  send.setAttribute('aria-label', '发送');
  const toggle = node('input');
  toggle.type = 'checkbox';
  const completionLabel = node('label', 'notebookCompletionOpt', 'AI 自动补全（发送当前代码）');
  completionLabel.prepend(toggle);
  const aiStatus = status();
  ask.append(prompt, send);
  const assistantHeader = node('div', 'notebookPaneHeader');
  const welcome = node('div', 'notebookAssistantWelcome');
  welcome.append(node('strong', '', '我可以帮你写代码'), node('p', '', '选择代码单元格，询问代码、错误或修改建议。'));
  history.append(welcome);
  const contents = node('aside', 'notebookOutline');
  contents.setAttribute('aria-label', '目录');
  const outlineHeader = node('div', 'notebookPaneHeader notebookOutlineHeader');
  const sections = node('ul');
  const find = node('input', 'notebookOutlineFind');
  find.type = 'search';
  find.placeholder = '在目录中查找';
  find.setAttribute('aria-label', find.placeholder);
  contents.append(outlineHeader, find, sections);
  const narrow = () => matchMedia('(max-width: 760px)').matches;
  function panel(panel, control, open) {
    panel.hidden = !open;
    control.setAttribute('aria-expanded', String(open));
    if (open && (embedded || narrow())) {
      if (panel === assistant) setOutline(false);
      else setAssistant(false);
    }
  }
  const setOutline = open => panel(contents, outlineToggle, open);
  const setAssistant = open => panel(assistant, aiToggle, open);
  const outlineToggle = iconButton('☷', '目录', () => setOutline(contents.hidden));
  const findToggle = iconButton('⌕', '在目录中查找', () => { setOutline(true); find.focus(); });
  const aiToggle = iconButton('✦', '打开或关闭代码助手', () => setAssistant(assistant.hidden));
  outlineHeader.append(node('h2', '', '目录'), iconButton('×', '关闭目录', () => {
    setOutline(false);
    outlineToggle.focus();
  }));
  const showTurn = codeConversation(history);
  const {cards, record, refresh} = dialogueCards({dialogue:[]}, data.name, aiStatus, () => owned(assistant));
  assistantHeader.append(node('h2', '', '代码助手'), cards, iconButton('×', '关闭代码助手', () => {
    setAssistant(false);
    aiToggle.focus();
  }));
  assistant.append(assistantHeader, contextLabel, history, aiStatus, ask, completionLabel);
  rail.append(outlineToggle, findToggle, aiToggle);
  find.addEventListener('input', filterOutline);
  function filterOutline() {
    const query = find.value.trim().toLocaleLowerCase();
    for (const li of sections.children) li.hidden = !li.textContent.toLocaleLowerCase().includes(query);
  }
  setOutline(!embedded && !narrow());
  setAssistant(!embedded && !narrow());
  const states = [];
  const runtime = embedded?.runtime ?? {session:crypto.randomUUID().replaceAll('-', ''), drafts:new Map(), outputs:new Map()};
  const {session} = runtime;
  let current, closed = false, running = false, resumed = Boolean(runtime.resumed), expired = false, sending = false;
  let completion, timer, draftVersion = 0, chatContext = [];
  const live = () => !closed && isCurrent();
  const owned = element => element.isConnected && live();
  const changed = runtime.drafts;
  const outputs = runtime.outputs;
  if (!embedded) document.title = data.name + ' · GraspMemoEdu';
  function revealAI() { setAssistant(true); prompt.focus(); }

  function cancelCompletion() {
    clearTimeout(timer);
    completion?.abort();
    completion = undefined;
    current?.suggestion.replaceChildren();
  }
  function select(state) {
    if (current === state) return;
    current?.element.classList.remove('selected');
    cancelCompletion();
    current = state;
    state.element.classList.add('selected');
    contextLabel.textContent = `单元格 ${origin + state.index + 1} · ${editable}`;
    chatContext = [];
  }
  async function requestRun(source, reset = false) {
    return request(notebookPath + '/run', {method: 'POST', timeout: 34_000,
      body: {session, source, reset, resume: resumed}});
  }
  function renderRun(state, result, source) {
    state.result.replaceChildren();
    for (const [key, className] of [['stdout', ''], ['stderr', 'notebookError'], ['value', '']]) {
      if (result[key]) state.result.append(node('pre', className, result[key]));
    }
    state.error = result.failed ? (result.stderr || result.stdout || result.value) : '';
    const saved = [];
    if (result.stdout) saved.push({output_type: 'stream', name: 'stdout', text: result.stdout});
    if (result.failed) saved.push({output_type: 'error', ename: 'Python error', evalue: state.error,
      traceback: state.error.split('\n')});
    else if (result.stderr) saved.push({output_type: 'stream', name: 'stderr', text: result.stderr});
    if (result.value) saved.push({output_type: 'display_data', data: {'text/plain': result.value}, metadata: {}});
    outputs.set(origin + state.index, {source, saved});
    state.savedOutput?.setAttribute('hidden', '');
    if (state.error) state.result.append(button('请 AI 解释并修复', () =>
      void question(state, '请解释这个错误，并在适合时给出可运行的修复。', state.error, source)));
  }
  async function runCell(state) {
    const source = state.editor.value;
    if (!source.trim()) return true;
    state.result.replaceChildren(node('p', 'notebookStatus', '正在运行…'));
    try {
      const result = await requestRun(source);
      resumed = runtime.resumed = true;
      if (!owned(state.element)) return false;
      renderRun(state, result, source);
      if (!result.failed && !state.result.childElementCount) state.result.append(node('p', 'notebookStatus', '运行完成'));
      return !result.failed;
    } catch (error) {
      expired = error.code === 'notebook_runtime_expired';
      if (owned(state.element)) state.result.replaceChildren(node('p', 'notebookError', error.message));
      return false;
    }
  }
  async function run(queue) {
    if (!live() || running || expired || !python) return;
    running = true;
    setRunButtons();
    cancelCompletion();
    notice.textContent = 'Mac Python 正在运行…';
    try {
      let complete = true;
      for (const state of queue) {
        if (!live() || !await runCell(state)) { complete = false; break; }
      }
      if (live()) notice.textContent = complete ? '运行完成' : '运行已停止，请查看单元格输出。';
    } finally { running = false; setRunButtons(); }
  }
  async function reset() {
    if (running) return;
    running = true;
    setRunButtons();
    try { await requestRun('', true); resumed = runtime.resumed = expired = false; notice.textContent = '已重启 Python 内核。'; }
    catch (error) { notice.textContent = error.message; }
    finally { running = false; setRunButtons(); }
  }
  function setRunButtons() {
    resetButton.disabled = !python || running;
    runAll.disabled = !python || running || expired || !states.length;
    for (const state of states) state.runButton.disabled = !python || running || expired;
    runIndicator.textContent = !python ? editable : running ? 'Mac Python · 正在运行' :
      expired ? 'Mac Python · 连接失效' : resumed ? 'Mac Python · 已连接' : 'Mac Python · 待运行';
    runIndicator.dataset.connected = String(resumed && !expired && !running);
  }
  function apply(state, original, replacement) {
    if (!live() || state.editor.value !== original) return false;
    state.editor.value = replacement;
    changed.set(origin + state.index, replacement);
    ++draftVersion;
    return true;
  }
  async function question(state, text, error = '', snapshot = state?.editor.value) {
    if (!state || !text.trim() || sending || !live()) return;
    select(state);
    setAssistant(true);
    welcome.remove();
    sending = send.disabled = cards.disabled = true;
    aiStatus.textContent = '正在回答…';
    const turn = {role:'user', display:text, text:[text, fenced(snapshot.slice(0, 12000), editable), error].filter(Boolean).join('\n\n')};
    showTurn(turn);
    try {
      const context = {language: editable, question: text, code: snapshot.slice(0, 12_000), error: error.slice(0, 6000)};
      const result = await askModel(request, 'ask', context, chatContext);
      if (!owned(assistant)) return;
      if (typeof result.answer !== 'string' || !result.answer.trim()) throw new Error('AI 回答格式有误。');
      const replacement = result.replacement;
      const response = {role:'assistant', display:result.answer, text:result.answer +
        (typeof replacement === 'string' && replacement.trim() && replacement !== snapshot ? '\n\n' + fenced(replacement, editable) : '')};
      record(turn, response, snapshot, editable);
      showTurn(response);
      if (current === state) chatContext = [...chatContext,
        {role: 'user', content: text}, {role: 'assistant', content: result.answer.slice(0, 1500)}].slice(-6);
      if (typeof result.replacement === 'string' && result.replacement !== snapshot &&
          result.replacement.length <= 16_000 && snapshot.length <= 12_000) {
        history.append(reviewCode({title: `查看单元格 ${origin + state.index + 1} 的建议修改`, source:snapshot,
          replacement:result.replacement, runnable:python, accept(execute) {
            if (execute && (running || expired)) { aiStatus.textContent = '请先恢复内核运行。'; return false; }
            if (!apply(state, snapshot, result.replacement)) { aiStatus.textContent = '代码已变化，请重新生成建议。'; return false; }
            if (execute) void run([state]);
            return true;
          }}));
      }
      aiStatus.textContent = '';
      history.scrollTop = history.scrollHeight;
    } catch (error) { aiStatus.textContent = live() ? error.message : ''; }
    finally { sending = send.disabled = false; refresh(); }
  }
  function scheduleCompletion(state) {
    cancelCompletion();
    if (!toggle.checked || running || !state.editor.value.trim()) return;
    if (state.editor.value.length > 16_000) return;
    const version = draftVersion;
    timer = setTimeout(async () => {
      const source = state.editor.value;
      const range = state.editor.selection();
      if (range.from !== range.to || !state.element.contains(document.activeElement)) return;
      const call = completion = new AbortController();
      try {
        const reply = await completeCode(request, editable, source, range, 16_000, call.signal);
        const latest = state.editor.selection();
        if (!reply || !owned(state.element) || !toggle.checked || call.signal.aborted || current !== state ||
            draftVersion !== version || latest.from !== range.from || latest.to !== range.to) return;
        const {updated} = reply;
        state.accept = () => {
          const selected = state.editor.selection();
          if (!state.suggestion.childElementCount || selected.from !== range.from || selected.to !== range.to ||
              !apply(state, source, updated)) return false;
          state.suggestion.replaceChildren();
          state.editor.selectRange(range.from + reply.insert.length);
          return true;
        };
        aiStatus.textContent = '';
        state.suggestion.replaceChildren(node('pre', '', reply.insert),
          button('接受补全', state.accept), button('忽略', () => state.suggestion.replaceChildren()));
      } catch (error) { if (live() && !call.signal.aborted) aiStatus.textContent = error.message; }
    }, 1300);
  }
  toggle.addEventListener('change', () => { if (!toggle.checked) cancelCompletion(); });
  ask.addEventListener('submit', event => {
    event.preventDefault();
    if (!current) { aiStatus.textContent = '先选择一个代码单元格。'; return; }
    const text = prompt.value;
    if (text.trim()) { prompt.value = ''; void question(current, text); }
  });

  const runAll = button('▷  全部运行', () => void run(states));
  const resetButton = button('重启内核', () => void reset());
  const readingProgress = data.reading_progress;
  const readingLabel = readingProgress ? `中文整理版 · ${readingProgress.accepted}/${readingProgress.total} 格已验收` :
    '中文整理版';
  const editionToggle = button(readingLabel, () => {
    useReading = !useReading;
    editionToggle.textContent = useReading ? readingLabel : '原文';
    editionToggle.setAttribute('aria-pressed', String(useReading));
    displayMarkdown();
  });
  editionToggle.setAttribute('aria-label', '切换中文整理版和原文');
  editionToggle.setAttribute('aria-pressed', String(useReading));
  let sourceTask;
  async function downloadSource(asEdited) {
    try {
      notice.textContent = '正在获取原始文件…';
      sourceTask ??= data.original ? Promise.resolve(data.original) :
        request(notebookPath + sourceQuery + '&view=source', {fresh:true, timeout:180_000}).then(result => result.original);
      const original = await sourceTask;
      if (!live()) return;
      if (asEdited) downloadEdited(decodeNotebook(original));
      else downloadNotebook(sourceBytes(original), data.name);
      notice.textContent = '';
    } catch (error) {
      sourceTask = undefined;
      if (live()) notice.textContent = error.message;
    }
  }
  const raw = button('下载原件', () => void downloadSource(false));
  const edited = button('下载编辑稿', () => void downloadSource(true));
  function downloadEdited(copy) {
    editedNotebook(copy, changed, outputs, embedded?.compatibleCells);
    downloadNotebook(JSON.stringify(copy, null, 1) + '\n', data.name.replace(/\.ipynb$/i, '-编辑.ipynb'));
  }
  const appearance = document.querySelector('.topRibbon [data-theme-toggle]')?.cloneNode(true) ?? node('button', 'themeToggle');
  appearance.type = 'button';
  appearance.dataset.themeToggle = '';
  if (!appearance.title) appearance.setAttribute('aria-label', '切换浅色或深色外观');
  const syncTheme = ({detail}) => {
    screen.dataset.theme = detail;
    for (const state of states) state.editor.setTheme?.(detail);
  };
  document.addEventListener('appearancechange', syncTheme);
  const fileMenu = node('details', 'notebookFileMenu');
  const fileLabel = node('summary', '', '文件');
  const fileItems = node('div', 'notebookMenuItems');
  fileItems.append(raw, edited);
  fileMenu.append(fileLabel, fileItems);
  fileMenu.addEventListener('click', event => { if (event.target.closest('button')) fileMenu.open = false; });
  const viewMenu = node('details', 'notebookFileMenu');
  const viewItems = node('div', 'notebookMenuItems');
  viewItems.append(button('切换目录', () => setOutline(contents.hidden)),
    button('切换代码助手', () => setAssistant(assistant.hidden)),
    button('切换颜色主题', () => appearance.click()));
  viewMenu.append(node('summary', '', '视图'), viewItems);
  viewMenu.addEventListener('click', event => { if (event.target.closest('button')) viewMenu.open = false; });
  const docInfo = node('div', 'notebookDocument');
  const menus = node('nav', 'notebookMenus');
  menus.setAttribute('aria-label', '笔记本菜单');
  menus.append(fileMenu, viewMenu);
  docInfo.append(title, menus);
  const back = link('‹', notebookHref());
  back.className = 'notebookIcon';
  back.title = '笔记本库';
  back.setAttribute('aria-label', back.title);
  actions.append(runAll, resetButton);
  if (reading) actions.append(editionToggle);
  actions.append(notice, node('span', 'notebookRuntime', python ? 'Mac · Python' : editable));
  header.append(back, docInfo, appearance);
  if (!python) notice.textContent = `此笔记本使用 ${editable}。`;
  workspace.append(rail, contents, notebook, assistant);
  const footer = node('footer', 'notebookFooter');
  const runIndicator = node('span', 'notebookRuntimeState');
  runIndicator.textContent = python ? 'Python 内核待运行' : editable;
  const footerAI = iconButton('✦', '打开代码助手', revealAI);
  footer.append(runIndicator, footerAI);
  if (embedded) {
    screen.classList.add('topicNotebook');
    rail.remove();
    editionToggle.remove();
    actions.prepend(fileMenu);
    if (embedded.compatibleCells) {
      const save = button(t('code.compatibleNotebook'), () => void downloadSource(true));
      save.title = t('code.compatibleNotebookHint');
      fileMenu.after(save);
    }
    runAll.textContent = '▷  运行本块';
    if (!book.cells.some(cell => cell.cell_type === 'code')) {
      if (!embedded.compatibleCells) actions.classList.add('notebookFileOnly');
      for (const item of [runAll, resetButton, actions.querySelector('.notebookRuntime')]) item.hidden = true;
    }
    screen.append(actions, workspace);
  } else screen.append(header, actions, workspace, footer);
  root.replaceChildren(screen);

  const headings = new Map();
  const chapterStarts = [];
  const elements = [];
  const pendingOutputLoads = new WeakMap();
  // The notebook canvas owns scrolling. Delay assigning srcdoc until its chart is nearby,
  // then use a normally loading iframe so Chrome does not defer the chart's script again.
  const charts = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      charts.unobserve(target);
      pendingOutputLoads.get(target)?.();
      pendingOutputLoads.delete(target);
    }
  }, {root:embedded ? null : notebook, rootMargin:'160px'});
  function whenOutputVisible(target, load) {
    pendingOutputLoads.set(target, load);
    charts.observe(target);
  }
  function requestSavedOutput(state) {
    const pending = node('details', 'notebookSavedOutput');
    pending.open = true;
    pending.append(node('summary', '', '已保存的输出'));
    const message = status();
    message.textContent = '等待显示输出';
    pending.append(message);
    state.element.append(pending);
    state.savedOutput = pending;
    const load = async () => {
      message.textContent = '正在加载保存的输出…';
      try {
        const {outputs: saved} = await request(notebookPath + sourceQuery +
          '&view=output&output_cell=' + (origin + state.index), {fresh:true, timeout:180_000});
        if (!owned(pending) || pending.hidden) return;
        const wasOpen = pending.open;
        pending.remove();
        renderSavedOutputs(state.element, saved, whenOutputVisible);
        state.savedOutput = state.element.querySelector('.notebookSavedOutput');
        if (state.savedOutput) state.savedOutput.open = wasOpen;
      } catch {
        if (owned(pending)) message.replaceChildren(button('重新加载保存的输出', () => void load()));
      }
    };
    whenOutputVisible(pending, () => void load());
  }
  const activeChapter = new IntersectionObserver(entries => {
    const visible = entries.find(entry => entry.isIntersecting);
    if (!visible) return;
    sections.querySelector('[aria-current]')?.removeAttribute('aria-current');
    visible.target.outlineJump.setAttribute('aria-current', 'location');
  }, {root: embedded ? null : notebook, rootMargin: '0px 0px -58% 0px'});
  const slug = text => text.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s+/g, '-');
  function markdownCell(element, index, projection) {
    element.innerHTML = projection?.html ?? '';
    const cellHeadings = [...element.querySelectorAll('h1,h2,h3,h4,h5,h6')];
    for (const [offset, heading] of cellHeadings.entries()) {
      const retained = projection?.originalHeadings?.[offset];
      for (const id of [slug(heading.textContent), heading.id, retained?.id, retained && slug(retained.title)]) {
        if (id && !headings.has(id)) headings.set(id, heading);
      }
      heading.removeAttribute('id');
      const row = node('li');
      const level = Number(heading.tagName.slice(1));
      row.style.setProperty('--heading-level', level - 1);
      const jump = button(heading.textContent, () => {
        for (const chapter of chapterStarts) if (chapter.collapsed && index > chapter.index && index < chapter.end) {
          chapter.collapsed = false;
        }
        syncChapters();
        if (narrow()) setOutline(false);
        heading.scrollIntoView({block: 'start'});
      });
      heading.outlineJump = jump;
      activeChapter.observe(heading);
      row.dataset.index = String(index);
      row.append(jump);
      sections.append(row);
    }
    if (cellHeadings.length && cellHeadings[0] === element.firstElementChild) {
      const heading = cellHeadings[0];
      chapterStarts.push({index, heading, level: Number(heading.tagName.slice(1)), collapsed:false});
    }
  }
  for (const [index, cell] of book.cells.entries()) {
    const source = changed.get(origin + index) ?? joined(cell.source);
    const element = node('section', 'notebookCell');
    element.id = `notebook-cell-${origin + index}`;
    elements.push(element);
    if (cell.cell_type === 'markdown') {
      element.classList.add('notebookText');
    } else if (cell.cell_type === 'code') {
      const editor = notebookEditor(source, {language: editable.toLowerCase(), theme:screen.dataset.theme, maxLength:16_000});
      element.classList.add('notebookCode');
      const controls = node('div', 'notebookCellBar');
      const runButton = iconButton('▶', '运行单元格', () => { select(state); void run([state]); });
      const state = {index, element, editor, runButton, suggestion: node('div', 'notebookSuggestion'),
        result: node('div', 'notebookRunOutput'), error: ''};
      states.push(state);
      controls.append(iconButton('↑', '转到上一代码格', () => states[states.indexOf(state) - 1]?.editor.focus()),
        iconButton('↓', '转到下一代码格', () => states[states.indexOf(state) + 1]?.editor.focus()),
        iconButton('✦', '询问 AI', () => { select(state); revealAI(); }));
      const gutter = node('div', 'notebookGutter');
      gutter.append(node('span', 'notebookCount', `[${cell.execution_count ?? ' ' }]`), runButton);
      element.append(controls, gutter, editor.element, state.suggestion, state.result);
      element.addEventListener('pointerdown', () => select(state));
      element.addEventListener('focusin', () => select(state));
      element.addEventListener('keydown', event => {
        if (event.key === 'Tab' && !event.shiftKey && state.accept?.()) event.preventDefault();
        if (event.key === 'Escape') cancelCompletion();
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey || event.shiftKey)) {
          event.preventDefault();
          void run([state]);
        }
      }, true);
      editor.input.addEventListener('input', () => {
        select(state);
        changed.set(origin + index, editor.value);
        ++draftVersion;
        scheduleCompletion(state);
      });
      const previous = outputs.get(origin + index);
      if (previous?.source === source) renderSavedOutputs(element, previous.saved, whenOutputVisible);
      else if (cell.deferred_outputs) requestSavedOutput(state);
      else renderSavedOutputs(element, cell.outputs, whenOutputVisible);
      state.savedOutput = element.querySelector('.notebookSavedOutput');
    } else element.append(node('pre', '', source));
    notebook.append(element);
  }
  function syncChapters() {
    for (const [index, element] of elements.entries()) {
      element.hidden = chapterStarts.some(item => item.collapsed && item.index < index && index < item.end);
    }
    for (const {control, collapsed} of chapterStarts) if (control) {
      control.textContent = collapsed ? '›' : '⌄';
      control.setAttribute('aria-expanded', String(!collapsed));
      control.title = collapsed ? '展开小节' : '折叠小节';
      control.setAttribute('aria-label', control.title);
    }
  }
  function displayMarkdown() {
    activeChapter.disconnect();
    headings.clear();
    chapterStarts.length = 0;
    sections.replaceChildren();
    const projection = useReading ? reading : originally;
    for (const [index, cell] of projection) markdownCell(elements[index], index, cell);
    if (embedded) screen.classList.toggle('notebookStartsWithHeading', chapterStarts[0]?.index === 0);
    for (const [offset, chapter] of chapterStarts.entries()) {
      chapter.end = chapterStarts.slice(offset + 1).find(next => next.level <= chapter.level)?.index ?? elements.length;
      if (chapter.end === chapter.index + 1) continue;
      chapter.control = iconButton('⌄', '折叠小节', () => {
        chapter.collapsed = !chapter.collapsed;
        syncChapters();
      });
      chapter.control.classList.add('notebookFold');
      chapter.heading.prepend(chapter.control);
    }
    syncChapters();
    for (const state of states) {
      const item = node('li');
      item.style.setProperty('--heading-level', 1);
      const snippet = state.editor.value.trim().split('\n')[0].slice(0, 54);
      const jump = button('[' + (origin + state.index + 1) + '] ' + snippet, () => {
        for (const chapter of chapterStarts) {
          if (state.index > chapter.index && state.index < chapter.end) chapter.collapsed = false;
        }
        syncChapters();
        state.element.scrollIntoView({block: 'center'});
        select(state);
        state.editor.focus();
        if (narrow()) setOutline(false);
      });
      item.append(jump);
      const next = [...sections.children].find(row => Number(row.dataset.index) > state.index);
      sections.insertBefore(item, next || null);
    }
    outlineToggle.disabled = !sections.childElementCount;
    findToggle.disabled = outlineToggle.disabled;
    if (outlineToggle.disabled) setOutline(false);
    filterOutline();
  }
  notebook.addEventListener('click', event => {
    const anchor = event.target.closest('.notebookText a[href^="#"]');
    if (!anchor) return;
    event.preventDefault();
    let target = anchor.getAttribute('href').slice(1);
    try { target = decodeURIComponent(target); } catch { /* Preserve literal fragment. */ }
    const heading = headings.get(target) ?? headings.get(slug(target));
    if (heading) heading.outlineJump.click();
  });
  displayMarkdown();
  setRunButtons();
  if (embedded) {
    if (states.length) select(states[0]);
    embedded.ready({
      outline: () => { setOutline(contents.hidden); if (!contents.hidden) find.focus(); },
      assistant: () => { if (assistant.hidden) revealAI(); else setAssistant(false); },
      reading: enabled => { if (useReading !== enabled) editionToggle.click(); },
      hasCode: states.length > 0,
    });
  }
  const dispose = () => {
    closed = true;
    document.removeEventListener('appearancechange', syncTheme);
    cancelCompletion();
    observer.disconnect();
    activeChapter.disconnect();
    charts.disconnect();
    for (const state of states) state.editor.destroy?.();
    if (!embedded && resumed && !running) void requestRun('', true).catch(() => {});
  };
  const observer = new MutationObserver(() => { if (!screen.isConnected) dispose(); });
  observer.observe(embedded ? document.body : root, {childList:true, subtree:Boolean(embedded)});
}

// Topic owns navigation and progress. Only the cells of its current reading block are mounted.
export function mountNotebookBlock(root, data, request, embedded) {
  const first = Number(root.dataset.first), end = Number(root.dataset.end);
  if (!Number.isSafeInteger(first) || !Number.isSafeInteger(end) || first < data.range[0] ||
      end > data.range[1] || first >= end || end > data.book.cells.length) throw Error('笔记本分块范围无效。');
  const range = cells => cells.filter(c => c.index >= first && c.index < end)
    .map(c => ({...c, index:c.index - first}));
  openNotebook(root, request, {...data, book:{...data.book, cells:data.book.cells.slice(first, end)},
    markdown:range(data.markdown), reading:range(data.reading)}, embedded.live,
    {...embedded, first, compatibleCells:data.compatible_code ? data.book.cells : null});
}

export async function mountNotebooks({root, request, isCurrent, id}) {
  if (id === 'library') return library(root, request, isCurrent);
  const notice = status();
  notice.textContent = '正在打开笔记本…';
  root.replaceChildren(link('‹ 笔记本', notebookHref()), notice);
  try {
    const data = await request(notebookPath + '?id=' + encodeURIComponent(id) + '&view=workspace',
      {fresh: true, timeout: 75_000});
    if (isCurrent()) openNotebook(root, request, data, isCurrent);
  } catch (error) { notice.textContent = error.message; }
}
