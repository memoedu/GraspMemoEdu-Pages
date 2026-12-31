import {mountCourseVisual} from './interactive-demo.js?v=3d9c716ff6acc397';
import {pairEditions, translatableEdition} from './study-tools.js?v=3d9c716ff6acc397';
import {bindReadingSelectionPage} from './content-lines.js?v=3d9c716ff6acc397';
import {t, learningTitle} from './i18n.js?v=3d9c716ff6acc397';
import {attachFormulaEditing} from './formula-input.js?v=3d9c716ff6acc397';
import {questionInput, answerReady, choiceTypeField} from './question-input.js?v=3d9c716ff6acc397';
import {referenceAnswer, answerCallouts, submittedAnswer, appendAnswerSide} from './self-assessment.js?v=3d9c716ff6acc397';
import {enhanceTopicContent} from './topic-content.js?v=3d9c716ff6acc397';
import {prepareMathContent} from './math-presentation.js?v=3d9c716ff6acc397';
import {sourceAttributions} from './memory-chunk.js?v=3d9c716ff6acc397';
import {mountPassageBlanks} from './composite-input.js?v=3d9c716ff6acc397';
import {placeContentActions} from './content-report.js?v=3d9c716ff6acc397';
import {answerAssessment, pointAssessment} from './point-assessment.js?v=3d9c716ff6acc397';
import {setQuestionTools} from './question-tools.js?v=3d9c716ff6acc397';
import {enableVoiceAnswer} from './voice-input.js?v=3d9c716ff6acc397';
import {mountAnswerConversion} from './answer-conversion.js?v=3d9c716ff6acc397';
import {fromWhiteboard} from './whiteboard-answer.js?v=3d9c716ff6acc397';
import {writtenStep} from './written-answer.js?v=3d9c716ff6acc397';
import {hintCallout} from './outline-disclosure.js?v=3d9c716ff6acc397';

const node = (tag, cls = '', text) => {
  const item = document.createElement(tag); item.className = cls;
  if (text !== undefined) item.textContent = text;
  return item;
};

const action = (label, cls, onClick, disabled = false) => {
  const item = node('button', cls, label); item.type = 'button'; item.disabled = disabled;
  item.addEventListener('click', onClick); return item;
};

let carelessBridge = null, carelessEpoch = 0;

export function configureCarelessMarks(bridge) {
  carelessBridge = bridge;
  carelessEpoch += 1;
  document.querySelectorAll('[data-careless-control]').forEach(item => item.remove());
}

export function carelessLearner(access) {
  return access?.role === 'account' && access.is_student === true && access.is_advanced_learner === true
    && access.learner_id || null;
}

// Keep existing browser marks readable. Question IDs are unique within a bank.
function carelessQuestion(context) {
  if (!context?.question_id) return null;
  const {bank_id, group_id, topic_id, question_id} = context;
  if (bank_id) return group_id ? JSON.stringify(['training', bank_id, question_id]) : null;
  return topic_id ? JSON.stringify(['review', topic_id, question_id]) : null;
}

function carelessKey(learner, question = null) {
  return 'graspmemoedu:careless:' + JSON.stringify([learner, question]);
}

export function carelessStored(learner, question = null) {
  if (!learner) return false;
  try { return localStorage.getItem(carelessKey(learner, question)) === '1'; } catch { return false; }
}

async function carelessAllowed(learner, epoch) {
  const bridge = carelessBridge;
  const current = () => bridge && epoch === carelessEpoch && learner && !bridge.getIdentityProblem() && carelessLearner(bridge.getAccess()) === learner;
  if (!current()) return false;
  try {
    const verified = await bridge.request('access', {fresh: true});
    return current() && carelessLearner(verified) === learner;
  } catch { return false; }
}

export async function saveCarelessSetting(learner, enabled) {
  if (!await carelessAllowed(learner, carelessEpoch)) return false;
  const key = carelessKey(learner);
  if (enabled) localStorage.setItem(key, '1');
  else localStorage.removeItem(key);
  return true;
}

export async function appendCarelessMark(host, context, correct) {
  const learner = carelessLearner(carelessBridge?.getAccess());
  const question = carelessQuestion(context);
  if (correct !== false || !learner || !question || !carelessStored(learner)) return;
  const epoch = carelessEpoch;
  const button = action('', 'secondaryButton', async () => {
    if (button.disabled || !button.isConnected) return;
    button.disabled = true;
    try {
      if (!await carelessAllowed(learner, epoch) || !button.isConnected || !carelessStored(learner)) {
        button.remove(); return;
      }
      const key = carelessKey(learner, question);
      if (carelessStored(learner, question)) localStorage.removeItem(key);
      else localStorage.setItem(key, '1');
      refresh();
    } catch { button.textContent = t('training.carelessStorageError'); }
    finally { button.disabled = false; }
  });
  function refresh() {
    const marked = carelessStored(learner, question);
    button.textContent = t(marked ? 'training.carelessUndo' : 'training.carelessMark');
    button.setAttribute('aria-pressed', String(marked));
  }
  button.dataset.carelessControl = 'mark';
  button.hidden = true;
  host.append(button);
  if (!await carelessAllowed(learner, epoch) || !button.isConnected || !carelessStored(learner)) {
    button.remove(); return;
  }
  refresh(); button.hidden = false;
}

