import {focusLearningPage} from './focus-mode.js?v=6f2654ec3a4ee9ff';
import {mountContentOutline} from './outline-disclosure.js?v=6f2654ec3a4ee9ff';
import {t, translateMessage} from './i18n.js?v=6f2654ec3a4ee9ff';
import {setQuestionTools} from './question-tools.js?v=6f2654ec3a4ee9ff';
import {voiceAnswerPending} from './voice-input.js?v=6f2654ec3a4ee9ff';
import {pageTurn, answerEditor, readerContent, readerFrame, renderReviewReader, renderMultiStep, staticStepBlanks, atomicRoundProgress, appendCarelessMark} from './learning-ui.js?v=6f2654ec3a4ee9ff';
import {answerDraft, refreshSubmission, questionInput, choiceTypeField} from './question-input.js?v=6f2654ec3a4ee9ff';
import {createLearningCache} from './learning-cache.js?v=6f2654ec3a4ee9ff';
import {helpableContent, placeContentActions, reportableContent} from './content-report.js?v=6f2654ec3a4ee9ff';
import {prepareMathContent} from './math-presentation.js?v=6f2654ec3a4ee9ff';

const node = (tag, cls = '', text) => { const x = document.createElement(tag); x.className = cls; if (text !== undefined) x.textContent = text; return x; };
const button = (label, cls, action) => { const x = node('button', cls, label); x.type = 'button'; x.addEventListener('click', action); return x; };
const html = content => { const x = node('div', 'courseContent'); x.innerHTML = content || ''; mountContentOutline(x); return prepareMathContent(x); };
import {createContentTimer} from './content-timer.js?v=6f2654ec3a4ee9ff';
import {renderReviewDirectory, paperNumber} from './review-directory.js?v=6f2654ec3a4ee9ff';
import {canCheckAnswer, appendAnswerSide, selfAssessment, referenceAnswer, answerCallouts} from './self-assessment.js?v=6f2654ec3a4ee9ff';
import {chunkPeek} from './memory-chunk.js?v=6f2654ec3a4ee9ff';
import {pointAssessment} from './point-assessment.js?v=6f2654ec3a4ee9ff';
import {trainingAudio} from './training-audio.js?v=6f2654ec3a4ee9ff';
import {learningHint} from './beginner-hints.js?v=6f2654ec3a4ee9ff';
import {trainingNotebook} from './training-notebook.js?v=6f2654ec3a4ee9ff';
import {createClipMaterialRenderer} from './clipper-library.js?v=6f2654ec3a4ee9ff';

export function createReviewTaskStarter({request, href, isCurrent}) {
  const requests = new Map();
  const paperPath = id => `/reviews/${encodeURIComponent(id)}`;
  return async item => {
    if (item.material) {
      const topic = item.source.kind === 'atomic' ? item.topic_id : 'training.' + item.bank_id;
      const params = new URLSearchParams({block: 'question:' + (item.card_id || item.question_id)});
      if (item.bank_id) { params.set('bank_id', item.bank_id); params.set('group_id', item.group_id); }
      location.hash = href('/topic/' + encodeURIComponent(topic) + '/content?' + params);
    } else if (item.external) {
      location.hash = href('/banks/' + encodeURIComponent(item.bank_id) + '/' + encodeURIComponent(item.group_id)
        + '?question=' + encodeURIComponent(item.question_id) + '&review=1'
        + (item.attempt_id ? '&attempt=' + encodeURIComponent(item.attempt_id) : ''));
    } else if (item.can_resume) {
      location.hash = href('/review/' + encodeURIComponent(item.topic_id) + '/atomic');
    } else if (item.active) {
      location.hash = href(paperPath(item.id));
    } else {
      if (!requests.has(item.id)) requests.set(item.id, {request_id: crypto.randomUUID(), candidate_id: item.id});
      const opened = await request('review-papers/open', {method: 'POST', body: requests.get(item.id)});
      if (isCurrent()) location.hash = href(paperPath(opened.id));
    }
  };
}

