import {clipText as tx} from './clipper.js?v=047b406b483c958d';
import {answerCallouts} from './self-assessment.js?v=047b406b483c958d';
import {t} from './i18n.js?v=047b406b483c958d';
import {bindSubmissionShortcut} from './question-input.js?v=047b406b483c958d';

import {createVocabulary, levelLabel, wordPanel} from './vocabulary.js?v=047b406b483c958d';
import {isTerm, wordSegments} from './vocabulary-text.js?v=047b406b483c958d';
import {selectionActions} from './selection-actions.js?v=047b406b483c958d';

let phraseActions;
const privateReadingPath = '#/free-study/reading';
function bookLink(readingPath, id, page, section) {
  const params = new URLSearchParams({lute_book: id, page});
  if (section !== undefined) params.set('section', section);
  return readingPath + '?' + params;
}
const termKey = term => (term.library_id || '') + ':' + term.term_id;
const reviewRatings = [
  [1, '做错', 'Again'], [2, '困难', 'Hard'], [3, '正常', 'Good'], [4, '轻松', 'Easy'],
];
const courseWordPath = 'clipper/lute-course-word';
const courseClozePath = 'clipper/lute-course-cloze';

function bookContents(entries, pageCount) {
  if (!Array.isArray(entries)) return [];
  let previous = {page: 0, offset: -1, depth: 0};
  for (const entry of entries) {
    if (!entry || typeof entry.title !== 'string' || !entry.title.trim()
        || !Number.isSafeInteger(entry.page) || entry.page < 1 || entry.page > pageCount
        || !Number.isSafeInteger(entry.offset) || entry.offset < 0
        || !Number.isInteger(entry.depth) || entry.depth < 1 || entry.depth > 3
        || entry.depth > previous.depth + 1 || entry.page < previous.page
        || (entry.page === previous.page && entry.offset <= previous.offset)) return [];
    previous = entry;
  }
  return entries;
}

function contentsList(entries, section, pageHref, node, link) {
  const root = node('ul');
  const levels = [{list: root}];
  for (const entry of entries) {
    levels.length = Math.min(levels.length, entry.depth);
    if (levels.length < entry.depth) {
      const nested = node('ul');
      levels.at(-1).item.append(nested);
      levels.push({list: nested});
    }
    const level = levels.at(-1);
    const action = link(entry.title, pageHref(entry.page, entry.offset));
    action.dataset.readerPage = '';
    if (entry === section) action.setAttribute('aria-current', 'location');
    level.item = node('li');
    level.item.append(action);
    level.list.append(level.item);
  }
  return root;
}

