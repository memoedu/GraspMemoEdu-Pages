import {outputQuestionInput} from './output-practice.js?v=f93d889cc78ac3e6';
import {latexQuestionInput} from './latex-practice.js?v=f93d889cc78ac3e6';
import {assessmentInput} from './assessment-input.js?v=f93d889cc78ac3e6';
import {t} from './i18n.js?v=f93d889cc78ac3e6';
import {completionModes, attachFormulaEditing, attachLiteralAnswer} from './formula-input.js?v=f93d889cc78ac3e6';
import {kanaInputOptions} from './kana-input.js?v=f93d889cc78ac3e6';
import {optionLabel, setOptionContent} from './math-presentation.js?v=f93d889cc78ac3e6';
import {bindChoice, compositeInput, mountPassageBlanks, passageSelect, answerShortcut, passagePresentation, centerPassageControl, preparePassageWorkspace, syncPassageField, passageTextField, focusPassageField, focusAdjacentBlank, bindPassageShortcut, bindAnswerKeyboard} from './composite-input.js?v=f93d889cc78ac3e6';
import {enhanceSourceContent, renderQuestionOption} from './topic-content.js?v=f93d889cc78ac3e6';
import {orderingInput} from './ordering-input.js?v=f93d889cc78ac3e6';
import {gitGraphInput} from './git-graph-input.js?v=f93d889cc78ac3e6';
import {codeEditor} from './code-workspace.js?v=f93d889cc78ac3e6';

const node = (tag, cls, text) => {
  const element = document.createElement(tag); element.className = cls;
  if (text !== undefined) element.textContent = text;
  return element;
};
const parse = value => { try { return JSON.parse(value); } catch { return null; } };
export const answerReady = input => Boolean(input && !input.disabled && input.value.trim()
  && (!input.questionControl || input.questionControl.complete()));
export const answerEmpty = input => Boolean(input && (input.questionControl
  ? input.questionControl.empty() : !input.value.trim()));
const submissionLabels = new WeakMap();
export function setSubmissionLabel(button, empty, status = '') {
  let state = submissionLabels.get(button);
  if (!state) {
    state = {mouseOver: false};
    submissionLabels.set(button, state);
    button.classList.add('answerSubmit');
    const track = mouseOver => {
      state.mouseOver = mouseOver;
      state.render();
    };
    button.addEventListener('pointerenter', event => track(event.pointerType === 'mouse'));
    button.addEventListener('pointerleave', () => track(false));
  }
  state.render = () => {
    const unknown = empty && !status && !button.disabled && state.mouseOver;
    button.classList.toggle('unknownAnswer', unknown);
    const label = status || (unknown ? "I don't know" : t('training.submit'));
    if (button.textContent !== label) button.textContent = label;
  };
  state.render();
}

export function confirmEmptySubmission(button, event) {
  // Touch and keyboard can activate an empty answer without revealing the hover label.
  return (event.detail > 0 && button.classList.contains('unknownAnswer')) ||
    window.confirm(t('training.confirmEmptySubmission'));
}

const answerSubmissions = new WeakMap();
const answerSurface = '.appLayout:not([hidden]) .lesson, #portalContent:not([hidden])';
let listeningForSubmissions = false;

// Capture before embedded editor keymaps, which can consume Ctrl+Enter even
// when their backing textarea belongs to a learning form.
export function bindSubmissionShortcut(button, input, {root, ready = () => button.type === 'submit'} = {}) {
  answerSubmissions.set(button, {input, root, ready});
  button.dataset.answerSubmission = '';
  button.setAttribute('aria-keyshortcuts', 'Control+Enter Meta+Enter');
  if (!listeningForSubmissions) {
    window.addEventListener('keydown', submitWithKeyboard, true);
    listeningForSubmissions = true;
  }
}

