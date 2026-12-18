import {t, locale} from './i18n.js?v=733834914f11945b';
import {subjectHref} from './subjects.js?v=733834914f11945b';
import {learningMap} from './learning-map.js?v=733834914f11945b';
import {activityDays, activityGrid, activityTotals, dateLabel, dayLabel, gradedRate, heatLegend} from './activity-calendar.js?v=733834914f11945b';

const number = value => value.toLocaleString(locale());
const attempts = count => t(count === 1 ? 'dashboard.oneAttempt' : 'dashboard.attempts', {count: number(count)});
const dateText = date => dateLabel(date, {year: 'numeric', month: 'short', day: 'numeric'});
const goalOptions = [1, 5, 10, 15, 20, 30, 50, 100];

export function completionSeries(days, completions) {
  let total = 0;
  return days.slice(-30).map(({date}) => ({date, total: total += completions[date] || 0}));
}

export function goalPreference(learner) {
  const key = 'graspmemoedu:daily-goal:' + learner;
  let initial;
  try { initial = Number(localStorage.getItem(key)); } catch { /* The page works without storage. */ }
  return {
    value: goalOptions.includes(initial) ? initial : 10,
    save(value) {
      try { localStorage.setItem(key, String(value)); return true; } catch { return false; }
    },
  };
}

function completionChart(series) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 438 108');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', t('dashboard.completedPeriod', {count: series.at(-1).total}));
  function add(tag, attributes) {
    const element = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    svg.append(element);
    return element;
  }
  const max = series.at(-1).total;
  const x = index => 30 + index * 402 / series.length;
  const y = value => 98 - value / max * 88;
  for (const mark of new Set([0, Math.floor(max / 2), max])) {
    add('path', {d: 'M30 ' + y(mark) + ' H432', class: 'dashGuide'});
    add('text', {x: 23, y: y(mark) + 4, 'text-anchor': 'end'}).textContent = number(mark);
  }
  // A step represents a recorded completion. No interpolation between dates.
  let path = 'M30 98';
  series.forEach(({total}, index) => {
    path += ' H' + x(index) + ' V' + y(total);
  });
  path += ' H432';
  add('path', {d: path + ' V98 H30 Z', class: 'dashArea'});
  add('path', {d: path, class: 'dashLine'});
  series.forEach(({date, total}, index) => {
    const gained = total - (series[index - 1]?.total || 0);
    if (!gained) return;
    const dot = add('circle', {cx: x(index), cy: y(total), r: 4, class: 'dashDot'});
    const tooltip = document.createElementNS(ns, 'title');
    tooltip.textContent = t('dashboard.completedOn', {date: dateText(date), count: number(gained)});
    dot.append(tooltip);
  });
  return svg;
}