function createVocabularyReview({request, node, link, control, loading, signal, scope, pageHref, hasCloze, onRated}) {
  const dialog = node('dialog', 'clipperCaptureDialog luteBookReview');
  const heading = node('h2', '', tx('复习词汇', 'Review vocabulary'));
  heading.id = 'luteBookReviewTitle';
  dialog.setAttribute('aria-labelledby', heading.id);
  const close = control(tx('关闭', 'Close'), 'textButton', closeReview);
  const modes = node('div', 'luteBookReviewModes');
  modes.setAttribute('role', 'group');
  modes.setAttribute('aria-label', tx('复习方式', 'Review format'));
  const flip = control(tx('翻面卡', 'Flip cards'), 'textButton', () => switchMode('flip'));
  const cloze = control(tx('原文填空', 'Fill in the sentence'), 'textButton', () => switchMode('cloze'));
  modes.append(flip, cloze);
  const content = node('div');
  const status = node('p', 'luteBookMessage inputHint');
  status.setAttribute('role', 'status');
  dialog.append(heading, modes, content, status, close);
  let session, pending, closingReservation;

  const opener = control(tx('复习词汇', 'Review vocabulary'), 'secondaryButton', () => {
    if (dialog.open || signal.aborted) return;
    void stopSession();
    dialog.showModal();
    if (hasCloze()) {
      // The flip front may be the next cloze answer. Wait for the format choice.
      content.replaceChildren();
      status.textContent = '';
      modes.hidden = false;
      flip.focus();
    } else {
      void switchMode('flip');
    }
  });
  const endpoint = 'clipper/lute-course-review';
  const live = current => session === current && !current.controller.signal.aborted && dialog.open;

  function release(current) {
    if (!current.attempt) return;
    const {attempt, scope} = current;
    return request(courseClozePath, {method: 'POST', keepalive: true, body: {...scope, action: 'cancel', attempt}})
      .catch(() => {}); // The reservation also expires on the server.
  }

  function stopSession() {
    const previous = session;
    session = null;
    clearTimeout(previous?.waitingTimer);
    previous?.controller.abort();
    if (previous && !previous.submitting) {
      closingReservation = previous.opening
        ? previous.opening.catch(() => {}).then(() => release(previous)) : release(previous);
    }
    return closingReservation;
  }

  function closeReview() {
    void stopSession();
    dialog.close();
  }

  async function switchMode(mode) {
    if (mode === session?.mode || session?.submitting) return;
    const released = stopSession();
    const current = {controller: new AbortController(), mode, scope: scope()};
    session = current;
    modes.hidden = true;
    content.replaceChildren(loading());
    status.textContent = '';
    await released;
    if (!live(current)) return;
    if (mode === 'cloze') void loadCloze(current);
    else void loadCard(current);
  }

  function renderCard(current, card) {
    const word = node('p', 'luteBookReviewWord', card.front);
    word.lang = 'en';
    const reveal = control(tx('显示释义', 'Show meaning'), 'primaryButton', () => {
      const answer = node('p', 'luteBookReviewMeaning', card.back);
      answer.lang = /\p{Script=Han}/u.test(card.back) ? 'zh-Hans' : 'en';
      const actions = node('div', 'luteBookReviewRatings');
      actions.setAttribute('role', 'group');
      actions.setAttribute('aria-label', tx('复习评分', 'Review rating'));
      for (const [rating, zh, en] of reviewRatings) {
        actions.append(control(tx(zh, en), 'secondaryButton', () => {
          const payload = {...current.scope, card_id: card.id, revision: card.revision, rating};
          pending = {...payload, attempt: crypto.randomUUID()};
          void submitRating(current);
        }));
      }
      content.replaceChildren(word, answer, answerCallouts(card), actions);
      actions.firstElementChild.focus();
    });
    content.replaceChildren(word, reveal);
    reveal.focus();
  }

  async function loadCard(current) {
    const sessionSignal = current.controller.signal;
    content.replaceChildren(loading());
    status.textContent = '';
    try {
      const params = new URLSearchParams(current.scope);
      const response = await request(endpoint + '?' + params, {signal: sessionSignal, fresh: true});
      const {card} = response;
      if (!live(current)) return;
      if (pending && card?.id === pending.card_id && card.revision === pending.revision) {
        const retry = control(tx('重试评分', 'Retry rating'), 'primaryButton', () => void submitRating(current));
        content.replaceChildren(retry);
        retry.focus();
      } else {
        pending = null;
        if (card) renderCard(current, card);
        else if (!showWaiting(current, response, loadCard)) {
          content.replaceChildren(node('p', '', tx('现在没有到期词汇。', 'No words are due now.')));
        }
      }
    } catch (error) {
      if (!live(current)) return;
      status.textContent = error.message;
      content.replaceChildren(control(tx('重试载入', 'Retry loading'), 'secondaryButton', () => void loadCard(current)));
    }
  }

  function showWaiting(current, response, load, extra = []) {
    if (!response.waiting_review_count) return false;
    const next = new Date(response.next_waiting_at);
    content.replaceChildren(node('p', '', t('review.waitingCount', {count: response.waiting_review_count})),
      node('p', 'inputHint', t('review.nextDue', {time: next.toLocaleString()})), ...extra);
    current.waitingTimer = setTimeout(() => { if (live(current)) void load(current); },
      Math.max(1000, response.retry_after * 1000));
    return true;
  }

  async function submitRating(current) {
    const sessionSignal = current.controller.signal;
    const payload = pending;
    content.replaceChildren(loading());
    status.textContent = '';
    try {
      await request(endpoint, {method: 'POST', signal: sessionSignal, body: payload});
    } catch (error) {
      if (!live(current)) return;
      if (![404, 409].includes(error.status)) {
        status.textContent = error.message;
        const retry = control(tx('重试评分', 'Retry rating'), 'primaryButton', () => void submitRating(current));
        content.replaceChildren(retry);
        retry.focus();
        return;
      }
    }
    if (!live(current)) return;
    pending = null;
    await onRated();
    if (live(current)) await loadCard(current);
  }

  function prepareCloze(current) {
    if (current.opening) return current.opening;
    current.attempt ??= crypto.randomUUID();
    // Track the in-flight reservation so closing the dialog can release it.
    const opening = request(courseClozePath, {
      method: 'POST', body: {...current.scope, action: 'open', attempt: current.attempt},
    }).then(response => {
      current.attempt = response.card?.attempt;
      return response;
    });
    current.opening = opening;
    void opening.catch(() => {
      if (current.opening === opening) current.opening = null;
    });
    return opening;
  }

  async function loadCloze(current) {
    content.replaceChildren(loading());
    status.textContent = '';
    try {
      const response = await prepareCloze(current);
      if (!live(current)) return;
      current.opening = null;
      if (response.card) renderCloze(current, response.card);
      else if (!showWaiting(current, response, loadCloze, [flipButton()])) {
        content.replaceChildren(node('p', '', tx(
          '现在没有可用于原文填空的到期词汇。', 'No words are due for sentence practice.')), flipButton());
      }
    } catch (error) {
      if (live(current)) retryCloze(error, () => loadCloze(current));
    }
  }

  function flipButton() {
    return control(tx('使用翻面卡', 'Use flip cards'), 'secondaryButton', () => void switchMode('flip'));
  }

  function retryCloze(error, retry, expired = false) {
    status.textContent = error.message;
    const label = expired ? tx('重新出题', 'Load another question') : tx('重试', 'Retry');
    const tryAgain = control(label, 'secondaryButton', () => void retry());
    content.replaceChildren(tryAgain, flipButton());
    tryAgain.focus();
  }

  function renderCloze(current, card) {
    const form = node('form', 'luteBookClozeForm');
    const sentence = node('p', 'luteBookClozeSentence'), input = node('input', 'luteBookClozeAnswer');
    const definition = node('p', 'luteBookReviewMeaning', card.definition);
    const hint = node('p', 'inputHint luteBookClozeHint');
    hint.id = 'luteBookClozeHint';
    hint.append(node('span', 'luteBookClozePattern', card.pattern),
      document.createTextNode(tx(' · 长度 ', ' · Length ') + card.word_length));
    sentence.lang = definition.lang = 'en';
    input.lang = 'en';
    input.type = 'text';
    input.required = true;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.maxLength = 300;
    input.setAttribute('autocapitalize', 'off');
    input.setAttribute('aria-label', tx('输入完整词形', 'Enter the full word or phrase'));
    input.setAttribute('aria-describedby', hint.id);
    sentence.append(card.before, input, card.after);
    const submit = node('button', 'primaryButton', tx('提交', 'Submit'));
    submit.type = 'submit';
    bindSubmissionShortcut(submit, input, {ready: () => Boolean(input.value.trim())});
    const formatHint = node('p', 'inputHint', tx(
      '线索在本书词形、离线词表和已收录词汇中对应一个答案。',
      'The clues identify one answer in the book forms, offline lexicon, and your saved vocabulary.'));
    const actions = node('div', 'luteBookReviewRatings');
    actions.append(submit, flipButton());
    form.append(sentence, definition, hint, formatHint, actions);
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (input.value.trim()) void submitCloze(current, input.value);
    });
    content.replaceChildren(form);
    input.focus();
  }

  async function submitCloze(current, answer) {
    const {attempt} = current;
    current.submitting = true;
    content.replaceChildren(loading());
    status.textContent = '';
    try {
      const result = await request(courseClozePath, {
        method: 'POST', body: {...current.scope, action: 'submit', attempt, answer},
      });
      current.attempt = null;
      if (!live(current)) return;
      renderClozeResult(current, result);
      void Promise.resolve().then(onRated).catch(() => {});
      // Prefetch only after the previous answer has been committed.
      void prepareCloze(current).catch(() => {});
    } catch (error) {
      if (!live(current)) { void release(current); return; }
      if ([404, 409].includes(error.status)) {
        retryCloze(error, async () => {
          await release(current);
          current.attempt = null;
          if (live(current)) await loadCloze(current);
        }, true);
      } else {
        retryCloze(error, () => submitCloze(current, answer));
      }
    } finally {
      current.submitting = false;
    }
  }

  function renderClozeResult(current, result) {
    const word = node('p', 'luteBookReviewWord', result.word);
    const definition = node('p', 'luteBookReviewMeaning', result.definition);
    word.lang = definition.lang = 'en';
    status.textContent = result.correct ? tx('正确', 'Correct') : tx('未答对', 'Incorrect');
    const actions = node('div', 'luteBookReviewRatings');
    const next = control(tx('下一题', 'Next question'), 'primaryButton', () => void loadCloze(current));
    actions.append(next);
    if (Number.isSafeInteger(result.source_page) && Number.isSafeInteger(result.source_start)) {
      const source = link(tx('查看原文', 'View the passage'), pageHref(result.source_page, result.source_start), 'textButton');
      source.dataset.readerPage = '';
      source.addEventListener('click', closeReview);
      actions.append(source);
    }
    content.replaceChildren(word, definition, answerCallouts(result), actions);
    next.focus();
  }

  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    void stopSession();
    if (!signal.aborted && opener.isConnected) opener.focus();
  });
  dialog.addEventListener('cancel', () => void stopSession());
  signal.addEventListener('abort', () => {
    void stopSession();
    if (dialog.open) dialog.close();
  }, {once: true});
  return {dialog, opener};
}