export function lessonTaskLabel(task, fallback) {
  if (task.topic_kind === 'introduction' && !task.has_practice) {
    return t(task.content_update ? 'reader.introductionUpdate' : 'reader.introductionTask');
  }
  return fallback || t('portal.lesson') + (task.retake ? t('portal.retake') : '');
}

export function readingBlockTitle(block, {formatVersion = 2, readingOnly = false} = {}) {
  if (formatVersion !== 2) return t('Introduction');
  // Bare Introduction nodes carry prose in sectioned imports and in reading-only material.
  if ((block.section?.id || readingOnly) && /^(?:Introduction|引论)?$/i.test(block.title?.trim() || '')) {
    return t('reader.body');
  }
  return (block.title || 'Introduction').replace(/^(?:Introduction|引论)(?=\s*[:：]|$)/i, t('Introduction'));
}

export function readerStepTitle(step, options) {
  if (step?.kind === 'introduction') return readingBlockTitle(step, options);
  if (step?.kind === 'completion') return t('学习结果');
  return learningTitle(step?.title || '');
}

// Recall follows authored sections; saved steps still record actual learning order.
export function historyContentKey(step) {
  if (step.kind === 'introduction') return `introduction:${step.introduction_id || ''}`;
  if (step.kind === 'practice') return `example:${step.module_id}`;
  return `${step.kind}:${step.module_id || ''}`;
}

export function readerHistorySteps(state) {
  const visited = [...(state?.steps || []), ...(state?.guidance_history || [])]
    .filter(step => step.visited && step.unlocked);
  if (state?.topic_format_version === 2) {
    if (!state.content_order?.length) return visited;
    const positions = new Map(state.content_order.map((section, index) => [`${section.kind}:${section.id}`, index]));
    const position = step => step.kind === 'completion' ? state.content_order.length + 1
      : step.kind === 'atomic_card' ? (positions.get(`introduction:${step.introduction_id}`) ?? 0) + .5
      : positions.get(historyContentKey(step)) ?? state.content_order.length;
    return visited.slice().sort((a, b) => position(a) - position(b));
  }
  const introductions = visited.filter(step => step.kind === 'introduction');
  const modules = (state?.modules || []).flatMap(module => visited.filter(step => step.module_id === module.id
    && !['introduction', 'completion'].includes(step.kind)));
  return [...introductions, ...modules, ...visited.filter(step => step.kind === 'completion')];
}

export function readerContent(html, references) {
  const body = node('div', 'courseContent'); body.innerHTML = html || '';
  if (!body.querySelector('[data-notebook-topic]')) enhanceTopicContent(body, references);
  return body;
}

// Both readers supply DOM nodes so lab text stays literal and practice HTML keeps its enhancements.
export function practiceTask(content, hint, {title, checkbox} = {}) {
  const row = node('div', 'practiceTask reading-outline');
  const requirement = node('aside', 'inline-document-callout callout');
  requirement.dataset.callout = 'requirement';
  requirement.tabIndex = 0;
  if (title) {
    requirement.setAttribute('aria-label', title);
    const label = node('div', 'callout-label');
    label.append(node('strong', '', title));
    requirement.append(label);
  }
  const body = node('div', 'callout-content');
  if (checkbox) {
    const item = node('div', 'practiceChecklistItem');
    item.append(checkbox, content);
    body.append(item);
  } else body.append(content);
  requirement.append(body);
  row.append(requirement);
  if (hint) row.append(hintCallout(hint, t('training.taskHint')));
  return row;
}

// Revealed, self-rated and unattempted steps keep their source gaps without
// manufacturing an empty submitted-answer form or an isolated blank number.
export function staticStepBlanks(stem, interaction) {
  if (interaction?.type !== 'fill_blank' || stem?.dataset.writtenStep) return;
  const fields = mountPassageBlanks(stem, interaction.blanks, () => node('span', 'multiStepBlank', '______'));
  for (const {wrapper, field} of fields) wrapper.replaceWith(field);
}

function stepAnswer(panel, part, references) {
  const box = node('div', 'multiStepAnswer');
  const reference = referenceAnswer(part, {allowText: true}); if (reference) box.append(reference);
  box.append(answerCallouts(part, part.explanation_html ? readerContent(part.explanation_html, references) : null));
  if (box.childElementCount) panel.append(box);
}

