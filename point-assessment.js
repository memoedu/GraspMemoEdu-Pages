// Hallmark · component: answer feedback · theme: existing learning UI.
// Read-only states: submitted item results and point results; absent results stay absent.
// Shared feedback for optional item-to-point assessment. Content labels stay authored.
import {t} from './i18n.js?v=1412d91c282ab1c2';

// Server-produced display evidence also covers questions without point mappings.
export function answerAssessment(source) {
  const assessed = source?.result?.assessment_result || source?.assessment_result || source?.feedback?.assessment_result;
  const items = (source?.choice_feedback?.items || []).filter(item => typeof item.correct === 'boolean');
  if (!items.length) return assessed;
  const combined = new Map(items.map(item => [item.id, item]));
  for (const item of assessed?.items || []) combined.set(item.id, item);
  return {...assessed, items: [...combined.values()]};
}

// Resolve evidence keys against the same public metadata used by the answer inputs.
// An unknown key must never become a learner-facing label or an invented result.
export function assessmentItemLabels(interaction) {
  const labels = new Map(), kind = interaction?.type;
  if (kind === 'git_graph') return new Map(interaction.steps.map((step, i) => [step.id, (i + 1) + '. ' + step.command]));
  const rows = kind === 'matching' ? [...(interaction.left || []), ...(interaction.fixed_side === 'right' ? interaction.right || [] : [])]
    : interaction?.[{composite: 'controls', fill_blank: 'blanks', true_false: 'statements'}[kind]];
  for (const [index, row] of (Array.isArray(rows) ? rows : []).entries()) {
    let label = kind === 'matching' ? row.text : row.label;
    label = typeof label === 'string' ? label.trim() : '';
    if (/^\d+(?:[.-]\d+)*$/.test(label)) label = t('assessment.itemNumber', {number: label});
    if (!label && kind !== 'matching') label = t(kind === 'fill_blank' ? 'question.blank' : 'assessment.itemNumber', {number: index + 1});
    if (typeof row.id === 'string' && label) labels.set(row.id, label);
  }
  if (kind === 'text' || kind === 'choice') labels.set('answer', t('atomic.answer'));
  return labels;
}

export function pointAssessment(result, interaction) {
  const points = Array.isArray(result?.points) ? result.points.filter(point => point.correct !== null) : [];
  const labels = assessmentItemLabels(interaction);
  const results = new Map((Array.isArray(result?.items) ? result.items : [])
    .filter(item => typeof item?.correct === 'boolean').map(item => [item.id, item.correct]));
  const items = [...labels].filter(([id]) => results.has(id));
  if (!points.length && !items.length) return null;
  const section = document.createElement('section');
  section.className = 'pointAssessment';
  if (items.length) {
    const title = document.createElement('h3'); title.textContent = t('assessment.itemTitle');
    const list = document.createElement('ul'); list.className = 'itemAssessmentList';
    for (const [id, label] of items) {
      const row = document.createElement('li');
      const name = document.createElement('span'); name.className = 'assessmentItemLabel'; name.textContent = label;
      if (id === 'answer') name.dataset.selectionTemplate = '';
      const outcome = document.createElement('strong');
      outcome.className = results.get(id) ? 'assessmentCorrect' : 'assessmentIncorrect';
      outcome.textContent = results.get(id) ? '✓' : '✗';
      outcome.setAttribute('aria-label', t(results.get(id) ? 'assessment.correct' : 'assessment.incorrect'));
      row.append(name, outcome); list.append(row);
    }
    section.append(title, list);
  }
  if (!points.length) return section;
  const title = document.createElement('h3');
  title.textContent = t('assessment.title');
  const list = document.createElement('ul'); list.className = 'pointAssessmentList';
  for (const [index, point] of points.entries()) {
    const row = document.createElement('li');
    const outcome = document.createElement('strong');
    outcome.className = point.correct ? 'correctResult' : 'fieldError';
    outcome.textContent = t(point.correct ? 'assessment.correct' : 'assessment.again');
    row.append(outcome, document.createTextNode(` · ${point.text || t('assessment.pointNumber', {number: index + 1})}`));
    const basis = document.createElement('p');
    basis.className = 'inputHint';
    const keys = new Set(point.item_ids || []), names = [...labels].filter(([id]) => keys.has(id)).map(([, label]) => label);
    const key = point.basis !== 'items' ? 'assessment.whole'
      : names.length && names.length === keys.size ? 'assessment.items' : 'assessment.itemBasis';
    basis.textContent = t(key, {items: names.join(', ')});
    row.append(basis); list.append(row);
  }
  section.append(title, list);
  return section;
}

