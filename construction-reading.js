import {mountContentOutline} from './outline-disclosure.js?v=ba0e9ecb43dbce3f';
import {getLanguage} from './i18n.js?v=ba0e9ecb43dbce3f';
import {refreshSubmission, bindSubmissionShortcut, answerReady, questionInput, choiceTypeField} from './question-input.js?v=ba0e9ecb43dbce3f';
import {prepareMathContent} from './math-presentation.js?v=ba0e9ecb43dbce3f';
import {prepareAnswerContent} from './self-assessment.js?v=ba0e9ecb43dbce3f';

const tr = (zh, en) => getLanguage() === 'en' ? en : zh;
const node = (tag, cls = '', text) => {
  const element = document.createElement(tag);
  element.className = cls;
  if (text !== undefined) element.textContent = text;
  return element;
};
const button = (label, run, style = 'secondaryButton') => {
  const element = node('button', style, label);
  element.type = 'button';
  element.addEventListener('click', run);
  return element;
};
const link = (label, href, cls = 'textButton') => {
  const element = node('a', cls, label);
  element.href = href;
  return element;
};

function renderSegments(container, paragraph, instances, choose) {
  const boundaries = [...new Set(instances.flatMap(item => item.slots.flatMap(slot => [slot.start, slot.end])))];
  boundaries.sort((a, b) => a - b);
  const pieces = [];
  let start = 0;
  for (const segment of paragraph.segments) {
    const letters = Array.from(segment.text);
    const end = start + letters.length;
    const segments = boundaries.filter(value => start < value && value < end);
    const offset = start;
    const parent = segment.kind === 'word'
      ? button('', () => choose(segment, paragraph.id, offset), 'constructionWord')
      : document.createDocumentFragment();
    let left = start;
    for (const right of [...segments, end]) {
      const span = node('span', '', letters.slice(left - start, right - start).join(''));
      parent.append(span);
      pieces.push({span, start: left, end: right, paragraph: paragraph.id});
      left = right;
    }
    container.append(parent);
    start = end;
  }
  return pieces;
}

function setRoles(pieces, instance) {
  for (const piece of pieces) {
    const index = instance?.paragraph_id === piece.paragraph
      ? instance.slots.findIndex(slot => piece.start < slot.end && slot.start < piece.end) : -1;
    if (index < 0) delete piece.span.dataset.role;
    else piece.span.dataset.role = String(index % 4);
  }
}

function elapsedTime(element, signal, initial) {
  let milliseconds = initial || 0;
  let since = null;
  let visible = false;
  const update = () => {
    const time = performance.now();
    if (since !== null) milliseconds += time - since;
    since = visible && !document.hidden && element.isConnected ? time : null;
  };
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  });
  observer.observe(element);
  const events = new AbortController();
  document.addEventListener('visibilitychange', update, {signal: events.signal});
  const stop = () => { visible = false; update(); observer.disconnect(); events.abort(); };
  signal.addEventListener('abort', stop, {once: true});
  return {stop, read: () => { update(); return Math.min(86400000, Math.round(milliseconds)); }};
}

function rangeField(text) {
  let start = null, end = null;
  const textBox = node('p', 'constructionRange');
  textBox.lang = 'ja';
  const update = () => {
    for (const [index, control] of [...textBox.children].entries()) {
      const active = start !== null && index >= Math.min(start, end ?? start) && index <= Math.max(start, end ?? start);
      control.setAttribute('aria-pressed', String(active));
    }
  };
  for (const [index, letter] of Array.from(text).entries()) {
    const control = button(letter, () => {
      if (start === null || end !== null) { start = index; end = null; }
      else end = index;
      update();
    }, 'constructionRangeUnit');
    control.setAttribute('aria-pressed', 'false');
    textBox.append(control);
  }
  return {element: textBox, value: () => start === null ? null : {
    start: Math.min(start, end ?? start), end: Math.max(start, end ?? start) + 1,
  }};
}

