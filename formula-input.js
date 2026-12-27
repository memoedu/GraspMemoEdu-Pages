import {autocompleteEnabled, refreshCompletionSurface, setCompletionSurface, setInputCompletions} from './autocomplete.js?v=d847dcae59496968';
import {answerMatrix, formulaSpans, formulaTemplates, formulaToken, matchesCompletion} from './formula-catalog.js?v=d847dcae59496968';
import {codeEditor} from './code-workspace.js?v=d847dcae59496968';
import {getLanguage} from './i18n.js?v=d847dcae59496968';
import {hasAnswerMarkdown, renderWrittenAnswer} from './written-answer.js?v=d847dcae59496968';
import previews from './vendor/formula/previews.mjs?v=d847dcae59496968';

const local = (zh, en) => getLanguage() === 'en' ? en : zh;
const style = 'formulaSourceHidden';
const active = new Set();
const hosts = new WeakMap();
const sourceAnchors = new WeakMap();
let runtime, observer;
const matrixPreview = '<span class="formulaMatrixPreview" aria-hidden="true"><span>□ □</span><span>□ □</span></span>';
const sharedChoices = formulaTemplates.filter(item => previews[item.sample]).map(item => ({
  ...item, value: item.sample, preview: previews[item.sample],
}));
const freeAnswerChoices = [{...answerMatrix, value: answerMatrix.sample, preview: matrixPreview}, ...sharedChoices];

export function activeFormulaField(element) {
  const source = sourceAnchors.get(element);
  if (source) return source();
  const control = hosts.get(element?.closest?.('[data-formula-surface]'));
  return control?.anchor(element);
}

export function answerFormulaSelection(target) {
  if (target.closest('math-field')) return null;
  const controller = hosts.get(target.closest('[data-formula-surface]'));
  const selection = controller?.selection();
  return selection ? {field: controller.field, ...selection} : null;
}

export function answerCodeEditor(input) {
  return hosts.get(input.nextElementSibling)?.codeEditor;
}

export function focusAnswerFormula(input) {
  const controller = hosts.get(input.nextElementSibling);
  if (!controller?.visible) return false;
  controller.focusAt(input.value.length);
  return true;
}

function load() {
  runtime ||= import('./vendor/formula/editor.mjs?v=d847dcae59496968').catch(error => { runtime = null; throw error; });
  return runtime;
}

export function prepareVoiceFormula() {
  void load().catch(() => {});
}

// Native controls own the literal draft used for exact grading, command conversion,
// voice and calculator insertion. Keep their selection and normal input events.
function replaceTyped(input, from, to, value, cursor, end = cursor) {
  if (input.maxLength >= 0 && input.value.length - to + from + value.length > input.maxLength) return;
  input.setSelectionRange(from, to);
  if (!document.execCommand('insertText', false, value)) {
    input.setRangeText(value, from, to, 'end');
    input.setSelectionRange(cursor, end);
    input.dispatchEvent(new Event('input', {bubbles: true}));
  } else {
    input.setSelectionRange(cursor, end);
    refreshCompletionSurface(input);
  }
}

export function completionModes(answer = true) {
  function option(text) {
    const label = document.createElement('label');
    label.className = 'formulaMode';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    label.append(checkbox, text);
    return {label, checkbox};
  }
  const {label, checkbox: math} = option(answer ? local('数学模式', 'Math mode') : local('公式模式', 'Formula mode'));
  math.defaultChecked = true;
  if (!answer) return {element: label, math};
  const {label: codeLabel, checkbox: code} = option(local('代码模式', 'Code mode'));
  const element = document.createElement('div');
  element.className = 'answerModes';
  element.setAttribute('role', 'group');
  element.setAttribute('aria-label', local('补全模式', 'Completion mode'));
  element.append(label, codeLabel);
  // These checkboxes are preferences, not answer choices. Keep Enter from submitting the form.
  element.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.ctrlKey && !event.metaKey) event.preventDefault();
  });
  element.addEventListener('change', ({target}) => {
    if (target.checked) (target === math ? code : math).checked = false;
  });
  return {element, math, code};
}