export function mountLuteBookLibrary({root, request, node, link, control, isCurrent,
  subjectId, readingPath = privateReadingPath}) {
  const controller = new AbortController(), {signal} = controller;
  const active = () => isCurrent() && !signal.aborted;
  const scope = subjectId ? '?' + new URLSearchParams({subject_id: subjectId}) : '';
  root.hidden = true;
  async function load() {
    try {
      const {items: books} = await request('clipper/lute-books' + scope, {signal, fresh: true});
      if (!active()) return;
      const items = subjectId ? books.filter(item => item.subject_id === subjectId) : books;
      root.replaceChildren();
      root.hidden = !items.length;
      if (!items.length) return;
      const list = node('ul', 'luteBookShelf');
      for (const item of items) {
        const entry = node('li');
        entry.append(link(item.title, bookLink(readingPath, item.id, 1)),
          node('span', 'inputHint', tx(item.page_count + ' 页', item.page_count + ' pages')));
        list.append(entry);
      }
      const heading = subjectId ? tx('课程读物', 'Course readings') : tx('个人读物', 'Personal books');
      root.append(node('h2', 'trainingSectionTitle', heading), list);
    } catch (error) {
      if (!active()) return;
      root.hidden = false;
      root.replaceChildren(node('p', 'fieldError', error.message),
        control(tx('重试载入读物', 'Retry loading books'), 'secondaryButton', load));
    }
  }
  void load();
  return () => controller.abort();
}