export function renderMultiStep(target, view, {references, decorate = body => body} = {}) {
  const group = node('div', 'multiStepQuestion');
  group.append(node('p', 'multiStepProgress', t('question.multiStepProgress', {
    current: Math.min(view.current_index + 1, view.total), total: view.total})));
  let currentStem;
  for (const part of view.steps) {
    const panel = node('section', 'multiStepPart'); panel.dataset.stepId = part.id;
    const title = node('h3', 'multiStepLabel', part.label);
    const written = writtenStep(part);
    const body = decorate(readerContent(written ?? part.html, references), `step:${part.id}`);
    if (written !== null) body.dataset.writtenStep = 'result';
    bindReadingSelectionPage(body, title);
    panel.append(title, body);
    if (part.id === view.current_step_id) { currentStem = body; panel.classList.add('multiStepCurrent'); }
    if (part.result) {
      panel.append(node('p', part.result.correct ? 'multiStepPassed' : 'multiStepFailed',
        t(part.result.correct ? 'question.stepPassed' : 'question.stepFailed')));
      if (part.result.self_rating != null) {
        staticStepBlanks(body, part.interaction);
      } else if (fromWhiteboard(part.result.answer)) {
        staticStepBlanks(body, part.interaction);
        panel.append(submittedAnswer(part, part.result.answer));
      } else if (written !== null) {
        let text;
        try { text = JSON.parse(part.result.answer)?.result; } catch { /* Use the saved display below. */ }
        panel.append(submittedAnswer({}, text ?? part.result.answer_display));
      } else if (part.interaction?.type !== 'text') panel.append(questionInput(part.interaction, {
        id: `step-answer-${part.id}`, value: part.result.answer, stem: body, disabled: true}).element);
      else panel.append(submittedAnswer(part, part.result.answer, part.result.answer_display));
      if (part.result.reason && part.result.self_rating == null) panel.append(node('p', 'feedbackReason', part.result.reason));
    } else if (view.finished) staticStepBlanks(body, part.interaction);
    if (part.explanation_html) stepAnswer(panel, part, references);
    group.append(panel);
  }
  target.append(group); return currentStem;
}

export function readingFields(target, step, {references, decorate = body => body} = {}) {
  if (step.example) {
    const example = decorate(readerContent(step.example, references), 'example');
    example.classList.add('readingExample'); example.dataset.field = 'example';
    target.append(example);
  }
  if (step.footnotes?.length) {
    const notes = node('aside', 'readingFootnotes'); notes.dataset.field = 'footnotes';
    notes.setAttribute('role', 'doc-endnotes'); notes.setAttribute('aria-label', '脚注');
    for (const note of step.footnotes) {
      const body = decorate(readerContent(note.html, references), 'footnotes', note.id);
      body.dataset.footnoteId = note.id; notes.append(body);
    }
    target.append(notes);
  }
}

export function readingSectionTitle(section) {
  return /^Introduction$/i.test(section.title?.trim()) ? t('Introduction') : section.title;
}

export function readingSectionHeading(section) {
  if (!section?.title) return null;
  const title = readingSectionTitle(section);
  const heading = node('h' + Math.min(6, section.level + 1), 'readingSectionHeading', title);
  if (section.title_html) {
    heading.innerHTML = section.title_html;
    if (title !== section.title) {
      const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
      let replacement = title;
      for (let text = walker.nextNode(); text; text = walker.nextNode()) {
        if (!text.data.trim()) continue;
        text.data = replacement;
        replacement = '';
      }
      if (replacement) heading.textContent = title;
    }
    prepareMathContent(heading);
  }
  heading.dataset.sectionId = section.id; heading.dataset.level = String(section.level);
  return heading;
}

export function pageTurn(control, key) {
  control.dataset.pageKey = key;
  return control;
}

export function renderSourceReader(target, state, index = 0, onNavigate = () => {}, draft = {}) {
  const blocks = state.blocks || [], block = blocks[index];
  target.replaceChildren();
  const notice = node('aside', 'featureNotice');
  notice.append(node('strong', '', state.availability.readable ? '可阅读 · 暂不可训练' : '已保存来源 · 原材料尚无正文'));
  const reasons = node('ul');
  for (const reason of state.availability.reasons) reasons.append(node('li', '', reason.message || reason.code));
  notice.append(reasons); target.append(notice);
  if (block) {
    const article = node('section', 'sourceReadingBlock');
    renderReaderStep(article, block, {titleId: 'sourceReadingTitle', submittedId: 'sourceInput', showAnswer: false,
      decorate: (body, kind, id) => draft.decorate?.(body, block, kind, id) ?? body,
      editInteraction: block.preview_answer ? draft : null, toolAnchor: target, topicBody: draft.topicBody});
    if (state.availability.readable) void mountCourseVisual(article, state.topic_id, block);
    target.append(article);
    const nav = node('nav', 'stepNavigation'); nav.setAttribute('aria-label', '阅读内容');
    nav.append(pageTurn(action('上一页', 'secondaryButton', () => onNavigate(index - 1), index === 0), 'ArrowLeft'),
      node('span', 'stepCounter', `${index + 1} / ${blocks.length}`),
      pageTurn(action('下一页', 'primaryButton', () => onNavigate(index + 1), index === blocks.length - 1), 'ArrowRight'));
    for (const control of nav.querySelectorAll('button')) control.dataset.navAvailable = String(!control.disabled);
    target.append(nav);
  } else {
    setQuestionTools(target, undefined, undefined, draft.topicBody);
    target.append(node('p', '', '原材料尚无正文。'));
  }
  if (state.references?.length) {
    const refs = node('details', 'sourceReferences'); refs.append(node('summary', '', '参考资料'));
    for (const ref of state.references) {
      const a = node('a', '', ref.label || ref.url); a.href = ref.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; refs.append(a);
    }
    target.append(refs);
  }
}

