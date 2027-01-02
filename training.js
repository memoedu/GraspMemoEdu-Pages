import {focusLearningPage} from './focus-mode.js?v=8954db23b8b7c09c';
import {t, translateMessage, getLanguage} from './i18n.js?v=8954db23b8b7c09c';
import {ideaSetupHash, ideaSetupLink} from './idea-setup.js?v=8954db23b8b7c09c';
import {localHyperskill} from './hyperskill.js?v=8954db23b8b7c09c';
import {answerDraft, refreshSubmission, bindSubmissionShortcut, setSubmissionLabel, confirmEmptySubmission, answerEmpty, questionInput} from './question-input.js?v=8954db23b8b7c09c';
import {createLearningCache} from './learning-cache.js?v=8954db23b8b7c09c';
import {catalogCard, catalogView, catalogPath, workspaceLayout} from './catalog-workspace.js?v=8954db23b8b7c09c';
import {helpableContent} from './content-report.js?v=8954db23b8b7c09c';
import {canCheckAnswer, ratingChoices, selfAssessmentChoices, showAnswerButton} from './self-assessment.js?v=8954db23b8b7c09c';
import {evidenceAccess, pointAssessment} from './point-assessment.js?v=8954db23b8b7c09c';
import {prerequisiteStudy} from './memory-chunk.js?v=8954db23b8b7c09c';
import {focusContentTarget, mountFieldReferences} from './topic-content.js?v=8954db23b8b7c09c';
import {learningHint} from './beginner-hints.js?v=8954db23b8b7c09c';
import {trainingNotebook} from './training-notebook.js?v=8954db23b8b7c09c';

import {attachCodeExercise, attachCodeExerciseGroup} from './code-workbench.js?v=8954db23b8b7c09c';
import {mountCodeBlocks} from './code-blocks.js?v=8954db23b8b7c09c';
import {codeDiagnostics, codeProgramLayout, mountCodeProject, newCodeProject} from './code-project.js?v=8954db23b8b7c09c';
import {bindCodeProblem, errorHelp} from './code-assistant.js?v=8954db23b8b7c09c';

