import {mountContentOutline} from './outline-disclosure.js?v=6e74a29d21e5554a';
import {ct, contextError} from './context-library-messages.js?v=6e74a29d21e5554a';
import {sourceAttributions} from './memory-chunk.js?v=6e74a29d21e5554a';
import {markablePage, readingPageToggle} from './content-report.js?v=6e74a29d21e5554a';
import {downloadText, readingMarkdown} from './study-export.js?v=6e74a29d21e5554a';
/* Shared reading component. Content is rendered as text, including dictionary output. */
const node = (tag, cls = '', text) => {
  const el = document.createElement(tag); el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
};
const button = (label, action, cls = 'secondaryButton') => {
  const el = node('button', cls, label); el.type = 'button'; el.addEventListener('click', action); return el;
};

export function readingQuote(text, start, end) {
  const chars = [...text];
  return {exact: chars.slice(start, end).join(''), prefix: chars.slice(Math.max(0, start - 50), start).join(''),
    suffix: chars.slice(end, end + 50).join(''), start, end};
}

export function readingContextExport(data) {
  return {schema: 1, kind: 'reading-context-export', records: data.records.map(record => ({
    topic_id: data.topic_id, material_id: data.material.id, content_version: record.content_version || data.content_version,
    paragraph_id: record.paragraph_id, quote: record.quote, context: record.context, note: record.note || '',
    definitions: record.definitions || [], point_ids: record.point_ids || [], memory_status: record.memory_status || null,
    dictionary: record.dictionary || null,
    stale: !!record.stale, selected_sense_id: record.dictionary?.selected_sense_id || null,
    contextual_sense_selected: record.dictionary?.contextual_sense_selected === true,
  }))};
}

function readingSpeechLanguage(text, paragraph) {
  const kana = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;
  if (kana.test(text)) return 'ja';
  if (/\p{Script=Han}/u.test(text)) return kana.test(paragraph) ? 'ja' : 'zh';
  if (/\p{Script=Latin}/u.test(text)) return 'en';
  return '';
}