export function mountLuteBookReader({root, request, node, link, control, loading, isCurrent, id, page,
  subjectId, vocabulary = createVocabulary({request}), readingPath = privateReadingPath, backPath = readingPath,
  readerHref = href => href, onReady}) {
  const controller = new AbortController(), {signal} = controller;
  const active = () => isCurrent() && !signal.aborted;
  const frame = node('section', 'luteBookReader'), header = node('header', 'luteBookHeader readerHeader');
  const body = node('div', 'luteBookBody'), text = node('article', 'luteBookText readerProse');
  const current = node('aside', 'luteBookControls'), message = node('p', 'luteBookMessage inputHint');
  const gloss = node('div', 'luteBookGloss'), examples = node('div', 'luteBookExamples');
  const retry = control(tx('重试查词', 'Retry lookup'), 'textButton', () => void lookupOffline('lookup'));
  message.setAttribute('role', 'status');
  gloss.setAttribute('role', 'status');
  text.lang = 'und';
  text.dir = 'auto';
  current.hidden = true;
  body.append(text, current);
  const back = subjectId ? tx('返回课程目录', 'Back to courses') : tx('返回阅读目录', 'Back to reading');
  const backLink = link(back, backPath, 'textButton');
  const contentsLabel = tx('目录', 'Contents');
  const outline = node('details', 'luteBookContents'), outlineNav = node('nav');
  outlineNav.setAttribute('aria-label', contentsLabel);
  outline.append(node('summary', '', contentsLabel), outlineNav);
  const bookmarks = node('details', 'luteBookContents luteBookBookmarks');
  const bookmarkItems = node('div', 'luteBookBookmarkItems');
  bookmarks.append(node('summary', '', tx('已收藏原句', 'Saved passages')), bookmarkItems);
  const phraseButton = control(tx('查所选词组', 'Look up the selected phrase'), 'textButton luteBookPhraseButton', () => {
    if (phrase) {
      choose(phrase);
      getSelection()?.removeAllRanges();
    }
  });
  phraseActions ??= selectionActions('vocabulary', 2, 'vocabularySelection');
  phraseActions.element.replaceChildren(phraseButton);
  signal.addEventListener('abort', () => {
    editor?.dispose();
    if (phraseButton.isConnected) {
      phraseActions.clear();
      phraseButton.remove();
    }
  }, {once: true});
  phraseButton.addEventListener('pointerdown', event => event.preventDefault(), {signal});
  frame.append(header, body, message);
  root.replaceChildren(frame);
  header.append(loading());

  let data, selected = null, busy = false, generation = 0;
  let words = [], tabStop, lookup, editor, phrase, renderedIndex;
  let bookmarkVersion = 0;
  let sectionOffset = null, sectionJumpScheduled = false;
  const sectionQuery = new URLSearchParams(location.hash.split('?')[1]).get('section');
  const params = new URLSearchParams({id, page});
  if (subjectId) params.set('subject_id', subjectId);
  const endpoint = 'clipper/lute-book?' + params;
  const courseVocabulary = () => Boolean(subjectId && data?.subject_id === subjectId && data.course_vocabulary === true);
  const courseExercises = () => courseVocabulary() && data.course_vocabulary_exercises === true;
  const hasCloze = () => courseExercises() && data.course_vocabulary_cloze !== false;
  const courseScope = () => ({id, subject_id: subjectId, page: data.page});
  let updates;
  try {
    updates = new BroadcastChannel('graspmemoedu-vocabulary');
    updates.onmessage = () => {
      if (active() && !busy) void load('remote');
    };
    signal.addEventListener('abort', () => updates.close(), {once: true});
  } catch { /* Focus refresh is also available without cross-tab messages. */ }
  const pageHref = (number, section) => readerHref(bookLink(readingPath, id, number, section));
  const review = subjectId && createVocabularyReview({
    request, node, link, control, loading, signal, scope: courseScope, pageHref, hasCloze, onRated: () => {
      updates?.postMessage('refresh');
      return load();
    },
  });
  if (review) frame.append(review.dialog);

  function passageList(passages) {
    const list = node('ul', 'luteBookPassages');
    for (const item of passages) {
      const row = node('li');
      const sentence = node('p', 'luteBookPassage');
      sentence.dir = 'auto';
      sentence.append(item.before, node('strong', '', item.word), item.after);
      const source = link(tx('第 ' + item.page + ' 页', 'Page ' + item.page), pageHref(item.page, item.start));
      source.dataset.readerPage = '';
      row.append(sentence, source);
      if (item.saved) row.append(node('span', 'inputHint luteBookSaved', tx('已收藏', 'Saved')));
      list.append(row);
    }
    return list;
  }

  function renderOfflineGloss() {
    const result = lookup?.result;
    gloss.replaceChildren();
    examples.replaceChildren();
    gloss.classList.toggle('fieldError', Boolean(lookup?.error));
    retry.hidden = !lookup?.error;
    gloss.removeAttribute('lang');
    const senses = result?.senses || [];
    if (senses.length) {
      const list = node('ul', 'luteBookSenses');
      list.lang = 'en';
      for (const sense of senses) list.append(node('li', '', sense.definition));
      gloss.append(list);
    } else {
      gloss.textContent = !result
        ? lookup?.error || tx('正在查词…', 'Looking up…')
        : tx('离线词表没有这条释义。', 'There is no offline definition for this term.');
    }
    editor?.definition(senses[0]?.definition);
    if (!result) return;
    const toggle = control(result.saved ? tx('取消收藏原句', 'Remove saved passage') : tx('收藏原句', 'Save this passage'),
      'textButton luteBookSavePassage', () => void lookupOffline(result.saved ? 'remove' : 'save'));
    toggle.disabled = Boolean(lookup.saving);
    examples.append(toggle);
    if (result.occurrences.length) {
      const more = node('details', 'luteBookPassageDetails');
      more.open = lookup.examplesOpen || false;
      more.addEventListener('toggle', () => {
        if (lookup?.result === result) lookup.examplesOpen = more.open;
      });
      more.append(node('summary', '', tx('书中例句', 'Examples in this book')), passageList(result.occurrences));
      examples.append(more);
    }
  }

  async function lookupOffline(action) {
    const word = selected;
    const previous = lookup;
    const bookmarkFocused = document.activeElement?.classList.contains('luteBookSavePassage');
    previous?.controller.abort();
    const controller = new AbortController();
    const attempt = {controller, word: word.text, offset: word.offset, saving: action !== 'lookup',
      result: previous?.result, examplesOpen: previous?.examplesOpen};
    lookup = attempt;
    renderOfflineGloss();
    try {
      attempt.result = await request(courseWordPath, {
        method: 'POST', signal: AbortSignal.any([signal, controller.signal]),
        body: {...courseScope(), start: [...data.text.slice(0, word.offset)].length, word: word.text, action},
      });
    } catch (error) {
      if (controller.signal.aborted || signal.aborted) return;
      attempt.error = error.message;
      if (action !== 'lookup') message.textContent = error.message;
    }
    attempt.saving = false;
    if (active() && lookup === attempt) {
      renderOfflineGloss();
      if (bookmarkFocused && document.activeElement === document.body) {
        examples.querySelector('.luteBookSavePassage')?.focus();
      }
      if (action !== 'lookup' && !attempt.error && bookmarks.open) void loadBookmarks();
    }
  }

  async function loadBookmarks(offset = 0, previous = []) {
    const version = ++bookmarkVersion;
    bookmarkItems.replaceChildren(loading());
    try {
      const {occurrences, next_offset: nextOffset} = await request(courseWordPath, {
        method: 'POST', signal, body: {...courseScope(), action: 'bookmarks', offset},
      });
      if (!active() || version !== bookmarkVersion) return;
      bookmarkItems.replaceChildren(occurrences.length
        ? passageList(occurrences) : node('p', 'inputHint', tx('还没有收藏原句。', 'No passages saved yet.')));
      if (previous.length) bookmarkItems.append(control(tx('上一批', 'Previous results'), 'textButton',
        () => void loadBookmarks(previous.at(-1), previous.slice(0, -1))));
      if (Number.isSafeInteger(nextOffset) && nextOffset > offset) {
        bookmarkItems.append(control(tx('下一批', 'More results'), 'textButton',
          () => void loadBookmarks(nextOffset, [...previous, offset])));
      }
    } catch (error) {
      if (!active() || version !== bookmarkVersion) return;
      bookmarkItems.replaceChildren(node('p', 'fieldError', error.message),
        control(tx('重试', 'Retry'), 'textButton', () => void loadBookmarks(offset, previous)));
    }
  }
  bookmarks.addEventListener('toggle', () => { if (bookmarks.open) void loadBookmarks(); }, {signal});

  function choose(word) {
    if (busy) return;
    if (lookup?.word !== word.text || lookup?.offset !== word.offset) {
      lookup?.controller.abort();
      lookup = null;
    }
    selected = word;
    controls();
    if (!lookup && courseExercises()) void lookupOffline('lookup');
  }

  function moveFocus(word) {
    if (tabStop) tabStop.button.tabIndex = -1;
    tabStop = word;
    word.button.tabIndex = 0;
  }

  function closeGloss() {
    selected?.button?.focus();
    lookup?.controller.abort();
    lookup = null;
    selected = null;
    controls();
  }

  function controls() {
    editor?.dispose();
    editor = null;
    current.hidden = !selected;
    for (const word of words) word.button.setAttribute('aria-pressed', String(word === selected));
    if (!selected) {
      current.replaceChildren();
      return;
    }
    const word = selected, term = word.term || vocabulary.index.find(word.text);
    const start = [...data.text.slice(0, word.offset)].length;
    const source = {text: word.text, language: 'und', title: data.title, assets: [], isImage: false,
      route: bookLink(readingPath, id, data.page, start),
      prefix: data.text.slice(0, word.offset).slice(-4000), suffix: data.text.slice(word.offset + word.text.length, word.offset + word.text.length + 4000)};
    // Keep the original library address for imported cards and enabled word families.
    // Other selections (including phrases and unspaced scripts) use the personal vocabulary.
    const native = term ? !term.id : Boolean(data.linked_vocabulary && !word.phrase && /^[a-z]+(?:[-'’][a-z]+)*$/i.test(word.text));
    editor = wordPanel({service: vocabulary, source, term, native, close: closeGloss,
      anchor: () => (word.button || current).getBoundingClientRect(),
      offline: courseExercises() ? {gloss, examples, retry} : null,
      commit: values => update(word, start, native, values)});
    current.replaceChildren(editor.panel);
    current.scrollTop = 0;
    if (courseExercises()) renderOfflineGloss();
  }

  function appendWord(contents, surface, offset, term) {
    const word = {text: surface, offset, term};
    const button = control(surface, 'luteBookTerm', event => {
      const selection = getSelection();
      if (event.detail && selection && !selection.isCollapsed && text.contains(selection.anchorNode)) return;
      moveFocus(word);
      choose(word);
    });
    button.dir = 'auto';
    button.tabIndex = -1;
    if (term?.status) {
      button.dataset.level = term.status;
      if (term.fsrs_linked || term.id) button.dataset.linkedLevel = term.status;
      button.dataset.termId = term.id || term.term_id;
      button.title = levelLabel(term.status);
      button.setAttribute('aria-label', surface + ' · ' + levelLabel(term.status));
    }
    word.button = button;
    words.push(word);
    contents.append(button);
  }

  function appendPlain(contents, fragment, offset) {
    let previous = 0;
    for (const word of wordSegments(fragment)) {
      contents.append(document.createTextNode(fragment.slice(previous, word.start)));
      appendWord(contents, word.text, offset + word.start);
      previous = word.start + word.text.length;
    }
    contents.append(document.createTextNode(fragment.slice(previous)));
  }

  function sectionWord() {
    return sectionOffset === null ? null : words.find(word => word.offset + word.text.length > sectionOffset);
  }

  function jumpToSection() {
    const word = sectionWord();
    if (!active() || !word?.button.isConnected) return;
    moveFocus(word);
    word.button.focus({preventScroll: true});
    word.button.scrollIntoView({block: 'center'});
  }

  frame.addEventListener('click', event => {
    const action = event.target.closest('a[data-reader-page][href]');
    if (!action || action.hash !== location.hash || event.button || event.metaKey || event.ctrlKey
        || event.shiftKey || event.altKey || !sectionWord()) return;
    event.preventDefault();
    jumpToSection();
  }, {signal});

  function render() {
    renderedIndex = vocabulary.index;
    const {page: pageNumber, page_count: count} = data;
    const nav = node('nav', 'luteBookNav');
    nav.setAttribute('aria-label', tx('读物分页', 'Book pages'));
    const pageLink = (label, page, key) => {
      const action = link(label, pageHref(page), 'textButton');
      action.dataset.readerPage = '';
      action.dataset.pageKey = key;
      return action;
    };
    if (pageNumber > 1) nav.append(pageLink(tx('上一页', 'Previous page'), pageNumber - 1, 'ArrowLeft'));
    const jump = node('form', 'luteBookJump'), number = node('input');
    number.type = 'number';
    number.value = pageNumber;
    number.min = 1;
    number.max = count;
    number.required = true;
    number.setAttribute('aria-label', tx('页码', 'Page number'));
    const go = node('button', 'textButton', tx('前往', 'Go'));
    go.type = 'submit';
    jump.append(number, node('span', '', '/ ' + count), go);
    jump.addEventListener('submit', event => { event.preventDefault(); location.hash = pageHref(number.value); });
    nav.append(jump);
    if (pageNumber < count) nav.append(pageLink(tx('下一页', 'Next page'), pageNumber + 1, 'ArrowRight'));
    if (courseVocabulary()) nav.append(review.opener);
    header.replaceChildren(backLink, node('h1', 'portalPageTitle', data.title), nav);
    const entries = bookContents(data.contents, count);
    const section = entries.find(entry => entry.page === pageNumber && String(entry.offset) === sectionQuery);
    if (entries.length) {
      outlineNav.replaceChildren(contentsList(entries, section, pageHref, node, link));
      header.append(outline);
    }
    if (courseExercises()) header.append(bookmarks);
    header.append(node('p', 'inputHint luteBookLookupHint', data.linked_vocabulary
      ? tx('点词或划选短语，选色建卡。关联的词形共用一张卡。', 'Click a word or select a phrase. Linked forms share a card.')
      : tx('点词或划选短语查义，选色加入个人复习。', 'Click a word or select a phrase. Choose a color to add it to personal review.')));
    document.title = data.title + ' · GraspMemoEdu';

    const chars = [...data.text], terms = new Map(data.terms.map(term => [termKey(term), term]));
    const oldSelection = selected, oldTabStop = tabStop;
    const restoreFocus = oldTabStop?.button === document.activeElement;
    const contents = document.createDocumentFragment();
    // The book API uses code points. Convert once before merging the site's DOM ranges.
    const offsets = [0];
    for (const char of chars) offsets.push(offsets.at(-1) + char.length);
    const spans = data.spans.map(span => ({start: offsets[span.start], end: offsets[span.end],
      term: terms.get(termKey(span))})).filter(span => span.term);
    spans.push(...vocabulary.index.matches(data.text));
    spans.sort((a, b) => a.start - b.start || b.end - a.end);
    let offset = 0;
    words = [];
    tabStop = null;
    for (const {start, end, term} of spans) {
      if (start < offset) continue;
      appendPlain(contents, data.text.slice(offset, start), offset);
      appendWord(contents, data.text.slice(start, end), start, term);
      offset = end;
    }
    appendPlain(contents, data.text.slice(offset), offset);
    text.replaceChildren(contents);
    const anchor = section?.offset ?? (sectionQuery && /^\d{1,6}$/.test(sectionQuery) ? Number(sectionQuery) : null);
    sectionOffset = anchor !== null && anchor < chars.length ? chars.slice(0, anchor).join('').length : null;
    text.toggleAttribute('data-reader-anchor', Boolean(sectionWord()));
    selected = words.find(word => word.offset === oldSelection?.offset && word.text === oldSelection?.text) || null;
    if (!selected && oldSelection?.phrase &&
        data.text.slice(oldSelection.offset, oldSelection.offset + oldSelection.text.length) === oldSelection.text) {
      selected = {...oldSelection, term: vocabulary.index.find(oldSelection.text)};
    }
    const nextTabStop = words.find(word => word.offset === oldTabStop?.offset) || words[0];
    if (nextTabStop) {
      moveFocus(nextTabStop);
      if (restoreFocus) nextTabStop.button.focus();
    }
    controls();
  }

  function capturePhrase() {
    const selection = getSelection();
    phrase = null;
    if (data && selection?.rangeCount === 1 && !selection.isCollapsed) {
      const range = selection.getRangeAt(0);
      if (text.contains(range.commonAncestorContainer)) {
        const prefix = range.cloneRange();
        prefix.selectNodeContents(text);
        prefix.setEnd(range.startContainer, range.startOffset);
        const selectedText = range.toString(), surface = selectedText.trim();
        const offset = prefix.toString().length + selectedText.length - selectedText.trimStart().length;
        if (isTerm(surface) && data.text.slice(offset, offset + surface.length) === surface) {
          phrase = words.find(word => word.offset === offset && word.text === surface)
            || {text: surface, offset, phrase: true};
          phraseActions.place(range.getBoundingClientRect());
          return;
        }
      }
    }
    phraseActions.clear();
  }
  window.addEventListener('scroll', capturePhrase, {signal, capture: true, passive: true});
  window.addEventListener('resize', capturePhrase, {signal});
  document.addEventListener('selectionchange', capturePhrase, {signal});

  async function load(reason) {
    const next = ++generation;
    try {
      const [response, index] = await Promise.all([
        request(endpoint, {signal, fresh: true}),
        vocabulary.load(reason !== 'saved', reason === 'remote').catch(() => null),
      ]);
      if (active() && next === generation) {
        if (subjectId && response.subject_id !== subjectId) {
          throw new Error(tx('未找到这个课程读物页面。', 'This course reading page was not found.'));
        }
        if (!index) {
          message.replaceChildren(document.createTextNode(tx('暂时无法同步全站词表。', 'Vocabulary sync is unavailable. ')),
            control(tx('重试', 'Retry'), 'textButton', load));
        } else if (message.querySelector('button')) message.replaceChildren();
        if (busy || renderedIndex !== vocabulary.index || JSON.stringify(response) !== JSON.stringify(data)) {
          data = response;
          render();
        }
        if (!frame.classList.contains('readerView')) {
          frame.classList.add('readerView');
          onReady?.();
        }
        if (!sectionJumpScheduled && sectionWord()) {
          sectionJumpScheduled = true;
          requestAnimationFrame(() => requestAnimationFrame(jumpToSection));
        }
        return true;
      }
    } catch (error) {
      if (active() && next === generation) {
        if (!data) header.replaceChildren(control(tx('重试', 'Retry'), 'secondaryButton', load));
        message.textContent = error.message;
      }
    }
    return false;
  }

  async function update(word, start, native, values) {
    if (busy || word !== selected) return;
    const {term, status, meaning, mutation} = values;
    const linked = data.linked_vocabulary;
    const course = linked ? {...linked, page: data.page} : courseVocabulary() ? courseScope() : undefined;
    busy = true;
    generation++;
    message.textContent = '';
    try {
      let result;
      if (native) {
        const payload = course
          ? {...course, start, word: word.text, meaning}
          : {library_id: term.library_id ?? data.library_id, term_id: term.term_id};
        result = await request(course ? 'clipper/lute-course-level' : 'clipper/lute-level', {
          method: 'POST', signal, body: {...payload, version: term?.version ?? 0, status, mutation_id: mutation},
        });
        updates?.postMessage('refresh');
      } else {
        result = await vocabulary.save({...values, course: course && {...course, start}});
      }
      if (!active() || !await load(native ? 'remote' : 'saved')) return;
      message.textContent = result.conflict
        ? tx('另一端已更新熟练度，已读取最新等级。', 'Familiarity changed elsewhere. The latest level is shown.')
        : status === 0 ? tx('已清除高亮，保留复习记录。', 'Highlight cleared. Review history kept.')
          : tx('已同步熟练度和高亮。', 'Familiarity and highlight synced.');
    } finally {
      busy = false;
    }
  }
  text.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const index = words.findIndex(word => word.button === event.target);
    if (index < 0) return;
    const next = words[index + (event.key === 'ArrowLeft' ? -1 : 1)];
    if (!next) return;
    event.preventDefault();
    moveFocus(next);
    next.button.focus();
  }, {signal});
  frame.addEventListener('keydown', event => {
    if (event.key === 'Escape' && selected && !event.defaultPrevented) closeGloss();
  }, {signal});
  let refreshing;
  function refreshVisible() {
    if (active() && !document.hidden && !busy && !refreshing) {
      refreshing = load().finally(() => { refreshing = null; });
    }
  }
  window.addEventListener('focus', refreshVisible, {signal});
  document.addEventListener('visibilitychange', refreshVisible, {signal});
  window.addEventListener('pageshow', event => { if (event.persisted) refreshVisible(); }, {signal});
  return {ready: load(), stop: () => controller.abort()};
}
