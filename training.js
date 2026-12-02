import {t, translateMessage, getLanguage} from './i18n.js?v=1d37e9a40c0a77eb';
import {ideaSetupHash, ideaSetupLink} from './idea-setup.js?v=1d37e9a40c0a77eb';
import {answerReady, answerEmpty} from './question-input.js?v=1d37e9a40c0a77eb';
import {createLearningCache} from './learning-cache.js?v=1d37e9a40c0a77eb';
import {catalogView, catalogPath, workspaceLayout} from './catalog-workspace.js?v=1d37e9a40c0a77eb';
import {helpableContent} from './content-report.js?v=1d37e9a40c0a77eb';
import {canCheckAnswer, ratingChoices, selfAssessmentChoices, showAnswerButton} from './self-assessment.js?v=1d37e9a40c0a77eb';
import {evidenceAccess, pointAssessment} from './point-assessment.js?v=1d37e9a40c0a77eb';
import {prerequisiteStudy} from './memory-chunk.js?v=1d37e9a40c0a77eb';
import {focusContentTarget, mountFieldReferences} from './topic-content.js?v=1d37e9a40c0a77eb';
import {hyperskillInput,hyperskillQuestion,localHyperskill} from './hyperskill.js?v=1d37e9a40c0a77eb';
import {learningHint} from './beginner-hints.js?v=1d37e9a40c0a77eb';
import {trainingNotebook} from './training-notebook.js?v=1d37e9a40c0a77eb';