// One presentation path for prose, stems, submitted answers and explanations.
// Controllers supply state and callbacks; this module never submits or schedules.
export function renderReaderStep(target, step, {titleId = 'stepTitle', title = readerStepTitle(step), counter,
  references, decorate = body => body, submittedId = 'submittedInteraction',
  showSubmittedInteraction = !step.actions?.includes('submit'), submittedValue = step.answer || '',
  showAnswer = step.answer !== null && step.answer !== undefined && step.answer !== '',
  feedback = step.feedback, feedbackClass = '', markContext = null, referenceSource = step,
  showExplanation = !(step.revealed && step.actions?.includes('submit')), collapseAnswer = false, answerDisclosure,
  notice, editInteraction = null, toolAnchor = target, whiteboard, topicBody} = {}) {
  setQuestionTools(toolAnchor, step, whiteboard, topicBody);
  const heading = node('div', 'stepHeader'), titleNode = node('h2', 'stepTitle', title);
  titleNode.id = titleId; titleNode.tabIndex = -1; heading.append(titleNode);
  if (counter) heading.append(node('span', 'stepCounter', counter));
  let stem = decorate(readerContent(step.html, references), 'question');
  bindReadingSelectionPage(stem, titleNode);
  const actions = node('div', 'questionActions');
  placeContentActions(stem, actions);
  heading.append(actions);
  target.setAttribute('aria-labelledby', titleId); target.replaceChildren(heading, stem);
  if (step.original_html && step.original_html !== step.html) {
    const original = readerContent(step.original_html, references);
    bindReadingSelectionPage(original, titleNode);
    stem.after(original);
    pairEditions(stem, original);
  } else {
    translatableEdition(stem, step, html => {
      const translated = readerContent(html, references);
      bindReadingSelectionPage(translated, titleNode);
      return translated;
    });
  }
  const sectionHeading = readingSectionHeading(step.section); if (sectionHeading) target.prepend(sectionHeading);
  readingFields(target, step, {references, decorate});
  const attributions = sourceAttributions(step.source_attributions); if (attributions) target.append(attributions);
  const typeField = choiceTypeField(step.interaction); if (typeField) heading.after(typeField);
  if (notice) heading.after(node('p', 'introductionUpdateNotice', notice));
  if (step.multi_step) stem = renderMultiStep(target, step.multi_step, {references, decorate}) || stem;
  const showingStepAnswer = step.multi_step && !step.multi_step.finished && showExplanation && step.explanation_html;
  const assessment = answerAssessment(referenceSource);
  if (showingStepAnswer) staticStepBlanks(stem, step.interaction);
  else if (showSubmittedInteraction && step.interaction && step.interaction.type !== 'text' && !fromWhiteboard(submittedValue)) {
    const editable = Boolean(editInteraction);
    const {element, input} = questionInput(step.interaction, {id: submittedId, stem,
      value: editable ? editInteraction.value : submittedValue, disabled: !editable,
      feedback: showExplanation ? referenceSource.choice_feedback : null, assessment});
    if (editable) {
      target.append(node('p', 'inputHint', t(editInteraction.hint || 'source.practiceDraft')));
      if (editInteraction.save) input.addEventListener('input', () => editInteraction.save(input.value));
    }
    target.append(element);
  }
  if (showAnswer && !step.multi_step) {
    const answer = node('details', 'submittedAnswer');
    answer.append(node('summary', '', t('查看已提交答案')), submittedAnswer(step, step.answer, step.answer_display ?? step.answer)); target.append(answer);
  }
  if (feedback) {
    const verdict = node('div', `feedback ${feedbackClass} ${feedback.correct ? 'correct' : 'incorrect'}`.replace(/\s+/g, ' '));
    verdict.setAttribute('role', 'status');
    const body = node('div');
    body.append(node('span', 'feedbackTitle', feedback.title || t(feedback.correct ? '回答正确' : '本题回答有误')));
    for (const reason of [feedback.reason, ...(feedback.details || [])].filter(Boolean)) {
      if (assessment?.items?.length && /^\d+ [✓✗](?: · \d+ [✓✗])*$/.test(reason)) continue;
      body.append(node('div', 'feedbackReason', reason));
    }
    verdict.append(node('span', 'feedbackIcon', feedback.correct ? '✓' : '!'), body); target.append(verdict);
    if (markContext) void appendCarelessMark(body, markContext, feedback.correct);
  }
  const answerSide = document.createDocumentFragment();
  if (showExplanation && !referenceSource.result?.assessment_result && !referenceSource.assessment_result && assessment?.items?.length) {
    const assessed = pointAssessment(assessment, step.interaction); if (assessed) target.append(assessed);
  }
  if (showingStepAnswer) {
    stepAnswer(stem.closest('.multiStepPart'), {...referenceSource, explanation_html: step.explanation_html}, references);
  } else if (showExplanation) {
    const reference = referenceAnswer(referenceSource); if (reference) answerSide.append(reference);
    const explanation = step.explanation_html ? decorate(readerContent(step.explanation_html, references), 'explanation') : null;
    const details = answerCallouts(referenceSource, explanation);
    if (explanation && details.contains(explanation)) {
      const heading = details.querySelector('.answerExplanation .exampleExplanationHeader') || titleNode;
      bindReadingSelectionPage(explanation, heading);
      if (step.original_explanation_html && step.original_explanation_html !== step.explanation_html) {
        const original = readerContent(step.original_explanation_html, references);
        bindReadingSelectionPage(original, heading);
        explanation.after(original);
        pairEditions(explanation, original);
      }
    }
    answerSide.append(details);
  }
  const linkedPanels = step.multi_step?.finished ? [...target.querySelectorAll('.multiStepPart > .multiStepAnswer')] : [];
  const checkAnswer = appendAnswerSide(target, answerSide, {collapsed: collapseAnswer, ...answerDisclosure, linkedPanels});
  return {heading, title: titleNode, stem, checkAnswer};
}