function pairAnswerInput(input, literal, {math, element}, signal) {
  const pairs = {'(': ')', '[': ']', '{': '}'};
  let emptyScript = -1;
  let literalScript;
  element.addEventListener('change', () => { emptyScript = -1; literalScript = null; }, {signal});
  input.addEventListener('pointerdown', () => { literalScript = null; }, {signal});
  input.addEventListener('blur', () => { literalScript = null; }, {signal});
  input.addEventListener('keydown', event => {
    if (literalScript && ['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Tab', 'Escape'].includes(event.key)) literalScript = null;
  }, {signal});
  input.addEventListener('beforeinput', event => {
    if (!math.checked || !event.cancelable || event.isComposing || input.readOnly || input.disabled) return;
    const from = input.selectionStart, to = input.selectionEnd;
    const key = event.data, source = input.value, previous = source[from - 1], next = source[to];
    if (event.inputType === 'deleteContentBackward' && from === to && previous && pairs[previous] === next) {
      event.preventDefault();
      const start = from - (emptyScript === from && /[\^_]/.test(source[from - 2]) ? 2 : 1);
      replaceTyped(input, start, to + 1, '', start);
      emptyScript = -1;
      return;
    }
    if (event.inputType !== 'insertText' || !key || key.length !== 1 || previous === '\\') return;
    if (literalScript) {
      const start = literalScript.length, body = source.slice(start, from);
      if (from !== to || from < start || !source.startsWith(literalScript) || !/^[a-z0-9]*$/i.test(body)) literalScript = null;
      else if (/^[+\-*/=]$/.test(key) || body && /^[a-z0-9]$/i.test(key) && !/^\d+$/.test(body + key)) {
        // A compound exponent needs real delimiters in the submitted spelling.
        literalScript = null;
        event.preventDefault();
        replaceTyped(input, start, to, '{' + body + key + '}', from + 2);
        return;
      } else if (!/^[a-z0-9]$/i.test(key)) literalScript = null;
    }
    if (from === to && key === next && [')', ']', '}'].includes(key)) {
      event.preventDefault(); input.setSelectionRange(from + 1, from + 1); emptyScript = -1;
      refreshCompletionSurface(input);
      return;
    }
    // Accept an explicitly typed TeX opening brace after an automatically opened script.
    if (emptyScript === from && from === to && previous === '{' && next === '}' && key === '{') {
      event.preventDefault(); emptyScript = -1; return;
    }
    if (emptyScript === from && from === to && previous === '{' && next === '}' && key === '(') {
      event.preventDefault();
      replaceTyped(input, from - 1, to + 1, '()', from);
      emptyScript = -1;
      return;
    }
    const script = key === '^' || key === '_';
    // An open script already has a slot in the preview; simple exact values keep their spelling.
    if (literal && script && from === to) {
      literalScript = source.slice(0, from) + key;
      return;
    }
    if (!pairs[key] && !script) { emptyScript = -1; return; }
    const open = script ? key + '{' : key, close = script ? '}' : pairs[key];
    const selected = source.slice(from, to);
    event.preventDefault();
    replaceTyped(input, from, to, open + selected + close, from + open.length, from + open.length + selected.length);
    emptyScript = script && !selected ? from + open.length : -1;
  }, {signal});
}

export function attachLiteralAnswer(input, {launch = false, modes} = {}) {
  let controller;
  const mount = () => {
    if (controller?.connected() || !input.isConnected || input.readOnly || input.disabled) return;
    controller = attachFormulaEditing(input, {group: 'answer', literal: true, launch, modes});
  };
  input.addEventListener('focus', mount);
  input.addEventListener('input', mount);
  queueMicrotask(mount);
}

