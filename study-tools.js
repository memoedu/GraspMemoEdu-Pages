import {hasCodeHistory, openCodeHistory} from './code-assistant.js?v=3950eeabce86d051';
import {toolbarAction, toolbarExtension, toolbarExtensionItem} from './question-tools.js?v=3950eeabce86d051';
import {getLanguage} from './i18n.js?v=3950eeabce86d051';

const text = (zh, en) => getLanguage() === 'en' ? en : zh;
const show = (item, visible) => { if (item.hidden === visible) item.hidden = !visible; };
const visible = element => element.isConnected && !element.closest('[hidden],[inert]');
const pairs = new WeakMap();
const trainingEditions = new WeakMap();
const translations = new WeakMap();

// The server supplies a ticket for the exact authorized source. The original
// mounted content stays in place while a display-only translation is loaded.
export function translatableEdition(source, item, render) {
  if (!item.translation || !item.html) return;
  source.dataset.contentTranslation = '';
  translations.set(source, {source, data: item.translation, html: item.html, render,
    translated: null, showing: false, pending: false, error: null});
}

// Keep both DOM trees intact. Switching prose must not remount an editor, discard
// an answer or change the block identity used by annotations and reading history.
export function pairEditions(reading, original) {
  reading.dataset.editionPair = '';
  const sections = reading.tagName === 'DETAILS' && original.tagName === 'DETAILS';
  if (!sections) original.hidden = true;
  let last = true;
  pairs.set(reading, useReading => {
    if (last === useReading) return;
    last = useReading;
    if (sections) {
      // Preserve both section headings so readers can still expand them independently.
      reading.open = useReading;
      original.open = !useReading;
    } else {
      show(reading, useReading);
      show(original, !useReading);
    }
  });
}

function label(button, title) {
  if (button.title === title) return;
  button.title = title;
  button.setAttribute('aria-label', title);
}