// The server owns eligibility and evidence strength. Only display the published point labels.
export function evidenceAccess(access, href, studyButton) {
  if (!access) return null;
  const element = (tag, text) => {
    const item = document.createElement(tag);
    if (text !== undefined) item.textContent = text;
    return item;
  };
  const section = element('section');
  section.className = 'evidenceAccess';
  section.dataset.unlocked = String(access.unlocked);
  const heading = !access.unlocked ? 'evidence.blocked'
    : access.blocked_point_ids.length ? 'evidence.partial' : 'evidence.ready';
  section.append(element('h3', t(heading)));
  const reasons = {
    missing_evidence: 'evidence.missing', failed_evidence: 'evidence.failed',
    required_check: 'evidence.required', restricted_prerequisite: 'evidence.restricted', review_due: 'evidence.reviewDue', review_failed: 'evidence.reviewFailed',
  };
  const levels = ['evidence.none', 'evidence.recognition', 'evidence.recall', 'evidence.proof'];
  const list = element('ul'), remaining = element('ul');
  for (const [index, gap] of (access.blockers || []).entries()) {
    const row = element('li');
    if (gap.title) row.append(element('strong', gap.title));
    if (reasons[gap.reason]) row.append(element('div', t(reasons[gap.reason])));
    if (gap.criterion) row.append(element('div', gap.criterion));
    if (levels[gap.required_level]) {
      const required = t(levels[gap.required_level]);
      row.append(element('div', levels[gap.earned_level]
        ? t('evidence.levels', {earned: t(levels[gap.earned_level]), required})
        : t('evidence.level', {required})));
    }
    const actions = element('div');
    actions.className = 'evidenceActions';
    const review = gap.reason === 'review_due' || gap.reason === 'review_failed';
    if (!review && gap.point_id && studyButton) {
      actions.append(studyButton(gap));
    } else if (review || gap.topic_id) {
      const link = element('a', t(review ? 'evidence.review' : 'evidence.study'));
      link.href = href(review ? '/reviews' : '/topic/' + encodeURIComponent(gap.topic_id));
      actions.append(link);
    }
    const card = gap.practice_card;
    if (!review && card?.topic_id && card.card_id) {
      const link = element('a', t('evidence.practiceCard'));
      link.className = 'evidencePracticeLink';
      const params = new URLSearchParams({evidence_card: card.card_id});
      link.href = href('/topic/' + encodeURIComponent(card.topic_id) + '?' + params);
      actions.append(link);
    }
    for (const alt of gap.alternatives || []) {
      if (!alt.bank_id || !alt.group_id || !alt.question_id || !alt.title) continue;
      const link = element('a', t('evidence.practice', {title: alt.title}));
      const params = new URLSearchParams({question: alt.question_id});
      link.href = href('/banks/' + encodeURIComponent(alt.bank_id) + '/' + encodeURIComponent(alt.group_id) + '?' + params);
      actions.append(link);
    }
    if (actions.childElementCount) row.append(actions);
    (index < 3 ? list : remaining).append(row);
  }
  if (list.childElementCount) section.append(list);
  if (remaining.childElementCount) {
    const more = element('details');
    more.append(element('summary', t('evidence.more', {count: remaining.childElementCount})), remaining);
    section.append(more);
  }
  return section;
}
