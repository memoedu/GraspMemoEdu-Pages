import {locale, t} from './i18n.js?v=942895c3a669e54d';

// The server has already chosen the learner's local day. Treat these ISO keys
// as calendar dates everywhere, even on a device in another time zone.
const instant = key => Date.parse(key + 'T00:00:00Z');
export const dateLabel = (key, options) =>
  new Date(instant(key)).toLocaleDateString(locale(), {...options, timeZone: 'UTC'});
const weekday = key => (new Date(instant(key)).getUTCDay() + 6) % 7;
const shift = (key, days) => new Date(instant(key) + days * 86400000).toISOString().slice(0, 10);

export function activityDays(today, activity, count = 365) {
  const rows = new Map(activity.map(day => [day.date, day]));
  return Array.from({length: count}, (_, index) => {
    const date = shift(today, index + 1 - count);
    return rows.get(date) || {date, attempts: 0, judged: 0, correct: 0, self_rated: 0,
      timed_attempts: 0, elapsed_ms: 0, topics: 0, banks: 0};
  });
}

export function activityTotals(days) {
  const result = {active: 0, attempts: 0, judged: 0, correct: 0};
  for (const day of days) {
    if (day.attempts) result.active++;
    result.attempts += day.attempts;
    result.judged += day.judged;
    result.correct += day.correct;
  }
  return result;
}

export const gradedRate = day => day.judged ? Math.round(day.correct * 100 / day.judged) + '%' : '—';
// Keep the same scale when paging through months and comparing reports.
export const activityLevel = n => n >= 10 ? 4 : n >= 5 ? 3 : n >= 2 ? 2 : n > 0 ? 1 : 0;
export const dayLabel = day => day.date + ' · ' + t('students.dayActivity', {
  count: day.attempts, accuracy: gradedRate(day),
});

export function calendarPosition(first, index, yearly) {
  const offset = weekday(first) + index;
  const week = Math.floor(offset / 7), day = offset % 7;
  return yearly ? {column: week, row: day} : {column: day, row: week};
}

export function calendarMove(first, index, length, yearly, key) {
  const day = (weekday(first) + index) % 7;
  const offsets = {ArrowUp: yearly ? -1 : -7, ArrowDown: yearly ? 1 : 7,
    ArrowLeft: yearly ? -7 : -1, ArrowRight: yearly ? 7 : 1, Home: -day, End: 6 - day};
  if (!Object.hasOwn(offsets, key)) return null;
  return Math.min(length - 1, Math.max(0, index + offsets[key]));
}

function node(tag, cls, text) {
  const element = document.createElement(tag);
  element.className = cls;
  if (text != null) element.textContent = text;
  return element;
}

export function heatLegend() {
  const legend = node('div', 'activityLegend');
  legend.append(node('span', '', t('dashboard.less')));
  for (const [level, label] of ['0', '1', '2–4', '5–9', '10+'].entries()) {
    const sample = node('span', 'heatSwatch');
    sample.dataset.level = level;
    sample.title = t(level === 1 ? 'dashboard.oneAttempt' : 'dashboard.attempts', {count: label});
    legend.append(sample);
  }
  legend.append(node('span', '', t('dashboard.more')));
  legend.setAttribute('role', 'img');
  legend.setAttribute('aria-label', t('dashboard.scale'));
  return legend;
}

// One tab stop for the whole range. Pointer, touch and keyboard share the
// same selected day. Padded positions are empty grid tracks, never buttons.
export function activityGrid(days, {yearly, today, selected = today, onSelect}) {
  const first = days[0].date;
  const root = node('div', 'activityGrid ' + (yearly ? 'activityYear' : 'activityMonth'));
  const plot = node('div', 'activityPlot');
  plot.setAttribute('role', 'group');
  plot.setAttribute('aria-label', t('dashboard.gridHelp'));
  const columns = calendarPosition(first, days.length - 1, yearly).column + 1;
  plot.style.setProperty('--week-count', columns);
  const gutter = node('div', 'activityWeekdays');
  for (let i = 0; i < 7; i++) {
    const label = node('span', '', dateLabel(shift(first, i - weekday(first)), {weekday: 'short'}));
    if (yearly) {
      if (!(i % 2)) { label.style.gridRow = i + 2; gutter.append(label); }
    } else {
      label.style.gridColumn = i + 1;
      plot.append(label);
    }
  }
  if (yearly) root.append(gutter);
  const viewport = node('div', 'activityViewport');
  viewport.append(plot); root.append(viewport);
  const cells = [];
  let current = days.findIndex(d => d.date === selected);
  if (current < 0) current = days.length - 1;
  function choose(index, focus) {
    const old = cells[current], cell = cells[index];
    old.tabIndex = -1; old.setAttribute('aria-pressed', 'false');
    current = index;
    cell.tabIndex = 0; cell.setAttribute('aria-pressed', 'true');
    if (focus) cell.focus();
    onSelect(days[index]);
  }
  // A short leading fragment should never hide the first full month.
  const nextMonth = days.findIndex((d, index) => index > 0 && d.date.endsWith('-01'));
  const labelFirst = nextMonth < 0 || calendarPosition(first, nextMonth, true).column >= 3;
  days.forEach((day, index) => {
    const {column, row} = calendarPosition(first, index, yearly);
    if (yearly && ((!index && labelFirst) || day.date.endsWith('-01'))) {
      const month = node('span', 'activityMonthName', dateLabel(day.date, {month: 'short'}));
      month.title = dateLabel(day.date, {year: 'numeric', month: 'long'});
      month.style.gridColumn = column + 1;
      month.style.gridRow = 1;
      if (columns - column < 2) month.classList.add('atEnd');
      plot.append(month);
    }
    const cell = node('button', 'studentHeatCell', yearly ? '' : Number(day.date.slice(-2)));
    cell.type = 'button';
    cell.dataset.date = day.date;
    cell.dataset.level = activityLevel(day.attempts);
    cell.tabIndex = index === current ? 0 : -1;
    cell.setAttribute('aria-pressed', String(index === current));
    if (day.date === today) cell.setAttribute('aria-current', 'date');
    cell.setAttribute('aria-label', cell.title = dayLabel(day));
    cell.style.gridColumn = column + 1;
    cell.style.gridRow = row + 2;
    cell.addEventListener('click', () => choose(index, false));
    cell.addEventListener('keydown', event => {
      const target = calendarMove(first, index, days.length, yearly, event.key);
      if (target === null) return;
      event.preventDefault();
      choose(target, true);
    });
    cells.push(cell);
    plot.append(cell);
  });
  if (yearly) requestAnimationFrame(() => {
    if (root.isConnected) viewport.scrollLeft = cells[current].offsetLeft - viewport.clientWidth / 2;
  });
  return root;
}
