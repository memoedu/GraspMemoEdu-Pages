import {t} from './i18n.js?v=2593fac9a82b3365';
import {renderQuestionOption} from './topic-content.js?v=2593fac9a82b3365';
import {answerShortcut, bindAnswerKeyboard} from './composite-input.js?v=2593fac9a82b3365';

const MAX_LEVEL = 10;
const node = (tag, className, text) => {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

function enableOrderDrag(list, {entries, levelOf, nested, move}) {
  let drag, indicator, frame;
  const clearIndicator = () => {
    if (!indicator) return;
    delete indicator.dataset.orderDrop;
    indicator.style.removeProperty('--order-drop-offset');
    indicator = null;
  };
  const stop = () => {
    if (!drag) return;
    const {pointerId} = drag;
    drag = null;
    cancelAnimationFrame(frame);
    clearIndicator();
    for (const row of list.children) delete row.dataset.orderDragging;
    if (list.hasPointerCapture(pointerId)) list.releasePointerCapture(pointerId);
  };

  // The answer is a flat preorder sequence. Consecutive deeper lines move with their parent.
  function endOfBranch(index, level, rows) {
    while (index < rows.length && levelOf(rows[index]) > level) index++;
    return index;
  }

  function placement(x, y) {
    const viewport = scrollBounds(drag.scroller);
    const bounds = list.getBoundingClientRect();
    if (x < bounds.left || x > bounds.right ||
        y < Math.max(viewport.top, bounds.top - 6) || y > Math.min(viewport.bottom, bounds.bottom + 6)) return;
    const rows = Array.from(list.children);
    const index = rows.findIndex(row => y <= row.getBoundingClientRect().bottom + 4);
    const target = index === -1 ? rows.length - 1 : index;
    const rect = rows[target].getBoundingClientRect();
    const fraction = (y - rect.top) / rect.height;
    const edge = Math.min(14, rect.height / 4);
    const middle = y > rect.top + edge && y < rect.bottom - edge;
    const inGutter = nested && x < rect.left;
    const values = entries();
    const {from, end, level, deepest, startX, step} = drag;
    const targetLevel = levelOf(values[target]);
    const grip = rows[target].firstElementChild.getBoundingClientRect();
    const relativeX = (x - (grip.left + grip.width / 2)) / step;
    let boundary, depth, child = false;

    if (target >= from && target < end) {
      if (!nested || target !== from) return;
      const delta = Math.round((x - startX) / step);
      depth = Math.max(0, Math.min(MAX_LEVEL - deepest, level + delta, from ? levelOf(values[from - 1]) + 1 : 0));
      if (!delta || depth === level) return;
      boundary = depth < level ? endOfBranch(end, depth, values) : from;
    } else if (nested && middle && !inGutter && targetLevel + deepest < MAX_LEVEL) {
      // The whole row body is a child destination, including the grip column.
      depth = targetLevel + 1;
      boundary = target + 1;
      child = true;
    } else if (fraction < .5 && !(inGutter && middle)) {
      depth = targetLevel;
      boundary = target;
    } else {
      // At the lower edge, moving left places the line after the corresponding ancestor.
      depth = nested ? Math.max(0, Math.min(targetLevel, targetLevel + Math.round(relativeX))) : 0;
      boundary = endOfBranch(target + 1, depth, values);
    }

    if (depth + deepest > MAX_LEVEL || (boundary > from && boundary < end)) return;
    const to = boundary >= end ? boundary - (end - from) : boundary;
    if (to === from && depth === level) return;
    // Anchor the insertion line to the adjacent row that will stay in place.
    const following = boundary === from ? end : boundary;
    const markerIndex = child ? target : Math.min(following, rows.length - 1);
    const kind = child ? 'child' : following === rows.length ? 'after' : 'before';
    return {to, depth, marker: rows[markerIndex], kind, offset: (depth - levelOf(values[markerIndex])) * step};
  }

  function preview(event) {
    const drop = placement(event.clientX, event.clientY);
    clearIndicator();
    if (drop) {
      indicator = drop.marker;
      indicator.dataset.orderDrop = drop.kind;
      indicator.style.setProperty('--order-drop-offset', `${drop.offset}px`);
    }
    return drop;
  }

  function scrollBounds(scroller) {
    if (scroller === document.scrollingElement) return {top: 0, bottom: window.innerHeight};
    const rect = scroller.getBoundingClientRect();
    return {top: Math.max(0, rect.top), bottom: Math.min(window.innerHeight, rect.bottom)};
  }

  function scrollAtEdge(event) {
    cancelAnimationFrame(frame);
    const {scroller} = drag;
    const {top, bottom} = scrollBounds(scroller);
    const edge = 36, y = event.clientY;
    if (y < top || y > bottom) return;
    const distance = y < top + edge ? y - top - edge : Math.max(0, y - bottom + edge);
    if (!distance) return;
    frame = requestAnimationFrame(() => {
      const before = scroller.scrollTop;
      scroller.scrollTop += Math.sign(distance) * Math.ceil(Math.abs(distance) / 4);
      if (before === scroller.scrollTop || !list.isConnected) return;
      preview(event);
      scrollAtEdge(event);
    });
  }

  list.addEventListener('pointerdown', event => {
    const handle = event.target.closest('.questionOrderGrip');
    if (!handle || !event.isPrimary || event.button !== 0 || drag) return;
    const from = Number(handle.parentElement.dataset.orderIndex);
    const values = entries();
    const level = levelOf(values[from]);
    const end = endOfBranch(from + 1, level, values);
    const deepest = Math.max(...values.slice(from, end).map(levelOf)) - level;
    let scroller = list.parentElement;
    while (scroller && !(scroller.scrollHeight > scroller.clientHeight &&
      /^(auto|scroll)$/.test(getComputedStyle(scroller).overflowY))) scroller = scroller.parentElement;
    drag = {from, end, level, deepest, pointerId: event.pointerId, startX: event.clientX,
      startY: event.clientY, step: parseFloat(getComputedStyle(list).getPropertyValue('--order-step')),
      scroller: scroller || document.scrollingElement, active: false};
    list.setPointerCapture(event.pointerId);
    handle.focus({preventScroll: true});
  });
  list.addEventListener('pointermove', event => {
    if (drag?.pointerId !== event.pointerId) return;
    if (!drag.active) {
      if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 5) return;
      drag.active = true;
      for (let index = drag.from; index < drag.end; index++) list.children[index].dataset.orderDragging = '';
    }
    preview(event);
    scrollAtEdge(event);
  });
  list.addEventListener('pointerup', event => {
    if (drag?.pointerId !== event.pointerId) return;
    const drop = drag.active ? preview(event) : null;
    const {from, end} = drag;
    stop();
    if (drop) move(from, end - from, drop.to, drop.depth);
  });
  for (const name of ['pointercancel', 'lostpointercapture']) {
    list.addEventListener(name, event => { if (drag?.pointerId === event.pointerId) stop(); });
  }
  list.addEventListener('keydown', event => {
    if (drag && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      stop();
    }
  });
  return stop;
}

