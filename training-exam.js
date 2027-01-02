import {readerContent} from './learning-ui.js?v=8954db23b8b7c09c';
import {getLanguage} from './i18n.js?v=8954db23b8b7c09c';

const label = (zh, en) => getLanguage() === 'en' ? en : zh;

export function examLinks(bank, link, groupPath) {
  const box = document.createElement('section');
  for (const group of bank.groups.filter(g => g.exam && g.dependency_ready !== false)) {
    const path = groupPath(bank.id, group.id);
    const anchor = link(label('模拟考试 · ', 'Mock exam · ') + group.title,
      path + (path.includes('?') ? '&' : '?') + 'exam=1', 'secondaryButton');
    anchor.style.whiteSpace = 'normal';
    box.append(anchor);
  }
  return box;
}

export function examView({root, request, node, button, back, bank_id, group_id}) {
  const area = node('section', 'examWorkspace');
  const notice = node('p', 'inputHint');
  notice.setAttribute('role', 'status');
  let state, active = 0, disposed = false, timer, debounce, deadline;
  let pending = {}, saving = null, submitting = false;
  const call = (action, fields = {}) => request('training/exam', {method: 'POST',
    body: {bank_id, group_id, action, attempt: state?.attempt || '', revision: state?.revision || 0, ...fields}});
  function failure(error) {
    notice.textContent = error.message;
    notice.className = 'fieldError';
  }
  function accept(next) {
    if (disposed) return;
    if (next.attempt !== state?.attempt) active = 0;
    style.textContent = next.math_css || '';
    state = next;
    if (state.result) pending = {};
    if (state.timer) deadline = Date.now() + state.timer.remaining_seconds * 1000;
    draw();
  }
  async function save() {
    clearTimeout(debounce);
    if (saving) return saving;
    if (!Object.keys(pending).length || state.result) return;
    const answers = pending;
    pending = {};
    saving = call('save', {answers}).then(next => {
      if (next.result) return accept(next);
      state.revision = next.revision;
      state.checkpoint_saved = next.checkpoint_saved;
      notice.className = 'inputHint';
      notice.textContent = label('草稿已保存', 'Draft saved');
    }).catch(error => {
      pending = {...answers, ...pending};
      failure(error);
      throw error;
    }).finally(() => { saving = null; });
    return saving;
  }
  function queueSave() {
    clearTimeout(debounce);
    debounce = setTimeout(() => save().catch(() => {}).finally(() => {
      if (!disposed && Object.keys(pending).length && notice.className !== 'fieldError') queueSave();
    }), 350);
  }
  function record(id, value) {
    pending[id] = state.answers[id] = value;
    notice.textContent = label('正在保存…', 'Saving…');
    notice.className = 'inputHint';
    queueSave();
  }
  async function finish(expired = false) {
    if (submitting || state.result) return;
    const missing = state.questions.filter(q => !state.answers[q.id]?.trim()).length;
    if (!expired && !confirm(label('还有 ' + missing + ' 题未填。确认交卷？', missing + ' unanswered. Submit now?'))) return;
    submitting = true;
    area.inert = true;
    clearTimeout(debounce);
    try {
      if (saving) await saving;
      if (!state.result) accept(await call('submit', {answers: pending}));
    } catch (error) {
      failure(error);
    } finally {
      submitting = false;
      area.inert = false;
    }
  }
  async function start(extend) {
    area.inert = true;
    try { accept(await call('start', {extend})); }
    catch (error) { failure(error); }
    finally { area.inert = false; }
  }
  function startOptions() {
    area.append(node('p', '', label('按原卷顺序作答，离开页面仍计时。交卷后统一判分，主观题自行复核。模拟成绩独立保存。',
      'The timer continues while away. Submit for grading, then review written answers. Scores are separate from daily practice.')));
    const minutes = state.info.minutes;
    area.append(button(label('开始模拟 · ' + minutes + ' 分钟', 'Start · ' + minutes + ' min'), 'primaryButton', () => start(false)));
    if (minutes === 90) area.append(button(label('90 分钟留档，续做到 120 分钟',
      'Snapshot at 90 min, finish at 120'), 'secondaryButton', () => start(true)));
  }
  function review(q) {
    const points = state.info.points[q.id];
    area.append(node('p', '', label('我的答案 · ', 'Your answer · ') + (state.answers[q.id] || '—')));
    if (state.snapshot) area.append(node('p', '', label('90 分钟留档 · ', 'At 90 min · ') + (state.snapshot[q.id] || '—')));
    area.append(node('p', '', label('参考答案 · ', 'Reference · ') + (q.correct || q.reference)),
      readerContent(q.explanation));
    if (!q.options) {
      const mark = node('input');
      mark.type = 'number'; mark.min = '0'; mark.max = String(points); mark.required = true;
      mark.value = state.result.scores[q.id] ?? '';
      const title = node('label', '', label('人工复核得分 ', 'Reviewed score '));
      title.append(mark, ' / ' + points);
      area.append(title, button(label('保存评分', 'Save score'), 'secondaryButton', async () => {
        if (!mark.reportValidity()) return;
        try { accept(await call('mark', {marks: {[q.id]: mark.valueAsNumber}})); }
        catch (error) { failure(error); }
      }));
    }
  }
  function draw() {
    clearInterval(timer);
    area.replaceChildren(node('h2', '', state.title));
    notice.textContent = '';
    if (!state.attempt) return startOptions();
    const summary = node('strong');
    area.append(summary);
    if (state.result) {
      const {earned, pending: count} = state.result;
      summary.textContent = label('已评 ', 'Scored ') + earned + ' / ' + state.info.total +
        label(' · 待复核 ', ' · Pending ') + count;
      if (state.snapshot) area.append(node('p', '', label('90 分钟客观题得分 ', 'Objective score at 90 min ') + state.checkpoint_result.earned));
    } else {
      const tick = () => {
        const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
        summary.textContent = label('剩余 ', 'Remaining ') + Math.floor(seconds / 60) + ':' +
          String(seconds % 60).padStart(2, '0') + (state.checkpoint_saved ? label(' · 90 分钟已留档', ' · Snapshot saved') : '');
        if (!seconds) void finish(true);
        else if (state.info.minutes === 90 && state.timer.limit_minutes === 120 &&
          seconds <= 1800 && !state.checkpoint_saved && !saving && !submitting) {
          pending[state.questions[active].id] = state.answers[state.questions[active].id] || '';
          void save().catch(() => {});
        }
      };
      timer = setInterval(tick, 1000);
      tick();
    }
    const nav = node('nav');
    nav.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin:16px 0';
    state.questions.forEach((item, index) => {
      const score = state.result?.scores[item.id];
      const suffix = state.result ? ' · ' + (score ?? '?') : state.answers[item.id]?.trim() ? ' ✓' : '';
      nav.append(button(String(index + 1) + suffix, index === active ? 'primaryButton' : 'secondaryButton',
        () => { active = index; draw(); }));
    });
    const q = state.questions[active];
    area.append(nav, node('h3', '', q.title), readerContent(q.html));
    for (const opt of q.options || []) {
      const row = node('label');
      row.style.cssText = 'display:flex;align-items:center;gap:12px;margin:12px 0;cursor:pointer';
      const radio = node('input');
      radio.type = 'radio'; radio.name = 'mock-choice'; radio.checked = state.answers[q.id] === opt.id;
      radio.disabled = Boolean(state.result);
      radio.addEventListener('change', () => record(q.id, opt.id));
      row.append(radio, opt.id, opt.html ? readerContent(opt.html) : opt.text);
      area.append(row);
    }
    if (state.result) review(q);
    else if (!q.options) {
      const input = node('textarea');
      input.rows = 7; input.maxLength = 12000; input.style.width = '100%';
      input.placeholder = label('写下答案或纸笔作答记录', 'Answer or notes from paper');
      input.value = state.answers[q.id] || '';
      input.addEventListener('input', () => record(q.id, input.value));
      area.append(input);
    }
    const actions = node('div');
    actions.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap;margin:18px 0';
    if (active) actions.append(button(label('上一题', 'Previous'), 'secondaryButton', () => { active--; draw(); }));
    if (active + 1 < state.questions.length) actions.append(button(label('下一题', 'Next'), 'primaryButton', () => { active++; draw(); }));
    if (!state.result) actions.append(button(label('保存草稿', 'Save draft'), 'secondaryButton', () => save().catch(() => {})),
      button(label('整卷交卷', 'Submit paper'), 'secondaryButton', () => finish()));
    area.append(actions);
    if (state.result) startOptions();
  }
  root.replaceChildren(back, notice, area);
  const style = node('style');
  document.head.append(style);
  function flush() { if (state && !state.result) void save().catch(() => {}); }
  window.addEventListener('pagehide', flush);
  return {
    async open() {
      const data = await call('status');
      accept(data);
    },
    stop() {
      flush(); disposed = true;
      clearInterval(timer); clearTimeout(debounce);
      window.removeEventListener('pagehide', flush);
      style.remove();
    }
  };
}
