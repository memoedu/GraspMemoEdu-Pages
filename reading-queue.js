import {getLanguage, translateMessage} from './i18n.js?v=aeb936da5073c7f7';

const local = (zh, en) => getLanguage() === 'en' ? en : zh;
const queueLabels = {
  reading: ['阅读', 'Reading'],
  close_reading: ['精读', 'Close reading'],
  pending_conversion: ['待转化', 'To convert'],
  shelved: ['搁置', 'Shelved'],
  archived: ['归档', 'Archived'],
};
export const readingQueues = Object.keys(queueLabels);
export const queueLabel = queue => local(...queueLabels[queue]);
export const queueStatusLabel = queue => queue === 'reading' ? local('阅读中', 'Reading') : queueLabel(queue);

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function button(text, action, type = 'button') {
  const control = node('button', 'secondaryButton', text);
  control.type = type;
  if (action) control.addEventListener('click', action);
  return control;
}

export function readingQueueOptions(onSelect, {queues = readingQueues, current} = {}) {
  return queues.map(queue => {
    const choice = button(queueStatusLabel(queue), event => onSelect(queue, event));
    choice.classList.add('progressiveQueueOption');
    if (current !== undefined) choice.setAttribute('aria-pressed', String(queue === current));
    return choice;
  });
}

function input(label, value, options) {
  const field = node('input');
  Object.assign(field, {type: 'number', value, required: true, ...options});
  field.setAttribute('aria-label', label);
  const wrapper = node('label', 'readingQueueField');
  wrapper.append(node('span', '', label), field);
  return {wrapper, field};
}

function levelLabel(value) {
  if (value == null) return local('未评级', 'Unrated');
  return local(...[['极低', 'Very low'], ['低', 'Low'], ['中', 'Medium'],
    ['高', 'High'], ['极高', 'Very high']][value / 2.5]);
}

function ratingFields(item, save) {
  const group = node('fieldset', 'readingRatingFields');
  group.append(node('legend', '', local('四项评分', 'Article ratings')));
  const form = node('form', 'readingQueueForm');
  const dimensions = [
    ['value', local('价值（40%）', 'Value (40%)')],
    ['density', local('信息密度（20%）', 'Information density (20%)')],
    ['difficulty', local('难度（15%）', 'Difficulty (15%)')],
    ['interest', local('兴趣（25%）', 'Interest (25%)')],
  ];
  for (const [key, title] of dimensions) {
    const label = node('label', 'readingQueueField');
    const select = node('select');
    select.name = key;
    for (const value of [0, 2.5, 5, 7.5, 10]) {
      const option = node('option', '', levelLabel(value));
      option.value = String(value);
      select.append(option);
    }
    select.value = String(item.ratings[key]);
    label.append(node('span', '', title), select);
    form.append(label);
  }
  form.append(button(local('按评分计算优先级', 'Apply weighted ratings'), null, 'submit'));
  if (item.ratings_manual) {
    form.append(button(local('恢复默认评分', 'Restore default ratings'), () => save({action: 'ratings', ratings: null})));
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    const ratings = Object.fromEntries(dimensions.map(([key]) => [key, Number(form.elements.namedItem(key).value)]));
    void save({action: 'ratings', ratings});
  });
  group.append(form);
  return group;
}