export function markHistoryLocked(control) {
  const label = t('history.locked');
  const icon = node('span', 'historyLock');
  icon.setAttribute('aria-hidden', 'true');
  control.title = label;
  control.setAttribute('aria-label', `${control.textContent} · ${label}`);
  control.append(icon);
}

const historyIconPaths = {
  read: 'M4 12l5 5L20 6',
  pending: 'M4 4h16v16H4z',
  reading: 'M12 6C9.7 4.4 6.8 4 3 5v13c3.8-1 6.7-.6 9 1 2.3-1.6 5.2-2 9-1V5c-3.8-1-6.7-.6-9 1zm0 0v13',
  latest: 'M5 21V4m0 1c4-4 9 4 15 0v10c-6 4-11-4-15 0',
};

export function appendHistoryPageIcons(control, {read = false, latest = false, reading = true, pending = false,
  labels = {}} = {}) {
  const icons = node('span', 'historyPageIcons');
  const add = (kind, labelKey) => {
    const label = labels[kind] ?? t(labelKey);
    const icon = node('span', 'historyPageIcon');
    icon.dataset.historyIcon = kind;
    icon.setAttribute('role', 'img');
    icon.setAttribute('aria-label', label);
    icon.title = label;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', historyIconPaths[kind]);
    svg.append(path);
    icon.append(svg);
    icons.append(icon);
  };
  if (read) add('read', '已读');
  if (pending) add('pending', '未完成');
  if (reading) add('reading', '阅读中');
  if (latest) add('latest', 'history.latestUnlocked');
  if (icons.childElementCount) control.append(icons);
  return icons;
}

export function appendReviewQueueIcon(control, {current = false, inQueue = false, completed = false} = {}) {
  if (!current && !inQueue && !completed) return;
  appendHistoryPageIcons(control, {reading: current, pending: inQueue && !current,
    read: completed && !inQueue && !current, labels: {reading: t('review.studying'),
      pending: t('review.pending'), read: t('review.completed')}}).classList.add('reviewQueueIcons');
}

export function readerHistoryGroup({title, status = '', className = '', items = [], contentId, latest = false} = {}) {
  const group = node('section', 'historyGroup'), heading = node('div', 'historyGroupHeader');
  if (contentId) group.dataset.contentId = contentId;
  if (items.length === 1 && items[0].label === title) group.classList.add('singleHistoryItem');
  heading.append(node('span', 'moduleName', title), node('span', `historyStatus ${className}`.trim(), status)); group.append(heading);
  if (latest) appendHistoryPageIcons(heading, {latest, reading: false});
  const box = node('div', 'historyItems');
  for (const item of items) {
    const control = action(item.label, `historyItem ${item.className || ''}`.trim(), item.onSelect, item.disabled);
    Object.assign(control.dataset, item.dataset || {});
    if (item.selected) control.setAttribute('aria-current', 'step');
    for (const mark of item.marks || []) control.append(node('span', 'historyMark', mark));
    if (item.locked) markHistoryLocked(control);
    else if (item.pageIcons) appendHistoryPageIcons(control, item.pageIcons);
    box.append(control);
  }
  if (items.length) group.append(box);
  return {group, items: box};
}

export function readingSectionHistory(sections, bySection, makeGroup) {
  const visible = new Set();
  // Authored sections arrive parent first. Keep ancestors with visible descendants.
  for (const section of [...sections].reverse()) {
    if (bySection.has(section.id) || visible.has(section.id)) {
      visible.add(section.id);
      visible.add(section.parent_id);
    }
  }
  const roots = [], groups = new Map();
  for (const section of sections) {
    if (!visible.has(section.id)) continue;
    const group = makeGroup(section, bySection.get(section.id) || []);
    group.dataset.sectionId = section.id;
    group.dataset.level = String(section.level);
    groups.set(section.id, group);
    const parent = groups.get(section.parent_id);
    if (parent) {
      let children = parent.querySelector(':scope > .historySectionChildren');
      if (!children) {
        children = node('div', 'historySectionChildren');
        parent.append(children);
      }
      children.append(group);
    } else roots.push(group);
  }
  return roots;
}