export function orderingInput(spec, {id, value = '', disabled = false, formId} = {}) {
  const nested = spec.type === 'parsons';
  const selective = spec.required_count !== undefined;
  const required = spec.required_count ?? spec.items.length;
  const levelOf = entry => nested ? entry.level : 0;
  const indexOf = entry => nested ? entry?.line_number : entry;
  const element = node('div', 'questionInteraction');
  const input = node('textarea', 'structuredAnswer');
  input.name = 'answer'; input.hidden = true; input.disabled = disabled;
  if (id) input.id = id;
  if (formId) input.setAttribute('form', formId);
  element.dataset.questionType = spec.type;
  const hint = node('p', 'inputHint beginnerOnly', t(nested ? 'question.orderTreeHint' : 'question.orderHint'));
  const list = node('ol', 'questionOrderList'); list.setAttribute('role', 'list');
  const bank = node('div', 'matchingBank');
  const status = node('span', 'srOnly'); status.setAttribute('role', 'status');
  element.append(input, hint, list, status);
  if (selective) element.append(bank);
  let current = read(value), emitting = false;

  // The initial sequence can itself be the intended answer.
  const keep = node('button', 'textButton keepOrder', t('question.keepOrder'));
  keep.type = 'button';
  keep.addEventListener('click', () => update(0, '.questionOrderGrip'));
  element.append(keep);
  let untouched = !value;

  function read(raw) {
    let entries;
    try { entries = JSON.parse(raw); } catch { entries = null; }
    if (Array.isArray(entries) && (selective ? entries.length <= required : entries.length === required)) {
      const indices = entries.map(indexOf);
      if (new Set(indices).size === entries.length && indices.every(index => Number.isInteger(index) &&
          index >= 0 && index < spec.items.length) && entries.every(entry => Number.isInteger(levelOf(entry)) &&
          levelOf(entry) >= 0 && levelOf(entry) <= MAX_LEVEL)) return entries;
    }
    return selective ? [] : spec.items.map((_, index) => nested ? {line_number: index, level: 0} : index);
  }

  function update(index, focus) {
    untouched = false;
    input.value = JSON.stringify(current);
    draw();
    const row = list.children[index];
    (row?.querySelector(focus) || row?.querySelector('button:enabled'))?.focus({preventScroll: true});
    status.textContent = selective ? `${current.length} / ${required}` : t(nested ? 'question.orderTreeMoved' : 'question.orderMoved',
      {number: index + 1, level: levelOf(current[index])});
    emitting = true;
    try { input.dispatchEvent(new Event('input', {bubbles: true})); }
    finally { emitting = false; }
  }
  const stopDrag = enableOrderDrag(list, {
    entries: () => current, levelOf, nested,
    move(from, count, to, depth) {
      const delta = depth - levelOf(current[from]);
      const moved = current.splice(from, count);
      if (nested) for (const entry of moved) entry.level += delta;
      current.splice(to, 0, ...moved);
      update(to, '.questionOrderGrip');
    },
  });

  function draw() {
    stopDrag();
    keep.hidden = selective || input.disabled || !untouched;
    hint.hidden = input.disabled;
    list.replaceChildren();
    if (selective) {
      bank.replaceChildren();
      if (!input.disabled) {
        const selected = new Set(current.map(indexOf));
        spec.items.forEach((item, i) => {
          if (selected.has(i)) return;
          const button = node('button', 'matchingMove', item.text);
          button.type = 'button'; button.disabled = current.length >= required;
          button.setAttribute('aria-label', `${t('添加')} ${item.text}`);
          button.addEventListener('click', () => {
            current.push({line_number: i, level: 0});
            update(current.length - 1, '.questionOrderGrip');
          });
          bank.append(button);
        });
      }
    }
    current.forEach((entry, index) => {
      const row = node('li', 'questionOrderRow');
      row.dataset.orderIndex = index;
      row.style.setProperty('--order-level', levelOf(entry));
      if (!input.disabled) {
        const grip = node('span', 'questionOrderGrip', '⠿');
        grip.tabIndex = -1;
        grip.title = t('question.orderGrip', {number: index + 1});
        grip.setAttribute('aria-label', grip.title);
        row.append(grip);
      }
      const body = node('div', 'courseContent questionOrderBody');
      body.classList.toggle('questionOrderCode', spec.code === true);
      const item = spec.items[indexOf(entry)];
      renderQuestionOption(body, item, {rich: true, sourceCode: nested || spec.code === true});
      row.append(body);
      const controls = node('div', 'questionOrderControls');
      const add = (label, direction, fn, off) => {
        const button = node('button', 'matchingMove', label);
        button.type = 'button';
        button.disabled = input.disabled || off;
        button.dataset.move = direction;
        button.title = direction === 'Remove' ? t('移除') : t('question.order' + direction, {number: index + 1});
        button.setAttribute('aria-label', button.title);
        button.addEventListener('click', fn);
        controls.append(button);
      };
      for (const [delta, label, direction] of [[-1, '↑', 'Up'], [1, '↓', 'Down']]) {
        const target = index + delta;
        add(label, direction, () => {
          [current[index], current[target]] = [current[target], current[index]];
          update(target, 'button[data-move="' + direction + '"]:enabled');
        }, target < 0 || target >= current.length);
      }
      if (nested) for (const [delta, label, direction] of [[-1, '←', 'Out'], [1, '→', 'In']]) {
        const depth = entry.level + delta;
        add(label, direction, () => {
          entry.level = depth;
          update(index, 'button[data-move="' + direction + '"]:enabled');
        }, depth < 0 || depth > MAX_LEVEL);
      }
      if (selective) add('−', 'Remove', () => {
        current.splice(index, 1);
        update(Math.min(index, current.length - 1), '.questionOrderGrip');
        if (!current.length) bank.querySelector('button:enabled')?.focus();
      });
      row.append(controls);
      list.append(row);
    });
  }

  input.value = JSON.stringify(current);
  input.questionControl = {
    complete: () => current.length === required && input.value.length <= 8000,
    empty: () => untouched,
    focus: () => (list.querySelector('button:enabled') || bank.querySelector('button:enabled'))?.focus(),
    setDisabled(value) {
      if (input.disabled === value) return;
      input.disabled = value;
      draw();
    },
  };
  input.addEventListener('input', () => {
    if (emitting || input.disabled) return;
    untouched = !input.value;
    current = read(input.value);
    input.value = JSON.stringify(current);
    draw();
  });
  element.addEventListener('keydown', event => answerShortcut(event, formId, input.disabled));
  bindAnswerKeyboard(element, input, formId, {enterFromPage: true});
  draw();
  return {element, input};
}