export function attachFormulaEditing(input, {group = 'other', source = input, after = source, launch = true,
  onValue, sourceField, readSource, voiceAnchor, literal = false, modes} = {}) {
  if (input.readOnly) return null;
  const host = document.createElement('div');
  host.className = 'formulaInput';
  host.dataset.formulaSurface = '';
  host.hidden = true;
  after.after(host);
  const directAnswer = group === 'answer' && source === input;
  const choices = directAnswer && launch ? freeAnswerChoices : sharedChoices;
  const candidates = query => query ? choices.filter(item => matchesCompletion(item, query)).slice(0, 8) : [];
  modes ??= completionModes(directAnswer && launch);
  const {element: controls, math: mode, code} = modes;
  if (launch) host.after(controls);

  const editable = () => !(input.disabled || input.readOnly || source === input && input.hidden);
  const enabled = () => mode.checked && editable();
  let editor, codeSurface, pending, disposed = false, sending = false, attributeObserver, detachSource;
  const events = new AbortController();
  const written = directAnswer && launch && !literal && input.classList.contains('answerInput');
  if (written) {
    input.classList.add('writtenAnswer');
    const preview = document.createElement('div');
    preview.className = 'writtenAnswerPreview';
    preview.setAttribute('role', 'region');
    preview.setAttribute('aria-label', local('答案预览', 'Answer preview'));
    controls.after(preview);
    const update = () => {
      const text = input.value;
      preview.hidden = input.hidden || code?.checked || !hasAnswerMarkdown(text);
      if (preview.hidden) preview.replaceChildren();
      else void renderWrittenAnswer(preview, text);
    };
    input.addEventListener('input', event => { if (!event.isComposing) update(); }, {signal: events.signal});
    input.addEventListener('compositionend', update, {signal: events.signal});
    controls.addEventListener('change', update, {signal: events.signal});
    events.signal.addEventListener('abort', () => preview.remove(), {once: true});
    update();
  }
  if (directAnswer) pairAnswerInput(input, literal, modes, events.signal);
  let revision = 0, composing = false;
  function syncControls() {
    if (!launch) return;
    mode.disabled = !editable();
    if (code) code.disabled = mode.disabled;
    controls.hidden = source === input && input.hidden;
  }
  syncControls();
  const controller = {
    field: input,
    get codeEditor() { return codeSurface; },
    anchor(element) {
      if (!editor || host.hidden || !enabled()) return null;
      return {field: input, surface: host, ...editor.anchor(element)};
    },
    get visible() { return !disposed && !!editor && !host.hidden; },
    selection: () => controller.visible ? editor.sourceSelection() : null,
    focusAt: (offset, end) => editor?.focusSource(offset, end),
    sync() {
      syncControls();
      if (codeSurface) {
        codeSurface.element.hidden = input.hidden;
        codeSurface.setDisabled(input.disabled || input.readOnly);
        codeSurface.value = input.value;
        return;
      }
      if (!editor || sending) return;
      editor.setDisabled();
      editor.replaceSource(input.value);
      if (!directAnswer) reflect(editor.value());
      if (input.required) editor.root.setAttribute('aria-required', 'true');
      else editor.root.removeAttribute('aria-required');
      host.hidden = source === input && input.hidden;
    },
    destroy() {
      disposed = true;
      if (sourceField && voiceAnchor) sourceAnchors.delete(sourceField);
      events.abort();
      active.delete(controller);
      attributeObserver?.disconnect();
      detachSource?.();
      codeSurface?.remove();
      editor?.destroy();
      source.classList.remove(style);
      host.remove();
      if (launch) controls.remove();
    },
    async insertFormula(latex, sourceSelection) {
      const selection = source === input && !controller.visible ? [input.selectionStart, input.selectionEnd] : sourceSelection;
      const value = input.value;
      const surface = await open();
      if (!surface || surface !== editor || value !== input.value) return;
      if (selection && selection[0] !== null) surface.insertAt(...selection, latex);
      else surface.insertFormula(latex);
    },
  };
  hosts.set(host, controller);
  if (sourceField && voiceAnchor) sourceAnchors.set(sourceField, () => {
    if (disposed || !enabled() || controller.visible || !sourceField.getClientRects().length) return null;
    return {field: input, surface: sourceField, ...voiceAnchor()};
  });
  controller.connected = () => !disposed && input.isConnected && host.isConnected;

  function reflect(value) {
    if (input.value === value) return;
    sending = true;
    try {
      input.value = value;
      onValue?.(value);
      input.dispatchEvent(new Event('input', {bubbles: true}));
    } finally { sending = false; }
  }

  function forwardSubmit(event) {
    if (!(event.ctrlKey || event.metaKey) || event.key !== 'Enter' || event.isComposing || event.defaultPrevented) return;
    if (!input.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'Enter', ctrlKey: event.ctrlKey, metaKey: event.metaKey, cancelable: true, bubbles: true,
    }))) event.preventDefault();
  }

  async function open(detectInitialBare = false) {
    if (disposed || !enabled()) return null;
    if (editor) return editor;
    if (pending) return pending;
    const opening = (async () => {
      try {
        const {createFormulaEditor, answerMathSpans} = await load();
        if (pending !== opening || disposed || !input.isConnected || !enabled()) return null;
        const label = input.labels?.[0]?.textContent || input.getAttribute('aria-label') || local('公式与文字', 'Formulas and text');
        const surface = await createFormulaEditor(host, {
          label, value: () => input.value, enabled, maxLength: () => input.maxLength < 0 ? Infinity : input.maxLength,
          change: reflect, submit: forwardSubmit, candidates, answer: directAnswer, literal, detectInitialBare,
          register: (element, read) => setCompletionSurface(element, group, read),
          refresh: refreshCompletionSurface, formula: local('公式', 'Formula'),
          fraction: local('改为分式', 'Set as a fraction'), operator: local('修正运算符排版', 'Format the operator'),
        });
        if (pending !== opening || disposed || !input.isConnected || !enabled() || composing
          || detectInitialBare && !answerMathSpans(input.value).length) {
          surface.destroy(); return null;
        }
        editor = surface;
        editor.replaceSource(input.value);
        if (input.getAttribute('aria-describedby')) editor.root.setAttribute('aria-describedby', input.getAttribute('aria-describedby'));
        if (input.required) editor.root.setAttribute('aria-required', 'true');
        editor.root.addEventListener('keydown', forwardSubmit);
        source.classList.add(style);
        host.hidden = false;
        if (!directAnswer) reflect(editor.value());
        return editor;
      } catch {
        // Dismiss the enhancement on an asset failure and retain the native draft.
        return null;
      } finally { if (pending === opening) pending = null; }
    })();
    pending = opening;
    return pending;
  }

  async function showTypedFormula(event) {
    if (!input.isConnected || !enabled() || sending || disposed || event?.isComposing) return;
    const current = ++revision;
    if (editor) { controller.sync(); return; }
    const text = input.value;
    // A Markdown list or emphasis marker is not a bare math operator.
    // Mixed Markdown and TeX stays editable as source with a live preview.
    if (written && hasAnswerMarkdown(text)) return;
    const delimited = formulaSpans(text).length > 0;
    if (!delimited && !/[\\α-ωΑ-Ω√∞≤≥≠±×÷−+*/^_=()[\]{}<>-]/.test(text)) return;
    if (!delimited && !directAnswer && !/\\[A-Za-z]/.test(text)) return;
    // Wait for the end of a control word so \sin does not consume the prefix of \sinh.
    if (!delimited && /\\[a-z]+$/i.test(text)) await new Promise(resolve => setTimeout(resolve, 180));
    try {
      const {answerMathSpans} = await load();
      if (current !== revision || input.value !== text || disposed || !answerMathSpans(text).length) return;
      const focused = source === input ? document.activeElement === input : source.contains(document.activeElement);
      const previous = document.activeElement;
      const offset = source === input ? input.selectionEnd : readSource?.()?.to ?? text.length;
      const surface = await open(true);
      if (current !== revision || !surface || surface !== editor || disposed) return;
      if (focused && (document.activeElement === previous || document.activeElement === document.body)) {
        surface.focusTyped(text, offset);
      }
    } catch { /* Native editing remains available when the enhancement cannot load. */ }
  }

  function openCode() {
    const inline = input.classList.contains('passageBlankField');
    const surface = codeSurface = codeEditor(input.value, {
      inline, rows: input.rows || 1, maxLength: input.maxLength >= 0 ? input.maxLength : undefined,
      disabled: !editable(), assistant: false, cloze: !inline, activateOnTyping: autocompleteEnabled(group),
      selection: [input.selectionStart, input.selectionEnd],
    });
    const label = input.getAttribute('aria-label') || input.labels?.[0]?.textContent;
    if (label) surface.input.setAttribute('aria-label', label);
    surface.input.addEventListener('input', () => reflect(surface.value));
    surface.element.addEventListener('keydown', event => {
      forwardSubmit(event);
      if (event.defaultPrevented) event.stopPropagation();
    }, true);
    surface.setBoundaryNavigation(key => modes.navigate?.(input, key));
    host.after(surface.element);
    source.classList.add(style);
  }

  controls.addEventListener('change', () => {
    revision++;
    if (codeSurface) {
      const {from, to} = codeSurface.selection();
      codeSurface.remove();
      codeSurface = null;
      source.classList.remove(style);
      input.setSelectionRange(from, to);
    }
    if (mode.checked) { void showTypedFormula(); return; }
    pending = null;
    const focused = document.activeElement;
    if (focused === input || host.contains(focused)) refreshCompletionSurface(focused);
    const selection = editor?.sourceSelection();
    editor?.destroy();
    editor = null;
    host.hidden = true;
    source.classList.remove(style);
    if (selection && source === input) input.setSelectionRange(selection.from, selection.to);
    if (code?.checked) openCode();
  }, {signal: events.signal});
  attributeObserver = new MutationObserver(() => controller.sync());
  attributeObserver.observe(input, {attributes: true, attributeFilter: ['disabled', 'readonly', 'hidden']});
  if (sourceField) detachSource = setCompletionSurface(sourceField, group, () => {
    if (controller.visible || !enabled()) return null;
    const state = readSource();
    if (!state || state.from !== state.to) return null;
    const query = state.value.slice(0, state.from).match(formulaToken)?.[0];
    if (!query) return null;
    const suffix = /^[\\a-z_]/i.test(query) ? state.value.slice(state.to).match(/^[a-z_0-9]*/i)[0].length : 0;
    return {...state, candidates: candidates(query), apply(candidate) {
      if (state.current()) void controller.insertFormula(candidate.latex, [state.from - query.length, state.to + suffix]);
    }};
  });
  // Keep native form events, draft persistence, and existing shortcuts intact.
  if (source === input) {
    setInputCompletions(input, () => enabled() ? choices : [], {match: formulaToken, apply(candidate, from, to) {
      const pinned = input.value;
      const cursor = input.selectionEnd;
      void open().then(surface => {
        if (surface && surface === editor && input.value === pinned && input.selectionStart === cursor && input.selectionEnd === cursor
          && input.isConnected && enabled()) surface.insertAt(from, to, candidate.latex);
      });
      return true;
    }});
    input.addEventListener('focus', () => { void load().catch(() => {}); }, {once: true, signal: events.signal});
  }
  input.addEventListener('input', event => {
    if (sending) return;
    if (codeSurface) codeSurface.value = input.value;
    else void showTypedFormula(event);
  }, {signal: events.signal});
  input.addEventListener('compositionstart', () => { composing = true; revision++; }, {signal: events.signal});
  input.addEventListener('compositionend', () => { composing = false; void showTypedFormula(); }, {signal: events.signal});
  input.addEventListener('invalid', event => {
    if (codeSurface) { event.preventDefault(); codeSurface.focus(); }
    else if (controller.visible) { event.preventDefault(); editor.root.focus(); }
  }, {signal: events.signal});
  queueMicrotask(() => {
    if (input.isConnected) {
      active.add(controller);
      observer ||= new MutationObserver(() => {
        for (const item of active) if (!item.connected()) item.destroy();
      });
      observer.observe(document.body, {subtree: true, childList: true});
      void showTypedFormula();
    }
  });
  return controller;
}