export function createPaperView({root, request, href, getAccess, formatDate, progressChanged, courseSidebar, taskTree}) {
  const template = document.getElementById('appLayout').cloneNode(true);
  let epoch = 0, reader = null, state = null, selected = 0, pollTimer, saveTimer, input = null, since = null;
  let access, cache, dirty = new Map(), chain = Promise.resolve(), busy = false;
  let audioControl = null;
  let clipMaterial = null;
  let contentTimer = null, timeoutSync = false, timeoutRetry = null, timerElement = null;
  let activityTimer = null, activitySession = null, activityChain = Promise.resolve();
  let watchingIdea = false;
  function acceptGrading(next) {
    const previous = state;
    state = next;
    if (next.items?.some((item, i) => item.self_rated_only && item.completed && !previous?.items?.[i]?.completed)) {
      // Only invalidate. Card contents and learner identity stay in the authenticated API.
      try {
        const channel = new BroadcastChannel('graspmemoedu-vocabulary');
        channel.postMessage('refresh');
        channel.close();
      } catch { /* Readers also fetch current levels when focused. */ }
    }
    if (!next.job) return;
    const event = `paper:${next.id}:${next.job}`;
    if (next.phase === 'grading' && next.job_status !== 'error' && (previous.phase !== 'grading' || previous.job !== next.job)) {
      const key = next.mode === 'paper' ? 'beginner.paperGrading' : 'beginner.questionGrading';
      learningHint(getAccess(), t(key), `${event}:grading`, 'info');
    } else if (next.job_status === 'judged' && (previous.phase === 'grading' || previous.job !== next.job)) {
      const item = next.mode === 'question' && next.items.find((item, index) => item.completed && !previous.items[index]?.completed);
      const wrong = item?.result?.correct === false;
      const messages = [];
      if (wrong) messages.push(t('beginner.incorrect'));
      if (next.phase === 'done') messages.push(t('beginner.paperCompleted'));
      else if (item && !wrong) messages.push(t('beginner.reviewQuestionCompleted'));
      learningHint(getAccess(), messages.join(' '), `${event}:judged`, wrong ? 'incorrect' : 'success');
    }
  }
  function activity(active, keepalive = false) {
    if (!state?.timing || state.phase !== 'answer' || !activitySession) return Promise.resolve();
    const body = {paper_id: state.id, session_id: activitySession, active};
    const subject = state.subject, e = epoch;
    // Capture the paper's subject before routing changes the portal scope.
    activityChain = activityChain.catch(() => {}).then(async () => {
      const next = await request(`review-papers/activity?subject_id=${encodeURIComponent(subject)}`, {method: 'POST', body, keepalive});
      if (e === epoch && state?.id === body.paper_id) {
        state.timing = next.timing; contentTimer?.update(state.timing);
        if (next.phase !== 'answer' || next.can_edit === false) { acceptGrading(next); render(); poll(e); }
      }
    });
    return activityChain;
  }
  function heartbeat() {
    clearTimeout(activityTimer);
    if (!state?.timing || state.phase !== 'answer') return;
    activityTimer = setTimeout(() => {
      if (!document.hidden) void activity(true).catch(error).finally(heartbeat);
      else heartbeat();
    }, 5000);
  }
  function pagehide() { remember(); clock(); void activity(false, true).catch(() => {}); }
  const key = (kind, suffix = '') => `graspmemoedu:papers:${access?.learner_id}:${kind}:${state?.id || 'open'}:${suffix}`;
  const read = (kind, suffix) => cache?.read(localStorage, key(kind, suffix));
  const save = (kind, suffix, value) => cache?.write(localStorage, key(kind, suffix), value);
  const post = (path, body) => request(`review-papers/${path}`, {method: 'POST', body});
  const anchor = (label, target, cls = '') => { const x = node('a', cls, label); x.href = target; return x; };
  function content(item, kind, value) {
    if (item.clip) {
      const element = item.clip.structured ? html(value) : node('div', 'courseContent');
      if (!item.clip.structured) element.append(clipMaterial.face(item.clip, kind === 'question' ? 'front' : 'back'));
      if (kind === 'question' && item.clip.source.route) {
        const source = anchor(item.clip.source.title || t('freeStudy.source'), item.clip.source.route, 'textButton');
        if (item.clip.type_id === 'excerpt-cloze') {
          source.target = '_blank';
          source.rel = 'noopener';
          source.textContent = t('freeStudy.source') + ' ↗';
          source.title = item.clip.source.title;
        }
        element.append(source);
      }
      return element;
    }
    const context = item.content_context;
    const element = context?.topic_id && !context.bank_id ? readerContent(value) : html(value);
    if (!context) return element;
    return (item.source_kind === 'atomic' ? reportableContent : helpableContent)(element, context,
      `${item.multi_step && kind === 'question' ? 'context' : kind}:${context.question_id}`, item.content_version);
  }
  function clock() {
    if (since !== null && state?.items[selected]) {
      state.items[selected].elapsed_ms = Math.min(86400000, state.items[selected].elapsed_ms + Math.round(performance.now() - since));
      since = null;
    }
  }
  function remember(edited = false) {
    if (!input || !state || state.phase !== 'answer' || state.can_edit === false || state.items[selected].completed) return;
    if (state.items[selected].revealed) return;
    clock(); const item = state.items[selected];
    if (edited) item.unknown = false;
    item.answer = answerDraft(input);
    const draft = {index: selected, answer: item.answer, elapsed_ms: item.elapsed_ms, unknown: Boolean(item.unknown),
      ...(item.multi_step ? {step_id: item.multi_step.current_step_id} : {})};
    dirty.set(selected, draft); save('draft', selected, JSON.stringify(draft));
    if (!document.hidden) since = performance.now();
  }
  function visibility() {
    remember();
    if (document.hidden) { clock(); void activity(false, true).catch(error); void flush().catch(error); }
    else if (state?.timing) void activity(true).then(heartbeat).catch(error);
  }
  function stop() {
    audioControl?.dispose(); audioControl = null;
    clipMaterial?.stop(); clipMaterial = null;
    void activity(false, true).catch(() => {}); clearTimeout(activityTimer); activitySession = null;
    watchingIdea = false;
    remember(); clock(); ++epoch; clearTimeout(pollTimer); clearTimeout(saveTimer);
    contentTimer?.destroy(); contentTimer = null; timerElement = null; clearTimeout(timeoutRetry); timeoutSync = false;
    document.removeEventListener('visibilitychange', visibility);
    window.removeEventListener('pagehide', pagehide);
    reader?.destroy(); reader = null; state = null; input = null; dirty = new Map();
    chain = Promise.resolve(); busy = false;
    document.getElementById('paperMathStyle')?.remove();
  }
  function error(failure) {
    if (!reader) return;
    const main = reader.refs.stepCard; main.querySelector('.paperError')?.remove();
    const box = node('p', 'fieldError paperError', translateMessage(failure.message)); box.setAttribute('role', 'alert'); main.append(box);
  }
  async function inbox(allMaterials = false, personal = null) {
    const e = ++epoch;
    const start = createReviewTaskStarter({request, href, isCurrent: () => e === epoch});
    async function load() {
      const [inbox, subjects, library] = await Promise.all([
        personal && !personal.includePersonal ? {items: [], active: [], trees: [], due_count: 0} :
          request('review-papers/inbox' + (allMaterials ? '?materials=1' : '')),
        personal?.load?.() || [],
        personal && !personal.practice ? request('free-study/decks').catch(() => null) : {decks: []},
      ]);
      if (e !== epoch) return;
      const data = {...inbox};
      for (const {subject, inbox} of subjects) {
        const mark = item => ({...item, subject_id: subject,
          ...(item.kind === 'paper' ? {paper_type_id: subject + ':' + (item.paper_type_id || 'legacy')} : {})});
        data.trees = [...data.trees, ...inbox.trees.map(tree => ({...tree, tasks: tree.tasks.map(mark)}))];
        data.items = [...data.items, ...inbox.items.map(mark)];
        data.active = [...data.active, ...inbox.active.map(mark)];
        data.due_count += inbox.due_count;
        data.waiting_review_count = (data.waiting_review_count || 0) + (inbox.waiting_review_count || 0);
        data.next_waiting_at = [data.next_waiting_at, inbox.next_waiting_at].filter(Boolean).sort()[0];
        data.next_due_at = [data.next_due_at, inbox.next_due_at].filter(Boolean).sort()[0];
      }
      const body = renderReviewDirectory(root, data, {courseSidebar, taskTree,
        start: item => personal && item.subject_id ? personal.start(item) : start(item),
        personal: Boolean(personal), practice: Boolean(personal?.practice), hidePapers: Boolean(personal && !subjects.length)});
      if (!library) body.prepend(node('p', 'fieldError', t('freeStudy.deckError')));
      else if (library.decks.length) {
        const directory = node('section', 'studyDeckDirectory');
        directory.append(node('h2', 'trainingSectionTitle', t('freeStudy.decks')));
        for (const {id, title, learned, total, due, pending_reviews = due, structured} of library.decks) {
          const entry = anchor(title + ' · ' + learned + '/' + total + (structured ? t('freeStudy.pointUnit') : '')
            + (pending_reviews > due ? ' · ' + t('review.waitingCount', {count: pending_reviews - due}) : '')
            + (due ? ' · ' + t('paper.due', {count: due}) : ''),
            href('/free-study/reviews?deck=' + encodeURIComponent(id)), 'secondaryButton');
          directory.append(entry);
        }
        body.prepend(directory);
      }
      if (personal?.includePersonal) {
        if (personal.practice) body.prepend(anchor(t('paper.back'), href('/free-study/reviews'), 'secondaryButton'));
        else body.prepend(anchor(t('freeStudy.allCards'), href('/free-study/cards'), 'secondaryButton'),
          anchor(t('freeStudy.practice'), href('/free-study/reviews?practice=1'), 'secondaryButton'));
      }
      else if (getAccess()?.is_admin) body.prepend(anchor(t(allMaterials ? 'paper.back' : 'admin.allCards'), href(allMaterials ? '/reviews' : '/reviews?materials=1'), 'secondaryButton'));
      if (data.waiting_review_count) body.append(node('p', 'inputHint',
        t('review.waitingCount', {count: data.waiting_review_count}) + ' · ' + t('review.nextDue', {time: formatDate(data.next_waiting_at)})));
      else if (data.next_due_at) body.append(node('p', 'inputHint', t('atomic.availableAt', {time: formatDate(data.next_due_at)})));
      for (const subject of subjects) personal.courseTasks(body, subject);
    }
    function refresh() {
      if (e !== epoch) return;
      pollTimer = setTimeout(async () => {
        if (e !== epoch) return;
        if (!document.hidden) await load().catch(() => {});
        refresh();
      }, 15000);
    }
    await load();
    refresh();
  }
  async function open(id) {
    const e = ++epoch; access = getAccess(); cache = createLearningCache();
    const next = await request('review-papers/state?paper_id=' + encodeURIComponent(id)); if (e !== epoch) return;
    state = next;
    activitySession = crypto.randomUUID();
    if (!document.hidden) await activity(true);
    if (e !== epoch) return;
    for (const item of state.items) if (!item.completed && state.phase === 'answer' && state.can_edit !== false) {
      try { const draft = JSON.parse(read('draft', item.index)); if (draft && (!item.multi_step || draft.step_id === item.multi_step.current_step_id)) { Object.assign(item, draft); dirty.set(item.index, draft); } } catch {}
    }
    selected = state.items.findIndex(item => !item.completed); if (selected < 0) selected = 0;
    reader = readerFrame(template, 'paper');
    reader.refs.loadingState.hidden = true; reader.refs.courseShell.hidden = false;
    reader.refs.topicHomeLink.href = href('/reviews'); reader.refs.topicHomeLink.textContent = '← ' + t('paper.back');
    reader.refs.topicFeedbackButton.hidden = true;
    reader.refs.lessonTitle.textContent = (state.title || t('freeStudy.personalCard')) + (state.paper_number ? ' · ' + paperNumber(state.paper_number) : '');
    reader.frame.querySelector('.eyebrow').textContent = t('paper.title'); reader.frame.querySelector('.lessonToolbar').hidden = true;
    root.hidden = true; root.after(reader.frame); document.body.classList.add('topicPage');
    const style = node('style'); style.id = 'paperMathStyle'; style.textContent = state.math_css; document.head.append(style);
    timerElement = node('div', 'contentTimer inputHint'); timerElement.id = 'paperTimeLimit';
    timerElement.setAttribute('role', 'timer'); reader.refs.stepCard.before(timerElement);
    contentTimer = createContentTimer({element: timerElement, render: renderTimer, onExpire: () => { void synchronizeTimeout(); }});
    document.addEventListener('visibilitychange', visibility); window.addEventListener('pagehide', pagehide);
    render(); poll(e); heartbeat();
  }
  function renderTimer(element, timing) {
    const seconds = timing.remaining_seconds;
    const time = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
    const label = timing.timed_out ? t('paper.timeElapsed') : t('paper.remaining', {time});
    element.classList.toggle('fieldError', timing.timed_out);
    element.replaceChildren(node('strong', '', label), node('p', 'inputHint', t('paper.timerHint', {
      minutes: timing.limit_minutes, action: t(timing.timeout_action === 'mark' ? 'paper.timeoutMark' : 'paper.timeoutSubmit'),
    })));
    if (timing.timed_out && !timing.finished_at) element.append(node('p', '', t(timing.timeout_action === 'mark' ? 'paper.markOnly' : 'paper.autoSubmitting')));
    if (timing.timed_out && timing.timeout_action === 'submit' && !timing.finished_at && state?.phase === 'answer') {
      state.can_edit = false; clock();
      if (input?.questionControl) input.questionControl.setDisabled(true); else if (input) input.disabled = true;
      reader?.refs.stepCard.querySelector('#paperSubmit')?.setAttribute('disabled', '');
    }
  }
  async function synchronizeTimeout() {
    if (!state || !reader || timeoutSync) return;
    const e = epoch; timeoutSync = true; clearTimeout(timeoutRetry);
    try {
      await chain.catch(() => {});
      const next = await request('review-papers/state?paper_id=' + encodeURIComponent(state.id));
      if (e !== epoch) return;
      if (next.phase === 'answer' && next.can_edit !== false) {
        state.timing = next.timing; contentTimer?.update(state.timing);
      } else {
        dirty.clear(); acceptGrading(next); render(); poll(e);
      }
      if (next.timeout_pending) error(new Error(next.timeout_pending));
      if (next.phase === 'answer' && next.can_edit === false) timeoutRetry = setTimeout(() => { void synchronizeTimeout(); }, 3000);
    } catch (failure) {
      if (e === epoch) { error(failure); timeoutRetry = setTimeout(() => { void synchronizeTimeout(); }, 3000); }
    } finally { if (e === epoch) timeoutSync = false; }
  }
  function flush() {
    const e = epoch;
    chain = chain.catch(() => {}).then(async () => {
      while (e === epoch && dirty.size && state?.phase === 'answer') {
        const [index, draft] = dirty.entries().next().value;
        reader.refs.saveStatus.textContent = t('paper.saving');
        let next;
        try {
          next = await post('draft', {paper_id: state.id, expected_revision: state.revision, answers: [draft]});
        } catch (failure) {
          if (reader && e === epoch) {
            const local = [...dirty].every(([i, value]) => read('draft', i) === JSON.stringify(value));
            reader.refs.saveStatus.textContent = t(local ? 'paper.savedLocal' : 'paper.saveUnconfirmed');
          }
          throw failure;
        }
        if (e !== epoch) return;
        if (dirty.get(index) === draft) { dirty.delete(index); save('draft', index, null); }
        acceptGrading(next);
        contentTimer?.update(state.timing);
        if (state.phase !== 'answer' || state.can_edit === false) { dirty.clear(); render(); poll(e); break; }
        for (const [i, value] of dirty) Object.assign(state.items[i], value);
      }
      if (reader && e === epoch) reader.refs.saveStatus.textContent = t('paper.saved');
    });
    return chain;
  }
  function select(index) {
    if (busy) return;
    const e = epoch;
    remember(); clock();
    selected = index;
    reader.closeOnMobile();
    render();
    // The questions and drafts are already in memory. Keep the same serialized
    // write queue, which submit and reveal still await.
    void flush().catch(failure => { if (e === epoch) error(failure); });
  }
  async function submit(index = null, retry = false) {
    if (busy) return;
    busy = true; const e = epoch; remember(); clock();
    try {
      await flush();
      let payload = retry ? state.retry_submission || JSON.parse(read('submission', 'pending') || 'null') : null;
      if (!payload) payload = {paper_id: state.id, request_id: crypto.randomUUID(), expected_revision: state.revision,
        ...(index === null ? {} : {index, ...(state.items[index].multi_step ? {step_id: state.items[index].multi_step.current_step_id} : {})})};
      save('submission', 'pending', JSON.stringify(payload));
      const next = await post('submit', payload); if (e !== epoch) return;
      acceptGrading(next); render(); poll(e);
    } catch (failure) { error(failure); }
    finally { if (e === epoch) busy = false; }
  }
  async function revealCurrent() {
    if (busy) return;
    const e = epoch; busy = true; remember(); clock();
    try {
      await flush();
      const next = await post('reveal', {paper_id: state.id, index: selected, expected_revision: state.revision,
        ...(state.items[selected].multi_step ? {step_id: state.items[selected].multi_step.current_step_id} : {})});
      if (e !== epoch) return;
      state = next; render();
    } catch (failure) { if (e === epoch) error(failure); }
    finally { if (e === epoch) busy = false; }
  }
  async function rateCurrent(rating) {
    if (busy) return;
    const e = epoch; busy = true; clock();
    try {
      const item = state.items[selected];
      item.self_rating = rating; item.answer = item.multi_step ? (rating === 5 ? '自主判定：做对' : '自主判定：做错') : `自主评分：${rating}`;
      const draft = {index: selected, answer: item.answer, elapsed_ms: item.elapsed_ms, self_rating: rating,
        ...(item.multi_step ? {step_id: item.multi_step.current_step_id} : {})};
      dirty.set(selected, draft); save('draft', selected, JSON.stringify(draft));
      await flush(); if (e !== epoch) return;
      busy = false;
      if (item.multi_step || state.mode === 'question') await submit(selected);
      else if (selected + 1 < state.items.length) await select(selected + 1);
      else await submit();
    } catch (failure) { if (e === epoch) error(failure); }
    finally { if (e === epoch) busy = false; }
  }
  function poll(e) {
    clearTimeout(pollTimer);
    const watching = watchingIdea && state?.phase === 'answer';
    if (!watching && (state?.phase !== 'grading' || state.job_status === 'error')) return;
    pollTimer = setTimeout(async () => {
      try {
        const next = await request('review-papers/state?paper_id=' + encodeURIComponent(state.id));
        if (e !== epoch) return;
        acceptGrading(next);
        if (state.job_status === 'judged') { save('submission', 'pending', null); progressChanged(); }
        render(); poll(e);
      } catch (failure) { if (e === epoch) { error(failure); poll(e); } }
    }, watching ? 2000 : 700);
  }
  async function openIdea() {
    if (busy) return;
    const e = epoch;
    busy = true;
    try {
      const {url} = await post('study-idea', {paper_id: state.id});
      if (e !== epoch) return;
      if (!/^graspmemoedu:\/\/academy\/study\?ticket=[A-Za-z0-9_-]{40,100}$/.test(url)) throw new Error(t('paper.ideaUnavailable'));
      location.href = url;
      watchingIdea = true;
      poll(e);
    } catch (failure) { if (e === epoch) error(failure); }
    finally { if (e === epoch) busy = false; }
  }
  function render() {
    if (!reader || !state) return;
    audioControl?.dispose(); audioControl = null;
    clipMaterial?.stop(); clipMaterial = null;
    clock(); input = null;
    contentTimer?.update(state.timing);
    const item = state.items[selected], refs = reader.refs, main = refs.stepCard;
    if (item.clip) clipMaterial = createClipMaterialRenderer(request, error);
    renderReviewReader(refs, {...state, selected, onSelect: select});
    const heading = node('div', 'stepHeader');
    heading.append(node('h2', 'stepTitle', t('training.exercise', {number: selected + 1})),
      node('span', 'stepCounter', t(item.self_rated_only ? 'paper.singles' : state.mode === 'paper' ? 'paper.paperMode' : 'paper.questionMode')));
    setQuestionTools(main, item);
    let stem = content(item, 'question', item.html);
    if (item.notebook && getAccess()?.features.includes('learn')) {
      const paper = state.id, index = selected, e = epoch;
      stem.prepend(trainingNotebook(item.notebook, {access: getAccess(), disabled: state.phase === 'grading',
        async setEnrolled(enrolled) {
          const next = await post('notebook', {paper_id: paper, index, enrolled});
          if (e !== epoch || state?.id !== paper) return null;
          state.items[index].notebook = next;
          if (selected !== index) return null;
          if (state.items[index].result) render();
          return next;
        }}));
      const actions = node('div', 'questionActions');
      placeContentActions(stem, actions);
      heading.append(actions);
    }
    main.replaceChildren(heading, atomicRoundProgress(item));
    if (state.phase === 'done') {
      const pending = state.items.filter(q => q.in_queue);
      const next = pending.map(q => q.review_available_at).filter(Boolean).sort()[0];
      main.append(node('p', 'completionBanner', pending.length
        ? t('review.waitingCount', {count: pending.length}) : t('paper.finished')),
      node('p', '', t('paper.summary', {correct: state.items.filter(q => q.result?.correct).length, count: state.items.length})));
      if (next) main.append(node('p', 'inputHint', t('review.nextDue', {time: formatDate(next)})));
    }
    if (!item.self_rated_only) main.append(node('p', 'inputHint beginnerOnly', t(state.mode === 'paper' ? 'paper.paperHint' : 'paper.questionHint')));
    const type = choiceTypeField(item.interaction); if (type) main.append(type); main.append(stem);
    if (item.multi_step) stem = renderMultiStep(main, item.multi_step, {decorate:(body,kind) => {
      if (item.content_context) helpableContent(body, item.content_context, `${kind}:${item.content_context.question_id}`, item.content_version);
      return body;
    }}) || stem;
    if (state.phase === 'answer' && state.can_edit !== false && !item.completed && item.self_rated_only) {
      const controls = selfAssessment(item, null, {disabled: !state.can_submit, reveal: revealCurrent, rate: rateCurrent,
        explanation: item.revealed ? content(item, 'explanation', item.explanation_html) : null,
        renderClip: item.clip?.structured ? side => clipMaterial.render(item.clip, side, 'clipperText callout-content') : undefined});
      if (controls) main.append(controls);
    } else if (state.phase === 'answer' && state.can_edit !== false && !item.completed && item.multi_step && item.revealed) {
      staticStepBlanks(stem, item.interaction);
      const controls = selfAssessment(item, null, {disabled: !state.can_submit, reveal: revealCurrent, rate: rateCurrent,
        explanation: html(item.explanation_html)});
      if (controls) stem.closest('.multiStepPart').append(controls);
    } else if (state.phase === 'answer' && state.can_edit !== false && !item.completed && item.local_java) {
      const open = button(t('paper.openIdea'), 'primaryButton', openIdea);
      open.disabled = !state.can_submit;
      main.append(open, node('p', 'inputHint', t('paper.ideaCheckHint')));
    } else if (state.phase === 'answer' && state.can_edit !== false && !item.completed) {
      const editor = answerEditor(item, stem, item.answer, {formId: 'paperAnswerForm', inputId: 'paperAnswer', submitId: 'paperSubmit'}); input = editor.input;
      editor.form.append(editor.bottom); main.append(editor.form);
      const advance = () => {
        if (item.multi_step || state.mode === 'question') void submit(selected);
        else if (selected < state.items.length - 1) void select(selected + 1);
        else void submit();
      };
      const refresh = () => refreshSubmission(editor.submit, input, () => {
        if (busy) return;
        state.items[selected].unknown = true;
        advance();
      }, {disabled: !state.can_submit, voice: voiceAnswerPending(editor.form)});
      editor.form.addEventListener('voiceinputchange', refresh);
      input.addEventListener('input', () => { remember(true); refresh(); clearTimeout(saveTimer); saveTimer = setTimeout(() => { void flush().catch(error); }, 650); });

      editor.form.addEventListener('submit', event => {
        event.preventDefault();
        if (!editor.submit.disabled && editor.submit.type === 'submit') advance();
      });
      if (!state.can_submit) { if (input.questionControl) input.questionControl.setDisabled(true); else input.disabled = true; }
      refresh(); if (!document.hidden) since = performance.now();
      const controls = selfAssessment(item, input, {disabled: !state.can_submit,
        reveal: revealCurrent, rate: rateCurrent,
        explanation: item.revealed ? content(item, 'explanation', item.explanation_html) : null,
        renderClip: item.clip?.structured ? side => clipMaterial.render(item.clip, side, 'clipperText callout-content') : undefined});
      if (controls) main.append(controls);
      if (item.revealed) { editor.submit.hidden = true; if (input.questionControl) input.questionControl.setDisabled(true); else input.disabled = true; }
    } else if (!item.multi_step && item.interaction && item.interaction.type !== 'text') {
      main.append(questionInput(item.interaction, {id: 'paperReadAnswer', stem, value: item.answer, disabled: true, feedback: item.choice_feedback}).element);
    } else if (!item.multi_step && !item.self_rated_only && !item.local_java) {
      const answer = node('textarea', 'answerInput'); answer.value = item.answer; answer.disabled = true;
      answer.rows = 3; answer.setAttribute('aria-label', t('你的答案')); main.append(answer);
    }
    const audioTarget = input;
    audioControl = trainingAudio(item, {request, contentVersion: item.content_version,
      disabled: !audioTarget || !state.can_submit || item.revealed || busy,
      ...(audioTarget && (!item.interaction || item.interaction.type === 'text') ? {
        onTranscript: text => { audioTarget.value = text; audioTarget.dispatchEvent(new Event('input', {bubbles: true})); },
      } : {})});
    if (audioControl) stem.after(audioControl);
    let checkAnswer;
    if (item.result) {
      const points = pointAssessment(item.result.assessment_result, item.interaction); if (points) main.append(points);
      main.append(node('p', item.result.correct ? 'correctResult' : 'fieldError', t(item.result.correct ? 'training.correct' : 'training.incorrect')));
      if (!item.multi_step || !item.multi_step.steps.some(part => part.result?.reason)) {
        main.append(node('p', '', item.result.reason === '限时已到，本题未完成作答。' ? t('paper.unansweredTimeout') : item.result.reason));
      }
      if (item.completed && !item.self_rated_only && item.self_rating == null && item.result.reason !== '限时已到，本题未完成作答。') {
        void appendCarelessMark(main, item.content_context, item.result.correct);
      }
      const answerSide = document.createDocumentFragment();
      const cloze = item.clip?.structured && item.clip.type_id === 'excerpt-cloze';
      const reference = !cloze && referenceAnswer(item);
      if (reference) answerSide.append(reference);
      answerSide.append(answerCallouts(item, item.explanation_html || item.clip && !item.clip.structured ? content(item, 'explanation', item.explanation_html) : null, {
        answerOnly: cloze, renderClip: item.clip?.structured ? side => clipMaterial.render(item.clip, side, 'clipperText callout-content') : undefined}));
      const linkedPanels = item.multi_step?.finished ? [...main.querySelectorAll('.multiStepPart > .multiStepAnswer')] : [];
      checkAnswer = appendAnswerSide(main, answerSide, {collapsed: !cloze && !item.revealed && item.self_rating == null && canCheckAnswer(item.interaction), linkedPanels});
      const due = item.notebook ? item.notebook.due_at : item.result.due_at;
      if (item.notebook?.stopped) main.append(node('p', 'inputHint', t('training.stopped')));
      else if (due) main.append(node('p', 'inputHint', t('atomic.availableAt', {time: formatDate(due)})));
    }
    if (state.error) { main.append(node('p', 'fieldError', translateMessage(state.error))); if (state.phase === 'grading') main.append(button(t('training.retry'), 'primaryButton', () => submit(null, true))); }
    else if (state.phase === 'grading') main.append(node('p', '', t('paper.checking')));
    if (['cancelled', 'expired', 'conflict'].includes(state.phase)) main.append(node('p', '', t('paper.closed')));
    const navigation = node('div', 'stepNavigation');
    if (selected > 0) navigation.append(pageTurn(button(t('paper.previous'), 'secondaryButton', () => select(selected - 1)), 'ArrowLeft'));
    if (checkAnswer) navigation.append(checkAnswer);
    if (selected + 1 < state.items.length) navigation.append(pageTurn(button(t('paper.next'), 'secondaryButton', () => select(selected + 1)), 'ArrowRight'));
    navigation.append(anchor(t('paper.back'), href('/reviews'), 'secondaryButton'));
    if (state.phase === 'answer' || state.error && state.phase === 'grading') navigation.append(button(t('paper.cancel'), 'secondaryButton', async () => {
      if (!confirm(t('paper.cancelConfirm'))) return;
      try { remember(); await flush(); state = await post('cancel', {paper_id: state.id}); render(); } catch (failure) { error(failure); }
    }));
    main.append(navigation);
    focusLearningPage(main);
    if (item.result || item.revealed) {
      const peek = chunkPeek(item.memory_chunks, {topicId: item.content_context?.topic_id, version: item.content_version});
      if (peek) main.append(peek);
    }
  }
  return {inbox, open, stop};
}