export function readerProgress(refs, {label, status, percent, segments, reading = false, hidden = false}) {
  const {progressCaption, lessonProgress} = refs;
  const hasLinks = !reading && segments?.some(segment => segment.href);
  progressCaption.hidden = lessonProgress.hidden = hidden;
  progressCaption.replaceChildren(node('span', '', label), node('span', '', status));
  lessonProgress.classList.toggle('lessonProgressLinks', Boolean(hasLinks));
  lessonProgress.setAttribute('role', hasLinks ? 'navigation' : 'progressbar');
  if (hasLinks) {
    lessonProgress.setAttribute('aria-describedby', progressCaption.id);
    for (const attr of ['aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext']) lessonProgress.removeAttribute(attr);
  } else {
    lessonProgress.removeAttribute('aria-describedby');
    lessonProgress.setAttribute('aria-valuemin', '0');
    lessonProgress.setAttribute('aria-valuemax', '100');
    lessonProgress.setAttribute('aria-valuenow', String(percent));
    lessonProgress.setAttribute('aria-valuetext', label);
  }
  if (reading) {
    const fill = node('span', 'introProgressFill'); fill.style.width = `${percent}%`; lessonProgress.replaceChildren(fill);
  } else lessonProgress.replaceChildren(...(segments || []).map(segment => {
    const item = node(segment.href ? 'a' : 'span', `progressSegment ${segment.status}`);
    item.title = segment.title || '';
    if (segment.href) {
      item.href = segment.href;
      item.setAttribute('aria-label', segment.title);
      if (segment.current) item.setAttribute('aria-current', 'step');
    }
    return item;
  }));
}

export function topicProgress(progress) {
  const group = node('div', 'topicProgress');
  group.setAttribute('aria-label', t('atomic.topicProgress'));
  for (const [key, label] of [['introductions', 'Introduction'], ['chunks', 'atomic.chunk'], ['points', 'atomic.points']]) {
    const count = progress?.[key];
    if (!count?.total) continue;
    const item = node('div', 'topicProgressItem'), caption = node('div', 'topicProgressCaption');
    item.dataset.progress = key;
    caption.append(node('span', '', t(label)), node('strong', '', `${count.completed} / ${count.total}`));
    const bar = node('progress'); bar.max = count.total; bar.value = count.completed;
    bar.setAttribute('aria-label', t(label)); item.append(caption, bar); group.append(item);
  }
  return group;
}

export function atomicRoundProgress(question) {
  const rounds = question.point_ids?.map(id => question.point_rounds?.[id]);
  if (!rounds?.length || rounds.some(progress => !progress)) return document.createDocumentFragment();
  const group = node('div', 'atomicRoundProgress');
  const format = progress => t('atomic.roundProgress', progress);
  const first = format(rounds[0]);
  if (rounds.every(progress => format(progress) === first)) group.textContent = first;
  else rounds.forEach((progress, index) => group.append(node('div', '',
    t('atomic.pointRoundProgress', {number: index + 1, progress: format(progress)}))));
  return group;
}

// Compact section metadata supplies hierarchy; callers retain navigation and
// permission checks. One record may belong to multiple chunks (bundled cards).
export function topicHistory(sections, {records = [], currentIntroduction, currentChunk, introduction,
  card, modules = () => [], showPlan = false, markActive = true, markChunk, showMemoryStatus = true} = {}) {
  const cardRow = record => {
    const row = card(record);
    if (record.active) {
      if (markActive) row.append(' ', node('span', 'historyMark', t('当前')));
      return row;
    }
    if (!showMemoryStatus) return row;
    const status = record.memory_status || (record.mastered ? 'mastered' : 'unmastered');
    const className = {familiar: 'atomicFamiliar', mastered: 'atomicMastered', unmastered: 'atomicUnmastered'}[status];
    row.append(' ', node('span', className, t(`atomic.${status}`)));
    return row;
  };
  return (sections || []).flatMap(section => {
    const related = records.filter(record => record.point_ids?.some(id => section.point_ids.includes(id)));
    const moduleNodes = modules(section);
    if (!showPlan && !section.read && section.id !== currentIntroduction && !related.length && !moduleNodes.length) return [];
    const group = node('section', 'topicHistorySection'); group.dataset.introductionId = section.id;
    group.append(introduction(section));
    const grouped = new Set();
    for (const chunk of section.chunks) {
      const children = related.filter(record => record.point_ids.some(id => chunk.point_ids.includes(id)));
      if (!chunk.seen && chunk.id !== currentChunk && !children.length) continue;
      const chunkGroup = node('section', 'topicHistoryChunk'); chunkGroup.dataset.chunkId = chunk.id;
      const heading = node('h3', '', chunk.title);
      markChunk?.(heading, chunk);
      chunkGroup.append(heading);
      const items = node('div', 'topicHistoryCards');
      for (const record of children) { grouped.add(record.id); items.append(cardRow(record)); }
      chunkGroup.append(items); group.append(chunkGroup);
    }
    for (const record of related.filter(record => !grouped.has(record.id))) group.append(cardRow(record));
    group.append(...moduleNodes);
    return [group];
  });
}