export function mountConstructionReading({root, id, paragraph, readingPath, readerHref, request, vocabulary,
  isCurrent, learner, canPractice, onReady, progressChanged}) {
  const controller = new AbortController(), {signal} = controller;
  const active = () => !signal.aborted && isCurrent();
  const send = (route, body) => request(route, body === undefined
    ? {signal, fresh: true} : {method: 'POST', body, signal});
  const articleHref = (article, section) => readerHref(readingPath + '?' + new URLSearchParams(
    section ? {construction: article, paragraph: section} : {construction: article}));
  const preference = `graspmemoedu:construction-practice:${learner || ''}:${readingPath}`;
  const enabled = () => {
    try { return canPractice && sessionStorage.getItem(preference) === '1'; }
    catch { return false; }
  };

  async function load() {
    if (!id) {
      const {items} = await send('construction-reading');
      if (!active() || !items.length) return;
      const shelf = node('section', 'contextLibrary constructionShelf');
      const list = node('ul', 'readingMaterialList');
      for (const item of items) {
        const row = node('li');
        row.append(link(item.title, articleHref(item.id)));
        list.append(row);
      }
      shelf.append(node('h2', '', tr('构式阅读', 'Construction reading')), list);
      root.append(shelf);
      return;
    }
    const data = await send('construction-reading/article?' + new URLSearchParams({article_id: id}));
    if (!active()) return;
    build(data);
  }

  function build(data) {
    const scope = {article_id: data.id, version: data.version};
    const view = node('section', 'contextLibrary readerView constructionReader');
    const header = node('header', 'readerHeader');
    const columns = node('div', 'readingColumns');
    const article = node('article', 'readingArticle readerProse');
    article.lang = data.language || 'ja';
    const panel = node('aside', 'readingPanel constructionPanel');
    const saved = node('section', 'readingSaved');
    const message = node('p', 'readingStatus');
    message.setAttribute('role', 'status');
    const preferenceLabel = node('label', 'constructionPreference');
    const practice = node('input');
    practice.type = 'checkbox';
    practice.checked = enabled();
    preferenceLabel.append(practice, tr('练习阅读', 'Practice while reading'));
    header.append(link(tr('返回阅读目录', 'Back to reading list'), readingPath), node('h1', 'lessonTitle', data.title));
    if (canPractice) header.append(preferenceLabel);
    columns.append(article, panel);
    view.append(header, message, columns, saved);
    root.replaceChildren(view);
    const marks = new Map((data.marks || []).map(record => [record.id, record]));
    const instances = new Map(data.constructions.map(instance => [instance.id, instance]));
    const pieces = [], passages = new Map(), offers = new Map(), confirmed = new Set(), pending = new Set();
    let timer, currentDetail, currentAttempt, closeWord;
    signal.addEventListener('abort', () => closeWord?.(), {once: true});

    const matches = (record, part, start, end, kind) => !record.stale &&
      record.paragraph_id === part && record.quote?.start === start && record.quote?.end === end &&
      (record.kind || 'word') === kind;

    function renderMarks() {
      saved.replaceChildren();
      if (!marks.size) return;
      const list = node('ul', 'readingRecords');
      for (const item of marks.values()) {
        const row = node('li');
        const text = item.note ? `${item.note} · ${item.quote.exact}` : item.quote.exact;
        row.append(item.stale ? node('span', '', text + tr(' · 旧版本', ' · Earlier version'))
          : link(text, articleHref(id, item.paragraph_id)));
        if (item.kind === 'style' && !item.stale) row.append(markControl(item.paragraph_id, item.quote.start,
          item.quote.end, 'style', item.note, () => {}));
        list.append(row);
      }
      saved.append(node('h2', '', tr('已收藏', 'Saved from this reading')), list);
    }

    function markControl(part, start, end, kind, note, refresh) {
      const found = [...marks.values()].find(entry => matches(entry, part, start, end, kind));
      const action = button(found ? tr('取消收藏', 'Remove from saved') : tr('收藏', 'Save'), async () => {
        action.disabled = true;
        try {
          const record = await send('construction-reading/mark', {
            ...scope, paragraph_id: part, start, end, kind, note, marked: !found,
          });
          if (!active()) return;
          if (found) marks.delete(found.id);
          else marks.set(record.id, record);
          renderMarks();
          refresh();
        } catch (error) {
          if (active()) message.textContent = error.message;
        } finally { action.disabled = false; }
      });
      return action;
    }

    function clearPanel() {
      closeWord?.();
      setRoles(pieces, null);
      currentDetail = null;
      panel.replaceChildren(node('p', 'inputHint', tr('点词查义，也可选择构式查看成分关系。', 'Select a word or a construction.')));
    }

    function showWord(segment, part, start) {
      closeWord?.();
      currentDetail = segment;
      const remember = () => { if (currentDetail === segment) showWord(segment, part, start); };
      setRoles(pieces, null);
      const title = node('h3', '', segment.lemma || segment.text);
      title.lang = article.lang;
      panel.replaceChildren(title,
        button(tr('收起释义', 'Close definition'), clearPanel, 'textButton'),
        node('p', '', segment.reading || ''),
        node('p', '', segment.gloss || tr('暂无释义', 'No definition available')),
        markControl(part, start, start + Array.from(segment.text).length, 'word', segment.lemma || segment.text, remember));
      const paragraph = data.paragraphs.find(item => item.id === part);
      const chars = [...paragraph.segments.map(item => item.text).join('')];
      closeWord = vocabulary?.mountInline(panel, {title: data.title, language: article.lang, text: segment.text,
        prefix: chars.slice(0, start).join(''), suffix: chars.slice(start + [...segment.text].length).join('')}, segment.gloss);
    }

    function renderDrill(drill, container) {
      container.replaceChildren(node('p', '', drill.prompt));
      const status = node('p', 'readingStatus');
      status.setAttribute('role', 'status');
      let input;
      if (drill.kind === 'range') input = rangeField(drill.text);
      else {
        const widget = questionInput({type: 'sorting', items: drill.items}, {id: 'construction-order-' + drill.id});
        input = {element: widget.element, value: () => answerReady(widget.input) ? JSON.parse(widget.input.value) : null};
        if (drill.text) container.append(node('p', '', drill.text));
      }
      const submit = button(tr('检查答案', 'Check answer'), async () => {
        const value = input.value();
        if (value === null) { status.textContent = tr('请先作答。', 'Enter your answer first.'); return; }
        submit.disabled = true;
        try {
          const result = await send('construction-reading/check', {...scope, drill_id: drill.id, answer: value});
          if (!active()) return;
          status.dataset.state = result.correct ? 'success' : 'error';
          status.textContent = result.feedback;
        } catch (error) {
          if (active()) status.textContent = error.message;
        } finally { submit.disabled = false; }
      });
      bindSubmissionShortcut(submit, null, {root: container, ready: () => input.value() !== null});
      container.append(input.element, submit, status);
    }

    function showConstruction(item) {
      closeWord?.();
      currentDetail = item;
      setRoles(pieces, item);
      const refresh = () => { if (currentDetail === item) showConstruction(item); };
      const roles = node('ul', 'constructionRoles');
      const letters = Array.from(item.sentence);
      for (const [index, slot] of item.slots.entries()) {
        const role = node('li', '', slot.role + ' · ' + letters.slice(slot.start - item.start, slot.end - item.start).join(''));
        role.dataset.role = String(index % 4);
        roles.append(role);
      }
      panel.replaceChildren(node('h3', '', item.label),
        button(tr('收起构式', 'Close construction'), clearPanel, 'textButton'),
        node('p', '', item.note), roles,
        markControl(item.paragraph_id, item.start, item.end, 'construction', item.label, refresh));
      if (item.swap) {
        const details = node('details');
        details.append(node('summary', '', tr('换词演示', 'See the substitution')));
        if (typeof item.swap === 'string') details.append(node('p', '', item.swap));
        else for (const value of Object.values(item.swap)) {
          if (typeof value === 'string') details.append(node('p', '', value));
        }
        panel.append(details);
      }
      const styleForm = node('form', 'constructionStyle');
      const style = node('input');
      const label = node('label', '', tr('写作风格标签', 'Writing style tag'));
      style.maxLength = 160;
      label.append(style);
      const saveStyle = node('button', 'secondaryButton', tr('保存标签', 'Save tag'));
      styleForm.append(label, saveStyle);
      styleForm.addEventListener('submit', async event => {
        event.preventDefault();
        if (!style.value.trim()) { style.focus(); return; }
        saveStyle.disabled = true;
        try {
          const record = await send('construction-reading/mark', {...scope, paragraph_id: item.paragraph_id,
            start: item.start, end: item.end, kind: 'style', note: style.value.trim(), marked: true});
          if (!active()) return;
          marks.set(record.id, record);
          renderMarks();
          style.value = '';
        } catch (error) {
          if (active()) message.textContent = error.message;
        } finally { saveStyle.disabled = false; }
      });
      panel.append(styleForm);
      const examples = data.examples?.[item.family] || [];
      if (examples.length) {
        const list = node('ul', 'readingDefinitions');
        for (const example of examples) {
          const row = node('li');
          row.append(node('p', '', example.sentence), link(example.article_title, articleHref(example.article_id, example.paragraph_id)));
          list.append(row);
        }
        panel.append(node('h4', '', tr('已读同构例句', 'Examples from your reading')), list);
      }
      for (const drill of item.drills || []) {
        const details = node('details'), body = node('div');
        details.append(node('summary', '', drill.kind === 'range'
          ? tr('选择修饰范围', 'Select the modifier') : tr('意群排序', 'Order the phrases')), body);
        details.addEventListener('toggle', () => {
          if (details.open && !body.childNodes.length) renderDrill(drill, body);
        });
        panel.append(details);
      }
    }

    function requestConstruction(item) {
      if (currentAttempt) void currentAttempt.assist(item);
      else showConstruction(item);
    }

    function renderAttempt(box, offer, paper) {
      timer?.stop();
      currentAttempt = null;
      const item = paper.items?.[0];
      if (!item) return;
      const resultMessage = node('p', 'readingStatus');
      resultMessage.setAttribute('role', 'status');
      const title = node('h3', '', item.title);
      const stem = node('div');
      stem.innerHTML = item.html || '';
      mountContentOutline(stem);
      prepareMathContent(stem);
      box.replaceChildren(title, stem, resultMessage);
      if (item.result) {
        resultMessage.textContent = item.result.correct ? tr('答对了。', 'Correct.') : tr('再看看成分关系。', 'Review how the parts fit.');
        if (item.explanation_html) {
          const explanation = node('div', 'readerProse');
          explanation.innerHTML = item.explanation_html;
          prepareAnswerContent(explanation, {explanation: true});
          box.append(explanation);
        }
        if (offer.mode === 'B') box.append(node('p', 'inputHint',
          tr(`用时 ${(item.elapsed_ms / 1000).toFixed(1)} 秒 · 目标 3 秒`, `${(item.elapsed_ms / 1000).toFixed(1)} seconds · target 3 seconds`)));
        progressChanged();
        return;
      }
      if (paper.phase !== 'answer' || !item.interaction) {
        resultMessage.textContent = tr('本次练习已结束。', 'This practice has ended.');
        return;
      }
      clearPanel();
      const input = questionInput(item.interaction, {id: 'construction-response-' + offer.id, value: item.answer || ''});
      const choiceType = choiceTypeField(item.interaction);
      const actions = node('div', 'readingActions');
      if (choiceType) box.append(choiceType);
      box.append(input.element, actions);
      timer = elapsedTime(box, signal, item.elapsed_ms);
      const timing = timer;
      const requestId = crypto.randomUUID();
      const sendAnswer = async unknown => {
        submit.disabled = help.disabled = skip.disabled = true;
        try {
          const draft = await send('review-papers/draft', {paper_id: paper.id, expected_revision: paper.revision,
            answers: [{index: 0, answer: unknown ? '' : input.input.value, unknown, elapsed_ms: timing.read()}]});
          const state = await send('review-papers/submit', {
            paper_id: paper.id, expected_revision: draft.revision, request_id: requestId,
          });
          if (active()) renderAttempt(box, offer, state);
        } catch (error) {
          if (!active()) return;
          if (error.status === 409) {
            try {
              const state = await send('review-papers/state?' + new URLSearchParams({paper_id: paper.id}));
              if (active()) renderAttempt(box, offer, state);
              return;
            } catch (stateError) { if (active()) resultMessage.textContent = stateError.message; }
          } else resultMessage.textContent = error.message;
        } finally { submit.disabled = help.disabled = skip.disabled = false; }
      };
      const submit = node('button', 'primaryButton');
      const refresh = () => {
        refreshSubmission(submit, input.input, () => sendAnswer(true));
        if (submit.type === 'submit') submit.onclick = () => sendAnswer(false);
      };
      input.input.addEventListener('input', refresh);
      refresh();
      const dismiss = async (reason, annotation = instances.get(offer.instance_id)) => {
        if (submit.disabled) return;
        submit.disabled = help.disabled = skip.disabled = true;
        try {
          await send('construction-reading/dismiss', {...scope, offer_id: offer.id, reason});
          if (!active()) return;
          timing.stop();
          currentAttempt = null;
          box.replaceChildren(node('p', 'inputHint', reason === 'assisted'
            ? tr('本次已转为辅练。', 'This is now assisted practice.') : tr('已跳过。', 'Skipped.')));
          if (reason === 'assisted') showConstruction(annotation);
        } catch (error) {
          if (active()) resultMessage.textContent = error.message;
        } finally { submit.disabled = help.disabled = skip.disabled = false; }
      };
      const help = button(tr('看结构讲解', 'Show construction explanation'), () => void dismiss('assisted'));
      const skip = button(tr('跳过', 'Skip'), () => void dismiss('skipped'), 'textButton');
      currentAttempt = {assist: annotation => dismiss('assisted', annotation)};
      actions.append(submit, help, skip);
      if (offer.mode === 'B') actions.append(node('span', 'inputHint', tr('速度目标 3 秒', 'Speed target: 3 seconds')));
    }

    function showOffers(values, parent) {
      for (const offer of values) {
        if (offers.has(offer.id) || offer.dismissal) continue;
        const instance = instances.get(offer.instance_id);
        if (!instance) continue;
        const box = node('section', 'constructionOffer');
        box.hidden = !practice.checked;
        offers.set(offer.id, box);
        parent.append(box);
        if (offer.mode === 'annotation') {
          box.append(button(tr('查看构式标注', 'View construction'), () => requestConstruction(instance), 'textButton'));
          continue;
        }
        const status = node('p', 'readingStatus');
        status.setAttribute('role', 'status');
        const launch = button(offer.phase ? tr('继续练习', 'Continue practice') : tr('练一下', 'Try a practice'), async () => {
          if (currentAttempt) {
            status.textContent = tr('请先完成或退出当前练习。', 'Finish or leave the current practice first.');
            return;
          }
          launch.disabled = skip.disabled = true;
          try {
            const paper = await send('construction-reading/open', {...scope, offer_id: offer.id});
            if (active()) renderAttempt(box, offer, paper);
          } catch (error) {
            if (active()) status.textContent = error.message;
          } finally { launch.disabled = skip.disabled = false; }
        });
        const skip = button(tr('跳过', 'Skip'), async () => {
          launch.disabled = skip.disabled = true;
          try {
            await send('construction-reading/dismiss', {...scope, offer_id: offer.id, reason: 'skipped'});
            if (active()) box.replaceChildren(node('p', 'inputHint', tr('已跳过。', 'Skipped.')));
          } catch (error) {
            if (active()) status.textContent = error.message;
          } finally { launch.disabled = skip.disabled = false; }
        }, 'textButton');
        box.append(launch, skip, status);
      }
    }

    async function encounter(part, area) {
      if (!active()) return;
      const mode = practice.checked && canPractice;
      const key = part + ':' + mode;
      if (confirmed.has(key) || pending.has(key)) return;
      pending.add(key);
      try {
        const result = await send('construction-reading/encounter', {...scope, paragraph_id: part, practice: mode});
        if (!active()) return;
        confirmed.add(key);
        if (mode) showOffers(result.offers || [], area);
        message.textContent = '';
      } catch (error) {
        if (active()) message.textContent = error.message;
      } finally { pending.delete(key); }
    }

    const visible = new Set();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          visible.add(entry.target);
          void encounter(entry.target.dataset.paragraph, passages.get(entry.target.dataset.paragraph));
        } else visible.delete(entry.target);
      }
    }, {threshold: 0.25});
    signal.addEventListener('abort', () => observer.disconnect(), {once: true});
    practice.addEventListener('change', () => {
      try { sessionStorage.setItem(preference, practice.checked ? '1' : '0'); } catch { /* Session storage is optional. */ }
      for (const box of offers.values()) box.hidden = !practice.checked;
      for (const entry of visible) void encounter(entry.dataset.paragraph, passages.get(entry.dataset.paragraph));
    }, {signal});
    for (const part of data.paragraphs) {
      const section = node('section', 'constructionPassage');
      section.dataset.paragraph = part.id;
      const paragraphText = node('p');
      const tools = node('div', 'readingActions');
      const area = node('div');
      passages.set(part.id, area);
      const labels = data.constructions.filter(item => item.paragraph_id === part.id);
      pieces.push(...renderSegments(paragraphText, part, labels, showWord));
      for (const item of labels) tools.append(button(item.label, () => requestConstruction(item), 'textButton'));
      section.append(paragraphText, tools, area);
      article.append(section);
      observer.observe(section);
    }
    clearPanel();
    renderMarks();
    onReady(data.title);
    if (paragraph) [...article.children].find(part => part.dataset.paragraph === paragraph)?.scrollIntoView({block: 'start'});
  }

  const ready = load().catch(error => {
    if (!active() || !id) return;
    root.replaceChildren(node('p', 'readingStatus', error.message),
      button(tr('重试', 'Retry'), () => void load().catch(next => {
        if (active()) root.querySelector('.readingStatus').textContent = next.message;
      })), link(tr('返回阅读目录', 'Back to reading list'), readingPath));
  });
  return {stop: () => controller.abort(), ready};
}