export function createContextLibraryView(bridge) {
  const root = bridge.root;
  let materialEvents = null, closeWord;
  let epoch = 0, selectionEpoch = 0, data = null, selection = null, detail = null, topic = null;
  let panel = null, records = null, lookupTrigger = null, busy = false, destroyed = false;
  const call = (path, options) => bridge.request(path, options);
  const suffix = () => new URLSearchParams({topic_id: topic, material_id: data.material.id}).toString();
  const findRecord = () => data.records.find(r => !r.stale && r.paragraph_id === selection.paragraph_id &&
    r.quote.start === selection.quote.start && r.quote.end === selection.quote.end);
  const actionStatus = record => record?.memory_status === 'learned' ? ct('已关联现有记忆，原有复习时间保持不变。')
    : record?.memory_status === 'pending' ? ct('已加入初学队列；完成对应练习后进入复习。')
    : record?.memory_status === 'candidate' ? ct('已保存为待审核候选，保留原文语境；尚未进入复习。') : '';
  function stop() {
    closeWord?.();
    materialEvents?.abort();
    materialEvents = null;
    epoch++; selectionEpoch++; destroyed = true; data = null; selection = null; detail = null; panel = null; lookupTrigger = null;
  }
  function status(message, error = false) {
    const el = panel?.querySelector('[data-reading-status]');
    if (el) { el.textContent = message; el.dataset.state = error ? 'error' : 'success'; }
  }
  async function save(action) {
    if (!selection || busy) return;
    const ticket = selectionEpoch, page = epoch;
    const note = panel.querySelector('textarea')?.value || '';
    busy = true; panel.dataset.state = 'loading';
    panel.querySelectorAll('button').forEach(el => { el.disabled = true; });
    try {
      const record = await call(`context-library/marks?${suffix()}`, {method: 'POST', body: {...selection, action, note}});
      if (page !== epoch || ticket !== selectionEpoch) return;
      data.records = [...data.records.filter(r => r.id !== record.id), record];
      busy = false; renderDetail(); renderRecords();
      status(action === 'memory' ? actionStatus(record) : action === 'mark' ? ct('已标记疑惑。') : ct('已取消疑惑标记。'));
      bridge.progressChanged?.();
    } catch (error) {
      if (page === epoch && ticket === selectionEpoch) { busy = false; renderDetail(); status(contextError(error.message), true); }
    }
  }
  function resetLookup() {
    closeWord?.();
    selectionEpoch++;
    selection = detail = null;
    delete panel.dataset.state;
    panel.replaceChildren(node('p', 'inputHint', ct('选择词语后，释义和记录操作会显示在这里。')));
  }
  function renderDetail() {
    if (!panel || !selection) return;
    closeWord?.();
    panel.replaceChildren(); panel.dataset.state = detail ? 'default' : 'loading';
    const header = node('div', 'readingLookupHeader');
    const close = button(ct('收起释义'), () => {
      resetLookup();
      lookupTrigger?.focus({preventScroll: true});
    }, 'textButton readingLookupDismiss');
    header.append(node('h3', '', selection.quote.exact), close);
    panel.append(header);
    if (!detail) { panel.append(node('p', 'inputHint', ct('正在查找释义…'))); return; }
    if (detail.definitions.length) {
      const list = node('ol', 'readingDefinitions');
      for (const definition of detail.definitions) {
        const item = node('li'); item.append(node('p', '', definition.meaning));
        if (definition.note) item.append(node('p', 'inputHint', definition.note));
        if (definition.lemmas?.length) item.append(node('p', 'inputHint', definition.lemmas.join(' · ')));
        if (definition.examples?.length) item.append(node('p', '', definition.examples.join('\n')));
        if (definition.relations?.length) {
          const relations = node('ul', 'readingRelations');
          for (const relation of definition.relations.slice(0, 30)) {
            const description = typeof relation === 'string' ? relation :
              [relation.kind || relation.type, relation.text || relation.lemma || relation.lemmas?.join(' / ')].filter(Boolean).join('：');
            if (description) relations.append(node('li', '', description));
          }
          item.append(relations);
        }
        list.append(item);
      }
      panel.append(list);
    } else panel.append(node('p', 'inputHint', ct(detail.dictionary?.status === 'not_available'
      ? '本地词典暂不可用，仍可保留语境。'
      : '当前材料和本地词库没有这个词义。可以记录疑惑，保留原文等待补充。')));
    const dictionarySource = ['available', 'not_found'].includes(detail.dictionary?.status) ? detail.dictionary.source : null;
    if (dictionarySource?.attribution) {
      const credit = node('details', 'readingAttribution');
      credit.append(node('summary', '', [dictionarySource.name, dictionarySource.version].filter(Boolean).join(' ')),
        node('p', 'inputHint', dictionarySource.attribution));
      if (dictionarySource.license) credit.append(node('p', 'inputHint', dictionarySource.license));
      if (dictionarySource.changes) credit.append(node('p', 'inputHint', Array.isArray(dictionarySource.changes)
        ? dictionarySource.changes.join(' ') : String(dictionarySource.changes)));
      const sources = node('p', 'readingSourceLinks');
      for (const [key, label] of [['url', ct('词典来源')], ['license_url', ct('数据许可')], ['underlying_license_url', ct('基础数据许可')]]) {
        try {
          const url = new URL(dictionarySource[key]);
          if (!['https:', 'http:'].includes(url.protocol)) continue;
          const link = node('a', '', label); link.href = url.href; link.target = '_blank'; link.rel = 'noopener noreferrer';
          sources.append(link, document.createTextNode(' '));
        } catch { /* Unavailable source links do not create a navigable URL. */ }
      }
      credit.append(sources);
      panel.append(credit);
    }
    const record = findRecord();
    const label = node('label', 'readingNoteLabel', ct('我的疑惑或语境笔记'));
    const note = node('textarea', 'answerInput'); note.rows = 2; note.maxLength = 2000;
    note.value = record?.note || ''; label.append(note); panel.append(label);
    const actions = node('div', 'readingActions');
    actions.append(button(record?.marked ? ct('取消疑惑标记') : ct('标记疑惑'), () => save(record?.marked ? 'unmark' : 'mark')));
    const memoryLabel = record?.memory_status ? ct('保存语境笔记') : detail.point_ids.length ? ct('加入记忆') : ct('保存候选');
    actions.append(button(memoryLabel, () => save('memory')));
    const learningUrl = record?.memory?.learning_url;
    if (['pending', 'learned'].includes(record?.memory_status) && typeof learningUrl === 'string' && learningUrl.startsWith('#/')) {
      const link = node('a', 'secondaryButton', record.memory_status === 'learned' ? ct('查看学习内容') : ct('开始对应学习'));
      link.href = learningUrl; actions.append(link);
    }
    panel.append(actions);
    const message = node('p', 'readingStatus', actionStatus(record)); message.dataset.readingStatus = 'true';
    message.setAttribute('role', 'status'); message.setAttribute('aria-live', 'polite'); panel.append(message);
    if (!detail.point_ids.length) panel.append(node('p', 'inputHint', ct('候选需先关联或补充知识点与练习，再进入原有学习和复习流程。')));
    const {exact: text, prefix, suffix} = selection.quote;
    closeWord = bridge.vocabulary?.mountInline(panel, {text, prefix, suffix, language: data.material.language,
      title: data.material.title}, detail.definitions[0]?.meaning);
  }
  async function select(values) {
    lookupTrigger = document.activeElement;
    selection = values; detail = null; busy = false;
    const ticket = ++selectionEpoch, page = epoch;
    renderDetail();
    try {
      const result = await call(`context-library/lookup?${suffix()}`, {method: 'POST', body: values});
      if (ticket !== selectionEpoch || page !== epoch) return;
      detail = result; renderDetail();
    } catch (error) {
      if (ticket === selectionEpoch && page === epoch) {
        detail = {definitions: [], point_ids: []}; renderDetail(); status(contextError(error.message), true);
      }
    }
  }
  function renderRecords() {
    if (!records) return;
    records.replaceChildren(node('h3', '', ct('保留的语境')));
    if (!data.records.length) { records.append(node('p', 'inputHint', ct('还没有标记。点击带下划线的词，或选中一段文字查词。'))); return; }
    const exports = node('div', 'readingActions');
    const filename = 'reading-context-' + data.topic_id + '-' + data.material.id;
    exports.append(button(ct('导出本篇语境'), () => downloadText(filename + '.json', 'application/json',
      JSON.stringify(readingContextExport(data), null, 2))), button(ct('导出 Markdown 摘记'), () =>
      downloadText(filename + '.md', 'text/markdown;charset=utf-8', readingMarkdown(data))));
    records.append(exports);
    records.append(node('p', 'inputHint', ct('导出仅包含本人的当前材料记录。字典义项尚未自动选定。')));
    const list = node('ul', 'readingRecords');
    for (const record of data.records) {
      const item = node('li');
      if (record.stale) {
        item.append(node('strong', '', record.quote.exact), node('p', 'inputHint', ct('旧版语境：保留原文与笔记，不定位到当前正文。')));
        const original = node('details'); original.append(node('summary', '', ct('查看保留的原文')),
          node('p', 'readingOriginalContext', record.context)); item.append(original);
      } else item.append(button(record.quote.exact, () => select({content_version: data.content_version,
        paragraph_id: record.paragraph_id, quote: record.quote}), 'textButton'));
      item.append(node('span', 'inputHint', record.marked ? ct(' · 疑惑') : ''));
      if (record.memory_status && !record.stale) item.append(node('p', 'inputHint', actionStatus(record)));
      if (record.note) item.append(node('p', '', record.note));
      list.append(item);
    }
    records.append(list);
  }
  function renderMaterial() {
    root.replaceChildren();
    const view = node('section', 'contextLibrary readerView contextReader');
    view.dataset.learningPage = '';
    const header = node('header', 'readerHeader');
    header.append(button(ct('返回阅读材料'), () => bridge.returnToDirectory?.() || show(), 'textButton'),
      node('h1', 'lessonTitle', data.material.title),
      node('p', 'inputHint beginnerOnly', ct('点击带下划线的词查看释义；也可以选中文字后查词并保留疑惑。')));
    view.append(header);
    const columns = node('div', 'readingColumns'), article = node('article', 'readingArticle readerProse');
    const page = 'material:' + data.material.id, queue = readingPageToggle(data.topic_id, page, data.material.title);
    if (queue) {
      const actions = node('div', 'progressivePageActions');
      actions.append(queue); article.append(actions);
    }
    for (const paragraph of data.material.paragraphs) {
      const el = markablePage(node(paragraph.html ? 'div' : 'p'), data.topic_id, page, 'paragraph:' + paragraph.id);
      el.dataset.paragraph = paragraph.id;
      if (paragraph.html) el.innerHTML = paragraph.html;
      else el.textContent = paragraph.text;
      const annotations = data.material.annotations.filter(a => a.paragraph_id === paragraph.id);
      for (const annotation of annotations.sort((a, b) => b.start - a.start)) {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        const range = document.createRange();
        let offset = 0;
        while (walker.nextNode()) {
          const text = walker.currentNode;
          const chars = [...text.data];
          if (offset <= annotation.start && annotation.start < offset + chars.length) {
            range.setStart(text, chars.slice(0, annotation.start - offset).join('').length);
          }
          if (offset < annotation.end && annotation.end <= offset + chars.length) {
            range.setEnd(text, chars.slice(0, annotation.end - offset).join('').length);
            const word = button(range.toString(), () => select({content_version: data.content_version,
              paragraph_id: paragraph.id, quote: readingQuote(paragraph.text, annotation.start, annotation.end)}), 'readingWord');
            word.setAttribute('aria-label', ct('查词：{word}', {word: word.textContent}));
            range.deleteContents();
            range.insertNode(word);
            break;
          }
          offset += chars.length;
        }
      }
      if (paragraph.html) mountContentOutline(el);
      article.append(el);
    }
    materialEvents = new AbortController();
    const {signal} = materialEvents;
    let captured = null, spokenSelection = null, utterance = null;
    const engine = window.speechSynthesis;
    const supportsSpeech = !!(engine && window.SpeechSynthesisUtterance);
    const lookup = button(ct('查所选文字'), () => { if (captured) select(captured); }); lookup.disabled = true;
    lookup.addEventListener('pointerdown', event => event.preventDefault());
    const speechStatus = node('span', 'inputHint');
    speechStatus.setAttribute('role', 'status');
    const speak = button(ct('朗读所选文字'), () => {
      if (utterance) { cancelSpeech(); return; }
      if (!spokenSelection || !supportsSpeech) return;
      const {text, paragraph} = spokenSelection;
      const lang = readingSpeechLanguage(text, paragraph);
      const matches = engine.getVoices().filter(voice => voice.lang.toLowerCase().split(/[-_]/)[0] === lang);
      const voice = matches.find(voice => voice.localService) || matches[0];
      if (lang && engine.getVoices().length && !voice) { speechStatus.textContent = ct('设备缺少对应语言的语音。'); return; }
      const next = new SpeechSynthesisUtterance(text);
      if (voice) next.voice = voice;
      if (lang) next.lang = voice?.lang || lang;
      next.onend = () => finishSpeech(next);
      next.onerror = () => finishSpeech(next, ct('朗读失败，请检查设备语音后重试。'));
      utterance = next;
      speechStatus.textContent = '';
      updateSpeechButton();
      try { engine.speak(next); }
      catch { finishSpeech(next, ct('朗读失败，请检查设备语音后重试。')); }
    });
    function updateSpeechButton() {
      speak.textContent = ct(utterance ? '停止朗读' : '朗读所选文字');
      speak.disabled = !supportsSpeech || (!utterance && !spokenSelection);
    }
    function finishSpeech(target, message = '') {
      if (utterance !== target) return;
      utterance = null;
      speechStatus.textContent = message;
      updateSpeechButton();
    }
    function cancelSpeech() {
      if (!utterance) return;
      finishSpeech(utterance);
      engine.cancel();
    }
    speak.addEventListener('pointerdown', event => event.preventDefault());
    signal.addEventListener('abort', cancelSpeech, {once: true});
    window.addEventListener('pagehide', cancelSpeech, {signal});
    if (supportsSpeech) engine.getVoices();
    else speechStatus.textContent = ct('当前浏览器不支持朗读。');
    updateSpeechButton();
    function capture() {
      const current = document.getSelection(); captured = spokenSelection = null;
      if (current?.rangeCount && !current.isCollapsed) {
        const range = current.getRangeAt(0);
        const blockOf = n => (n.nodeType === Node.ELEMENT_NODE ? n : n.parentElement)?.closest('[data-paragraph]');
        const block = blockOf(range.startContainer);
        if (block && article.contains(block) && block === blockOf(range.endContainer)) {
          const exact = range.cloneContents().textContent;
          const before = document.createRange(); before.selectNodeContents(block); before.setEnd(range.startContainer, range.startOffset);
          const start = [...before.cloneContents().textContent].length, end = start + [...exact].length;
          const paragraph = data.material.paragraphs.find(p => p.id === block.dataset.paragraph);
          if (!paragraph.html && exact.trim()) spokenSelection = {text: exact, paragraph: paragraph.text};
          if (exact.trim() && [...exact].length <= 2000) captured = {content_version: data.content_version,
            paragraph_id: paragraph.id, quote: readingQuote(paragraph.text, start, end)};
        }
      }
      lookup.disabled = !captured;
      updateSpeechButton();
    }
    document.addEventListener('selectionchange', capture, {signal});
    article.addEventListener('pointerup', capture); article.addEventListener('keyup', capture);
    panel = node('aside', 'readingPanel'); panel.setAttribute('aria-label', ct('词义与语境'));
    resetLookup();
    const actions = node('div', 'readingActions');
    actions.append(lookup, speak, speechStatus);
    const main = node('div'); main.append(article, actions); columns.append(main, panel); view.append(columns);
    const sources = sourceAttributions(data.material.source ? [{text: data.material.source}] : []);
    if (sources) view.append(sources);
    records = node('section', 'readingSaved'); view.append(records); root.append(view); renderRecords();
    bridge.readingReady?.();
  }
  function directory(items, {open = item => show(item.topic_id, item.id), empty, title = ct('阅读材料'), target = root} = {}) {
    const view = node('section', 'contextLibrary');
    if (title) view.append(node('h1', 'lessonTitle', title));
    if (!items.length) {
      view.append(node('p', 'inputHint readingDirectoryEmpty', empty || ct('当前课程还没有阅读材料。可以先从学习页进入课程。')));
    }
    const list = node('ul', 'readingMaterialList');
    for (const item of items) {
      const row = node('li'); row.append(button(item.title, () => open(item), 'textButton'));
      row.append(node('p', 'inputHint', item.subject_title ? item.subject_title + ' · ' + item.topic_title : item.topic_title));
      list.append(row);
    }
    view.append(list); target.replaceChildren(view);
    return view;
  }
  async function show(topicId = null, materialId = null) {
    stop(); destroyed = false; topic = topicId; const ticket = epoch;
    root.replaceChildren(node('p', 'inputHint', ct('正在读取阅读材料…')));
    try {
      if (topicId && materialId) {
        const material = await call('context-library/material?' + new URLSearchParams({topic_id: topicId, material_id: materialId}));
        if (ticket !== epoch || destroyed) return;
        data = material;
        renderMaterial();
      } else {
        const result = await call('context-library' + (topicId ? '?topic_id=' + encodeURIComponent(topicId) : ''));
        if (ticket !== epoch || destroyed) return;
        directory(result.items);
      }
    } catch (error) {
      if (ticket === epoch && !destroyed) {
        const failure = node('section', 'contextLibrary'); failure.append(node('p', 'readingStatus', contextError(error.message)),
          button(ct('重新读取'), () => show(topicId, materialId))); root.replaceChildren(failure);
      }
    }
  }
  return {show, directory, stop};
}