export function readerNavigation(target, {previous, next, onSelect, canNavigate = true,
  titleOf = readerStepTitle, idPrefix = '', primary, nextAsPrimary = false, extra = [], disabled = false,
  previousLabel = '上一页', nextLabel = '下一页', allowNextWithPrimary = false} = {}) {
  const footer = node('div', 'stepNavigation'), area = node('div', 'continueRow');
  const pageControl = (page, forward) => {
    const label = t(forward ? nextLabel : previousLabel);
    const control = action(label, forward && nextAsPrimary ? 'primaryButton' : 'secondaryButton pageButton', () => onSelect(page), disabled);
    control.id = idPrefix + (forward ? 'nextPageButton' : 'previousPageButton'); control.dataset.navAvailable = 'true';
    control.title = t('reader.pageControlTitle', {label, title: titleOf(page)});
    return pageTurn(control, forward ? 'ArrowRight' : 'ArrowLeft');
  };
  const navigation = controls => {
    const nav = node('nav', 'historyPagination'); nav.setAttribute('aria-label', t('已学内容翻页')); nav.append(...controls); return nav;
  };
  if (previous && canNavigate) footer.append(navigation([pageControl(previous, false)]));
  footer.append(...extra);
  if (primary) area.append(primary);
  if (next && canNavigate && (!primary || allowNextWithPrimary)) {
    area.append(!primary && nextAsPrimary ? pageControl(next, true) : navigation([pageControl(next, true)]));
  }
  if (area.childElementCount) footer.append(area);
  if (footer.childElementCount) target.append(footer);
  return footer;
}

export function readerDrawerState(frame, refs, opened, {narrow = matchMedia('(max-width: 1000px)').matches, focus = false} = {}) {
  frame.classList.toggle('historyCollapsed', !opened);
  refs.historyButton.setAttribute('aria-expanded', String(opened));
  refs.historyButton.setAttribute('aria-label', t(opened ? '收起学习记录' : '展开学习记录'));
  refs.historyDrawerToggle.setAttribute('aria-expanded', String(opened));
  refs.historyPanel.hidden = !opened; refs.historyScrim.hidden = !opened || !narrow;
  document.body.classList.toggle('historyDrawerOpen', !frame.hidden && opened && narrow);
  if (focus && narrow) (opened ? refs.historyButton : refs.historyDrawerToggle).focus({preventScroll: true});
}

// Stateless presentation shared by Lesson and single-question training.
// Callers retain their own submission, permissions and scheduling logic.
export function answerEditor(step, stem, value, {formId = 'answerForm', inputId = 'answerInput', submitId = 'submitButton', canSelfRate = false, topic = false} = {}) {
  const form = node('form', 'learningActions answerForm'); form.id = formId;
  const structured = step.interaction && step.interaction.type !== 'text';
  enableVoiceAnswer(form, {defer: !structured && step.interaction?.grading !== 'exact'});
  const control = structured ? questionInput(step.interaction, {id: inputId, stem, value, formId}) : null;
  if (stem?.classList.contains('passageQuestionPane')) {
    form.setAttribute('role', 'region'); form.setAttribute('aria-label', '选择答案'); form.tabIndex = 0;
  }
  const label = node(structured && !control?.written ? 'p' : 'label', 'answerLabel', t('你的答案'));
  label.htmlFor = control?.written?.id ?? inputId; label.dataset.selectionTemplate = '';
  const input = control?.input || node('textarea', 'answerInput');
  const gitGraph = step.interaction?.type === 'git_graph';
  input.id = inputId; input.name = 'answer'; input.rows = 3;
  input.maxLength = step.max_answer_length ?? step.interaction?.answer_limit ?? (gitGraph || step.interaction?.version === 2 ? 16384 : 2000);
  input.spellcheck = false; input.autocomplete = 'off';
  if (!control) input.value = value;
  const error = node('p', 'inputError', t(step.interaction?.type === 'choice' ? 'question.choiceRequired' : structured ? 'question.itemsRequired' : '请先填写答案。'));
  error.id = inputId === 'answerInput' ? 'answerError' : `${inputId}Error`; error.hidden = true; error.dataset.selectionTemplate = '';
  const bottom = node('div', 'answerBottom');
  const hint = node('p', 'inputHint beginnerDescription');
  const hintText = node('span', 'beginnerOnly', gitGraph ? '' : t(step.interaction?.type === 'choice' ? 'question.choiceHint' : step.interaction?.grading === 'exact' ? 'question.exactHint'
    : step.interaction?.grading === 'semantic' ? 'question.semanticHint'
    : structured && step.interaction.type !== 'fill_blank' ? 'question.completeHint'
    : '只要描述清楚正确答案的形式即可，表达方式不限，夹杂口语也没关系。Ctrl + Enter 提交。'));
  hint.dataset.selectionTemplate = '';
  hint.id = inputId === 'answerInput' ? 'answerHint' : `${inputId}Hint`;
  if (canSelfRate) hintText.append(document.createElement('br'), document.createTextNode(t('training.showHint')));
  hint.append(hintText);
  input.setAttribute('aria-describedby', `${hint.id} ${error.id}`);
  const submit = node('button', 'primaryButton', t('Submit'));
  submit.id = submitId; submit.type = 'submit'; submit.setAttribute('form', formId); submit.disabled = !answerReady(input);
  bottom.append(hint, submit);
  if (!control?.inlineAnswer) form.append(label);
  form.append(control?.element || input, error);
  if (!structured && step.interaction?.grading !== 'exact') attachFormulaEditing(input, {group: 'answer'});
  mountAnswerConversion(form, input, step.interaction, {topic, question: step});
  return {form, input, submit, bottom};
}