export function readingQueueControls({item, request, live, onChange, showMembership = false}) {
  const panel = node('div', 'readingQueueControls');
  const controls = node('div', 'readingQueueFields');
  controls.dataset.contentActions = '';
  const status = node('p', 'inputHint');
  status.setAttribute('role', 'status');
  panel.append(controls, status);
  let busy = false;
  let settingsOpen = false;

  async function save(command) {
    if (busy) return;
    busy = true;
    controls.inert = true;
    panel.setAttribute('aria-busy', 'true');
    status.textContent = '';
    const previousQueue = item.queue;
    const focused = controls.contains(document.activeElement) ? document.activeElement : null;
    settingsOpen = controls.querySelector('details')?.open ?? false;
    try {
      const result = await request('reading-library', {method: 'POST', body: {...command, article: item.id}});
      if (!live()) return;
      const {included, ...state} = result;
      Object.assign(item, state);
      if (command.action === 'select') item.selected = included;
      render();
      status.textContent = command.action === 'move' ? local('已移至', 'Moved to ') + queueLabel(item.queue) :
        local('已保存', 'Saved');
      if (focused && panel.isConnected) {
        const target = focused.closest('form') ? controls.querySelector('summary') :
          controls.querySelector('.readingQueueActions button, summary');
        controls.inert = false;
        target?.focus({preventScroll: true});
      }
      await onChange?.(previousQueue, command);
    } catch (error) {
      if (live()) {
        // Another device may have removed the membership. The directory is still available to reload.
        status.textContent = translateMessage(error.message);
      }
    } finally {
      busy = false;
      controls.inert = false;
      panel.removeAttribute('aria-busy');
    }
  }

  function render() {
    controls.replaceChildren();
    if (item.queue == null && !showMembership) return;
    const actions = node('div', 'readingQueueActions');
    if (showMembership) {
      if (!item.subscribed || item.selected) {
        actions.append(button(item.selected ? local('取消单篇加入', 'Remove individual selection') :
          local('加入队列', 'Add to queue'), () => save({action: 'select', included: !item.selected})));
      }
      if (item.subscribed) actions.append(node('span', 'inputHint', local('随阅读库订阅', 'From library subscription')));
    }
    if (item.queue == null) {
      controls.append(actions);
      return;
    }
    const move = (queue, days = null) => save({action: 'move', queue, days});
    const meta = node('div', 'readingQueueMeta');
    if (showMembership) meta.append(node('span', 'readingQueueState', queueLabel(item.queue)));
    meta.append(node('span', 'readingQueuePriority', local('优先级 ', 'Priority ') + item.priority));
    if (item.priority_manual) meta.append(node('span', 'inputHint', local('使用手动总分', 'Using manual total')));
    if (item.resume_on) meta.append(node('span', 'inputHint', local('恢复日期 ', 'Returns ') + item.resume_on));
    const moveLabels = {reading: ['恢复阅读', 'Resume reading'], shelved: ['搁置', 'Shelve'], archived: ['归档', 'Archive']};
    for (const queue of readingQueues) {
      if (queue !== item.queue) actions.append(button(local(...(moveLabels[queue] || queueLabels[queue])), () => move(queue)));
    }

    const settings = node('details', 'readingQueueSettings');
    settings.open = settingsOpen;
    settings.append(node('summary', '', local('优先级与稍后读', 'Priority and read later')));
    if (settingsOpen) renderSettings(settings, move);
    else settings.addEventListener('toggle', () => renderSettings(settings, move), {once: true});
    controls.append(meta, actions, settings);
  }

  function renderSettings(settings, move) {
    const priority = node('form', 'readingQueueForm');
    const score = input(local('手动总分（0–10）', 'Manual total (0–10)'), item.priority, {min: 0, max: 10, step: '0.01'});
    priority.append(score.wrapper, button(local('保存优先级', 'Save priority'), null, 'submit'));
    if (item.priority_manual) {
      priority.append(button(item.ratings ? local('使用四项评分', 'Use weighted ratings') : local('恢复初始优先级', 'Reset to initial priority'),
        () => save({action: 'priority', priority: null})));
    }
    priority.addEventListener('submit', event => {
      event.preventDefault();
      void save({action: 'priority', priority: score.field.valueAsNumber});
    });
    const ratings = node('p', 'inputHint', local('导读卡价值判断 ', 'Guide value ') + levelLabel(item.value_rating) +
      ' · ' + local('信息密度 ', 'Information density ') + levelLabel(item.density_rating));

    const later = node('form', 'readingQueueForm');
    const days = input(local('自定义天数', 'Custom days'), 7, {min: 1, max: 36500, step: 1});
    const presets = [[1, local('明天', 'Tomorrow')], [3, local('3 天', '3 days')],
      [7, local('1 周', '1 week')], [30, local('30 天', '30 days')]];
    later.append(...presets.map(([count, label]) => button(label, () => move('shelved', count))), days.wrapper,
      button(local('稍后读', 'Read later'), null, 'submit'));
    if (item.queue === 'shelved' && item.resume_on) {
      later.append(button(local('改为无限期搁置', 'Shelve indefinitely'), () => move('shelved')));
    }
    later.addEventListener('submit', event => {
      event.preventDefault();
      void move('shelved', days.field.valueAsNumber);
    });
    settings.append(ratings);
    if (item.ratings) settings.append(ratingFields(item, save));
    settings.append(priority, later);
  }

  render();
  return panel;
}