export function learningDashboard(data, {node, link, control, learner, refresh, formatDate, canLearn, map}) {
  const days = activityDays(data.today, data.activity);
  const week = days.slice(-7), today = week.at(-1);
  const page = node('section', 'learningDashboard');
  const heading = node('header', 'dashHeading');
  const intro = node('div');
  intro.append(node('h1', '', t('dashboard.title')), node('p', 'dashMuted', dateText(data.today) + ' · ' + data.timezone));
  const shortcuts = node('div', 'dashActions');
  const courseMap = canLearn && data.map_courses && map
    ? learningMap(data.map_courses, {node, link, control, resume: data.resume, ...map}) : null;
  if (courseMap) shortcuts.append(control(t('graph.title'), 'dashLink', () => {
    courseMap.scrollIntoView({block: 'start'});
    courseMap.querySelector('.mapPicker')?.focus({preventScroll: true});
  }));
  shortcuts.append(control(t('dashboard.heatmap'), 'dashLink', () => {
    calendar.scrollIntoView({block: 'start'});
    calendar.querySelector('.studentHeatCell[aria-pressed="true"]').focus({preventScroll: true});
  }), link(t('students.personalTitle'), '/progress', 'dashLink'), control(t('dashboard.refresh'), 'dashButton', refresh));
  heading.append(intro, shortcuts);
  page.append(heading);
  const panel = (label, cls) => {
    const box = node('section', 'dashPanel ' + cls);
    box.append(node('h2', '', label));
    return box;
  };
  const stats = node('dl', 'dashStats');
  const stat = (label, value, hint) => {
    const part = node('div');
    part.append(node('dt', '', label), node('dd', '', number(value)));
    if (hint) part.append(node('dd', 'dashMuted', hint));
    stats.append(part);
  };
  stat(t('dashboard.streak'), data.streak, t('dashboard.longest', {count: number(data.longest_streak)}));
  stat(t('dashboard.active'), data.active_days, t('dashboard.activeHint'));
  stat(t('dashboard.completed'), data.completed, t('dashboard.completedHint'));
  stat(t('dashboard.due'), data.due, data.blocked_due ? t('dashboard.blocked', {count: number(data.blocked_due)}) : t('dashboard.dueHint'));
  page.append(stats);

  const pair = node('div', 'dashColumns');
  const mission = panel(t('dashboard.mission'), 'dashMission');
  const content = node('div', 'dashTask');
  const goal = node('div', 'dashGoal');
  const dial = node('div', 'dashDial');
  const count = node('strong', '', number(today.attempts)), target = node('span');
  dial.append(count, target);
  const choose = node('select');
  choose.setAttribute('aria-label', t('dashboard.goal'));
  const preference = goalPreference(learner);
  for (const value of goalOptions) {
    const item = node('option', '', attempts(value));
    item.value = value; choose.append(item);
  }
  choose.value = preference.value;
  const goalLabel = node('label', 'dashGoalLabel', t('dashboard.goal'));
  goalLabel.append(choose);
  const progress = node('span', 'dashMuted');
  progress.setAttribute('role', 'status');
  const goalHint = node('small', 'dashMuted', t('dashboard.localGoal'));
  goal.append(dial, goalLabel, goalHint);

  const task = node('div', 'dashNext'), actions = node('div', 'dashActions');
  const pending = data.resume;
  const course = pending && subjectHref(pending.subject_id, '/topic/' + encodeURIComponent(pending.topic_id)
    + '?' + new URLSearchParams({course_scope: pending.course_id, study: '1'}));
  const schedule = '/progress?tab=schedule';
  const next = data.next_review;
  let reviewPath = schedule + '&filter=due';
  if (next) {
    reviewPath = subjectHref(next.subject_id, next.module_id
      ? '/review/' + encodeURIComponent(next.topic_id) + '/' + encodeURIComponent(next.module_id)
        + '?' + new URLSearchParams({course: next.course_id})
      : '/reviews');
  }
  if (data.due) {
    task.append(node('h3', '', t('dashboard.reviewFirst', {count: number(data.due)})));
    actions.append(link(t(next ? 'dashboard.review' : 'dashboard.viewDue'), reviewPath, 'dashPrimary'));
  } else if (pending) {
    task.append(node('h3', '', pending.title), node('span', 'dashMuted', t('dashboard.resumeProgress', pending)));
  } else {
    task.append(node('h3', '', t(data.active_days || !canLearn ? 'dashboard.allClear' : 'dashboard.start')));
  }
  if (canLearn) {
    const action = link(t(pending ? 'dashboard.resume' : 'dashboard.browse'), course || '/free-study/courses',
      data.due ? 'dashLink' : 'dashPrimary');
    if (pending) action.title = pending.title;
    actions.append(action);
  }
  task.append(progress, actions);
  if (!data.due && data.next_due_at) task.append(node('small', 'dashMuted', t('dashboard.nextDue', {date: formatDate(data.next_due_at)})));
  task.append(link(t('students.schedule'), schedule, 'dashLink dashSchedule'));
  content.append(goal, task); mission.append(content);

  const weekly = panel(t('dashboard.week'), 'dashWeekly');
  const weekStats = node('p', 'dashMuted');
  const weekChart = node('div', 'dashBars');
  weekly.append(weekStats, weekChart);
  const bars = week.map(day => {
    const bar = control('', 'dashBar', () => {
      selectDate(day);
      calendar.scrollIntoView({block: 'nearest'});
      calendar.querySelector('[aria-pressed="true"].studentHeatCell')?.focus({preventScroll: true});
    });
    bar.setAttribute('aria-label', bar.title = dayLabel(day));
    if (day === today) bar.setAttribute('aria-current', 'date');
    const amount = node('strong', '', number(day.attempts));
    const track = node('span', 'dashBarTrack'), fill = node('span', 'dashBarFill');
    fill.hidden = !day.attempts;
    track.append(fill);
    bar.append(amount, track, node('span', '', dateLabel(day.date, {weekday: 'short'})));
    weekChart.append(bar);
    return fill;
  });
  function updateGoal() {
    const goal = Number(choose.value), hit = today.attempts >= goal;
    target.textContent = '/ ' + attempts(goal);
    dial.style.setProperty('--progress', Math.min(100, today.attempts / goal * 100) + '%');
    dial.classList.toggle('isComplete', hit);
    progress.textContent = hit ? t('dashboard.reached') : t('dashboard.remaining', {count: number(goal - today.attempts)});
    const top = Math.max(goal, ...week.map(day => day.attempts));
    weekStats.textContent = t('dashboard.weekSummary', {count: number(activityTotals(week).attempts),
      days: week.filter(day => day.attempts >= goal).length});
    weekChart.style.setProperty('--goal', goal * 100 / top + '%');
    week.forEach((day, i) => {
      bars[i].style.height = day.attempts * 100 / top + '%';
      bars[i].classList.toggle('isComplete', day.attempts >= goal);
    });
  }
  choose.addEventListener('change', () => {
    goalHint.textContent = t(preference.save(choose.value) ? 'dashboard.localGoal' : 'dashboard.unsavedGoal');
    updateGoal();
  });
  updateGoal();
  pair.append(mission, weekly); page.append(pair);
  if (courseMap) page.append(courseMap);

  const calendar = node('section', 'dashPanel dashCalendar');
  const toolbar = node('div', 'dashHeading');
  const caption = node('div'), summary = node('p', 'dashMuted');
  caption.append(node('h2', '', t('dashboard.heatmap')), summary);
  const toggle = node('div', 'dashMode');
  const monthlyButton = control(t('dashboard.month'), '', () => changeMode(false));
  const yearlyButton = control(t('dashboard.year'), '', () => changeMode(true));
  toggle.append(monthlyButton, yearlyButton);
  toolbar.append(caption, toggle);
  const body = node('div', 'dashCalendarBody'), plot = node('div', 'dashCalendarPlot');
  const detail = node('div', 'dashDay');
  detail.setAttribute('aria-live', 'polite');
  detail.setAttribute('aria-atomic', 'true');
  const controls = node('div', 'dashMonthNav'), monthTitle = node('strong');
  const previous = control('‹', 'dashButton', () => moveMonth(-1));
  const nextMonth = control('›', 'dashButton', () => moveMonth(1));
  previous.setAttribute('aria-label', t('dashboard.previousMonth'));
  nextMonth.setAttribute('aria-label', t('dashboard.nextMonth'));
  const back = control(t('dashboard.today'), 'dashLink', toToday);
  controls.append(previous, monthTitle, nextMonth, back);
  const grid = node('div');
  const key = node('div', 'dashCalendarKey');
  const range = node('span', 'dashMuted');
  const yearToday = control(t('dashboard.today'), 'dashLink', toToday);
  key.append(range, yearToday, heatLegend());
  plot.append(controls, grid, key);
  body.append(plot, detail);
  calendar.append(toolbar, body);
  const months = [...new Set(days.map(day => day.date.slice(0, 7)))];
  let yearly = !matchMedia('(max-width: 680px)').matches, selected = today;
  function showDay(day) {
    selected = day;
    back.disabled = selected === today;
    yearToday.hidden = !yearly;
    yearToday.disabled = selected === today;
    const info = node('div', 'dashDayStats');
    const duration = day.timed_attempts ? t('dashboard.duration', {minutes: Math.floor(day.elapsed_ms / 60000),
      seconds: Math.floor(day.elapsed_ms / 1000) % 60}) : '—';
    const measures = [
      [t('students.attemptCount'), number(day.attempts)], [t('students.accuracy'), gradedRate(day)],
      [t('dashboard.correct'), day.judged ? number(day.correct) + ' / ' + number(day.judged) : '—'],
      [t('dashboard.self'), number(day.self_rated)], [t('students.recordedTime'), duration],
    ];
    for (const [name, value] of measures) {
      const row = node('span', '', name);
      row.append(node('strong', '', value));
      info.append(row);
    }
    const sub = day.attempts ? t('dashboard.touch', day) : t('dashboard.emptyDay');
    const selectedLabel = node('div', 'dashDayTitle');
    selectedLabel.append(node('strong', '', dateText(day.date)), node('span', 'dashMuted', sub));
    detail.replaceChildren(selectedLabel, info);
    if (day.timed_attempts && day.timed_attempts !== day.attempts) {
      detail.append(node('small', 'dashMuted', t('students.timeCoverage', {count: day.timed_attempts, total: day.attempts})));
    }
  }
  function changeMode(value) {
    yearly = value; drawCalendar();
  }
  function toToday() {
    selectDate(today);
    grid.querySelector('[aria-current="date"]').focus({preventScroll: true});
  }
  function selectDate(day) {
    selected = day; drawCalendar();
  }
  function moveMonth(step) {
    const month = months[months.indexOf(selected.date.slice(0, 7)) + step];
    const rows = days.filter(day => day.date.startsWith(month));
    if (rows.length) selectDate(rows.findLast(day => day.attempts) || rows.at(-1));
  }
  function drawCalendar() {
    const month = selected.date.slice(0, 7);
    const shown = yearly ? days : days.filter(day => day.date.startsWith(month));
    const stats = activityTotals(shown);
    summary.textContent = t('dashboard.activity', {days: stats.active, count: number(stats.attempts), accuracy: gradedRate(stats)});
    range.textContent = dateText(shown[0].date) + ' – ' + dateText(shown.at(-1).date);
    monthlyButton.setAttribute('aria-pressed', String(!yearly));
    yearlyButton.setAttribute('aria-pressed', String(yearly));
    body.classList.toggle('isMonthly', !yearly);
    controls.hidden = yearly;
    previous.disabled = months.indexOf(month) === 0;
    nextMonth.disabled = month === months.at(-1);
    monthTitle.textContent = dateLabel(selected.date, {year: 'numeric', month: 'long'});
    grid.replaceChildren(activityGrid(shown, {yearly, today: data.today, selected: selected.date, onSelect: showDay}));
    showDay(selected);
  }
  drawCalendar();
  const rules = node('details', 'dashRules');
  rules.append(node('summary', '', t('dashboard.rules')), node('p', '', t('dashboard.scope')),
    node('p', '', t('dashboard.scale')), node('p', '', t('dashboard.streakRule')));
  calendar.append(rules); page.append(calendar);

  const lower = node('div', 'dashColumns');
  const trend = panel(t('dashboard.trend'), 'dashTrend');
  const series = completionSeries(days, data.completions);
  const axis = node('div', 'dashAxis');
  for (const index of [0, 14, 29]) axis.append(node('span', '', dateLabel(series[index].date, {month: 'short', day: 'numeric'})));
  trend.append(node('p', 'dashMuted', t('dashboard.completedPeriod', {count: number(series.at(-1).total)})));
  if (series.at(-1).total) {
    const entries = node('details', 'dashRules');
    entries.append(node('summary', '', t('students.chartData')));
    for (const {date} of series) {
      const value = data.completions[date];
      if (value) entries.append(node('p', '', t('dashboard.completedOn', {date: dateText(date), count: number(value)})));
    }
    trend.append(completionChart(series), axis, entries);
  } else trend.append(node('p', 'dashEmptyTrend dashMuted', t('dashboard.noCompletions')));
  const recent = panel(t('dashboard.recent'), 'dashRecent');
  if (data.recent.length) {
    recent.append(node('p', 'dashMuted', t('dashboard.recentHint')));
    const list = node('ul');
    for (const item of data.recent) {
      const row = node('li');
      row.append(node('span', '', item.title), node('small', 'dashMuted', attempts(item.attempts)),
        node('strong', '', gradedRate(item)));
      list.append(row);
    }
    recent.append(list);
  } else recent.append(node('p', 'dashMuted', t('dashboard.emptyRecent')));
  lower.append(trend, recent); page.append(lower);
  return page;
}