// Review navigation describes cards, regardless of where their answers are graded.
export function renderReviewReader(refs, {items, selected = 0, phase, onSelect}) {
  const questions = node('div', 'historyItems'); refs.historyPanel.replaceChildren(questions);
  items.forEach((item, index) => {
    const row = action(`${index + 1}. ${item.title || t('training.exercise', {number: index + 1})}`,
      'historyItem', () => onSelect(index));
    row.dataset.questionIndex = index;
    if (index === selected) row.setAttribute('aria-current', 'step');
    const status = item.completed ? (item.result?.correct ? 'training.correct' : 'training.incorrect')
      : item.answer || item.unknown ? 'paper.answered' : 'paper.unanswered';
    row.append(node('span', 'historyMark', t(status)));
    const inQueue = item.in_queue ?? (!item.completed && !['done', 'cancelled', 'expired', 'conflict'].includes(phase));
    appendReviewQueueIcon(row, {current: inQueue && !item.completed && index === selected,
      inQueue, completed: item.completed});
    questions.append(row);
  });
  const completed = items.filter(item => item.completed).length;
  refs.progressCaption.hidden = false; refs.progressCaption.textContent = `${completed} / ${items.length}`;
  refs.lessonProgress.hidden = false; refs.lessonProgress.setAttribute('aria-valuenow', String(100 * completed / (items.length || 1)));
  refs.lessonProgress.replaceChildren(...items.map(item => node('span', 'progressSegment ' +
    (item.completed ? 'completed' : item.answer ? 'in_progress' : 'not_started'))));
  refs.footerPosition.textContent = t('reader.modulePosition', {current: selected + 1, total: items.length});
  refs.saveStatus.textContent = t(phase === 'grading' ? 'paper.checking' : 'paper.saved');
}

// Clone the original reader markup, with isolated IDs and event handlers.
// This keeps the sidebar, lesson, progress, card and mobile drawer geometry identical.
export function readerFrame(template, prefix) {
  const frame = template.cloneNode(true), refs = {};
  frame.querySelector('#pauseControl')?.remove();
  for (const item of [frame, ...frame.querySelectorAll('[id]')]) {
    if (!item.id) continue;
    refs[item.id] = item; item.id = prefix + item.id;
  }
  for (const item of frame.querySelectorAll('*')) {
    for (const attr of ['aria-controls', 'aria-labelledby', 'aria-describedby', 'for']) {
      if (item.hasAttribute(attr)) item.setAttribute(attr, item.getAttribute(attr).split(' ').map(id => refs[id] ? prefix + id : id).join(' '));
    }
  }
  frame.hidden = false;
  const narrow = matchMedia('(max-width: 1000px)'); let opened = !narrow.matches;
  function toggle(value, focus = false) {
    opened = value; readerDrawerState(frame, refs, opened, {narrow: narrow.matches, focus});
  }
  refs.historyButton.addEventListener('click', () => toggle(!opened, true));
  refs.historyDrawerToggle.addEventListener('click', () => toggle(true, true));
  refs.historyScrim.addEventListener('click', () => toggle(false, true));
  // Change the default only when crossing the breakpoint; ordinary resizing
  // must not override a learner who has manually opened the mobile drawer.
  const resize = () => toggle(!narrow.matches), escape = event => { if (event.key === 'Escape' && narrow.matches && !document.querySelector('dialog[open]')) toggle(false, true); };
  const skipLink = document.getElementById('skipContent');
  const skip = event => { event.preventDefault(); event.stopImmediatePropagation(); refs.lessonContent.focus(); };
  skipLink?.addEventListener('click', skip, true);
  narrow.addEventListener('change', resize); document.addEventListener('keydown', escape); toggle(opened);
  return {frame, refs, closeOnMobile: () => { if (narrow.matches) toggle(false); },
    destroy: (keepFrame = false) => { narrow.removeEventListener('change', resize); document.removeEventListener('keydown', escape); skipLink?.removeEventListener('click', skip, true); if (!keepFrame) frame.remove(); document.body.classList.remove('historyDrawerOpen', 'topicPage'); }};
}