const node = (tag, cls = '', text) => { const n = document.createElement(tag); n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const button = (text, cls, action) => { const n = node('button', cls, text); n.type = 'button'; n.addEventListener('click', action); return n; };
const encode = encodeURIComponent;
const query = fields => new URLSearchParams(fields).toString();
const ratingKeys = ['', 'training.again', 'training.hard', 'training.good', 'training.easy', 'training.retire'];
import {answerEditor, practiceTask, readerContent, readerFrame, readerStepTitle, readingBlockTitle, renderReaderStep, readerHistoryGroup, readerProgress, readerNavigation, renderReviewReader} from './learning-ui.js?v=8954db23b8b7c09c';
import {setQuestionTools} from './question-tools.js?v=8954db23b8b7c09c';
import {voiceAnswerPending} from './voice-input.js?v=8954db23b8b7c09c';
import {questionWhiteboard} from './whiteboard-answer.js?v=8954db23b8b7c09c';
import {checkpointWhiteboard} from './whiteboard.js?v=8954db23b8b7c09c';
import {rubberDuck} from './rubber-duck.js?v=8954db23b8b7c09c';

import {examLinks, examView} from './training-exam.js?v=8954db23b8b7c09c';

export function createTrainingView(bridge) {
  let exam = null;
  const {root, request, href, formatDate, getAccess, topicBody} = bridge;
  const workbenchOwner = () => JSON.stringify([bridge.getApiOrigin?.() || location.origin, getAccess()?.learner_id]);
  function settled(previous, next) {
    const access = getAccess();
    if (previous.attempt_id !== next.attempt_id || previous.phase === 'done' || next.phase !== 'done') return;
    const result = next.result;
    const wrong = result?.correct === false;
    const messages = [];
    if (wrong) messages.push(t('beginner.incorrect'));
    const stopped = result?.stopped && result.stop_requested;
    const added = next.in_error_notebook && !previous.in_error_notebook;
    const scheduled = result?.scheduled;
    if (stopped) messages.push(t('beginner.trainingStopped'));
    else if (added) messages.push(t('beginner.notebook'));
    else if (scheduled) messages.push(t('beginner.trainingScheduled'));
    else if (!wrong) messages.push(t('beginner.trainingCompleted'));
    const tone = wrong ? 'incorrect' : stopped ? 'warning' : 'success';
    learningHint(access, messages.join(' '), `training:${next.attempt_id}`, tone);
  }
  const readerTemplate = document.getElementById('appLayout').cloneNode(true);
  let cacheAccess = getAccess();
  const cache = createLearningCache();
  let epoch = 0, selection = 0, timer = null, group = null, current = null, sidebar, main;
  let elapsed = 0, activeSince = null, clockKey = null, visibilityHandler = null;
  let reader = null;
  let outlineControl = null;
  let embedded = null;
  let mathStyle = null;
  let selectedRoot = null;
  const expandedCatalog = new Map();
  let reviewCard = false, reviewQuestion = null;
  let reviewFromBank = false;
  let reviewCourse = null;
  let fieldFocus = null;
  let selectedIntroduction = null;
  const attempts = new Map(), histories = new Map(), opening = new Map();
  let validationTimer = null;
  let writes = 0, change = 0;
  const key = (kind, id) => `graspmemoedu:training:${cacheAccess?.learner_id}:${kind}:${id}`;
  const read = (kind, id) => cache.read(localStorage, key(kind, id));
  const save = (kind, id, value) => cache.write(localStorage, key(kind, id), value);
  const alive = (e, s = selection) => e === epoch && s === selection;
  const answerKey = value => value.multi_step ? `${value.attempt_id}:${value.multi_step.current_step_id || 'done'}` : value.attempt_id;
  const answerDisclosureKey = attemptId => key('answer-expanded', attemptId);
  const link = (label, path, cls = '') => { const a = node('a', cls, label); a.href = href(path); return a; };
  const bankPath = bank => `/banks/${encode(bank)}${selectedRoot ? '?root=' + encode(selectedRoot) : ''}`;
  const groupPath = (bank, id, question, rootId = reviewCard && !reviewFromBank ? null : selectedRoot) => {
    const params = new URLSearchParams();
    if (question) params.set('question', question);
    if (rootId) params.set('root', rootId);
    return `/banks/${encode(bank)}/${encode(id)}${params.size ? '?' + params : ''}`;
  };
  const readBank = (id, rootId, options) => request('training/bank?' + query({bank_id: id, ...(rootId ? {root_id: rootId} : {})}), options);
  function bankWorkspace(bank, rootId) {
    const count = bank.groups.reduce((n, g) => n + g.question_count, 0);
    const completed = bank.groups.reduce((n, g) => n + (g.completed_count || 0), 0);
    const containers = bank.groups.filter(g => g.id !== rootId && !(g.id === bank.id && !g.parent_id)
      && bank.groups.some(child => child.parent_id === g.id));
    const groupTasks = bank.groups.filter(g => g.question_count || g.introduction_count).map(g => ({id: g.id, topic_id: g.id, type: 'Lesson',
      dependency_node_id: `group:${bank.id}:${g.id}`,
      title: g.title, topic_kind: g.question_count ? 'lesson' : 'introduction',
      status: g.completed ? 'completed' : g.completed_count || g.oj_status?.submitted_count ? 'in_progress' : 'not_started', completed_at: g.completed_at,
      result: g.completed ? 'completed' : null,
      dependency_ready: g.dependency_ready, prerequisites: g.prerequisites, prerequisite_details: g.prerequisite_details,
      point_prerequisites: g.point_prerequisites,
      question_count: g.question_count, progress: g.progress ?? (g.question_count ? g.completed_count / Math.max(1, g.assessable_count ?? g.question_count) * 100 : 0)}));
    const data = {course: {id: bank.id, title: bank.title, root_id: rootId, progress: count ? completed / count * 100 : 0},
      tasks: groupTasks.filter(g => g.status !== 'completed'),
      history: groupTasks.filter(g => g.status === 'completed').sort((a, b) => (b.completed_at || '').localeCompare(a.completed_at || '')),
      pending_hierarchy: containers.map(g => ({...g, parent_id: containers.some(parent => parent.id === g.parent_id) ? g.parent_id : null,
        topic_ids: bank.groups.filter(child => (child.question_count || child.introduction_count)
        && (child.id === g.id || child.parent_id === g.id && !containers.some(c => c.id === child.id))).map(child => child.id)}))};
    const view = {training: true, label: t('training.groups'), startLabel: t('training.start'),
      sourceOrder: bank.groups.map(g => g.id),
      target: task => groupPath(bank.id, task.id, null, rootId)};
    return {data, view, count};
  }
  function bankReviewPath(item, rootId) {
    const params = new URLSearchParams({review: '1', bank_review: '1'});
    if (item.attempt_id) params.set('attempt', item.attempt_id);
    return groupPath(item.bank_id, item.group_id, item.question_id, rootId) + '&' + params;
  }
  async function renderPending(pending, id, rootId, renderTask, {includeReviews = false} = {}) {
    const bank = await readBank(id, rootId, {fresh: true});
    const {data, view} = bankWorkspace(bank, rootId);
    bridge.taskTree(pending, data, {...view, renderTask: task => renderTask(task, view)});
    const reviews = document.createDocumentFragment();
    if (includeReviews) for (const item of bank.reviews?.items || []) {
      const task = {...item, type: 'Review', id: item.question_id,
        start_href: '#' + bankReviewPath(item, rootId)};
      reviews.append(renderTask(task, {review: true}));
    }
    pending.prepend(reviews);
  }
  function remember(value) {
    const previous = value?.attempt_id && attempts.get(value.attempt_id);
    if (previous?.multi_step && answerKey(previous) !== answerKey(value)) {
      for (const kind of ['draft', 'submission', 'elapsed']) save(kind, answerKey(previous), null);
      if (clockKey === answerKey(previous)) { activeSince = null; startClock(value); }
    }
    if (value?.attempt_id) {
      attempts.set(value.attempt_id, value);
      if (embedded && group?.reader_states && value.version === group.version &&
          value.bank_id === group.bank_id && value.group_id === group.id) {
        group.reader_states[value.question_id] = value;
      }
    }
    return value;
  }
  async function ensureAttempt(id) {
    const value = attempts.get(id);
    if (!value?.preview) return;
    if (opening.has(id)) return opening.get(id);
    const e = epoch;
    const task = request('training/open', {method: 'POST', body: {request_id: id,
      bank_id: value.bank_id, group_id: value.group_id, question_id: value.question_id}}).then(next => {
      if (e !== epoch || cacheAccess?.learner_id !== getAccess()?.learner_id) throw Error(t('review.invalidState'));
      remember(next);
      const q = group.questions.find(q => q.id === next.question_id);
      if (q) q.latest_attempt_id = next.attempt_id;
      if (current?.attempt_id === id) current = next;
      if (next.version !== value.version) throw Error(t('review.invalidState'));
    }).finally(() => opening.delete(id));
    opening.set(id, task);
    return task;
  }
  const post = async (name, body, options = {}) => {
    const e = epoch, prior = attempts.get(body.attempt_id);
    writes++; change++;
    try {
      const fromPreview = prior?.preview && ['submit', 'local-submit'].includes(name);
      if (fromPreview) {
        const {bank_id, group_id, question_id, version} = prior;
        body = {...body, preview: {bank_id, group_id, question_id, version}};
      } else if (body.attempt_id) await ensureAttempt(body.attempt_id);
      const next = await request(`training/${name}`, {method: 'POST', body, ...options});
      if (e !== epoch || cacheAccess?.learner_id !== getAccess()?.learner_id) return next;
      remember(next);
      if (fromPreview) {
        const question = group.questions.find(q => q.id === next.question_id);
        if (question) question.latest_attempt_id = next.attempt_id;
      }
      if (next.phase === 'done' && prior && prior.phase !== 'done') {
        const q = group?.questions.find(q => q.id === next.question_id && q.latest_attempt_id === next.attempt_id);
        if (q) {
          q.completed = true;
          if (q.completed_count !== null) q.completed_count = (q.completed_count || 0) + 1;
          q.latest_attempt_phase = 'done';
          renderSidebar();
        }
      }
      return next;
    } finally { writes--; change++; }
  };
  function flushClock() {
    if (activeSince !== null) elapsed += performance.now() - activeSince;
    activeSince = null;
    if (clockKey) save('elapsed', clockKey, String(Math.min(86400000, Math.round(elapsed))));
    return Math.min(86400000, Math.round(elapsed));
  }
  function startClock(state) {
    clockKey = answerKey(state); elapsed = Number(read('elapsed', clockKey)) || 0;
    activeSince = state.phase === 'answer' && !state.submission_id && !document.hidden ? performance.now() : null;
  }
  function stop(keepFrame = false) {
    exam?.stop(); exam = null;
    outlineControl?.dispose(); outlineControl = null;
    flushClock(); clockKey = null; ++epoch; ++selection; clearTimeout(timer);
    if (visibilityHandler) document.removeEventListener('visibilitychange', visibilityHandler);
    visibilityHandler = null; group = current = selectedIntroduction = null;
    clearTimeout(validationTimer); attempts.clear(); histories.clear(); opening.clear();
    if (embedded) setQuestionTools(embedded.toolAnchor);
    const frame = keepFrame ? reader?.frame : null;
    if (frame) frame.inert = true;
    reader?.destroy(keepFrame); reader = null;
    reviewCard = false; reviewQuestion = null; reviewCourse = null; reviewFromBank = false;
    fieldFocus = null;
    mathStyle?.remove(); mathStyle = null; embedded = null;
    return frame ? () => frame.remove() : null;
  }
  function error(container, failure, retry) {
    container.querySelector('.trainingConnection')?.remove();
    container.querySelector('.trainingError')?.remove();
    const box = node('div', 'trainingError'); box.setAttribute('role', 'alert');
    box.append(node('p', 'fieldError', translateMessage(failure.message)));
    if (retry) box.append(button(t('training.retry'), 'secondaryButton', retry));
    container.append(box);
  }
  async function open(path, params, workspace = null, continuing = false) {
    cacheAccess = getAccess();
    fieldFocus = params.has('field') ? {field: params.get('field'), anchor: params.get('anchor'),
      question: params.get('question'), attempt: params.get('attempt'), version: params.get('version')} : null;
    if (fieldFocus && (!fieldFocus.attempt || !fieldFocus.version || !fieldFocus.anchor || params.get('card') !== '1')) {
      throw new Error(t('reader.referenceUnavailable'));
    }
    reviewCard = params.get('review') === '1' || params.get('card') === '1';
    reviewFromBank = reviewCard && params.get('bank_review') === '1';
    reviewQuestion = reviewCard ? params.get('question') : null;
    reviewCourse = reviewCard && params.get('course') ? {course: params.get('course'), root: params.get('root')} : null;
    selectedRoot = reviewCard && !reviewFromBank ? null : params.get('root');
    const e = ++epoch; ++selection;
    if (!continuing) root.replaceChildren(node('p', '', t('training.loading')));
    const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
    if (parts.length === 1) {
      const data = workspace ? {banks: workspace.entries} : await request('training/catalog'); if (e !== epoch) return;
      const bankCard = (bank, rootId = bank.root_id || null) => {
        const card = catalogCard(bank);
        card.dataset.bankId = bank.id;
        card.dataset.dependencyReady = String(bank.dependency_ready !== false);
        const target = catalogPath('banks', bank.id, rootId);
        card.append(link(t('training.train'), workspace ? workspace.href(bank.subject_id, target) : target,
          'primaryButton courseLearn'));
        return card;
      };
      const {heading, grid} = catalogView({title: t('training.banks'), entries: data.banks,
        renderEntry: bankCard, expanded: expandedCatalog, keyPrefix: 'select:bank',
        empty: () => bridge.emptyCatalog(workspace, 'training.empty')});
      root.replaceChildren(heading, grid); grid.before(bridge.taskVisibilityOptions(root, {showExpansion: false}));
    } else if (parts.length === 2) {
      const bank = await readBank(parts[1], selectedRoot); if (e !== epoch) return;
      const renderBank = bank => {
      const {data, view, count} = bankWorkspace(bank, selectedRoot);
      const {layout, tasks} = workspaceLayout(bridge.courseSidebar(data,
        {training: true, href: bankPath(bank.id), questionCount: count}));
      const pending = node('section', 'incompleteTasks'); pending.setAttribute('aria-label', t('training.groups'));
      tasks.append(bridge.taskVisibilityOptions(tasks));
      if (getAccess()?.role === 'account') tasks.append(examLinks(bank, link, groupPath));
      if (bank.reviews) tasks.append(renderReviews(bank.reviews, selectedRoot));
      const historyList = node('section', 'completedTasks'); historyList.setAttribute('aria-label', t('portal.completed.tasks.68'));
      tasks.append(pending, historyList);
      root.replaceChildren(layout);
      bridge.taskTree(pending, data, view);
      bridge.renderHistory(data, historyList, view);
      if (!data.tasks.length) pending.append(node('p', 'portalEmpty', t(data.history.length ? 'portal.all.current.tasks.in.this.course.are.complete.65' : 'training.empty')));
      };
      renderBank(bank);
      const signature = value => JSON.stringify([value.reviews, value.groups.map(g => [g.id, g.completed_count, g.completed_at,
        g.dependency_ready, g.prerequisites, g.point_prerequisites?.map(p => [p.id, p.ready, p.reason])])]);
      let lastSignature = signature(bank);
      const validateBank = async () => {
        try {
          if (e !== epoch || document.hidden || writes || root.inert) return;
          const next = await readBank(parts[1], selectedRoot, {fresh: true});
          if (e !== epoch || signature(next) === lastSignature) return;
          const expanded = [...root.querySelectorAll('.portalTask')].filter(c => c.querySelector('.taskToggle[aria-expanded="true"]')).map(c => c.dataset.taskId);
          lastSignature = signature(next); renderBank(next);
          for (const card of root.querySelectorAll('.portalTask')) if (expanded.includes(card.dataset.taskId)) {
            card.querySelector('.taskToggle')?.setAttribute('aria-expanded', 'true');
            const details = card.querySelector('.taskDetails'); if (details) details.hidden = false;
          }
        } catch (failure) { if (e === epoch) error(root, failure); }
        finally { if (e === epoch) validationTimer = setTimeout(validateBank, 5000); }
      };
      validationTimer = setTimeout(validateBank, 5000);
    } else if (parts.length === 3 && params.get('exam') === '1') {
      exam = examView({root, request, node, button, bank_id: parts[1], group_id: parts[2],
        back: link('← ' + t('training.back'), bankPath(parts[1]), 'textButton')});
      await exam.open();
    } else if (parts.length === 3) {
      const nextGroup = await request('training/group?' + query({bank_id: parts[1], group_id: parts[2], reader: 1}));
      if (e !== epoch) return;
      group = cardGroup(nextGroup);
      for (const value of Object.values(nextGroup.reader_states || {})) remember(value);
      for (const [id, value] of Object.entries(nextGroup.reader_histories || {})) histories.set(id + ':0', value);
      mathStyle = node('style'); mathStyle.id = 'trainingMathStyle'; mathStyle.textContent = group.math_css; document.head.append(mathStyle);
      reader = readerFrame(readerTemplate, 'training');
      const refs = reader.refs;
      sidebar = refs.historyPanel; main = refs.stepCard;
      main.dataset.codeGroup = JSON.stringify([group.bank_id, group.id]);
      root.hidden = true; root.after(reader.frame); document.body.classList.add('topicPage');
      refs.loadingState.hidden = true; refs.courseShell.hidden = false;
      const back = reviewCourse ? catalogPath('courses', reviewCourse.course, reviewCourse.root)
        : reviewCard && !reviewFromBank ? '/reviews' : bankPath(group.bank_id);
      refs.topicHomeLink.href = href(back);
      refs.topicHomeLink.textContent = reviewCourse ? t('nav.backHome') : '← ' + t(reviewCard && !reviewFromBank ? 'paper.back' : 'training.back');
      refs.topicFeedbackButton.hidden = true;
      refs.lessonTitle.textContent = reviewCard ? group.questions[0].title : group.title;
      reader.frame.querySelector('.eyebrow').textContent = t(reviewCard ? 'paper.title' : group.questions.length ? 'lesson.topic' : 'reader.introductionTask');
      reader.frame.querySelector('.lessonToolbar').hidden = true;
      renderSidebar();
      visibilityHandler = () => {
        flushClock();
        if (!document.hidden && current?.phase === 'answer' && !current.submission_id) activeSince = performance.now();
      };
      document.addEventListener('visibilitychange', visibilityHandler);
      const selected = group.questions.find(q => q.id === params.get('question')) || group.questions[0];
      const intro = group.introductions?.find(i => i.id === params.get('introduction'))
        || (!params.has('question') && group.content_order?.[0]?.type === 'introduction'
          ? group.introductions.find(i => i.id === group.content_order[0].id) : null);
      if (intro) selectIntroduction(intro.id);
      else if (selected) await select(selected.id, !params.has('attempt') && params.get('review') === '1'
        && (Boolean(reviewCourse) || !(selected.latest_attempt_mode === 'review' && selected.latest_attempt_phase !== 'done')),
        reviewCard ? params.get('attempt') : null);
      scheduleValidation();
      return true;
    } else throw new Error(t('portal.this.page.does.not.exist.24'));
  }
  function cardGroup(source) {
    if (embedded && source.version !== embedded.reference.version) throw new Error('题库内容版本已更新，请重新加载 Topic。');
    if (!reviewCard) return source;
    const selected = source.questions.find(question => question.id === reviewQuestion);
    if (!selected) throw new Error(t('portal.this.page.does.not.exist.24'));
    return {...source, questions: [selected], introductions: [],
      content_order: [{type: 'question', id: selected.id}]};
  }
  function introductionTitle(intro) {
    return readingBlockTitle(intro, {readingOnly: !group.questions.length});
  }
  function renderSidebar() {
    if (embedded) {
      if (!embedded.practicePickers) return;
      const {reference, practicePickers, guidance, progress} = embedded;
      const completed = new Set(reference.completed_ids);
      const codeIds = new Set(reference.code_ids);
      const questions = new Map(group.questions.map(question => [question.id, question]));
      const order = group.content_order || group.questions.map(question => ({type: 'question', id: question.id}));
      const exerciseIds = order.filter(item => item.type === 'question').map(item => item.id);
      for (const [kind, selector] of Object.entries(practicePickers)) {
        const ids = exerciseIds.filter(id => codeIds.has(id) === (kind === 'code'));
        const placeholder = node('option', '', t(ids.length ? 'training.selectPractice' : 'training.emptyPracticeCategory'));
        placeholder.disabled = true;
        placeholder.value = '';
        selector.replaceChildren(placeholder, ...ids.map(id => {
          const title = questions.get(id).title;
          const option = node('option', '', completed.has(id) ? title + ' · ' + t('已完成') : title);
          option.value = id;
          return option;
        }));
        selector.disabled = !ids.length;
        selector.value = !selectedIntroduction && ids.includes(current?.question_id) ? current.question_id : '';
      }
      for (const control of guidance.children) {
        control.setAttribute('aria-pressed', String(control.dataset.introductionId === selectedIntroduction));
      }
      progress.hidden = !reference.required_ids.length;
      const status = t(reference.ready && completed.size < reference.required_ids.length
        ? 'training.practiceRecordPreserved' : 'training.practiceProgress', {
        done: completed.size, total: reference.required_ids.length,
      });
      if (progress.textContent !== status) progress.textContent = status;
      const selected = selectedIntroduction ? 'introduction:' + selectedIntroduction :
        current ? 'question:' + current.question_id : null;
      if (selected) embedded.onSelect?.(selected);
      return;
    }
    if (reviewCard) {
      const question = group.questions[0];
      renderReviewReader(reader.refs, {items: [{...question, completed: current?.phase === 'done',
        answer: current?.answer, result: current?.result, in_queue: current?.in_queue}], phase: current?.phase,
        onSelect: () => { if (current) renderQuestion(); }});
      return;
    }
    sidebar.replaceChildren();
    group.questions.forEach((q, index) => {
      const {group: section, items} = readerHistoryGroup({contentId: q.id,
        title: t('training.exercise', {number: index + 1}),
        status: q.oj_status?.accepted ? t('training.ojAccepted') : q.oj_status?.submitted ? t('training.ojSubmitted') : q.completed ? q.completed_count ? t('training.completed', {count: q.completed_count}) : t('portal.completed.6') : t('training.unanswered'),
        className: q.completed ? 'completed' : '', items: [{label: q.title, className: 'trainingQuestionLink',
          onSelect: () => select(q.id), dataset: {questionId: q.id},
          selected: current?.question_id === q.id && (current.preview || current.attempt_id === q.latest_attempt_id)}]});
      sidebar.append(section);
      if (current?.question_id === q.id && getAccess()?.features?.includes('review_history')) void loadHistory(items, epoch, selection, q.id);
    });
    for (const intro of group.introductions || []) {
      const label = introductionTitle(intro);
      const {group: section} = readerHistoryGroup({contentId: intro.id, title: label,
        status: selectedIntroduction === intro.id ? t('阅读中') : '', items: [{
          label, className: 'trainingIntroductionLink', onSelect: () => selectIntroduction(intro.id),
          dataset: {introductionId: intro.id}, selected: selectedIntroduction === intro.id}]});
      sidebar.append(section);
    }
    if (group.content_order) for (const item of group.content_order) {
      const section = [...sidebar.children].find(n => n.dataset.contentId === item.id);
      if (section) sidebar.append(section);
    }
    const completed = group.questions.filter(q => q.completed).length;
    const questionHref = bridge.readerHref || href;
    readerProgress(reader.refs, {label: t('reader.modulesCompleted', {completed, total: group.questions.length}),
      status: t(completed === group.questions.length ? 'training.finished' : 'training.inProgress'),
      hidden: group.questions.length === 0, percent: Math.round(100 * completed / (group.questions.length || 1)),
      segments: group.questions.map((q, index) => ({
        title: `${t('training.exercise', {number: index + 1})} · ${q.title}`,
        status: q.completed ? 'completed' : q.latest_attempt_id ? 'in_progress' : 'not_started',
        href: questionHref(groupPath(group.bank_id, group.id, q.id)),
        current: current?.question_id === q.id,
      }))});
  }
  function navigationFor(id, primary, extra = []) {
    if (embedded && reviewCard) {
      readerNavigation(main, {primary, extra, idPrefix: 'training'});
      return;
    }
    const order = group.content_order || group.questions.map(q => ({type: 'question', id: q.id}));
    const index = order.findIndex(item => item.id === id);
    const page = item => {
      if (!item) return null;
      const items = item.type === 'introduction' ? group.introductions : group.questions;
      return {...items.find(value => value.id === item.id), kind: item.type};
    };
    if ((reviewCourse || reviewFromBank) && current?.phase === 'done' && !primary) {
      const back = reviewCourse ? link(t('nav.backHome'), catalogPath('courses', reviewCourse.course, reviewCourse.root), 'primaryButton')
        : link(t('training.back'), bankPath(group.bank_id), 'primaryButton');
      back.addEventListener('click', () => bridge.progressChanged());
      primary = bridge.completionAction?.(back, {review: true}) ?? back;
    }
    if (!reviewCard && !embedded && !primary && group.questions.length && group.questions.every(q => q.completed)
        && (!current || current.phase === 'done')) {
      const finish = button(t('training.finishLearning'), 'primaryButton trainingFinish', () => {
        bridge.progressChanged();
        bridge.completeGroup(group.bank_id, group.id, selectedRoot);
      });
      const complete = bridge.completionAction?.(finish) ?? finish;
      if (index < order.length - 1) extra.push(complete);
      else primary = complete;
    }
    if (!embedded && !reviewCard && !group.questions.length && index === order.length - 1 && bridge.completionAction) {
      const finish = link(t('training.back'), bankPath(group.bank_id), 'primaryButton');
      primary = bridge.completionAction(finish);
    }
    readerNavigation(main, {previous: index > 0 ? page(order[index - 1]) : null, next: index >= 0 ? page(order[index + 1]) : null,
      idPrefix: 'training', primary, nextAsPrimary: order[index]?.type === 'introduction', extra,
      allowNextWithPrimary: !reviewCard,
      titleOf: page => page.kind === 'introduction' ? introductionTitle(page) : readerStepTitle(page),
      ...(embedded ? {previousLabel: 'training.previousPractice', nextLabel: 'training.nextPractice'} : {}),
      onSelect: page => page.kind === 'introduction' ? selectIntroduction(page.id) : select(page.id)});
  }
  function selectIntroduction(id) {
    const intro = group.introductions?.find(i => i.id === id); if (!intro) return;
    outlineControl?.dispose(); outlineControl = null;
    flushClock(); clockKey = null; clearTimeout(timer); ++selection; current = null;
    selectedIntroduction = id; reader.closeOnMobile(); renderSidebar();
    const step = {...intro, kind: 'introduction'};
    const currentGroup = group, learner = getAccess()?.learner_id;
    const readingTools = topicBody || {
      key: JSON.stringify(['bank-body', bridge.getApiOrigin?.() || location.origin, learner, group.bank_id, group.id]),
      request, current: () => group === currentGroup && getAccess()?.learner_id === learner,
    };
    const title = introductionTitle(intro);
    renderReaderStep(main, step, {titleId: 'trainingStepTitle', title, counter: t('阅读'),
      toolAnchor: embedded?.toolAnchor ?? main, topicBody: readingTools});
    reader.refs.footerPosition.textContent = title; reader.refs.saveStatus.textContent = '';
    if (!embedded) history.replaceState(null, '', (bridge.readerHref || href)(
      groupPath(group.bank_id, group.id) + (selectedRoot ? '&' : '?') + 'introduction=' + encode(id)));
    navigationFor(id);
  }
  async function select(questionId, fresh = false, attemptId = null) {
    outlineControl?.dispose(); outlineControl = null;
    flushClock(); clockKey = null; clearTimeout(timer);
    const anchor = embedded?.toolAnchor ?? main;
    // While the next question loads, the open board still belongs to the previous page.
    // The selection guard prevents old answer actions and setQuestionTools swaps the board on arrival.
    if (!anchor.parentElement?.querySelector('.whiteboardPanel:not([hidden])')) {
      setQuestionTools(anchor, undefined, undefined, topicBody);
    }
    reader.closeOnMobile();
    selectedIntroduction = null;
    const e = epoch, s = ++selection, q = group.questions.find(q => q.id === questionId);
    try {
      const previous = attemptId || (!fresh && q.latest_attempt_id);
      let state;
      if (!fresh && !fieldFocus) state = previous ? attempts.get(previous) : group.reader_states?.[questionId];
      if (!state) main.replaceChildren(node('p', '', t('training.loading')));
      if (!state && previous) state = await request('training/state?' + query({attempt_id: previous}), {fresh: Boolean(fieldFocus)});
      else if (!state) {
        const openKey = `${group.bank_id}:${group.id}:${questionId}:open`;
        const requestId = read('submission', openKey) || crypto.randomUUID();
        save('submission', openKey, requestId);
        state = await post('open', {request_id: requestId, bank_id: group.bank_id, group_id: group.id, question_id: questionId});
        if (!alive(e, s)) return;
        save('submission', openKey, null); q.latest_attempt_id = state.attempt_id;
      }
      if (!alive(e, s)) return;
      if (state.bank_id !== group.bank_id || state.group_id !== group.id || state.question_id !== questionId) throw new Error(t('portal.this.page.does.not.exist.24'));
      if (fieldFocus && (fieldFocus.attempt !== state.attempt_id || fieldFocus.question !== state.question_id
          || fieldFocus.version !== state.version || !state.field_references?.[fieldFocus.field]?.anchors.includes(fieldFocus.anchor))) {
        throw new Error(t('reader.referenceUnavailable'));
      }
      if (!embedded && !fieldFocus) {
        const card = new URLSearchParams({card: '1', attempt: state.attempt_id});
        if (reviewFromBank) card.set('bank_review', '1');
        if (reviewCourse) {
          card.set('course', reviewCourse.course);
          if (reviewCourse.root) card.set('root', reviewCourse.root);
        }
        history.replaceState(null, '', (bridge.readerHref || href)(groupPath(group.bank_id, group.id, questionId)
          + (reviewCard ? '&' + card : '')));
      }
      current = remember(state); startClock(state); renderSidebar(); renderQuestion();
      if (fieldFocus) {
        const field = [...main.querySelectorAll('[data-reference-field]')].find(el => el.dataset.referenceField === fieldFocus.field);
        if (field) {
          field.dataset.sourceAnchor = fieldFocus.anchor;
          focusContentTarget(main, field);
        }
        fieldFocus = null;
      }
    } catch (failure) { if (alive(e, s)) error(main, failure, () => select(questionId, fresh, attemptId)); }
  }
  function renderQuestion({revealAnswer = false} = {}) {
    clearTimeout(timer);
    outlineControl?.dispose(); outlineControl = null;
    const state = current, e = epoch, s = selection;
    const outline = state.question.interaction?.type === 'rubber_duck' && state.outline;
    remember(state);
    if (reviewCard) renderSidebar();
    const index = group.questions.findIndex(q => q.id === state.question_id);
    const reportContext = {topic_id: 'training.' + state.bank_id, bank_id: state.bank_id,
      group_id: state.group_id, question_id: state.question_id};
    const result = state.phase === 'done' ? state.result : null;
    const feedback = result && !outline ? {correct: Boolean(result.stop_requested || result.self_rating > 1 || result.correct),
      title: result.proof_ratings ? t('training.proofRecorded', {count: Object.keys(result.proof_ratings).length})
        : result.stop_requested ? t('training.stopped') : result.self_rating && !state.multi_step ? t('training.selfResult', {rating: t(ratingKeys[result.self_rating])}) : t(result.correct ? 'training.correct' : 'training.incorrect'),
      reason: state.multi_step ? null : result.reason, details: [
        state.stopped && !result.stop_requested ? t('training.stopped') : result.practice_only && !state.stopped ? t('training.practice') : null,
        state.in_queue ? t('review.pending') : null,
        state.due_at ? t('training.nextDue', {time: formatDate(state.due_at)}) : null]} : null;
    const viewing = () => alive(e, s) && current?.attempt_id === state.attempt_id &&
      current.multi_step?.current_step_id === state.multi_step?.current_step_id;
    const currentBoard = () => viewing() && current.phase === 'answer' && current.can_submit && !current.submission_id;
    // The first answer may use a preview until the submission creates its durable attempt.
    const canSubmit = !state.revealed && currentBoard();
    const whiteboard = !outline && !state.assessment && !state.academy && questionWhiteboard({
      key: JSON.stringify([location.origin, getAccess()?.learner_id, state.bank_id, state.question_id]), question: state.question,
      round: state.attempt_id,
      historical: Boolean(group.questions[index]?.latest_attempt_id && group.questions[index].latest_attempt_id !== state.attempt_id),
      editable: Boolean(topicBody) || canSubmit, canSubmit,
      current: canSubmit ? currentBoard : viewing, language: getLanguage(), request,
      correct: result?.correct ?? state.multi_step?.steps?.[state.multi_step.current_index]?.result?.correct,
      submitted: state.answer_display ?? state.answer,
    });
    const disclosureKey = answerDisclosureKey(state.attempt_id);
    const {stem, checkAnswer} = renderReaderStep(main, {...state.question, kind: 'question', answer: state.answer, answer_display: state.answer_display,
      explanation_html: outline ? null : state.explanation_html, multi_step: state.multi_step}, {titleId: 'trainingStepTitle',
      title: state.assessment?.code?.tasks ? state.question.title : t('training.exercise', {number: index + 1}),
      whiteboard, topicBody,
      counter: embedded && reviewCard ? '' : t('reader.modulePosition', {current: index + 1, total: group.questions.length}), toolAnchor: embedded?.toolAnchor ?? main,
      showSubmittedInteraction: !outline && !state.assessment?.code && state.phase !== 'answer', submittedId: 'trainingSubmittedInteraction',
      showExplanation: !outline,
      collapseAnswer: !((reviewCourse || reviewFromBank) && bridge.extremeFocus?.()) && Boolean(result && !result.self_rating && !result.stop_requested) &&
        canCheckAnswer(state.question.interaction),
      answerDisclosure: {
        expanded: revealAnswer || cache.read(sessionStorage, disclosureKey) === 'true',
        onToggle: open => cache.write(sessionStorage, disclosureKey, open ? 'true' : null),
      },
      showAnswer: Boolean(!outline && state.answer_display && (state.phase === 'done' || state.proof_rubric?.length)), feedback, feedbackClass: 'trainingVerdict',
      markContext: result?.correct === false && !result.self_rating && !result.stop_requested && !result.proof_ratings ? reportContext : null,
      referenceSource: state, decorate: (body, kind) => {
        const field = kind === 'explanation' ? 'explanation_html' : 'html';
        mountFieldReferences(body, state.field_references?.[field], field);
        const blockKind = state.multi_step && kind === 'question' ? 'context' : kind;
        const reading = embedded?.topicId ? {reading_topic: embedded.topicId,
          reading_page: `bank-${kind === 'explanation' ? 'explanation' : 'question'}:${state.bank_id}:${state.group_id}:${state.question_id}`,
          reading_part: kind.startsWith('step:') ? kind : 'body'} : {};
        helpableContent(body, {...reportContext, ...reading}, `${blockKind}:${state.question_id}`, state.version);
        if (kind === 'question' && state.can_learn && !outline && !state.linked_points) {
          body.prepend(trainingNotebook(state, {access: getAccess(), async setEnrolled(enrolled) {
            const next = await post('notebook', {attempt_id: state.attempt_id, enrolled});
            if (!alive(e, s) || current?.attempt_id !== next.attempt_id) return null;
            // Update scheduling without replacing an active answer, its draft or timer.
            for (const key of ['in_error_notebook', 'awaiting_first_learning', 'can_review_early', 'due_at', 'stopped', 'mode']) {
              current[key] = next[key];
            }
            remember(current);
            if (current.phase === 'done') {
              current.result = next.result;
              renderQuestion();
            }
            return next;
          }}));
        }
        return body;
      }});
    const access = evidenceAccess(state.evidence_access, href, gap => prerequisiteStudy(gap.point_id, point => {
      const params = new URLSearchParams({study_point: point});
      if (!state.preview) {
        params.set('attempt_id', state.attempt_id);
        return request('training/state?' + params);
      }
      params.set('bank_id', state.bank_id); params.set('group_id', state.group_id);
      params.set('reader', '1'); params.set('study_question', state.question_id);
      return request('training/group?' + params);
    }, href('/topic/' + encodeURIComponent(gap.topic_id))));
    if (access) main.append(access);
    if (result?.assessment_result) {
      const assessed = pointAssessment(result.assessment_result, state.question.interaction);
      if (assessed) main.append(assessed);
    }
    reader.refs.footerPosition.textContent = t('reader.modulePosition', {current: index + 1, total: group.questions.length});
    reader.refs.saveStatus.textContent = state.preview ? '' : t(state.submission_status === 'pending' || state.submission_status === 'running' ? '答案已提交，正在判题' : '学习进度已保存');
    let primary; const extra = checkAnswer ? [checkAnswer] : [];
    if (state.phase === 'answer' && state.evidence_access?.unlocked === false) {
      navigationFor(state.question_id);
      return;
    }
    if (state.read_only && state.phase !== 'done' && !state.assessment?.code) {
      const spec = state.question.interaction;
      if (spec && spec.type !== 'text') main.append(questionInput(spec, {
        id: 'readOnlyAnswer', stem, disabled: true,
      }).element);
      main.append(node('p', 'inputHint', t('training.questionReadOnly')));
      navigationFor(state.question_id);
      return;
    }
    if (outline) {
      const signedIn = getAccess()?.role === 'account';
      outlineControl = rubberDuck(main, state, {
        signedIn, editable: state.can_submit && signedIn, request,
        scope: JSON.stringify(['rubber_duck', getAccess()?.learner_id, state.attempt_id]),
        async check(payload, {pending, signal}) {
          let next = pending ? state : await post('submit', payload);
          while (['pending', 'running'].includes(next.submission_status)) {
            await new Promise(resolve => setTimeout(resolve, 650));
            signal.throwIfAborted();
            next = await request('training/state?' + query({attempt_id: state.attempt_id}), {signal, fresh: true});
          }
          signal.throwIfAborted();
          if (!viewing()) throw new DOMException('Outline changed', 'AbortError');
          settled(current, next);
          current = remember(next);
          reader.refs.saveStatus.textContent = t('学习进度已保存');
          if (next.phase === 'done') {
            if (clockKey) { flushClock(); save('elapsed', clockKey, null); clockKey = null; }
            void refreshGroup(e, s).then(() => {
              if (viewing()) renderQuestion();
            }).catch(failure => { if (viewing()) error(main, failure); });
          }
          return next;
        }});
    } else if (state.assessment?.code) {
      const solution = main.querySelector('.referenceAnswerBody');
      if (solution) mountCodeBlocks(solution);
      const {target, openEditor} = webCodeAnswer(state, e, s, stem, revealAnswer);
      focusLearningPage(target, true);
      bindCodeProblem(stem, target, state.question);
      if (reviewCard && !embedded && state.phase === 'answer' && !state.read_only && state.can_submit) {
        primary = button(t('training.openEditor'), 'primaryButton', openEditor);
      }
      if (state.phase === 'answer' && !state.read_only && state.assessment.ide) {
        const box = node('div', 'webCodeActions');
        box.append(academyAnswer({...state, academy: state.assessment.ide}, e, s, box));
        target.append(box);
      } else if (state.phase === 'answer' && !state.read_only &&
          (state.assessment.official_idea || state.assessment.official_browser)) {
        officialHyperskillAnswer(state, e, s, target);
      }
    } else if (state.phase === 'answer' && state.retry && state.assessment?.ide) {
      main.append(...retryControls(state, e, s, () => chooseRetry(state, e, s, 'retry')));
      timer = setTimeout(() => pollAcademy(e, s, state), 1500);
    } else if (state.phase === 'answer' && state.assessment?.ide) {
      primary = academyAnswer({...state, academy:state.assessment.ide}, e, s);
    } else if (state.phase === 'answer' && (state.assessment?.official_idea || state.assessment?.official_browser)) {
      officialHyperskillAnswer(state, e, s);
    } else if (state.phase === 'answer' && state.assessment?.verified && state.retry) {
      if (state.assessment.feedback) main.append(node('p', 'inputHint', state.assessment.feedback));
      main.append(...retryControls(state, e, s, () => chooseRetry(state, e, s, 'retry')));
    } else if (state.phase === 'answer' && state.assessment && !state.assessment.verified) {
      main.append(node('p', 'inputHint', t('training.questionReadOnly')));
    } else if (state.phase === 'answer' && state.academy) {
      primary = academyAnswer(state, e, s);
    } else if (state.phase === 'answer') {
      const draftKey = answerKey(state);
      let savedPayload = null;
      try { savedPayload = JSON.parse(read('submission', draftKey)); } catch {}
      const draft = savedPayload?.answer || state.answer || read('draft', draftKey) || '';
      const verified = state.assessment?.verified;
      const question = verified ? {...state.question, interaction:state.assessment.interaction, max_answer_length:16384} : state.question;
      const {form, input, submit, bottom} = answerEditor(question, stem, draft,
        {formId: 'trainingAnswerForm', inputId: 'trainingAnswer', submitId: 'trainingSubmit',
          canSelfRate: state.can_self_rate && state.can_submit, topic: Boolean(embedded)});
      form.classList.add('trainingAnswerForm');
      const disable = value => { if (input.questionControl) input.questionControl.setDisabled(value); else input.disabled = value; };
      const pending = ['pending', 'running'].includes(state.submission_status);
      const failed = state.submission_status === 'error';
      let sending = false;
      const show = state.can_self_rate && showAnswerButton(() => send(true));
      if (show) extra.push(show);
      const refresh = () => {
        const voice = voiceAnswerPending(form);
        if (show) {
          show.hidden = voice || !answerEmpty(input) || Boolean(state.submission_id || savedPayload);
          show.disabled = sending || pending || !state.can_submit;
        }
        refreshSubmission(submit, input, () => send(false, true), {
          disabled: sending || pending || !state.can_submit, voice,
          status: pending ? t('training.checking') : failed || savedPayload ? t('training.retry') : '',
        });
      };
      disable(pending || failed || Boolean(savedPayload) || !state.can_submit);
      form.append(bottom); main.append(form); primary = submit;
      form.addEventListener('voiceinputchange', refresh);
      input.addEventListener('input', () => { save('draft', draftKey, answerDraft(input)); refresh(); });

      form.addEventListener('submit', event => {
        event.preventDefault();
        if (!submit.disabled && submit.type === 'submit') void send(false);
      });
      async function send(reveal, unknownAnswer = false) {
        if (sending) return;
        sending = true; const duration = flushClock();
        disable(true); refresh();
        try {
          let next;
          if (reveal) next = await post('reveal', {attempt_id: state.attempt_id,
            ...(state.multi_step ? {step_id: state.multi_step.current_step_id} : {})});
          else {
            const payload = savedPayload || {request_id: state.submission_id || crypto.randomUUID(), attempt_id: state.attempt_id, answer: unknownAnswer ? false : input.value, elapsed_ms: duration,
              ...(state.multi_step ? {step_id: state.multi_step.current_step_id} : {})};
            savedPayload = payload;
            save('submission', draftKey, JSON.stringify(payload));
            await checkpointWhiteboard(root);
            if (!alive(e, s)) return;
            next = await post(verified ? 'local-submit' : 'submit', payload);
            if (verified) save('submission', draftKey, null);
          }
          if (!alive(e, s)) return;
          showSubmission(state, next, e, s);
        } catch (failure) { if (alive(e, s)) {
          error(main, failure);
          sending = false;
          if (!savedPayload) disable(!state.can_submit);
          refresh(); if (!document.hidden && !savedPayload) activeSince = performance.now();
        } }
      }
      refresh();
      if (!state.can_submit) main.append(node('p', 'fieldError', t('training.noPermission')));
      if (state.error) main.append(node('p', 'fieldError', translateMessage(state.error)));
      if (pending) {
        const waiting = node('div', 'waiting'); waiting.setAttribute('role', 'status');
        waiting.append(node('span', 'spinner'), node('span', '', t('training.checking'))); main.append(waiting);
        timer = setTimeout(() => poll(e, s, state), 700);
      }
    }
    if (state.phase === 'done') {
      save('draft', state.attempt_id, null); save('submission', state.attempt_id, null); save('elapsed', state.attempt_id, null); clockKey = null;
      if (state.assessment?.checks.length) {
        const checks = node('ol', 'assessmentChecks');
        for (const item of state.assessment.checks) {
          const label = item.passed == null ? t('training.checkReceived') : t(item.passed ? 'training.correct' : 'training.incorrect');
          const row = node('li', '', label);
          if (item.feedback) row.append(node('p', 'inputHint', item.feedback));
          checks.append(row);
        }
        main.append(checks);
      }
    }
    if (state.proof_rubric?.length) {
      const form = node('form', 'proofAssessment'), controls = new Map();
      form.append(node('p', '', t('training.proofCriterionHelp')));
      const saved = read('proof-marks', state.attempt_id);
      let draft = {};
      try { draft = saved ? JSON.parse(saved) : {}; } catch {}
      const marks = state.result?.proof_ratings || draft;
      for (const criterion of state.proof_rubric) {
        const label = node('label', 'formField', criterion.criterion);
        const select = node('select');
        const skip = node('option', '', t('training.proofSkip')); skip.value = ''; select.append(skip);
        for (let rating = 1; rating <= 4; rating++) {
          const option = node('option', '', t(ratingKeys[rating]));
          option.value = String(rating); select.append(option);
        }
        select.value = marks[criterion.id] ? String(marks[criterion.id]) : '';
        const eligible = !state.evidence_access || state.evidence_access.eligible_point_ids.includes(criterion.point_id);
        select.disabled = state.phase === 'done' || !state.can_submit || !eligible;
        if (!eligible && state.phase !== 'done') label.append(node('small', 'inputHint', t('evidence.checkBlocked')));
        label.append(select); form.append(label); controls.set(criterion.id, select);
      }
      const values = () => Object.fromEntries([...controls].filter(([, c]) => !c.disabled && c.value).map(([id,c]) => [id, Number(c.value)]));
      if (state.phase === 'shown' && state.can_submit) {
        const submit = node('button', 'primaryButton', t('training.proofSubmit'));
        submit.type = 'submit'; form.append(submit);
        bindSubmissionShortcut(submit, null, {root: form});
        submit.disabled = Object.keys(values()).length === 0;
        form.addEventListener('change', () => {
          const chosen = values();
          save('proof-marks', state.attempt_id, JSON.stringify(chosen));
          submit.disabled = Object.keys(chosen).length === 0;
        });
        form.addEventListener('submit', async event => {
          event.preventDefault(); submit.disabled = true;
          try {
            const next = await post('proof-rating', {attempt_id: state.attempt_id, ratings: values()});
            save('proof-marks', state.attempt_id, null);
            if (!alive(e,s)) return;
            current = next; await refreshGroup(e,s); if (alive(e,s)) renderQuestion();
          } catch (failure) {
            if (alive(e,s)) { error(main, failure); submit.disabled = false; }
          }
        });
      }
      main.append(form);
    }
    if (!state.proof_rubric_count && !state.academy && !state.assessment && (state.phase === 'shown' || state.phase === 'done' && (state.result.self_rating || state.result.stop_requested))) {
      const ratings = selfAssessmentChoices(state, {canStop: true,
        selected: state.result?.stop_requested ? 5 : state.result?.self_rating,
        disabled: state.phase === 'done' || !state.can_self_rate || !state.can_submit,
        onRate: async rating => {
          try {
            const next = rating === 5 && !state.multi_step ? await post('stop', {attempt_id: state.attempt_id})
              : await post('rate', {attempt_id: state.attempt_id, rating, elapsed_ms: flushClock(),
                ...(state.multi_step ? {step_id: state.multi_step.current_step_id} : {})});
            if (!alive(e, s)) return;
            settled(state, next); current = next; await refreshGroup(e, s); if (alive(e, s)) renderQuestion();
          } catch (failure) { if (alive(e, s)) error(main, failure); }
        }});
      (state.phase === 'shown' && state.multi_step ? main.querySelector('.multiStepCurrent') : main).append(ratings);
    }
    if (state.phase === 'done' && state.can_learn && state.can_review_early) {
      const label = state.stopped ? 'training.tryAgain'
        : Date.parse(state.due_at) > Date.now() ? 'training.redo' : 'training.review';
      const redo = button(t(label), 'secondaryButton trainingRedo', () => select(state.question_id, true));
      redo.disabled = ['pending', 'running'].includes(state.submission_status); extra.push(redo);
    }
    navigationFor(state.question_id, primary, extra);
    focusLearningPage(main);
    if (revealAnswer) {
      const hints = state.assessment?.code && !state.has_reference_answer
        ? [...main.querySelectorAll('.practiceTask details')] : [];
      for (const hint of hints) hint.open = true;
      const answer = hints[0] || main.querySelector('.answerSide, .referenceAnswer') || main.querySelector('.trainingVerdict');
      answer?.scrollIntoView({block: state.assessment?.code ? 'start' : 'nearest'});
    }
  }
  async function chooseRetry(state, e, s, choice) {
    const showAnswer = choice !== 'retry' && Boolean(state.has_reference_answer || state.assessment?.code);
    const revision = choice === 'unknown' ? state.assessment.code.revision : state.retry.revision;
    const next = choice === 'show' && !state.has_reference_answer
      ? await request('academy/training/finish', {method: 'POST', body: {attempt_id: state.attempt_id}})
      : await post('retry', {attempt_id: state.attempt_id, choice, revision});
    if (!alive(e, s)) return;
    current = next;
    settled(state, next);
    if (next.phase === 'done') {
      flushClock();
      if (showAnswer) {
        cache.write(sessionStorage, answerDisclosureKey(next.attempt_id), 'true');
        renderQuestion({revealAnswer: true});
      }
      await refreshGroup(e, s);
      if (showAnswer) return;
    } else {
      save('draft', state.attempt_id, null);
      startClock(next);
    }
    if (alive(e, s)) renderQuestion();
  }
  function retryControls(state, e, s, retry) {
    const invoke = action => async () => {
      controls.forEach(control => { control.disabled = true; });
      try { await action(); }
      catch (failure) { if (alive(e, s)) error(main, failure); }
      finally { controls.forEach(control => { control.disabled = !state.can_submit; }); }
    };
    const controls = [button(t('training.tryAgain'), 'primaryButton', invoke(retry)),
      button(state.has_reference_answer ? t('reader.showAnswer') : t('academy.finish'),
        state.has_reference_answer ? 'secondaryButton showAnswer' : 'secondaryButton', invoke(() => chooseRetry(state, e, s, 'show')))];
    controls.forEach(control => { control.disabled = !state.can_submit; });
    return controls;
  }
  function webCodeAnswer(state, e, s, stem, revealAnswer) {
    const id = state.attempt_id, spec = state.assessment.interaction;
    const {bank_id, group_id, question_id} = state;
    const language = state.assessment.code.language;
    const java = /^java(?:17|25)?$/.test(language);
    const python = language === 'python3';
    const signedIn = getAccess()?.role === 'account';
    const disabled = !state.can_submit || !signedIn || state.read_only || state.phase !== 'answer' || Boolean(state.retry);
    const codeKey = 'code:' + id, stdinKey = 'stdin:' + id;
    const {tasks = [], previous} = state.assessment.code;
    const projectTasks = tasks.length > 1;
    const marked = [];
    if (tasks.length) {
      const panel = node('section', 'practiceTasks');
      const progress = projectTasks && node('h3', 'exampleExplanationHeader');
      if (progress) panel.append(progress);
      const update = () => {
        if (progress) progress.textContent = t('training.selfCheck', {done:marked.filter(c => c.checked).length,
          total:tasks.length});
      };
      for (const [index, task] of tasks.entries()) {
        let tick;
        if (projectTasks) {
          tick = node('input');
          tick.type = 'checkbox';
          tick.disabled = disabled;
          tick.setAttribute('aria-label', t('training.confirmTask', {number:index + 1}));
          const key = codeKey + ':task:' + index;
          tick.checked = Boolean(state.result?.correct) || read('draft', key) === '1';
          tick.addEventListener('change', () => {
            save('draft', key, tick.checked ? '1' : null);
            update(); refresh();
          });
          marked.push(tick);
        }
        panel.append(practiceTask(readerContent(task.html), task.hint && readerContent(task.hint),
          tick ? {checkbox: tick} : {title: t('training.instructions')}));
      }
      update();
      stem.after(panel);
    }
    // Early reviews use practice mode. Only the current attempt can supply a review draft.
    const review = (reviewCard && !(embedded && state.assessment.code.tasks)) || state.mode === 'review' || state.mode === 'practice';
    const questionKey = 'code:' + JSON.stringify([bank_id, group_id, question_id, language]);
    const draft = read('draft', codeKey) ?? (review ? null : read('draft', questionKey));
    const box = node('div', 'assessmentTraining codeExercise');
    box.dataset.questionTitle = state.question.title || '';
    const anchor = node('span');
    anchor.hidden = true;
    main.append(anchor);
    const stdin = node('textarea', 'answerInput'); stdin.rows = 2; stdin.maxLength = 4096;
    stdin.dataset.autocomplete = 'off';
    const initialInput = state.assessment.code.sample_input ?? (java || python ? spec?.samples?.[0]?.[0] ?? '' : '');
    stdin.value = read('draft', stdinKey) ?? initialInput;
    const label = node('label', 'formField', t('code.stdin')); label.append(stdin);
    const editorHost = node('div', 'codeExerciseEditor');
    const actions = node('div', 'webCodeActions'), output = node('section', 'webCodeOutput');
    output.setAttribute('aria-live', 'polite');
    const run = button(t('training.codeRun'), 'secondaryButton', () => perform('run'));
    const submit = button('', 'primaryButton', submitCode);
    const saveVersion = button(t('code.saveVersion'), 'secondaryButton codeExerciseSave', () => void saveDraft());
    const saveStatus = node('p', 'inputHint');
    saveStatus.setAttribute('role', 'status');
    const reset = button(t('code.resetWorkspace'), 'secondaryButton', () => {
      if (busy || disabled || !alive(e, s) || !window.confirm(t('code.confirmExercise'))) return;
      // Persist an explicit starter so an older saved version cannot reappear on reload.
      save('draft', codeKey, JSON.stringify({language, code: template}));
      save('draft', stdinKey, null);
      stdin.value = initialInput;
      for (const tick of marked) {
        if (!tick.checked) continue;
        tick.checked = false;
        tick.dispatchEvent(new Event('change'));
      }
      saveStatus.textContent = '';
      trial = null;
      output.replaceChildren();
      mount();
      editor.editorFor(entry).focus();
    });
    async function submitCode(event) {
      if (disabled || busy || submit.disabled) return;
      if (!emptyProgram()) return perform('submit');
      if (!confirmEmptySubmission(submit, event)) return;
      busy = true;
      refresh();
      try { await chooseRetry(state, e, s, 'unknown'); }
      catch (failure) { if (alive(e, s)) error(output, failure); }
      finally { busy = false; refresh(); }
    }
    if (state.retry) {
      actions.append(...retryControls(state, e, s, () => chooseRetry(state, e, s, 'retry')));
      output.append(node('p', 'inputHint', state.assessment.code.feedback || t('training.incorrect')));
    } else actions.append(saveVersion, run, reset, submit);
    const runtime = node('div');
    if (tasks.length) {
      const input = node('details', 'practiceStdin');
      stdin.setAttribute('aria-label', t('code.stdin'));
      input.append(node('summary', '', t('code.stdin')), stdin);
      runtime.append(actions, saveStatus, output, input);
    } else runtime.append(label, actions, saveStatus, output);
    if (!disabled && !state.has_reference_answer) {
      actions.after(node('p', 'inputHint', t('training.noCodeSolution')));
    }
    if (!signedIn) runtime.append(node('p', 'inputHint', t('training.codeAccount')));
    if (state.read_only) runtime.append(node('p', 'inputHint', t('training.questionReadOnly')));
    box.append(codeProgramLayout(editorHost, runtime, run, reset, {runShortcut: false}));
    bindSubmissionShortcut(submit, null, {root: box, ready: () => !emptyProgram()});
    const gated = state.assessment.code.requires_run === true;
    let busy = false, editor, trial;
    const trialStatus = node('p', 'inputHint');
    trialStatus.setAttribute('role', 'status');
    if (gated && !disabled) actions.after(trialStatus);
    const entry = java ? 'Main.java' : python ? 'main.py' : language === 'git' ? 'git.txt' : 'main.sh';
    const template = spec?.templates?.[language] ?? '';
    const limit = spec?.limits?.[language];
    if (limit) runtime.prepend(node('p', 'inputHint', t('code.exerciseLimits', {time: limit.time, memory: limit.memory})));
    function mount(saved = {}) {
      const project = newCodeProject(entry, saved.code ?? template);
      for (const [path, source] of Object.entries(saved.files || {})) {
        if (path !== entry) project.files[path] = source;
      }
      if (saved.tabs?.every(path => Object.hasOwn(project.files, path)) && saved.tabs.includes(saved.active)) {
        project.tabs = saved.tabs;
        project.active = saved.active;
      }
      project.folders = saved.folders || [];
      editor = mountCodeProject({document: project, language: python ? 'python' : language, multiple: java, fixedEntry: true,
        maxFiles: 24, fileLimit: 16_000, totalLimit: 16_000, editable: !disabled,
        onChange(value) {
          const {source, files} = payloadFor(value);
          if (!disabled) save('draft', codeKey, JSON.stringify({language, code: source, files,
            tabs: value.tabs, active: value.active, folders: value.folders}));
          refresh();
        }});
      editorHost.replaceChildren(editor.element);
      refresh();
    }
    function payloadFor(value = editor.project()) {
      const {files: {[value.entry]: source, ...files}} = value;
      return {source, ...(Object.keys(files).length ? {files} : {})};
    }
    function emptyProgram({source, files} = payloadFor()) {
      // Starter files and sample input are supplied by the question. Running an
      // unchanged starter explicitly selects it, even if the test run failed.
      return !trial && (!source.trim() || source === template) &&
        !Object.values(files || {}).some(code => code.trim()) &&
        (!stdin.value.trim() || stdin.value === initialInput) && !marked.some(tick => tick.checked);
    }
    function refresh() {
      editor.setDisabled(disabled || busy);
      stdin.disabled = disabled || busy;
      const program = payloadFor();
      if (trial && (trial.project !== JSON.stringify([program.source, program.files || {}]) ||
          trial.stdin !== stdin.value)) trial = null;
      const empty = !disabled && emptyProgram(program);
      run.disabled = disabled || busy || !program.source.trim();
      submit.disabled = disabled || busy || (!empty &&
        (run.disabled || (gated && !trial) || marked.some(tick => !tick.checked)));
      setSubmissionLabel(submit, empty);
      if (gated) {
        trialStatus.textContent = t(!trial ? 'training.trialRequired'
          : trial.passed ? 'training.trialReady' : 'training.trialFailed');
      }
      reset.disabled = saveVersion.disabled = disabled || busy;
    }
    let savedDraft;
    try { savedDraft = JSON.parse(draft); } catch {}
    const restore = signedIn && (!review || previous && embedded && state.mode !== 'review') && draft == null;
    const sources = embedded && group.practice_sources;
    const latest = restore && sources && (sources[question_id] ?? (previous && sources[previous]));
    mount(savedDraft?.language === language ? savedDraft : latest ? {code: latest.source, files: latest.files} : undefined);
    function archived(source, files) {
      if (alive(e, s) && group.practice_sources) group.practice_sources[question_id] = {source, files};
    }
    const binding = {anchor, id: state.question_id, element: box, title: state.question.title || t('code.exerciseProgram'),
      owner: workbenchOwner()};
    attachCodeExercise({...binding, revealAnswer});
    stdin.addEventListener('input', () => { save('draft', stdinKey, stdin.value); refresh(); });
    if (restore && !sources) {
      void request('training/code-versions?' + query({bank_id, group_id, question_id}), {fresh: true})
        .then(async ({items}) => {
          let latest = items.find(item => item.language === language);
          if (!latest && previous) {
            const prior = await request('training/code-versions?' + query({bank_id, group_id, question_id:previous}), {fresh:true});
            latest = prior.items.find(item => item.language === language);
          }
          if (!anchor.isConnected || !alive(e, s) || busy || read('draft', codeKey) != null) return;
          if (latest) mount({code: latest.source, files: latest.files});
        }).catch(() => {});
    }
    async function saveDraft() {
      if (busy || disabled) return;
      const {source, files} = payloadFor();
      busy = true; refresh();
      try {
        await ensureAttempt(id);
        if (!alive(e, s) || cacheAccess?.learner_id !== getAccess()?.learner_id) return;
        await request('training/code-versions', {method: 'POST', body: {attempt_id: id, language, source, files}});
        archived(source, files);
        if (alive(e, s)) saveStatus.textContent = t('code.versionSaved');
      } catch (failure) {
        if (alive(e, s)) saveStatus.textContent = translateMessage(failure.message);
      } finally { busy = false; refresh(); }
    }
    async function perform(action) {
      if (busy || disabled) return;
      const {source, files} = payloadFor();
      const project = JSON.stringify([source, files || {}]);
      if (gated && action === 'submit' && (!trial || trial.project !== project || trial.stdin !== stdin.value)) return;
      if (action === 'run') trial = null;
      let saved;
      try { saved = JSON.parse(read('submission', codeKey)); } catch {}
      const hasMatchingSubmission = saved?.project === project || (!files && saved?.source === source);
      const request_id = action === 'submit' && hasMatchingSubmission ? saved.request_id : crypto.randomUUID();
      if (action === 'submit') save('submission', codeKey, JSON.stringify({project, request_id}));
      busy = true; refresh(); output.replaceChildren(node('p', 'inputHint', t(action === 'run' ? 'code.running' : 'training.checking')));
      try {
        const payload = {attempt_id: id, action, request_id, source, files, stdin: action === 'run' || gated ? stdin.value : ''};
        if (gated && action === 'submit') payload.run_receipt = trial.receipt;
        if (projectTasks && action === 'submit') payload.completed = marked.flatMap((tick, i) => tick.checked ? [i] : []);
        if (action === 'run') {
          await ensureAttempt(id);
          const result = await request('training/code', {method: 'POST', body: payload, timeout: 65000});
          archived(source, files);
          if (!alive(e, s)) return;
          if (!gated || result.run_receipt) {
            trial = {project, stdin:payload.stdin, receipt:result.run_receipt, passed:result.category === 'passed'};
          }
          output.replaceChildren(node('p', 'inputHint', result.feedback));
          for (const field of ['stdout', 'stderr']) {
            if (result[field]) output.append(node('strong', '', t('code.' + field)), node('pre', 'codeOutput', result[field]));
          }
          if (result.image) {
            const image = node('img');
            image.alt = t('training.figure');
            image.src = 'data:image/png;base64,' + result.image;
            output.append(image);
          }
          const location = codeDiagnostics(result.stderr, {...files, [entry]:source}, editor.goTo, entry);
          if (location) output.append(location);
          const ask = errorHelp(editor.editorFor(entry), {error:result.stderr, source, files, entry, language, anchor:output});
          if (ask) output.append(ask);
        } else {
          const next = await post('code', payload, {timeout: 65000});
          archived(source, files);
          save('submission', codeKey, null);
          if (!alive(e, s)) return;
          current = next; settled(state, next); renderQuestion();
          if (next.phase === 'done') { flushClock(); await refreshGroup(e, s); }
        }
      } catch (failure) { if (alive(e, s)) { output.replaceChildren(); error(output, failure); } }
      finally { busy = false; refresh(); }
    }
    return {target: box, openEditor() {
      attachCodeExercise(binding);
      editor.editorFor(editor.project().active)?.focus();
    }};
  }
  function officialHyperskillAnswer(state, e, s, target = main) {
    const browser = state.assessment.official_browser;
    const id = state.attempt_id, key = browser ? 'hyperskill-browser' : 'hyperskill';
    const box = node('div', 'assessmentTraining');
    let session, retryDelay = 2500;
    try { session = JSON.parse(read(key, id)); } catch {}
    const open = button(t(browser ? 'training.connectHyperskill' : session?.ide?.opened ? 'academy.resume' : 'academy.open'),
      (state.assessment.code ? 'secondaryButton' : 'primaryButton') + ' academyTrainingOpen',
      () => connect(true));
    open.disabled = !state.can_submit;
    const status = node('p', 'inputHint academyTrainingStatus');
    status.setAttribute('role', 'status');
    if (state.retry && !state.assessment.code) {
      const feedback = state.assessment.checks.at(-1)?.feedback;
      if (feedback) box.append(node('p', 'inputHint', feedback));
      box.append(...retryControls(state, e, s, () => chooseRetry(state, e, s, 'retry')));
    } else box.append(open);
    if (browser && session?.ide?.watching && !state.retry) {
      const upstream = node('a', 'primaryButton', t('training.openHyperskill'));
      upstream.href = 'https://hyperskill.org/learn/step/' + state.hyperskill.step_id;
      upstream.target = '_blank';
      upstream.rel = 'noopener noreferrer';
      box.append(upstream);
    }
    box.append(status); target.append(box);
    const connected = () => t(browser ? 'training.hyperskillSync' : 'academy.connected');
    if (session?.ide?.opened) status.textContent = connected();
    if ((browser || state.assessment.official_idea).round_id && session?.ide?.watching)
      timer = setTimeout(() => connect(false), 2500);

    async function connect(launch) {
      clearTimeout(timer);
      open.disabled = true;
      if (launch) status.textContent = t('academy.launching');
      const visible = () => alive(e, s) && box.isConnected;
      const keep = result => {
        session = {session: result.session, ide: result.ide};
        save(key, id, JSON.stringify(session));
      };
      let granted;
      try {
        if (launch) {
          const health = await localHyperskill('health', {}, {timeout: 2000});
          if (!health.ready) throw Error(t('academy.bridgeUnavailable'));
          if (!visible()) return;
          await ensureAttempt(id);
          if (!visible()) return;
          granted = await request('academy/training/launch', {method: 'POST', body: {attempt_id: id}});
          if (!visible()) return;
          const local = await localHyperskill('open', {ticket: granted.ticket});
          if (!visible()) return;
          keep(local);
          const opened = await localHyperskill(browser ? 'watch' : 'ide', {session: local.session});
          if (!visible()) return;
          keep(opened);
        } else {
          const updated = await localHyperskill('status', {session: session.session});
          if (!visible()) return;
          keep(updated);
        }
        const next = await request('training/state?' + query({attempt_id: id}), {fresh: true});
        if (!visible()) return;
        retryDelay = 2500;
        if (!launch && next.phase === state.phase && next.retry?.revision === state.retry?.revision) {
          open.disabled = !state.can_submit;
          status.textContent = session.ide?.watching ? connected() : '';
          if (session.ide?.watching) timer = setTimeout(() => connect(false), 2500);
          return;
        }
        settled(state, next); current = next;
        if (next.phase === 'done') { flushClock(); await refreshGroup(e, s); }
        if (visible()) renderQuestion();
      } catch (failure) {
        if (!visible()) return;
        if (granted && state.assessment.code) {
          current = granted.state;
          renderQuestion();
          error(main, failure);
          return;
        }
        open.disabled = !state.can_submit;
        status.textContent = translateMessage(failure.message);
        if (!launch && session?.ide?.watching) {
          retryDelay = Math.min(retryDelay * 2, 30000);
          timer = setTimeout(() => connect(false), retryDelay);
        }
      }
    }
  }
  function academyAnswer(state, e, s, options = null) {
    const adapter = async (name, body) => {
      await ensureAttempt(body.attempt_id);
      return request('academy/training/' + name, {method: 'POST', body});
    };
    const open = button(t(state.academy.opened ? 'academy.resume' : 'academy.open'),
      (options ? 'secondaryButton' : 'primaryButton') + ' academyTrainingOpen', async () => {
      open.disabled = true;
      try {
        const result = await adapter('launch?guide=1', {attempt_id: state.attempt_id});
        if (!alive(e, s)) return;
        if (result.setup_required) { location.hash = ideaSetupHash; return; }
        current = result.state; renderQuestion();
        // Only a deliberate click opens the native app; polling never launches it.
        location.href = result.url;
      } catch (failure) { if (alive(e, s)) { error(main, failure); open.disabled = !state.can_submit; } }
    });
    open.disabled = !state.can_submit;
    if (options) {
      options.append(ideaSetupLink());
      return open;
    }
    main.append(ideaSetupLink(), node('p', 'inputHint beginnerOnly', t('academy.reset')));
    const status = node('p', 'inputHint academyTrainingStatus', t(state.academy.checks ? 'academy.checks'
      : state.academy.opened ? 'academy.connected' : 'academy.waiting', {count: state.academy.checks}));
    status.setAttribute('role', 'status'); main.append(status);
    const finish = async rating => {
      try {
        const next = await adapter('finish', {attempt_id: state.attempt_id, ...(rating ? {rating} : {})});
        if (!alive(e, s)) return;
        settled(state, next);
        flushClock(); current = next; await refreshGroup(e, s); if (alive(e, s)) renderQuestion();
      } catch (failure) { if (alive(e, s)) error(main, failure); }
    };
    if (state.academy.kind === 'manual') main.append(ratingChoices({
      labels: ratingKeys.slice(1, 5), disabled: !state.can_submit || !state.academy.opened, onRate: finish}));
    else {
      main.append(node('p', 'inputHint beginnerOnly', t('academy.scoring')));
      if (!state.assessment) {
        const end = button(t('academy.finish'), 'secondaryButton academyTrainingFinish', () => finish());
        end.disabled = !state.can_submit || !state.academy.opened || !state.academy.checks; main.append(end);
      }
    }
    if (state.academy.round_id) timer = setTimeout(() => pollAcademy(e, s, state), 1500);
    return open;
  }
  async function pollAcademy(e, s, state) {
    try {
      const next = await request('training/state?' + query({attempt_id: state.attempt_id}));
      if (!alive(e, s)) return;
      if (next.phase === state.phase && next.retry?.revision === state.retry?.revision &&
          JSON.stringify(next.academy || next.assessment?.ide) === JSON.stringify(state.academy || state.assessment?.ide)) {
        timer = setTimeout(() => pollAcademy(e, s, next), 1500);
        return;
      }
      settled(state, next); current = next;
      if (next.phase === 'done') { flushClock(); await refreshGroup(e, s); }
      if (alive(e, s)) renderQuestion();
    } catch (failure) { if (alive(e, s)) error(main, failure, () => pollAcademy(e, s, state)); }
  }
  async function refreshGroup(e, s) {
    if (embedded && reviewCard) {
      if (!alive(e, s)) return;
      histories.clear();
      embedded.onChange();
      return;
    }
    if (embedded) embedded.onChange();
    const updated = await request('training/group?' + query({bank_id: group.bank_id, group_id: group.id}));
    if (!alive(e, s)) return;
    group = {...group, ...cardGroup(updated)};
    histories.clear(); renderSidebar();
  }
  function showSubmission(previous, next, e, s) {
    settled(previous, next);
    current = remember(next);
    renderQuestion();
    if (next.phase === 'done') {
      // The verdict is already saved. Refresh group and Topic progress without
      // holding up feedback or the next preloaded question.
      void refreshGroup(e, s).catch(failure => { if (alive(e, s)) error(main, failure); });
    }
  }
  async function poll(e, s, state) {
    try {
      const next = await request('training/submission?' + query({submission_id: state.submission_id}));
      if (!alive(e, s)) return;
      showSubmission(state, next, e, s);
    } catch (failure) { if (alive(e, s)) error(main, failure, () => poll(e, s, state)); }
  }
  async function loadHistory(box, e, s, questionId, offset = 0) {
    try {
      const key = questionId + ':' + offset;
      const data = histories.get(key) || await request('training/history?' + query({bank_id: group.bank_id, question_id: questionId, offset}));
      if (!alive(e, s) || !box.isConnected) return;
      histories.set(key, data);
      for (const item of data.items) {
        if (item.id === group.questions.find(q => q.id === questionId).latest_attempt_id) continue;
        const entry = button(`${formatDate(item.created_at)} · ${t(item.phase === 'done' ? 'training.saved' : item.phase === 'shown' ? 'training.finishRating' : 'training.resume')}`,
          'historyItem trainingHistoryItem', () => select(questionId, false, item.id));
        if (current.attempt_id === item.id) entry.setAttribute('aria-current', 'step'); box.append(entry);
      }
      if (data.next_offset !== null) { const more = button(t('training.more'), 'textButton', () => { more.remove(); void loadHistory(box, e, s, questionId, data.next_offset); }); box.append(more); }
    } catch (failure) { if (alive(e, s)) error(box, failure, () => loadHistory(box, e, s, questionId, offset)); }
  }
  function sameCodeExercise(before, after) {
    if (!before.assessment?.code || !after.assessment?.code) return false;
    // Opening a preview adds group metadata that the next reader poll omits.
    // Retain the editor only when all question, attempt and permission fields match.
    const groupOnly = new Set(['missing_prerequisite_count', 'unlocked', 'point_prerequisites',
      'missing_point_count', 'prerequisites', 'prerequisite_details']);
    return Object.keys({...before, ...after}).every(key =>
      groupOnly.has(key) || JSON.stringify(before[key]) === JSON.stringify(after[key]));
  }
  function scheduleValidation() {
    clearTimeout(validationTimer);
    if (group) validationTimer = setTimeout(async () => {
      const e = epoch, revision = change;
      try {
        if (document.hidden || opening.size || writes || outlineControl?.busy || root.inert || !group) return;
        const next = await request('training/group?' + query({bank_id: group.bank_id, group_id: group.id, reader: 1,
          ...(embedded && bridge.topicReaders ? {embedded: 1} : {})}), {fresh: true});
        if (e !== epoch || revision !== change || writes || outlineControl?.busy) return;
        main?.querySelector('.trainingConnection')?.remove();
        const old = current;
        const nextGroup = cardGroup(next);
        if (embedded) bridge.topicReaders?.remember(next);
        const sidebarChanged = JSON.stringify(group.questions) !== JSON.stringify(nextGroup.questions);
        const versionChanged = group.version !== next.version;
        if (versionChanged) { attempts.clear(); histories.clear(); }
        group = nextGroup;
        if (embedded && sidebarChanged) embedded.onChange();
        for (const value of Object.values(next.reader_states || {})) remember(value);
        for (const [id, value] of Object.entries(next.reader_histories || {})) histories.set(id + ':0', value);
        if (versionChanged) {
          if (selectedIntroduction && group.introductions?.some(i => i.id === selectedIntroduction)) selectIntroduction(selectedIntroduction);
          else if (group.questions.length) await select(group.questions.find(q => q.id === old?.question_id)?.id || group.questions[0].id);
          else if (group.introductions?.length) selectIntroduction(group.introductions[0].id);
          else { current = null; setQuestionTools(embedded?.toolAnchor ?? main); main.replaceChildren(); renderSidebar(); }
        } else if (old) {
          const updated = old.preview ? next.reader_states[old.question_id] : attempts.get(old.attempt_id);
          if (updated && JSON.stringify(updated) !== JSON.stringify(old)) {
            const sameOutline = outlineControl && old.phase === 'answer' && updated.phase === old.phase &&
              updated.attempt_id === old.attempt_id && updated.can_submit === old.can_submit &&
              updated.submission_id === old.submission_id && updated.submission_status === old.submission_status &&
              JSON.stringify(updated.outline) === JSON.stringify(old.outline);
            if (old.submission_id || read('submission', answerKey(old))) settled(old, updated);
            current = updated; renderSidebar();
            if (!sameOutline && !sameCodeExercise(old, updated)) renderQuestion();
          } else if (sidebarChanged) renderSidebar();
        } else if (sidebarChanged) {
          renderSidebar();
        }
      } catch (failure) {
        if (e === epoch && revision === change && !writes && main) {
          if ([502, 503, 504].includes(failure.status) || ['network_error', 'timeout'].includes(failure.code)) {
            // A background read must not replace a submission error or its retry controls.
            if (!main.querySelector('.trainingConnection') && !main.querySelector('.trainingError')) {
              const notice = node('p', 'trainingConnection fieldError', t('training.reconnecting'));
              notice.setAttribute('role', 'status');
              main.append(notice);
            }
            return;
          }
          if (failure.code === 'prerequisites_not_ready' && current) {
            current = {...current, dependency_ready: false, can_submit: false, can_learn: false};
            renderQuestion();
          }
          error(main, failure);
        }
      } finally { if (e === epoch) scheduleValidation(); }
    }, 5000);
  }
  function renderReviews(data, rootId = null) {
    const section = node('section', 'trainingReviewSection'); section.append(node('h2', 'trainingSectionTitle', t('training.reviewCards')));
    const grid = node('div', 'atomicReviewList'); section.append(grid);
    for (const item of data.items) {
      const target = bankReviewPath(item, rootId);
      const card = node('article', 'courseChoice'); card.append(node('h3', '', item.title), node('p', '', `${item.bank_title} · ${item.group_title}`),
        link(t(item.attempt_id ? 'paper.active' : 'training.review'), target, 'primaryButton')); grid.append(card);
    }
    if (data.waiting_review_count) section.append(node('p', 'inputHint', t('review.waitingCount', {count: data.waiting_review_count})
      + ' · ' + t('review.nextDue', {time: formatDate(data.next_waiting_at)})));
    else if (!data.items.length) grid.append(node('p', 'portalEmpty', t('training.noDue')));
    if (!data.waiting_review_count && data.next_due_at) section.append(node('p', '', t('training.nextDue', {time: formatDate(data.next_due_at)})));
    return section;
  }
  function selectPractice(key) {
    if (!embedded || reviewCard) return;
    embedded.page = key;
    if (!embedded.practicePickers) return;
    const [type, id] = key.split(':');
    if (type === 'introduction' && group.introductions?.some(item => item.id === id)) selectIntroduction(id);
    else if (type === 'question' && group.questions.some(item => item.id === id)) return select(id);
  }

  async function mount(reference, host, onChange = () => {}, toolAnchor = host, topicId = null, navigation = null) {
    stop(); cacheAccess = getAccess();
    embedded = {reference, onChange, toolAnchor, topicId, page: navigation?.initialPage, onSelect: navigation?.onSelect};
    reviewCard = Boolean(reference.question_id); reviewQuestion = reference.question_id;
    const e = epoch;
    try {
      const prepared = bridge.topicReaders?.load(reference);
      const next = prepared && !prepared.then ? prepared : await (prepared ?? request('training/group?' +
        query({bank_id: reference.bank_id, group_id: reference.group_id, reader: 1}), {fresh: true}));
      if (e !== epoch) return;
      group = cardGroup(next);
      for (const value of Object.values(next.reader_states || {})) remember(value);
      main = node('section', 'embeddedBankQuestion');
      const saveStatus = node('p', 'inputHint');
      host.replaceChildren(main, saveStatus);
      if (!reviewCard) {
        const panel = node('div', 'embeddedPracticePanel');
        const categories = node('div', 'embeddedPracticeCategories');
        const progress = node('p', 'embeddedPracticeProgress');
        progress.setAttribute('role', 'status');
        const guidance = node('div', 'embeddedPracticeGuidance');
        const practicePickers = {};
        for (const [kind, title] of Object.entries({nonCode: 'training.nonCodePractice', code: 'training.codePractice'})) {
          const label = node('label', 'embeddedPracticeSelector');
          const selector = node('select', 'embeddedPracticeSelect');
          label.append(node('span', '', t(title)), selector);
          categories.append(label);
          practicePickers[kind] = selector;
          selector.addEventListener('change', () => void selectPractice('question:' + selector.value));
        }
        for (const intro of group.introductions || []) {
          const control = button(introductionTitle(intro), 'secondaryButton', () => selectPractice('introduction:' + intro.id));
          control.dataset.introductionId = intro.id;
          guidance.append(control);
        }
        guidance.hidden = !guidance.childElementCount;
        panel.append(categories, progress, guidance);
        host.prepend(panel);
        Object.assign(embedded, {practicePickers, guidance, progress});
        const questions = group.questions.filter(question => group.reader_states?.[question.id]?.assessment?.code);
        if (questions.length) attachCodeExerciseGroup({anchor: panel, questions, owner: workbenchOwner(),
          select: id => selectPractice('question:' + id)});
        renderSidebar();
      }
      reader = {refs: {footerPosition: node('span'), saveStatus}, closeOnMobile() {}, destroy() {host.replaceChildren();}};
      mathStyle = node('style'); mathStyle.textContent = group.math_css; document.head.append(mathStyle);
      visibilityHandler = () => {
        flushClock();
        if (!document.hidden && current?.phase === 'answer' && !current.submission_id) activeSince = performance.now();
      };
      document.addEventListener('visibilitychange', visibilityHandler);
      if (reviewCard) await select(reference.question_id);
      else {
        const practice = embedded.reference;
        const completed = new Set(practice.completed_ids);
        const pending = group.questions.find(question => !question.read_only && !completed.has(question.id));
        const first = group.content_order?.[0];
        if (embedded.page && [...(group.questions || []).map(item => 'question:' + item.id),
          ...(group.introductions || []).map(item => 'introduction:' + item.id)].includes(embedded.page)) {
          await selectPractice(embedded.page);
        } else if (pending) await select(pending.id);
        else if (first?.type === 'introduction') selectIntroduction(first.id);
        else if (group.questions.length) await select(group.questions[0].id);
        else if (group.introductions?.length) selectIntroduction(group.introductions[0].id);
      }
      if (e === epoch) scheduleValidation();
    } catch (failure) {
      if (e === epoch) error(host, failure, () => mount(embedded.reference, host, onChange, toolAnchor, topicId,
        {...navigation, initialPage: embedded.page}));
    }
  }
  function updatePractice(reference) {
    if (!embedded || JSON.stringify(embedded.reference) === JSON.stringify(reference)) return;
    embedded.reference = reference;
    if (embedded.practicePickers) renderSidebar();
  }
  return {open, mount, stop, refreshFocusFeedback() {
    if ((reviewCourse || reviewFromBank) && current?.phase === 'done') renderQuestion();
  }, renderReviews, updatePractice, selectPractice, renderPending};
}