const node = (tag, cls = '', text) => { const n = document.createElement(tag); n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const button = (text, cls, action) => { const n = node('button', cls, text); n.type = 'button'; n.addEventListener('click', action); return n; };
const encode = encodeURIComponent;
const query = fields => new URLSearchParams(fields).toString();
const ratingKeys = ['', 'training.again', 'training.hard', 'training.good', 'training.easy', 'training.retire'];
import {answerEditor, readerFrame, readerStepTitle, renderReaderStep, readerHistoryGroup, readerProgress, readerNavigation, renderReviewReader} from './learning-ui.js?v=1d37e9a40c0a77eb';
import {setQuestionTools} from './question-tools.js?v=1d37e9a40c0a77eb';
import {voiceAnswerPending} from './voice-input.js?v=1d37e9a40c0a77eb';
import {questionWhiteboard} from './whiteboard-answer.js?v=1d37e9a40c0a77eb';
import {checkpointWhiteboard} from './whiteboard.js?v=1d37e9a40c0a77eb';
import {rubberDuck} from './rubber-duck.js?v=1d37e9a40c0a77eb';

export function createTrainingView(bridge) {
  const {root, request, href, formatDate, getAccess, topicBody} = bridge;
  function settled(previous, next) {
    const access = getAccess();
    if (previous.attempt_id !== next.attempt_id || previous.phase === 'done' || next.phase !== 'done') return;
    const result = next.result;
    const wrong = result?.correct === false;
    const messages = [];
    if (wrong) messages.push(t('beginner.incorrect'));
    const stopped = result?.stopped && result.stop_requested;
    const added = next.in_error_notebook && !previous.in_error_notebook;
    const scheduled = result?.scheduled && access?.learning_policy?.scheduled_delivery !== false;
    if (stopped) messages.push(t('beginner.trainingStopped'));
    else if (added) messages.push(t('beginner.notebook'));
    else if (scheduled) messages.push(t('beginner.trainingScheduled'));
    else if (!wrong) messages.push(t('beginner.trainingCompleted'));
    const tone = wrong ? 'incorrect' : stopped ? 'warning' : 'success';
    learningHint(access, messages.join(' '), `training:${next.attempt_id}`, tone);
  }
  const readerTemplate = document.getElementById('appLayout').cloneNode(true);
  let cacheAccess = getAccess();
  const cache = createLearningCache(() => cacheAccess);
  let epoch = 0, selection = 0, timer = null, group = null, current = null, sidebar, main;
  let elapsed = 0, activeSince = null, clockKey = null, visibilityHandler = null;
  let reader = null;
  let outlineControl = null;
  let embedded = null;
  let mathStyle = null;
  let selectedRoot = null;
  const expandedCatalog = new Map();
  let reviewCard = false, reviewQuestion = null;
  let fieldFocus = null;
  let selectedIntroduction = null;
  let hyperskillBusy = false;
  let hyperskillAvailability = null, hyperskillProbe = null, hyperskillRecovery = null;
  let hyperskillTimer = null, hyperskillRetry = 0, onlineHandler = null;
  const hyperskillWarm = new Map();
  const attempts = new Map(), histories = new Map(), opening = new Map();
  let validationTimer = null;
  let writes = 0, change = 0;
  const key = (kind, id) => `graspmemoedu:training:${cacheAccess?.learner_id}:${kind}:${id}`;
  const read = (kind, id) => cache.read(localStorage, key(kind, id));
  const save = (kind, id, value) => cache.write(localStorage, key(kind, id), value);
  const alive = (e, s = selection) => e === epoch && s === selection;
  const answerKey = value => value.multi_step ? `${value.attempt_id}:${value.multi_step.current_step_id || 'done'}` : value.attempt_id;
  const link = (label, path, cls = '') => { const a = node('a', cls, label); a.href = href(path); return a; };
  const bankPath = bank => `/banks/${encode(bank)}${selectedRoot ? '?root=' + encode(selectedRoot) : ''}`;
  const groupPath = (bank, id, question, rootId = reviewCard ? null : selectedRoot) => {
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
      question_count: g.question_count, progress: g.progress ?? (g.question_count ? g.completed_count / g.question_count * 100 : 0)}));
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
  async function renderPending(pending, id, rootId, renderTask) {
    const bank = await readBank(id, rootId, {fresh: true});
    const {data, view} = bankWorkspace(bank, rootId);
    bridge.taskTree(pending, data, {...view, renderTask: task => renderTask(task, view)});
  }
  function remember(value) {
    const previous = value?.attempt_id && attempts.get(value.attempt_id);
    if (previous?.multi_step && answerKey(previous) !== answerKey(value)) {
      for (const kind of ['draft', 'submission', 'elapsed']) save(kind, answerKey(previous), null);
      if (clockKey === answerKey(previous)) { activeSince = null; startClock(value); }
    }
    if (value?.attempt_id) attempts.set(value.attempt_id, value);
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
      if (body.attempt_id) await ensureAttempt(body.attempt_id);
      const next = remember(await request(`training/${name}`, {method: 'POST', body, ...options}));
      if (e === epoch && next.phase === 'done' && prior && prior.phase !== 'done') {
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
  function stop() {
    outlineControl?.dispose(); outlineControl = null;
    flushClock(); clockKey = null; ++epoch; ++selection; clearTimeout(timer);
    if (visibilityHandler) document.removeEventListener('visibilitychange', visibilityHandler);
    if (onlineHandler) window.removeEventListener('online', onlineHandler);
    onlineHandler = null; clearTimeout(hyperskillTimer); hyperskillTimer = null; hyperskillRetry = 0;
    visibilityHandler = null; group = current = selectedIntroduction = null; cache.clear();
    clearTimeout(validationTimer); attempts.clear(); histories.clear(); opening.clear();
    hyperskillAvailability = hyperskillProbe = hyperskillRecovery = null; hyperskillWarm.clear();
    if (embedded) setQuestionTools(embedded.toolAnchor);
    reader?.destroy(); reader = null;
    reviewCard = false; reviewQuestion = null;
    fieldFocus = null;
    mathStyle?.remove(); mathStyle = null; embedded = null;
  }
  function error(container, failure, retry) {
    container.querySelector('.trainingError')?.remove();
    const box = node('div', 'trainingError'); box.setAttribute('role', 'alert');
    box.append(node('p', 'fieldError', translateMessage(failure.message)));
    if (retry) box.append(button(t('training.retry'), 'secondaryButton', retry));
    container.append(box);
  }
  async function open(path, params, workspace = null) {
    cacheAccess = getAccess();
    fieldFocus = params.has('field') ? {field: params.get('field'), anchor: params.get('anchor'),
      question: params.get('question'), attempt: params.get('attempt'), version: params.get('version')} : null;
    if (fieldFocus && (!fieldFocus.attempt || !fieldFocus.version || !fieldFocus.anchor || params.get('card') !== '1')) {
      throw new Error(t('reader.referenceUnavailable'));
    }
    reviewCard = params.get('review') === '1' || params.get('card') === '1';
    reviewQuestion = reviewCard ? params.get('question') : null;
    selectedRoot = reviewCard ? null : params.get('root');
    const e = ++epoch; ++selection;
    root.replaceChildren(node('p', '', t('training.loading')));
    const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
    if (parts.length === 1) {
      const data = workspace ? {banks: workspace.entries} : await request('training/catalog'); if (e !== epoch) return;
      const bankCard = (bank, rootId = bank.root_id || null) => {
        const card = node('article', 'courseChoice');
        card.dataset.bankId = bank.id;
        card.dataset.dependencyReady = String(bank.dependency_ready !== false);
        card.append(node('h2', '', bank.title), node('p', 'courseDescription', bank.description || bank.subject_title || ''));
        const target = catalogPath('banks', bank.id, rootId);
        card.append(link(t('training.train'), workspace ? workspace.href(bank.subject_id, target) : target,
          'primaryButton courseLearn'));
        return card;
      };
      const {heading, grid} = catalogView({title: t('training.banks'), entries: data.banks,
        renderEntry: bankCard, expanded: expandedCatalog, keyPrefix: 'select:bank'});
      root.replaceChildren(heading, grid); grid.before(bridge.taskVisibilityOptions(root));
      if (!data.banks.length) grid.append(node('p', 'portalEmpty', t(workspace ? 'freeStudy.selectContent' : 'training.empty')));
    } else if (parts.length === 2) {
      const bank = await readBank(parts[1], selectedRoot); if (e !== epoch) return;
      const renderBank = bank => {
      const {data, view, count} = bankWorkspace(bank, selectedRoot);
      const {layout, tasks} = workspaceLayout(bridge.courseSidebar(data,
        {training: true, href: bankPath(bank.id), questionCount: count}));
      const pending = node('section', 'incompleteTasks'); pending.setAttribute('aria-label', t('training.groups'));
      tasks.append(bridge.taskVisibilityOptions(tasks));
      const historyList = node('section', 'completedTasks'); historyList.setAttribute('aria-label', t('portal.completed.tasks.68'));
      tasks.append(pending, historyList);
      root.replaceChildren(layout);
      bridge.taskTree(pending, data, view);
      bridge.renderHistory(data, historyList, view);
      if (!data.tasks.length) pending.append(node('p', 'portalEmpty', t(data.history.length ? 'portal.all.current.tasks.in.this.course.are.complete.65' : 'training.empty')));
      };
      renderBank(bank);
      const signature = value => JSON.stringify(value.groups.map(g => [g.id, g.completed_count, g.completed_at,
        g.dependency_ready, g.prerequisites, g.point_prerequisites?.map(p => [p.id, p.ready, p.reason])]));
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
    } else if (parts.length === 3) {
      const nextGroup = await request('training/group?' + query({bank_id: parts[1], group_id: parts[2], reader: 1}));
      if (e !== epoch) return;
      group = cardGroup(nextGroup);
      for (const value of Object.values(nextGroup.reader_states || {})) remember(value);
      for (const [id, value] of Object.entries(nextGroup.reader_histories || {})) histories.set(id + ':0', value);
      if(group.external_providers?.includes('hyperskill')) {
        onlineHandler = () => resumeHyperskill(e);
        window.addEventListener('online', onlineHandler);
      }
      mathStyle = node('style'); mathStyle.id = 'trainingMathStyle'; mathStyle.textContent = group.math_css; document.head.append(mathStyle);
      reader = readerFrame(readerTemplate, 'training');
      const refs = reader.refs;
      sidebar = refs.historyPanel; main = refs.stepCard;
      root.hidden = true; root.after(reader.frame); document.body.classList.add('topicPage');
      refs.loadingState.hidden = true; refs.courseShell.hidden = false;
      refs.topicHomeLink.href = href(reviewCard ? '/reviews' : bankPath(group.bank_id));
      refs.topicHomeLink.textContent = '← ' + t(reviewCard ? 'paper.back' : 'training.back');
      refs.topicFeedbackButton.hidden = true;
      refs.lessonTitle.textContent = reviewCard ? group.questions[0].title : group.title;
      reader.frame.querySelector('.eyebrow').textContent = t(reviewCard ? 'paper.title' : group.questions.length ? 'lesson.topic' : 'reader.introductionTask');
      reader.frame.querySelector('.lessonToolbar').hidden = true;
      renderSidebar();
      visibilityHandler = () => {
        flushClock();
        if (!document.hidden && current?.phase === 'answer' && !current.submission_id) activeSince = performance.now();
        if (group.external_providers?.includes('hyperskill')) resumeHyperskill(e);
      };
      document.addEventListener('visibilitychange', visibilityHandler);
      const selected = group.questions.find(q => q.id === params.get('question')) || group.questions[0];
      const intro = group.introductions?.find(i => i.id === params.get('introduction'))
        || (!params.has('question') && group.content_order?.[0]?.type === 'introduction'
          ? group.introductions.find(i => i.id === group.content_order[0].id) : null);
      if (intro) selectIntroduction(intro.id);
      else if (selected) await select(selected.id, params.get('review') === '1'
        && !(selected.latest_attempt_mode === 'review' && selected.latest_attempt_phase !== 'done'),
        reviewCard ? params.get('attempt') : null);
      scheduleValidation();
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
  function renderSidebar() {
    if (embedded) {
      if (!embedded.selector) return;
      const required = new Set(embedded.reference.required_ids);
      const completed = new Set(embedded.reference.completed_ids);
      const order = group.content_order || group.questions.map(q => ({type: 'question', id: q.id}));
      embedded.selector.replaceChildren(...order.map(item => {
        const rows = item.type === 'question' ? group.questions : group.introductions;
        const title = rows.find(row => row.id === item.id).title;
        const status = required.has(item.id) ? completed.has(item.id) ? t('已完成') : t('training.requiredPractice') : t('training.optionalPractice');
        const option = node('option', '', title + ' · ' + status);
        option.value = item.type + ':' + item.id;
        return option;
      }));
      const selected = selectedIntroduction ? 'introduction:' + selectedIntroduction : current ? 'question:' + current.question_id : null;
      if (selected) embedded.selector.value = selected;
      return;
    }
    if (reviewCard) {
      const question = group.questions[0];
      renderReviewReader(reader.refs, {items: [{...question, completed: current?.phase === 'done',
        answer: current?.answer, result: current?.result}], phase: current?.phase,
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
      const label = readerStepTitle({...intro, kind: 'introduction'});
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
    const pages = (group.content_order || group.questions.map(q => ({type: 'question', id: q.id}))).map(item => {
      const value = item.type === 'introduction' ? group.introductions.find(i => i.id === item.id)
        : group.questions.find(q => q.id === item.id);
      return {...value, kind: item.type};
    });
    const index = pages.findIndex(item => item.id === id);
    if (!reviewCard && !embedded && !primary && group.questions.length && group.questions.every(q => q.completed)
        && (!current || current.phase === 'done')) {
      const finish = button(t('training.finishLearning'), 'primaryButton trainingFinish', () => {
        bridge.progressChanged();
        bridge.completeGroup(group.bank_id, group.id, selectedRoot);
      });
      const complete = bridge.completionAction?.(finish) ?? finish;
      if (index < pages.length - 1) extra.push(complete);
      else primary = complete;
    }
    if (!embedded && !reviewCard && !group.questions.length && index === pages.length - 1 && bridge.completionAction) {
      const finish = link(t('training.back'), bankPath(group.bank_id), 'primaryButton');
      primary = bridge.completionAction(finish);
    }
    readerNavigation(main, {previous: index > 0 ? pages[index - 1] : null, next: index >= 0 ? pages[index + 1] : null,
      idPrefix: 'training', primary, nextAsPrimary: pages[index]?.kind === 'introduction', extra,
      ...(embedded ? {previousLabel: 'training.previousPractice', nextLabel: 'training.nextPractice'} : {}),
      onSelect: page => page.kind === 'introduction' ? selectIntroduction(page.id) : select(page.id)});
  }
  function selectIntroduction(id) {
    const intro = group.introductions?.find(i => i.id === id); if (!intro) return;
    outlineControl?.dispose(); outlineControl = null;
    flushClock(); clockKey = null; clearTimeout(timer); ++selection; current = null;
    selectedIntroduction = id; reader.closeOnMobile(); renderSidebar();
    const step = {...intro, kind: 'introduction'};
    renderReaderStep(main, step, {titleId: 'trainingStepTitle', counter: t('阅读'), toolAnchor: embedded?.toolAnchor ?? main, topicBody});
    reader.refs.footerPosition.textContent = readerStepTitle(step); reader.refs.saveStatus.textContent = '';
    if (!embedded) history.replaceState(null, '', (bridge.readerHref || href)(
      groupPath(group.bank_id, group.id) + (selectedRoot ? '&' : '?') + 'introduction=' + encode(id)));
    navigationFor(id);
  }
  async function select(questionId, fresh = false, attemptId = null) {
    outlineControl?.dispose(); outlineControl = null;
    flushClock(); clockKey = null; clearTimeout(timer);
    setQuestionTools(embedded?.toolAnchor ?? main, undefined, undefined, topicBody);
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
      if (!embedded && !fieldFocus) history.replaceState(null, '', (bridge.readerHref || href)(groupPath(group.bank_id, group.id, questionId)
        + (reviewCard ? '&card=1&attempt=' + encode(state.attempt_id) : '')));
      current = remember(state); startClock(state); renderSidebar(); renderQuestion();
      if (fieldFocus) {
        const field = [...main.querySelectorAll('[data-reference-field]')].find(el => el.dataset.referenceField === fieldFocus.field);
        if (field) {
          field.dataset.sourceAnchor = fieldFocus.anchor;
          focusContentTarget(main, field);
        }
        fieldFocus = null;
      }
      if(state.hyperskill && !state.hyperskill.web_code && !state.hyperskill.local_only && !state.hyperskill.local_ide && !state.preview && state.phase==='answer' && state.can_submit) void warmHyperskill(state,e);
    } catch (failure) { if (alive(e, s)) error(main, failure, () => select(questionId, fresh, attemptId)); }
  }
  function renderQuestion() {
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
      reason: result.reason, details: [
        state.stopped && !result.stop_requested ? t('training.stopped') : result.practice_only && !state.stopped ? t('training.practice') : null,
        state.due_at ? t('training.nextDue', {time: formatDate(state.due_at)}) : null]} : null;
    const viewing = () => alive(e, s) && current?.attempt_id === state.attempt_id &&
      current.multi_step?.current_step_id === state.multi_step?.current_step_id;
    const currentBoard = () => viewing() && current.phase === 'answer' && current.can_submit && !current.submission_id;
    // The first answer uses a reader preview until post() opens the durable attempt.
    const canSubmit = !state.revealed && currentBoard();
    const whiteboard = !outline && !state.hyperskill && !state.academy && questionWhiteboard({
      key: JSON.stringify([location.origin, getAccess()?.learner_id, state.bank_id, state.question_id]), question: state.question,
      activePart: state.multi_step?.steps?.[state.multi_step.current_index],
      editable: Boolean(topicBody) || canSubmit, canSubmit,
      current: canSubmit ? currentBoard : viewing, language: getLanguage(), request,
      correct: result?.correct ?? state.multi_step?.steps?.[state.multi_step.current_index]?.result?.correct,
      submitted: state.answer_display ?? state.answer,
      submit: async answer => {
        const payload = {request_id: crypto.randomUUID(), attempt_id: state.attempt_id, answer, elapsed_ms: flushClock(),
          ...(state.multi_step ? {step_id: state.multi_step.current_step_id} : {})};
        save('submission', answerKey(state), JSON.stringify(payload));
        const next = await post('submit', payload);
        if (!alive(e, s)) return;
        settled(state, next); current = next; renderQuestion();
      },
    });
    const {stem, checkAnswer} = renderReaderStep(main, {...state.question, kind: 'question', answer: state.answer, answer_display: state.answer_display,
      explanation_html: outline ? null : state.explanation_html, multi_step: state.multi_step}, {titleId: 'trainingStepTitle', title: t('training.exercise', {number: index + 1}),
      whiteboard, topicBody,
      counter: t('reader.modulePosition', {current: index + 1, total: group.questions.length}), toolAnchor: embedded?.toolAnchor ?? main,
      showSubmittedInteraction: !outline && state.phase !== 'answer', submittedId: 'trainingSubmittedInteraction',
      showExplanation: !outline,
      collapseAnswer: Boolean(result && !result.self_rating && !result.stop_requested) &&
        canCheckAnswer(state.question.interaction),
      showAnswer: Boolean(!outline && state.answer_display && (state.phase === 'done' || state.proof_rubric?.length)), feedback, feedbackClass: 'trainingVerdict',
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
            if (current.phase === 'done') renderQuestion();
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
    } else if (state.phase === 'answer' && state.hyperskill?.web_code) {
      if (state.retry) {
        const feedback = state.hyperskill.web_code.feedback;
        if (feedback) main.append(node('p', 'inputHint', feedback));
        main.append(...retryControls(state, e, s, () => chooseRetry(state, e, s, 'retry')));
      } else webCodeAnswer(state, e, s);
    } else if (state.phase === 'answer' && state.retry && state.hyperskill?.local_ide) {
      main.append(...retryControls(state, e, s, () => chooseRetry(state, e, s, 'retry')));
      timer = setTimeout(() => pollAcademy(e, s, state), 1500);
    } else if (state.phase === 'answer' && state.hyperskill?.local_ide) {
      primary = academyAnswer({...state, academy:state.hyperskill.local_ide}, e, s);
    } else if (state.phase === 'answer' && state.hyperskill) {
      hyperskillAnswer(state, e, s);
    } else if (state.phase === 'answer' && state.academy) {
      primary = academyAnswer(state, e, s);
    } else if (state.phase === 'answer') {
      const draftKey = answerKey(state);
      let savedPayload = null;
      try { savedPayload = JSON.parse(read('submission', draftKey)); } catch {}
      const draft = savedPayload?.answer ?? (state.answer || read('draft', draftKey) || '');
      const {form, input, submit, bottom} = answerEditor(state.question, stem, draft,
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
        submit.textContent = pending ? t('training.checking') : failed || savedPayload ? t('training.retry') : t(state.multi_step ? 'question.submitStep' : 'training.submit');
        submit.disabled = sending || pending || !state.can_submit || (!failed && !savedPayload && !voice && !answerReady(input));
      };
      disable(pending || failed || Boolean(savedPayload) || !state.can_submit);
      form.append(bottom); main.append(form); primary = submit;
      form.addEventListener('voiceinputchange', refresh);
      input.addEventListener('input', () => { save('draft', draftKey, input.value); refresh(); });
      input.addEventListener('keydown', event => { if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && !event.isComposing) { event.preventDefault(); form.requestSubmit(); } });
      form.addEventListener('submit', event => {
        event.preventDefault();
        if (!submit.disabled) void send(false);
      });
      async function send(reveal) {
        if (sending) return;
        sending = true; const duration = flushClock();
        disable(true); refresh();
        try {
          let next;
          if (reveal) next = await post('reveal', {attempt_id: state.attempt_id,
            ...(state.multi_step ? {step_id: state.multi_step.current_step_id} : {})});
          else {
            const payload = savedPayload || {request_id: state.submission_id || crypto.randomUUID(), attempt_id: state.attempt_id, answer: input.value, elapsed_ms: duration,
              ...(state.multi_step ? {step_id: state.multi_step.current_step_id} : {})};
            savedPayload = payload;
            save('submission', draftKey, JSON.stringify(payload));
            await checkpointWhiteboard(root);
            if (!alive(e, s)) return;
            next = await post('submit', payload);
          }
          if (!alive(e, s)) return;
          settled(state, next); current = next; renderQuestion();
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
      if (state.hyperskill) {
        const receipts=node('div','hyperskillTraining');
        hyperskillQuestion(receipts,{question:{hyperskill:state.hyperskill},history:true,disabled:true});
        main.append(receipts);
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
    if (!state.proof_rubric_count && !state.academy && !state.hyperskill && (state.phase === 'shown' || state.phase === 'done' && (state.result.self_rating || state.result.stop_requested))) {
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
    if (state.can_learn && state.can_review_early) {
      const redo = button(t('training.redo'), 'secondaryButton trainingRedo', () => select(state.question_id, true));
      redo.disabled = ['pending', 'running'].includes(state.submission_status); extra.push(redo);
    }
    navigationFor(state.question_id, primary, extra);
  }
  function probeHyperskill(e,force=false) {
    if(hyperskillProbe)return hyperskillProbe;
    if(!force&&hyperskillAvailability!==null)
      return Promise.resolve(hyperskillAvailability);
    const pending=localHyperskill('health',{}, {timeout:3000})
      .then(value=>value.ready===true).catch(()=>false).then(ready=>{
        if(e===epoch) {
          if(ready) {
            const firstConnection=hyperskillAvailability!==true;
            hyperskillAvailability=true;hyperskillRetry=0;
            clearTimeout(hyperskillTimer);hyperskillTimer=null;
            paintHyperskillConnection();
            if(firstConnection)void requestHyperskill('warmup',{}).catch(()=>{});
          } else disconnectHyperskill(e);
        }
        return ready;
      }).finally(()=>{if(hyperskillProbe===pending)hyperskillProbe=null;});
    hyperskillProbe=pending;return pending;
  }
  function scheduleHyperskillRecovery(e) {
    if(e!==epoch||hyperskillAvailability!==false||document.hidden||hyperskillBusy||
        hyperskillRecovery||hyperskillTimer!==null||!current?.hyperskill||current.hyperskill.local_only)return;
    const delay=Math.min(30000,2000*2**Math.min(hyperskillRetry++,4));
    hyperskillTimer=setTimeout(()=>{
      hyperskillTimer=null;return refreshHyperskill(e);
    },delay);
  }
  function disconnectHyperskill(e) {
    if(e!==epoch)return;
    if(hyperskillAvailability!==false)hyperskillRetry=0;
    hyperskillAvailability=false;hyperskillWarm.clear();
    paintHyperskillConnection();scheduleHyperskillRecovery(e);
  }
  async function requestHyperskill(action,body,options) {
    const e=epoch;
    try {return await localHyperskill(action,body,options);}
    catch(failure) {
      if(failure.code==='hyperskill_unavailable')disconnectHyperskill(e);
      throw failure;
    }
  }
  function resumeHyperskill(e) {
    if(e!==epoch)return;
    clearTimeout(hyperskillTimer);hyperskillTimer=null;
    if(e===epoch&&!document.hidden&&hyperskillAvailability!==true)void refreshHyperskill(e);
  }
  function refreshHyperskill(e) {
    if(e!==epoch||document.hidden||hyperskillBusy||!current?.hyperskill||current.hyperskill.web_code||current.hyperskill.local_only||current.hyperskill.local_ide)return Promise.resolve();
    if(hyperskillRecovery)return hyperskillRecovery;
    clearTimeout(hyperskillTimer);hyperskillTimer=null;
    const recovery=(async()=>{
      if(await probeHyperskill(e,true) && e===epoch && current?.hyperskill &&
          !current.preview && current.phase==='answer' && current.can_submit)
        await warmHyperskill(current,e);
    })().finally(()=>{
      if(hyperskillRecovery===recovery)hyperskillRecovery=null;
      scheduleHyperskillRecovery(e);
    });
    hyperskillRecovery=recovery;return recovery;
  }
  function connectionText(state) {
    if(hyperskillAvailability===null)return '正在后台检查连接，可以先作答。';
    const connection=hyperskillWarm.get(state.attempt_id);
    if(hyperskillAvailability&&connection?.error)return '本机服务已连接，判题准备失败：'+connection.error.message;
    if(hyperskillAvailability)return connection?.ready?
      'Hyperskill 已就绪。':'正在后台准备 Hyperskill 判题，可以先作答。';
    return state.hyperskill.local_ready?'已具备验证过的参考答案，可直接提交。':
      '本机 Hyperskill 服务未连接，正在自动重试。';
  }
  function paintHyperskillConnection() {
    if(!current?.hyperskill||current.hyperskill.local_only||!main)return;
    const status=main.querySelector('.hyperskillConnection');
    if(status)status.textContent=connectionText(current);
    const send=main.querySelector('[data-hyperskill-submit]');
    if(send)send.textContent=hyperskillAvailability===false&&current.hyperskill.local_ready?'提交答案':'提交至 Hyperskill';
    const reconnect=main.querySelector('.hyperskillReconnect');
    if(reconnect)reconnect.hidden=hyperskillAvailability!==false&&!hyperskillWarm.get(current.attempt_id)?.error;
    if(hyperskillAvailability)main.querySelector('.trainingError[data-hyperskill-connection]')?.remove();
  }
  async function warmHyperskill(state,e,force=false) {
    if(state.hyperskill?.web_code||state.hyperskill?.local_only||state.hyperskill?.local_ide)return null;
    if(!force && !await probeHyperskill(e))return null;
    if(e!==epoch)return null;
    let entry=hyperskillWarm.get(state.attempt_id);
    if(entry&&!entry.ready&&!entry.error)return entry.promise;
    if(entry&&!force&&(!entry.error||Date.now()-entry.failedAt<5000))return entry.promise;
    entry={ready:false};hyperskillWarm.set(state.attempt_id,entry);
    entry.promise=(async()=>{
      try {
        await ensureAttempt(state.attempt_id);
        const grant=await request('academy/training/launch',{method:'POST',body:{attempt_id:state.attempt_id}});
        if(e!==epoch)return null;
        const result=await requestHyperskill('open',{ticket:grant.ticket});
        if(e!==epoch)return null;
        let prior;try{prior=JSON.parse(read('hyperskill',state.attempt_id));}catch{}
        if(prior?.request_id)result.request_id=prior.request_id;
        if(prior?.local_pending)Object.assign(result,{local:true,pending:true,local_pending:prior.local_pending});
        save('hyperskill',state.attempt_id,JSON.stringify(result));entry.ready=true;
        if(current?.attempt_id===state.attempt_id) {
          if((!state.hyperskill.prepared||result.ide?.watching||result.pending||result.last)&&!hyperskillBusy)renderQuestion();
          else paintHyperskillConnection();
        }
        return result;
      } catch(failure) {
        entry.error=failure;entry.failedAt=Date.now();
        if(e===epoch)paintHyperskillConnection();
        return null;
      }
    })();
    return entry.promise;
  }
  async function chooseRetry(state, e, s, choice) {
    const next = choice === 'show' && !state.has_reference_answer
      ? await request('academy/training/finish', {method: 'POST', body: {attempt_id: state.attempt_id}})
      : await post('retry', {attempt_id: state.attempt_id, choice, revision: state.retry.revision});
    if (!alive(e, s)) return;
    current = next;
    settled(state, next);
    if (next.phase === 'done') {
      flushClock(); await refreshGroup(e, s);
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
        'secondaryButton', invoke(() => chooseRetry(state, e, s, 'show')))];
    controls.forEach(control => { control.disabled = !state.can_submit || hyperskillBusy; });
    return controls;
  }
  function webCodeAnswer(state, e, s) {
    const id = state.attempt_id, spec = state.hyperskill.interaction;
    const disabled = !state.can_submit || getAccess()?.role === 'guest';
    const codeKey = 'code:' + id, stdinKey = 'stdin:' + id;
    const draft = read('draft', codeKey);
    const editor = hyperskillInput(spec, {value: draft || '', disabled});
    const box = node('div', 'hyperskillTraining');
    const stdin = node('textarea', 'answerInput'); stdin.rows = 2; stdin.maxLength = 4096;
    stdin.value = read('draft', stdinKey) ?? (state.hyperskill.web_code.language === 'java25' ? spec.samples?.[0]?.[0] ?? '' : '');
    const label = node('label', 'formField', t('code.stdin')); label.append(stdin);
    const actions = node('div', 'webCodeActions'), output = node('section', 'webCodeOutput');
    output.setAttribute('aria-live', 'polite');
    const run = button(t('training.codeRun'), 'secondaryButton', () => perform('run'));
    const submit = button(t('training.codeSubmit'), 'primaryButton', () => perform('submit'));
    const saveVersion = button(t('code.saveVersion'), 'secondaryButton', () => void saveDraft());
    const saveStatus = node('p', 'inputHint');
    saveStatus.setAttribute('role', 'status');
    actions.append(saveVersion, run, submit); box.append(editor.element, label, actions, saveStatus, output); main.append(box);
    if (getAccess()?.role === 'guest') box.append(node('p', 'inputHint', t('training.codeAccount')));
    const controls = [...editor.element.querySelectorAll('select, textarea'), stdin];
    let busy = false;
    function refresh() {
      for (const control of controls) control.disabled = disabled || busy;
      run.disabled = submit.disabled = disabled || busy || !editor.input.questionControl.complete();
      saveVersion.disabled = disabled || busy;
    }
    editor.input.addEventListener('input', () => { save('draft', codeKey, editor.input.value); refresh(); });
    stdin.addEventListener('input', () => save('draft', stdinKey, stdin.value));
    refresh();
    if (!disabled && draft == null) {
      const initial = editor.input.value;
      const {bank_id, group_id, question_id} = state;
      void request('training/code-versions?' + query({bank_id, group_id, question_id}), {fresh: true})
        .then(({items}) => {
          if (!box.isConnected || !alive(e, s) || busy || read('draft', codeKey) != null || editor.input.value !== initial
              || !items.length) return;
          const latest = items[0];
          editor.input.value = JSON.stringify({language: latest.language, code: latest.source});
          editor.input.dispatchEvent(new Event('input'));
        }).catch(() => {});
    }
    async function saveDraft() {
      if (busy || disabled) return;
      const {code, language} = JSON.parse(editor.input.value);
      busy = true; refresh();
      try {
        await ensureAttempt(id);
        if (!alive(e, s) || cacheAccess?.learner_id !== getAccess()?.learner_id) return;
        await request('training/code-versions', {method: 'POST', body: {attempt_id: id, language, source: code}});
        if (alive(e, s)) saveStatus.textContent = t('code.versionSaved');
      } catch (failure) {
        if (alive(e, s)) saveStatus.textContent = translateMessage(failure.message);
      } finally { busy = false; refresh(); }
    }
    async function perform(action) {
      if (busy || disabled) return;
      const source = JSON.parse(editor.input.value).code;
      let saved;
      try { saved = JSON.parse(read('submission', codeKey)); } catch {}
      const request_id = action === 'submit' && saved?.source === source ? saved.request_id : crypto.randomUUID();
      if (action === 'submit') save('submission', codeKey, JSON.stringify({source, request_id}));
      busy = true; refresh(); output.replaceChildren(node('p', 'inputHint', t(action === 'run' ? 'code.running' : 'training.checking')));
      try {
        const payload = {attempt_id: id, action, request_id, source, stdin: action === 'run' ? stdin.value : ''};
        if (action === 'run') {
          await ensureAttempt(id);
          const result = await request('training/code', {method: 'POST', body: payload, timeout: 65000});
          if (!alive(e, s)) return;
          output.replaceChildren(node('p', 'inputHint', result.feedback));
          for (const field of ['stdout', 'stderr']) {
            if (result[field]) output.append(node('strong', '', t('code.' + field)), node('pre', 'codeOutput', result[field]));
          }
        } else {
          const next = await post('code', payload, {timeout: 65000});
          save('submission', codeKey, null);
          if (!alive(e, s)) return;
          current = next; settled(state, next); renderQuestion();
          if (next.phase === 'done') { flushClock(); await refreshGroup(e, s); }
        }
      } catch (failure) { if (alive(e, s)) { output.replaceChildren(); error(output, failure); } }
      finally { busy = false; refresh(); }
    }
  }
  function hyperskillAnswer(state, e, s) {
    const localOnly = state.hyperskill.local_only;
    let data;
    try { data = JSON.parse(read('hyperskill', state.attempt_id)); } catch {}
    if(!data && state.hyperskill.prepared)data={interaction:state.hyperskill.interaction,
      local:localOnly || !hyperskillAvailability,last:state.hyperskill.local_last};
    if(localOnly) data={...data,local:true};
    else if(data)data={...data,connection:connectionText(state),
      disconnected:hyperskillAvailability===false||!!hyperskillWarm.get(state.attempt_id)?.error};
    const action = async (name, answer) => {
      if (hyperskillBusy || !state.can_submit) return;
      hyperskillBusy = true; if(name!=='status')renderQuestion();
      try {
        let saved;try{saved=JSON.parse(read('hyperskill',state.attempt_id));}catch{}
        data=saved||data;
        let result;
        if (name === 'open') {
          if(!await probeHyperskill(e,true))throw Object.assign(Error('本机 Hyperskill 服务尚未连接。'),{code:'hyperskill_unavailable'});
          result=await warmHyperskill(state,e,true);
          if(!result)throw hyperskillWarm.get(state.attempt_id)?.error||Error('Hyperskill 连接失败。');
        } else if (name !== 'retry' || state.hyperskill.type !== 'code') {
          const ready=!localOnly && await probeHyperskill(e,['submit','ide'].includes(name));
          if(!alive(e,s))return;
          if(name==='status'&&!ready&&!data?.local_pending)return;
          if((name==='status'||name==='submit')&&data?.local_pending) {
            const next=await post('hyperskill-submit',data.local_pending);
            result={interaction:state.hyperskill.interaction,local:true,last:next.hyperskill.local_last};
          } else if(name==='submit' && !ready && !data?.pending) {
            if(!state.hyperskill.local_ready)throw Object.assign(Error('本机 Hyperskill 服务尚未连接，答案已保留，请重新连接后提交。'),{code:'hyperskill_unavailable'});
            const payload={attempt_id:state.attempt_id,request_id:crypto.randomUUID(),answer,elapsed_ms:flushClock()};
            data={...data,local:true,local_pending:payload};
            save('hyperskill',state.attempt_id,JSON.stringify(data));
            const next=await post('hyperskill-submit',payload);
            result={interaction:state.hyperskill.interaction,local:true,last:next.hyperskill.local_last};
          } else if(name==='retry' && data?.local) {
            result={interaction:state.hyperskill.interaction,local:true};
          } else {
          if(['submit','ide','retry'].includes(name)&&(!data?.session||!hyperskillWarm.get(state.attempt_id)?.ready)) {
            const requestId=data?.request_id;
            data=await warmHyperskill(state,e);
            if(!data)throw hyperskillWarm.get(state.attempt_id)?.error||Error('本机 Hyperskill 服务尚未连接。');
            if(requestId)data={...data,request_id:requestId};
          }
          const requestId = data.request_id || crypto.randomUUID();
          if (name === 'submit') {
            data.request_id = requestId; save('hyperskill',state.attempt_id,JSON.stringify(data));
          }
          result = name === 'retry' && data.last?.status !== 'wrong' ? data :
            await requestHyperskill(name,{session:data.session,attempt_id:data.attempt_id,
              ...(name==='submit'?{answer,request_id:requestId}:{})});
          }
        }
        if (!alive(e,s)) return;
        if (result) save('hyperskill',state.attempt_id,JSON.stringify(result));
        if (name==='retry') {
          await chooseRetry(state, e, s, 'retry');
        } else {
          const next = await request('training/state?' + query({attempt_id:state.attempt_id}));
          if (!alive(e,s)) return;
          settled(state, next);
          current = next;
          if (next.phase==='done') { flushClock(); await refreshGroup(e,s); }
        }
      } catch (failure) {
        if (alive(e,s)) {
          if(failure.code==='hyperskill_unavailable')disconnectHyperskill(e);
          if (name==='submit' && data && !data.local && data.request_id) save('hyperskill',state.attempt_id,JSON.stringify({
            ...data,pending:true,message:'提交状态尚未确认，请先刷新结果。'}));
          if(data?.local_pending) {
            const rejected=failure.status>=400&&failure.status<500&&![408,429].includes(failure.status);
            save('hyperskill',state.attempt_id,JSON.stringify(rejected?
              {interaction:state.hyperskill.interaction,local:true}:
              {...data,pending:true,message:'正在确认原答案的判题结果，请稍候。'}));
          }
          hyperskillBusy=false; renderQuestion(); error(main,failure);
          if(failure.code==='hyperskill_unavailable')main.querySelector('.trainingError')?.setAttribute('data-hyperskill-connection','');
          if(name==='status'&&(data?.local_pending||hyperskillAvailability!==false)) {
            clearTimeout(timer);timer=setTimeout(()=>{if(alive(e,s))void action('status');},5000);
          }
          return;
        }
      } finally { hyperskillBusy=false; scheduleHyperskillRecovery(e); }
      if (alive(e,s)) renderQuestion();
    };
    const box=node('div','hyperskillTraining');
    hyperskillQuestion(box,{question:{...state.question,hyperskill:state.hyperskill},history:false,topic:Boolean(embedded),
      disabled:hyperskillBusy||!state.can_submit,data,draft:read('draft',state.attempt_id)||'',
      onDraft:value=>save('draft',state.attempt_id,value),action,retryManaged:true,
      retryControls:state.retry ? retryControls(state, e, s, () => action('retry')) : null});
    main.append(box);
    if ((data?.pending||data?.ide?.watching) && !hyperskillBusy && (data?.local_pending||hyperskillAvailability!==false))
      timer=setTimeout(()=>{if(alive(e,s))void action('status');},2500);
    else if (data?.last?.status==='correct' && !hyperskillBusy) timer=setTimeout(()=>pollAcademy(e,s,state),1500);
  }
  function academyAnswer(state, e, s) {
    const adapter = async (name, body) => {
      await ensureAttempt(body.attempt_id);
      return request('academy/training/' + name, {method: 'POST', body});
    };
    const open = button(t(state.academy.opened ? 'academy.resume' : 'academy.open'), 'primaryButton academyTrainingOpen', async () => {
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
      if (!state.hyperskill) {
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
          JSON.stringify(next.academy || next.hyperskill?.local_ide) === JSON.stringify(state.academy || state.hyperskill?.local_ide)) {
        timer = setTimeout(() => pollAcademy(e, s, next), 1500);
        return;
      }
      settled(state, next); current = next;
      if (next.phase === 'done') { flushClock(); await refreshGroup(e, s); }
      if (alive(e, s)) renderQuestion();
    } catch (failure) { if (alive(e, s)) error(main, failure, () => pollAcademy(e, s, state)); }
  }
  async function refreshGroup(e, s) {
    const updated = await request('training/group?' + query({bank_id: group.bank_id, group_id: group.id}));
    if (!alive(e, s)) return;
    group = {...group, ...cardGroup(updated)};
    histories.clear(); renderSidebar();
    if (embedded) embedded.onChange();
  }
  async function poll(e, s, state) {
    try {
      const next = await request('training/submission?' + query({submission_id: state.submission_id}));
      if (!alive(e, s)) return;
      settled(state, next); current = next;
      if (next.phase === 'done') await refreshGroup(e, s);
      if (alive(e, s)) renderQuestion();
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
  function scheduleValidation() {
    clearTimeout(validationTimer);
    if (group) validationTimer = setTimeout(async () => {
      const e = epoch, revision = change;
      try {
        if (document.hidden || opening.size || writes || outlineControl?.busy || root.inert || !group) return;
        const next = await request('training/group?' + query({bank_id: group.bank_id, group_id: group.id, reader: 1}), {fresh: true});
        if (e !== epoch || revision !== change || writes || outlineControl?.busy) return;
        const old = current;
        const nextGroup = cardGroup(next);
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
            // Preparing a bridge round changes its connection metadata, not the
            // displayed problem. Keep the live controls and selection intact.
            const connectionOnly = old.phase === 'answer' && old.hyperskill?.prepared && updated.hyperskill &&
              JSON.stringify({...updated, hyperskill: {...updated.hyperskill,
                round_id: old.hyperskill.round_id, opened: old.hyperskill.opened}}) === JSON.stringify(old);
            const sameOutline = outlineControl && old.phase === 'answer' && updated.phase === old.phase &&
              updated.attempt_id === old.attempt_id && updated.can_submit === old.can_submit &&
              updated.submission_id === old.submission_id && updated.submission_status === old.submission_status &&
              JSON.stringify(updated.outline) === JSON.stringify(old.outline);
            if (old.submission_id || read('submission', answerKey(old))) settled(old, updated);
            current = updated; renderSidebar();
            if (connectionOnly) paintHyperskillConnection();
            else if (!sameOutline) renderQuestion();
          } else if (sidebarChanged) renderSidebar();
        } else if (sidebarChanged) {
          renderSidebar();
        }
      } catch (failure) {
        if (e === epoch && main) {
          if (failure.code === 'prerequisites_not_ready' && current) {
            current = {...current, dependency_ready: false, can_submit: false, can_learn: false};
            renderQuestion();
          }
          error(main, failure);
        }
      } finally { if (e === epoch) scheduleValidation(); }
    }, 5000);
  }
  function renderReviews(data) {
    const section = node('section', 'trainingReviewSection'); section.append(node('h2', 'trainingSectionTitle', t('training.reviewCards')));
    if (data.all_materials) section.append(node('p', 'inputHint', t('admin.allCards')));
    const grid = node('div', 'atomicReviewList'); section.append(grid);
    for (const item of data.items) {
      const card = node('article', 'courseChoice'); card.append(node('h3', '', item.title), node('p', '', `${item.bank_title} · ${item.group_title}`),
        link(t('training.review'), groupPath(item.bank_id, item.group_id, item.question_id) + '&review=1', 'primaryButton')); grid.append(card);
    }
    if (!data.items.length) grid.append(node('p', 'portalEmpty', t('training.noDue')));
    if (data.next_due_at) section.append(node('p', '', t('training.nextDue', {time: formatDate(data.next_due_at)})));
    return section;
  }
  async function mount(reference, host, onChange = () => {}, toolAnchor = host, topicId = null) {
    stop(); cacheAccess = getAccess();
    embedded = {reference, onChange, toolAnchor, topicId}; reviewCard = Boolean(reference.question_id); reviewQuestion = reference.question_id;
    const e = epoch;
    host.replaceChildren(node('p', '', t('training.loading')));
    try {
      const next = await request('training/group?' + query({bank_id: reference.bank_id, group_id: reference.group_id, reader: 1}), {fresh: true});
      if (e !== epoch) return;
      group = cardGroup(next);
      for (const value of Object.values(next.reader_states || {})) remember(value);
      main = node('section', 'embeddedBankQuestion');
      const saveStatus = node('p', 'inputHint');
      host.replaceChildren(main, saveStatus);
      if (!reviewCard) {
        const label = node('label', 'inputHint embeddedPracticeSelector', t('training.selectPractice'));
        const selector = node('select', 'inlineBlank');
        embedded.selector = selector;
        label.append(selector); host.prepend(label);
        selector.addEventListener('change', () => {
          const [type, id] = selector.value.split(':');
          if (type === 'introduction') selectIntroduction(id);
          else void select(id);
        });
      }
      reader = {refs: {footerPosition: node('span'), saveStatus}, closeOnMobile() {}, destroy() {host.replaceChildren();}};
      mathStyle = node('style'); mathStyle.textContent = group.math_css; document.head.append(mathStyle);
      visibilityHandler = () => {
        flushClock();
        if (!document.hidden && current?.phase === 'answer' && !current.submission_id) activeSince = performance.now();
        if (group.external_providers?.includes('hyperskill')) resumeHyperskill(e);
      };
      document.addEventListener('visibilitychange', visibilityHandler);
      if (group.external_providers?.includes('hyperskill')) {
        onlineHandler = () => resumeHyperskill(e); window.addEventListener('online', onlineHandler);
      }
      if (reviewCard) await select(reference.question_id);
      else {
        const completed = new Set(reference.completed_ids);
        const pending = reference.required_ids.find(id => !completed.has(id));
        const first = group.content_order?.[0];
        if (pending) await select(pending);
        else if (first?.type === 'introduction') selectIntroduction(first.id);
        else if (group.questions.length) await select(group.questions[0].id);
        else if (group.introductions?.length) selectIntroduction(group.introductions[0].id);
      }
      if (e === epoch) scheduleValidation();
    } catch (failure) { if (e === epoch) error(host, failure, () => mount(reference, host, onChange, toolAnchor)); }
  }
  function updatePractice(reference) {
    if (!embedded?.selector || JSON.stringify(embedded.reference) === JSON.stringify(reference)) return;
    embedded.reference = reference;
    renderSidebar();
  }
  return {open, mount, stop, renderReviews, updatePractice, renderPending};
}