function submitWithKeyboard(event) {
  if (event.key !== 'Enter' || event.defaultPrevented || event.isComposing || event.keyCode === 229 ||
      event.altKey || event.shiftKey || !(event.target instanceof Element)) return;
  const modified = event.ctrlKey || event.metaKey;
  const target = event.target;
  if (target.closest('[hidden], [inert], .answerConversion, .expressionTools') ||
      document.querySelector(':popover-open')) return;
  const dialog = document.querySelector('dialog[open]');
  if (dialog && !dialog.contains(target)) return;
  const field = target.closest('.passageBlank')?.querySelector('input[form], textarea[form], select[form]');
  const form = target.form ?? target.closest('form') ?? field?.form;
  const visible = button => !button.closest('[hidden], [inert]') && button.getClientRects().length &&
    getComputedStyle(button).visibility === 'visible' && (!dialog || dialog.contains(button));
  const candidates = [...document.querySelectorAll('button[data-answer-submission]')].filter(button => answerSubmissions.has(button) && visible(button));
  const owned = candidates.filter(button => {
    const {input, root} = answerSubmissions.get(button);
    const scope = root ?? button.form ?? input?.form ?? input?.closest('.questionInteraction, .programmingEditor');
    return target === button || scope && (scope.contains(target) || scope === form);
  });
  let button = owned.length === 1 ? owned[0] : null;
  if (!button && modified && !owned.length && document.body.classList.contains('learningFocus') &&
      (target === document.body || target.closest(answerSurface) || target.id === 'focusToggle' || dialog?.contains(target)) &&
      !target.closest('input, textarea, select, [contenteditable], [role="textbox"], form') &&
      document.getSelection()?.isCollapsed) {
    const active = candidates.filter(control => dialog || control.closest(answerSurface) || answerSubmissions.get(control).root?.matches('.codeExercise'));
    if (active.length === 1) button = active[0];
  }
  if (!button) return;
  if (!modified) {
    // Textareas and editor surfaces retain their normal newline behavior.
    // Prevent native implicit form submission from a single-line field.
    if (target !== button && !target.matches('input:not([type="checkbox"]):not([type="radio"])')) return;
    event.preventDefault();
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  if (!event.repeat && !button.matches(':disabled, [aria-disabled="true"]') && answerSubmissions.get(button).ready()) button.click();
}

// Empty answers require an explicit click. Implicit Enter, Ctrl+Enter and
// requestSubmit() must never turn an unfinished draft into a wrong answer.
export function refreshSubmission(button, input, onUnknown, {disabled = false, voice = false, status = ''} = {}) {
  bindSubmissionShortcut(button, input);
  const unknown = !status && !voice && answerEmpty(input);
  button.type = unknown ? 'button' : 'submit';
  button.disabled = disabled || (!status && !voice && !unknown && !answerReady(input));
  setSubmissionLabel(button, unknown, status);
  button.onclick = unknown ? event => {
    event.preventDefault();
    if (!button.disabled && answerEmpty(input) && confirmEmptySubmission(button, event)) onUnknown();
  } : null;
}

export const answerDraft = input => answerEmpty(input) ? '' : input.value;

export const choiceLetter = index => String.fromCharCode(65 + index);

// Shared by all learning views, including submitted-answer history.
export function choiceTypeField(spec) {
  if (spec?.type !== 'choice') return null;
  const field = node('p', 'questionTypeField', t(spec.multiple ? 'question.multipleChoice' : 'question.singleChoice'));
  field.dataset.selectionTemplate = '';
  return field;
}

// The serialized answer uses the existing draft, retry and idempotency path.
// This component receives presentation metadata only, never answer keys.
export function questionInput(spec, options = {}) {
  const widget = createInput(spec, options);
  const {input, element} = widget;
  if (!options.disabled && !widget.written && spec.type !== 'choice' && spec.type !== 'true_false') {
    const reset = node('button', 'textButton answerReset', 'Reset');
    reset.type = 'button';
    reset.addEventListener('click', () => {
      if (input.disabled) return;
      if (input.questionControl.reset) input.questionControl.reset();
      else input.value = input.questionControl.initialValue ?? '';
      input.dispatchEvent(new Event('input', {bubbles: true}));
    });
    const control = input.questionControl;
    const setDisabled = control.setDisabled;
    control.setDisabled = value => {
      reset.disabled = value;
      setDisabled(value);
    };
    if (widget.inlineAnswer && options.stem.parentNode) {
      const actions = node('div', 'inlineAnswerActions');
      actions.dataset.selectionTemplate = '';
      if (options.formId) reset.setAttribute('form', options.formId);
      actions.append(reset);
      options.stem.after(actions);
    } else if (spec.type === 'matching') element.append(reset);
    else element.prepend(reset);
  }
  return widget;
}

function pythonCheckpointInput(spec, {id, value, disabled, formId}) {
  const starter = spec.starter;
  const editor = codeEditor(value || starter, {language: 'python', maxLength: spec.answer_limit, rows: 12, disabled});
  const {element, input} = editor;
  input.name = 'answer';
  if (id) input.id = id;
  if (formId) input.setAttribute('form', formId);
  const actions = node('div', 'sourceCodeActions');
  const run = node('button', 'secondaryButton', t('code.run'));
  run.type = 'button'; run.disabled = disabled;
  const status = node('span', 'sourceCodeStatus'); status.setAttribute('role', 'status');
  actions.append(run, status);
  if (!disabled) element.append(actions);
  run.addEventListener('click', async () => {
    run.disabled = true;
    status.textContent = t('code.running');
    try {
      const {openRunner, prepareRunner} = await import('./code-runner.js?v=f93d889cc78ac3e6');
      await prepareRunner('python');
      if (element.isConnected && !input.disabled) {
        openRunner(actions, 'python', callback => callback(input.value), null, input.value);
      }
      status.textContent = '';
    } catch {
      status.textContent = t('code.runnerUnavailable');
    } finally {
      run.disabled = input.disabled;
    }
  });
  input.questionControl = {
    reset() { editor.value = starter; },
    empty: () => input.value === starter || !input.value.trim(),
    complete: () => Boolean(input.value.trim()) && input.value !== starter,
    focus: () => editor.focus(),
    setDisabled(value) { editor.setDisabled(value); run.disabled = value; },
  };
  return {element, input};
}

function createInput(spec, {id, value = '', stem, disabled = false, formId, feedback, assessment} = {}) {
  if (spec.type === 'git_graph') return gitGraphInput(spec, {id,value,disabled,formId,assessment});
  if (spec.type === 'output_checkpoint') return outputQuestionInput(spec, {id, value, disabled, formId});
  if (spec.type === 'latex_checkpoint' || spec.type === 'tikz_checkpoint') return latexQuestionInput(spec, {id, value, disabled, formId});
  if (spec.type === 'python_checkpoint') return pythonCheckpointInput(spec, {id, value, disabled, formId});
  if (['template_fields', 'table_choice', 'code'].includes(spec.type)) return assessmentInput(spec, {value, disabled, formId});
  if (spec.type === 'composite') return compositeInput(spec, {id, value, stem, disabled, formId, feedback, assessment});
  if (spec.type === 'sorting' || spec.type === 'parsons') return orderingInput(spec, {id, value, disabled, formId});
  const results = new Map((assessment?.items || []).map(item => [item.id, item.correct]));
  const root = node('div', 'questionInteraction');
  root.dataset.questionType = spec.type;
  const input = node('textarea', 'structuredAnswer'); input.id = id;
  input.name = 'answer'; input.hidden = true; input.disabled = disabled;
  input.value = value; root.append(input);
  root.addEventListener('keydown', event => {
    if (spec.type === 'choice' && event.target.matches('input[type="radio"], input[type="checkbox"]')
      && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) event.preventDefault();
    answerShortcut(event, formId, disabled);
  });
  let modes, written, writtenEditor;
  let values = parse(value), emitting = false, selected = null, passageFields = [];
  const presentation = passagePresentation(spec);
  const split = preparePassageWorkspace(stem, spec);
  const gapOptions = {numbered: presentation.numbered, showNumbers: presentation.numbered,
    navigate: split ? key => centerPassageControl(root, key) : undefined};
  const syncPassage = () => {
    if (written) {
      written.disabled = disabled;
      if (written.value !== values.result) {
        written.value = values.result;
        writtenEditor?.sync();
        written.dispatchEvent(new Event('input'));
      }
      return;
    }
    for (const {id: key, field} of passageFields) {
      if (spec.type === 'matching') {
        const side = spec.fixed_side, other = side === 'left' ? 'right' : 'left';
        const pair = values.find(pair => pair[side] === key);
        if (field.classList.contains('labGap')) field.disabled = disabled;
        field.textContent = optionLabel(spec[other].find(option => option.id === pair?.[other])?.text);
        syncPassageField(field, disabled ? results.get(key) : undefined); continue;
      }
      field.value = spec.type === 'choice' ? values.selected || '' : values[key] || '';
      field.disabled = disabled;
      syncPassageField(field, disabled ? results.get(key) : undefined);
    }
  };
  const options = side => new Map(spec[side].map(item => [item.id, item.text]));
  const normalize = () => {
    if (spec.type === 'matching') {
      const used = {left: new Set(), right: new Set()}, previous = Array.isArray(values) ? values : [];
      values = Array.from({length: spec.row_count}, (_, index) => Object.fromEntries(['left', 'right'].map(side => {
        const candidate = spec.fixed_side === side ? spec.fixed[index] : previous[index]?.[side];
        const valid = options(side).has(candidate) && !used[side].has(candidate);
        if (valid) used[side].add(candidate);
        return [side, valid ? candidate : null];
      })));
    } else if (spec.type === 'choice') {
      values = {selected: spec.multiple
        ? spec.options.filter(item => Array.isArray(values?.selected) && values.selected.includes(item.id)).map(item => item.id)
        : (spec.options.some(item => item.id === values?.selected) ? values.selected : null)};
    } else {
      const previous = values && !Array.isArray(values) && typeof values === 'object' ? values : {};
      const rows = spec.type === 'true_false' ? spec.statements : spec.blanks;
      values = Object.fromEntries(rows.map(item => [item.id, spec.type === 'true_false'
        ? (typeof previous[item.id] === 'boolean' ? previous[item.id] : null)
        : (typeof previous[item.id] === 'string' ? previous[item.id] : '')]));
    }
  };
  const complete = () => input.value.length <= (spec.answer_limit ?? 2000) && (spec.type === 'matching'
    ? values.every(pair => pair.left && pair.right)
    : spec.type === 'choice' ? (spec.multiple ? values.selected.length > 0 : spec.options.some(item => item.id === values.selected))
    : Object.values(values).every(v => spec.type === 'true_false' ? typeof v === 'boolean' : Boolean(v.trim())));
  function emit() {
    input.value = JSON.stringify(values); emitting = true;
    input.dispatchEvent(new Event('input', {bubbles: true})); emitting = false;
  }
  function updateSlot(side, row, candidate) {
    if (disabled || side === spec.fixed_side || (candidate !== null && !options(side).has(candidate))) return;
    const from = candidate ? values.findIndex(pair => pair[side] === candidate) : -1;
    if (from >= 0 && from !== row) values[from][side] = values[row][side];
    values[row][side] = candidate; selected = null; emit(); renderMatching();
    root.querySelector(`.matchingSlot[data-side="${side}"][data-row="${row}"]`)?.focus({preventScroll: true});
  }
  function moveSlot(side, from, to) {
    if (disabled || side === spec.fixed_side || to < 0 || to >= values.length) return;
    [values[from][side], values[to][side]] = [values[to][side], values[from][side]];
    emit(); renderMatching();
    root.querySelector(`.matchingSlot[data-side="${side}"][data-row="${to}"]`)?.focus({preventScroll: true});
    root.querySelector('.matchingStatus').textContent = t('question.moved', {number: to + 1});
  }
  function dropData(event, side) {
    event.preventDefault();
    const data = parse(event.dataTransfer?.getData('text/plain'));
    return data?.side === side && options(side).has(data.id) ? data.id : null;
  }
  function renderMatching() {
    root.querySelector('.matchingBoard')?.remove();
    const board = node('div', 'matchingBoard');
    board.append(node('p', 'interactionHint beginnerOnly', t('question.matchHint')));
    const rows = node('div', 'matchingRows');
    values.forEach((pair, index) => {
      const row = node('div', 'matchingRow');
      if (spec.fixed_side) row.dataset.answerControl = spec.fixed[index];
      for (const side of ['left', 'right']) {
        if (side === 'right') {
          const arrow = node('span', 'matchingArrow', spec.direction === 'both' ? '↔' : '→');
          arrow.setAttribute('aria-hidden', 'true'); row.append(arrow);
        }
        const fixed = side === spec.fixed_side;
        const cell = node('div', 'matchingCell');
        const slot = node('button', `matchingSlot${fixed ? ' fixedSlot' : ''}${pair[side] ? ' occupied' : ''}`);
        if (pair[side]) renderQuestionOption(slot, spec[side].find(item => item.id === pair[side]), {rich: true});
        else slot.textContent = t('question.slot', {number: index + 1});
        slot.type = 'button'; slot.disabled = disabled || fixed;
        if (disabled && !fixed && typeof results.get(spec.fixed?.[index]) === 'boolean')
          slot.dataset.answerTruth = String(results.get(spec.fixed[index]));
        slot.dataset.side = side; slot.dataset.row = index;
        slot.setAttribute('aria-label', t('question.slotLabel', {side: t(`question.${side}`), number: index + 1})
          + ': ' + slot.textContent);
        slot.addEventListener('click', event => {
          if (event.target.closest('.sourceCodeBlock button')) return;
          if (selected) {
            if (selected.side === side && !pair[side]) updateSlot(side, index, selected.id);
          } else if (pair[side]) {
            updateSlot(side, index, null);
          }
        });
        slot.addEventListener('dragover', event => { if (!slot.disabled) event.preventDefault(); });
        slot.addEventListener('drop', event => { const candidate = dropData(event, side); if (candidate) updateSlot(side, index, candidate); });
        slot.draggable = !slot.disabled && Boolean(pair[side]);
        slot.addEventListener('dragstart', event => event.dataTransfer.setData('text/plain', JSON.stringify({side, id:pair[side]})));
        cell.append(slot);
        if (!fixed) {
          const moves = node('div', 'matchingMoves');
          for (const [offset, icon, key] of [[-1, '↑', 'question.moveUp'], [1, '↓', 'question.moveDown']]) {
            const move = node('button', 'matchingMove', icon); move.type = 'button';
            move.disabled = disabled || !pair[side] || index + offset < 0 || index + offset >= values.length;
            move.setAttribute('aria-label', t(key, {side: t(`question.${side}`), number: index + 1}));
            move.addEventListener('click', () => moveSlot(side, index, index + offset)); moves.append(move);
          }
          cell.append(moves);
        }
        row.append(cell);
      }
      rows.append(row);
    });
    board.append(rows);
    const banks = node('div', 'matchingBanks');
    for (const side of ['left', 'right']) {
      const bank = node('div', 'matchingBank'); bank.dataset.side = side;
      bank.setAttribute('aria-label', t(`question.${side}`));
      bank.append(node('p', 'matchingBankTitle', t(`question.${side}`)));
      for (const option of spec[side]) {
        const used = values.some(pair => pair[side] === option.id);
        const chip = node('button', 'matchingOption'); chip.type = 'button'; renderQuestionOption(chip, option, {rich: true});
        chip.dataset.optionId = option.id; chip.dataset.side = side;
        chip.disabled = disabled || side === spec.fixed_side || used;
        chip.draggable = !chip.disabled;
        chip.setAttribute('aria-pressed', String(selected?.side === side && selected.id === option.id));
        chip.addEventListener('click', event => {
          if (chip.disabled || event.target.closest('.sourceCodeBlock button')) return;
          const wasSelected = chip.getAttribute('aria-pressed') === 'true';
          board.querySelector('.matchingOption[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
          selected = wasSelected ? null : {side, id: option.id};
          chip.setAttribute('aria-pressed', String(!wasSelected));
        });
        chip.addEventListener('dragstart', event => {
          event.dataTransfer.setData('text/plain', JSON.stringify({side, id: option.id}));
        });
        bank.append(chip);
      }
      bank.addEventListener('dragover', event => { if (!disabled && side !== spec.fixed_side) event.preventDefault(); });
      bank.addEventListener('drop', event => {
        const candidate = dropData(event, side), index = values.findIndex(pair => pair[side] === candidate);
        if (candidate && index >= 0) updateSlot(side, index, null);
      });
      banks.append(bank);
    }
    const status = node('span', 'matchingStatus srOnly'); status.setAttribute('role', 'status');
    board.append(banks, status);
    root.insertBefore(board, root.querySelector('.answerReset'));
    syncPassage();
  }
  function renderChoices() {
    root.querySelector('.choiceList')?.remove();
    const list = node('div', 'choiceList'); list.setAttribute('role', spec.multiple ? 'group' : 'radiogroup');
    spec.options.forEach((option, index) => {
      const label = node('label', 'choiceOption'), radio = node('input', '');
      label.dataset.optionId = option.id;
      radio.type = spec.multiple ? 'checkbox' : 'radio'; radio.name = `${id}-choice`; radio.value = option.id;
      radio.disabled = disabled; radio.checked = spec.multiple ? values.selected.includes(option.id) : values.selected === option.id;
      if (formId) radio.setAttribute('form', formId);
      const body = node('span', 'choiceBody'); renderQuestionOption(body, option, {rich: true});
      bindChoice(radio, () => values.selected === option.id, checked => {
        values.selected = spec.multiple
          ? spec.options.filter(item => item.id === option.id ? checked : values.selected.includes(item.id)).map(item => item.id)
          : checked ? option.id : null;
        emit(); syncPassage();
      });
      const letter = node('span', 'choiceLetter', choiceLetter(index));
      letter.dataset.selectionTemplate = '';
      label.append(radio, letter, body);
      if (disabled && Array.isArray(feedback?.correct_ids)) {
        const expected = feedback.correct_ids.includes(option.id);
        const chosen = radio.checked;
        if (expected || chosen) {
          label.dataset.answerTruth = String(expected);
          const marks = node('span', 'choiceFeedbackLabels');
          marks.dataset.selectionTemplate = '';
          if (expected) marks.append(node('span', 'choiceFeedbackLabel', t('question.expectedOption')));
          if (chosen) marks.append(node('span', 'choiceFeedbackLabel', t('question.selectedOption')));
          label.append(marks);
        }
      }
      list.append(label);
    });
    root.append(list); syncPassage();
  }
  function renderBooleans() {
    root.querySelector('.judgmentList')?.remove();
    const list = node('div', 'judgmentList');
    spec.statements.forEach((statement, index) => {
      const group = node('fieldset', 'judgmentItem');
      const legend = node('legend', ''); legend.append(document.createTextNode(`${index + 1}. `));
      const statementBody = node('span', 'statementBody'); setOptionContent(statementBody, statement);
      if (statement.html) enhanceSourceContent(statementBody);
      legend.append(statementBody); group.append(legend);
      for (const choice of [true, false]) {
        const label = node('label', 'judgmentChoice'), radio = node('input', ''); radio.type = 'radio';
        radio.name = `${id}-${statement.id}`; radio.value = String(choice); radio.disabled = disabled;
        if (formId) radio.setAttribute('form', formId);
        radio.checked = values[statement.id] === choice;
        bindChoice(radio, () => values[statement.id] === choice, checked => {
          values[statement.id] = checked ? choice : null;
          emit();
        });
        label.append(radio, node('span', '', t(choice ? 'question.true' : 'question.false'))); group.append(label);
      }
      list.append(group);
    });
    root.append(list);
  }
  function mountBlanks() {
    if (stem?.dataset.writtenStep === 'result' && spec.blanks.length === 1 && spec.blanks[0].id === 'result') {
      written = node('textarea', 'answerInput');
      written.id = id + 'Written'; written.rows = 5; written.maxLength = spec.answer_limit ?? 2000;
      written.spellcheck = false; written.autocomplete = 'off'; written.disabled = disabled;
      written.value = values.result;
      written.dataset.blankId = written.dataset.controlId = 'result';
      written.setAttribute('aria-label', t('你的答案'));
      root.append(written);
      if (!disabled) {
        written.addEventListener('input', () => {
          if (disabled || values.result === written.value) return;
          values.result = written.value; emit();
        });
        writtenEditor = attachFormulaEditing(written, {group: 'answer'});
      }
      return;
    }
    const kana = !disabled && spec.blanks.some(blank => blank.input_method === 'kana_romaji')
      ? kanaInputOptions(root, t) : null;
    passageFields = mountPassageBlanks(stem, spec.blanks, (blank, number, code) => {
      const field = passageTextField('', {code, maxLength: 2000});
      field.dataset.blankId = blank.id; field.dataset.controlId = blank.id;
      if (!code && blank.input_method === 'kana_romaji') {
        field.lang = 'ja';
        kana?.attach(field, () => !modes?.code.checked);
      }
      field.maxLength = 2000; field.autocomplete = 'off'; field.spellcheck = false;
      field.setAttribute('aria-label', blank.label || t('question.blank', {number}));
      if (formId) field.setAttribute('form', formId);
      field.addEventListener('input', () => { if (!disabled) { values[blank.id] = field.value; syncPassage(); emit(); } });
      bindPassageShortcut(field, formId, () => passageFields.map(item => item.field));
      return field;
    }, gapOptions);
    if (!disabled && passageFields.some(item => !item.code)) {
      modes = completionModes();
      modes.navigate = focusAdjacentBlank;
      root.append(modes.element);
      for (const {field, code} of passageFields) {
        if (code) continue;
        if (spec.grading === 'semantic') attachFormulaEditing(field, {group: 'answer', launch: false, modes});
        else attachLiteralAnswer(field, {modes});
      }
    }
    syncPassage();
  }
  function mountChoiceBlank() {
    if (spec.multiple) return;
    passageFields = mountPassageBlanks(stem, [{id: 'selected', options: spec.options}], (control, number) => {
      const field = passageSelect(control, number, {formId});
      field.addEventListener('change', () => {
        if (disabled) return;
        values.selected = spec.options.some(option => option.id === field.value) ? field.value : null;
        emit(); renderChoices();
      });
      field.addEventListener('keydown', event => answerShortcut(event, formId, disabled));
      return field;
    }, {numbered: false, bare: true});
    syncPassage();
  }
  function mountMatchingBlanks() {
    if (!['left', 'right'].includes(spec.fixed_side)) return;
    passageFields = mountPassageBlanks(stem, spec[spec.fixed_side].map(item => ({id: item.id, label: item.text})), (_control, number) => {
      const blank = node('span', 'passageBlankValue', ''); blank.setAttribute('aria-label', t('question.blank', {number}));
      return blank;
    }, gapOptions);
    const side = spec.fixed_side === 'left' ? 'right' : 'left';
    for (const item of passageFields) {
      if (!item.wrapper.closest('code, pre')) {
        item.wrapper.classList.add('passageBlankStatic');
        continue;
      }
      const row = spec.fixed.indexOf(item.id);
      if (row < 0) continue;
      const gap = node('button', 'labGap');
      gap.type = 'button';
      gap.setAttribute('aria-label', item.field.getAttribute('aria-label'));
      gap.addEventListener('click', () => {
        updateSlot(side, row, selected?.side === side ? selected.id : null);
        gap.focus();
      });
      gap.addEventListener('dragover', event => event.preventDefault());
      gap.addEventListener('drop', event => {
        const candidate = dropData(event, side);
        if (candidate) updateSlot(side, row, candidate);
      });
      item.field.replaceWith(gap);
      item.field = gap;
    }
  }
  normalize();
  input.questionControl = {
    complete,
    empty: () => {
      if (spec.type === 'matching') return values.every(pair =>
        (spec.fixed_side === 'left' || !pair.left) && (spec.fixed_side === 'right' || !pair.right));
      if (spec.type === 'choice') return spec.multiple ? !values.selected.length : values.selected === null;
      if (spec.type === 'true_false') return Object.values(values).every(value => value === null);
      return Object.values(values).every(value => !value.trim());
    },
    focus: () => focusPassageField(written || passageFields.find(item => !item.field.disabled && item.field.matches('input,select,textarea'))?.field
      || root.querySelector('input,button')),
    setDisabled: value => {
      if (disabled === value) return;
      disabled = value; input.disabled = value;
      if (modes) modes.math.disabled = modes.code.disabled = value;
      if (spec.type === 'matching') {
        selected = null;
        renderMatching();
      }
      if (['true_false', 'choice'].includes(spec.type)) for (const field of root.querySelectorAll('input')) field.disabled = value;
      syncPassage();
    },
  };
  if (spec.type === 'true_false') renderBooleans();
  if (spec.type === 'choice') renderChoices();
  if (spec.type === 'matching') renderMatching();
  if (spec.type === 'fill_blank') mountBlanks();
  if (spec.type === 'choice') mountChoiceBlank();
  if (spec.type === 'matching') mountMatchingBlanks();
  syncPassage();
  input.addEventListener('input', () => {
    if (emitting) return;
    values = parse(input.value); normalize();
    if (spec.type === 'matching') {
      selected = null;
      renderMatching();
    }
    if (spec.type === 'true_false') renderBooleans();
    if (spec.type === 'choice') renderChoices();
    syncPassage();
  });
  bindAnswerKeyboard(root, input, formId, {
    choice: spec.type === 'choice',
    enterSelectsOption: spec.type === 'choice' && !spec.multiple && spec.enter_selects_option === true,
  });
  const inlineAnswer = spec.type === 'fill_blank' && passageFields.length > 0;
  root.classList.toggle('inlineAnswerInteraction', inlineAnswer);
  return {element:root, input, written, inlineAnswer};
}