export function installStudyTools({request, identity, account}) {
  const group = document.createElement('div');
  group.className = 'questionToolGroup studyTools';
  group.hidden = true;
  const edition = toolbarAction('edition', '');
  const caption = document.createElement('span');
  edition.replaceChildren(caption);
  const outline = toolbarAction('code-outline', 'M4 5h15M4 11h6M4 17h4m12-1a4 4 0 1 1-8 0 4 4 0 0 1 8 0zm-1 3 3 3');
  const assistant = toolbarAction('code-assistant', 'M10 3q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9zm9-1v6m-3-3h6');
  const historyMenu = toolbarExtension(assistant, (panel, hide) => {
    panel.replaceChildren(toolbarExtensionItem(text('对话历史', 'Conversation history'), () => {
      hide(true);
      openCodeHistory(assistant);
    }));
  }, {available:() => hasCodeHistory(), openOnFocus:false, clickToOpen:false});
  group.append(edition, outline, historyMenu.item);
  const mounted = new WeakMap();
  const runtimes = new Map(), labs = new Map(), trainingChoices = new Map();
  let owner, workspace, frame, useReading = true, selected, directory;
  const scope = () => account() ? identity() : null;
  const currentTranslation = root => [...root.querySelectorAll('[data-content-translation]')]
    .map(source => translations.get(source)).find(record => record &&
      visible(record.source.parentElement));
  const translationLabel = target => target === 'zh' ? text('中文', 'Chinese') : text('英文', 'English');

  async function switchTranslation(record, root) {
    if (record.pending) return;
    if (record.translated) {
      record.showing = !record.showing;
      show(record.source, !record.showing);
      show(record.translated, record.showing);
      schedule();
      return;
    }
    const generation = identity();
    const live = () => identity() === generation && record.source.isConnected && content() === root;
    record.error?.remove();
    record.error = null;
    record.pending = true;
    schedule();
    try {
      let result = typeof record.data.translated_html === 'string' ?
        {status:'ready', html:record.data.translated_html} :
        await request('page-translation', {method:'POST', body:{ticket:record.data.ticket, html:record.html}});
      while (result.status === 'pending' && live()) {
        await new Promise(resolve => setTimeout(resolve, 1800));
        if (!live()) return;
        result = await request('page-translation', {method:'POST', body:{ticket:record.data.ticket}});
      }
      if (!live()) return;
      if (result.status !== 'ready' || typeof result.html !== 'string') throw new Error(text('翻译未完成，请重试。', 'Translation incomplete. Try again.'));
      record.translated = record.render(result.html);
      record.source.after(record.translated);
      record.data.cached = true;
      record.showing = true;
      show(record.source, false);
    } catch (error) {
      if (!live()) return;
      record.error = document.createElement('p');
      record.error.className = 'inputHint';
      record.error.setAttribute('role', 'alert');
      record.error.textContent = error.message;
      record.source.after(record.error);
    } finally {
      record.pending = false;
      schedule();
    }
  }
  function schedule() { frame ||= requestAnimationFrame(sync); }

  async function hydrate(root) {
    const topic = root.dataset.notebookTopic;
    const key = owner;
    const live = () => visible(root) && key === scope();
    mounted.set(root, null);
    if (workspace?.topic !== topic) {
      workspace = {topic, task:request('notebooks?topic=' + encodeURIComponent(topic) + '&view=workspace',
        {fresh:true, timeout:180_000})};
    }
    const loading = workspace;
    try {
      const [{mountNotebookBlock}, data] = await Promise.all([import('./notebooks.js?v=3950eeabce86d051'), loading.task]);
      if (!live()) { mounted.delete(root); return; }
      if (!runtimes.has(data.id)) runtimes.set(data.id, {
        session:crypto.randomUUID().replaceAll('-', ''), drafts:new Map(), outputs:new Map(),
      });
      mountNotebookBlock(root, data, request, {topic, live, runtime:runtimes.get(data.id),
        reading:useReading, ready(api) { mounted.set(root, api); schedule(); }});
    } catch (error) {
      if (workspace === loading) workspace = null;
      if (!live()) { mounted.delete(root); return; }
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'textButton';
      retry.textContent = text('重新加载交互单元格', 'Retry interactive cells');
      retry.title = error.message;
      retry.onclick = () => { retry.remove(); mounted.delete(root); schedule(); };
      root.prepend(retry);
    }
  }
  function content(history = false) {
    const primary = [...document.querySelectorAll('#stepCard, .readerView, .sourceReading')].find(visible);
    return primary ?? [...document.querySelectorAll('[data-learning-page]')].find(item => visible(item) &&
      (history || item.querySelector('.courseContent, .codeAsk, [data-notebook-topic]')));
  }
  const trainingProse = root => [...(root.closest('[data-learning-page]') || root)
    .querySelectorAll('[data-training-edition]')].filter(visible);
  const englishBank = items => items.find(item => item.dataset.trainingDefault === 'en')?.dataset.trainingBank;
  function editors(root) {
    return [...root.querySelectorAll('.codeAsk:not(.codeAskError)')].filter(visible);
  }
  function current(root) {
    const all = [...root.querySelectorAll('[data-notebook-topic]')].filter(visible);
    return all.find(item => item.contains(selected)) ?? all[0];
  }
  function sync() {
    frame = 0;
    if (owner !== scope()) {
      owner = scope();
      workspace = selected = null;
      runtimes.clear();
      trainingChoices.clear();
      useReading = true;
    }
    for (const [marker, entry] of labs) {
      if (!marker.isConnected || entry.owner !== owner) {
        entry.destroy?.();
        marker.replaceChildren();
        labs.delete(marker);
      }
    }
    if (owner) for (const marker of document.querySelectorAll('[data-course-lab]')) {
      if (!visible(marker) || labs.has(marker)) continue;
      const entry = {owner};
      const live = () => labs.get(marker) === entry && scope() === entry.owner && marker.isConnected;
      labs.set(marker, entry);
      import('./course-labs.js?v=3950eeabce86d051').then(({mountLab}) => {
        if (live()) return mountLab(marker, request, live);
      }).then(destroy => { entry.destroy = destroy; }).catch(error => {
        if (live()) marker.textContent = error.message;
      });
    }
    const history = hasCodeHistory(schedule);
    const root = content(history);
    if (directory && (!root || !root.contains(directory.anchor) || !directory.isConnected)) {
      directory.remove();
      directory = null;
    }
    if (!selected?.isConnected) selected = null;
    show(group, Boolean(root));
    if (!root) { workspace = null; return; }
    const markers = [...root.querySelectorAll('[data-notebook-topic]')].filter(visible);
    for (const marker of markers) {
      if (owner && !mounted.has(marker)) void hydrate(marker);
      mounted.get(marker)?.reading(useReading);
    }
    if (!markers.length) workspace = null;
    const editions = [...root.querySelectorAll('[data-edition-pair]')].filter(item => pairs.has(item));
    for (const pair of editions) pairs.get(pair)(useReading);
    const training = trainingProse(root);
    const englishDefault = englishBank(training);
    const selectedEdition = englishDefault ? trainingChoices.get(englishDefault) ?? true : useReading;
    for (const item of training) {
      if (!trainingEditions.has(item)) trainingEditions.set(item, item.textContent);
      const prose = selectedEdition ? trainingEditions.get(item) : item.dataset.trainingEdition;
      if (item.textContent !== prose) item.textContent = prose;
    }
    const paired = Boolean(editions.length || training.length || markers.some(item => mounted.get(item)));
    const translation = paired ? null : currentTranslation(root);
    const active = mounted.get(current(root));
    const ordinary = editors(root);
    show(outline, Boolean(active || ordinary.length));
    show(historyMenu.item, Boolean(active?.hasCode || ordinary.length || history));
    if (!history) historyMenu.hide();
    const disabled = !(paired || translation) || Boolean(translation?.pending);
    if (edition.disabled !== disabled) edition.disabled = disabled;
    edition.setAttribute('aria-pressed', String(translation ? translation.showing : paired && selectedEdition));
    edition.setAttribute('aria-busy', String(Boolean(translation?.pending)));
    const tag = translation ? translation.pending ? '…' : translation.showing ?
      (translation.data.target === 'zh' ? text('中', 'ZH') : text('英', 'EN')) :
      translation.data.cached ? text('原', 'A') : text('译', 'T') :
      !paired ? text('单', '1') : englishDefault ? (selectedEdition ? text('英', 'EN') : text('中', 'ZH')) : useReading ? text('中', 'ZH') : text('原', 'A');
    if (caption.textContent !== tag) caption.textContent = tag;
    if (translation) {
      const language = translationLabel(translation.data.target);
      label(edition, translation.pending ? text('正在翻译…', 'Translating…') : translation.showing ?
        text('切换到原文', 'Show original') : translation.data.cached ?
        text(`切换到${language}`, `Show ${language}`) : text(`翻译成${language}`, `Translate to ${language}`));
    } else if (englishDefault) {
      label(edition, selectedEdition ? text('英文 · 切换到中文', 'English · Show Chinese') : text('中文 · 切换到英文', 'Chinese · Show English'));
    } else {
      label(edition, !paired ? text('仅有当前版本', 'Only one edition is available') : useReading ?
        text('中文整理版 · 切换到原文', 'Chinese edition · Show original') : text('原文 · 切换到中文整理版', 'Original · Show Chinese edition'));
    }
    label(outline, text('代码目录与查找', 'Code outline and search'));
    label(assistant, text('代码助手', 'Code assistant'));
  }
  edition.onclick = () => {
    const root = content();
    if (!root) return;
    const training = trainingProse(root);
    const englishDefault = englishBank(training);
    if (englishDefault) {
      trainingChoices.set(englishDefault, !(trainingChoices.get(englishDefault) ?? true));
      schedule();
      return;
    }
    const hasPair = Boolean(training.length) ||
      [...root.querySelectorAll('[data-edition-pair]')].some(item => pairs.has(item)) ||
      [...root.querySelectorAll('[data-notebook-topic]')].some(item => mounted.get(item));
    const translation = hasPair ? null : currentTranslation(root);
    if (translation) void switchTranslation(translation, root);
    else { useReading = !useReading; schedule(); }
  };
  assistant.onclick = () => {
    const history = hasCodeHistory();
    const root = content(history);
    if (!root) return;
    historyMenu.hide(true);
    const block = mounted.get(current(root));
    if (block?.hasCode) { block.assistant(); return; }
    const candidates = editors(root);
    const nearest = selected?.closest('.sourceCodeBlock, .programmingEditor')?.querySelector('.codeAsk');
    if (candidates.length) (candidates.includes(nearest) ? nearest : candidates[0]).click();
    else if (history) openCodeHistory(assistant);
  };
  outline.onclick = () => {
    const root = content();
    if (!root) return;
    const block = mounted.get(current(root));
    if (block) { block.outline(); return; }
    const panel = document.createElement('aside');
    panel.className = 'studyCodeDirectory';
    panel.setAttribute('popover', 'auto');
    const filter = document.createElement('input');
    filter.type = 'search';
    filter.placeholder = text('在目录中查找', 'Find in outline');
    filter.setAttribute('aria-label', filter.placeholder);
    panel.append(filter);
    editors(root).forEach((ask, index) => {
      const target = ask.closest('.sourceCodeBlock, .programmingEditor') || ask.parentElement;
      const code = target.querySelector('textarea')?.value || target.querySelector('pre, .cm-content')?.textContent || ask.title;
      const jump = document.createElement('button');
      jump.type = 'button';
      jump.textContent = (index + 1) + '　' + code.trim().split('\n')[0].slice(0, 65);
      jump.onclick = () => {
        panel.hidePopover();
        target.scrollIntoView({block:'center'});
        selected = target;
        (target.querySelector('textarea, [contenteditable=true]') || ask).focus({preventScroll:true});
      };
      panel.append(jump);
    });
    filter.oninput = () => {
      for (const row of panel.querySelectorAll('button'))
        show(row, row.textContent.toLowerCase().includes(filter.value.trim().toLowerCase()));
    };
    panel.anchor = root;
    panel.ontoggle = event => { if (event.newState === 'closed') panel.remove(); };
    document.body.append(panel);
    directory = panel;
    panel.showPopover();
    filter.focus();
  };
  function remember(event) {
    const target = event.target.closest?.('.sourceCodeBlock, .programmingEditor, [data-notebook-topic]');
    if (target && target !== selected) { selected = target; schedule(); }
  }
  document.addEventListener('focusin', remember);
  document.addEventListener('pointerdown', remember);
  new MutationObserver(schedule).observe(document.body, {childList:true, subtree:true,
    attributes:true, attributeFilter:['hidden', 'inert']});
  new MutationObserver(schedule).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
  schedule();
  return group;
}
