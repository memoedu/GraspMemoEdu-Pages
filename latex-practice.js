import {t} from './i18n.js?v=f47f5661ee1093bd';
import {codeEditor} from './code-workspace.js?v=f47f5661ee1093bd';

let compiler;
function loadCompiler() {
  return compiler ??= import('./vendor/formula/latex-runtime.mjs?v=f47f5661ee1093bd').catch(error => {
    compiler = undefined;
    throw error;
  });
}

function node(tag, className, label) {
  const element = document.createElement(tag);
  element.className = className;
  if (label) element.textContent = t(label);
  return element;
}

export function latexPreview(label = 'latex.current') {
  const element = node('section', 'latexPreview');
  element.dataset.contentActions = '';
  const title = node('div', 'sourceCodeOutputLabel', label);
  const result = node('div', 'latexPreviewResult');
  const status = node('div', 'sourceCodeStatus');
  status.setAttribute('role', 'status');
  element.append(title, result, status);
  let revision = 0;
  async function render(source) {
    const active = ++revision;
    result.replaceChildren();
    status.textContent = '';
    if (!source.trim()) return false;
    try {
      const {compileLatex} = await loadCompiler();
      if (active !== revision) return false;
      const compiled = compileLatex(source);
      if (compiled.error) {
        status.textContent = compiled.error;
        return false;
      }
      // Only the bundled compiler's HTML enters the preview; user TeX is never HTML.
      result.innerHTML = compiled.html;
      return true;
    } catch {
      if (active === revision) status.textContent = t('code.runnerUnavailable');
      return false;
    }
  }
  return {element, render};
}

export function latexQuestionInput(spec, {id, value, disabled, formId}) {
  const editor = codeEditor(value, {language: 'latex', maxLength: spec.answer_limit, rows: 4, disabled, assistant: false});
  const {element, input} = editor;
  const preview = latexPreview();
  input.name = 'answer';
  if (id) input.id = id;
  if (formId) input.setAttribute('form', formId);
  const actions = node('div', 'sourceCodeActions');
  const run = node('button', 'secondaryButton', 'code.run');
  run.type = 'button';
  run.disabled = disabled;
  actions.append(run);
  if (spec.hint) {
    const hint = node('details', 'latexHint');
    hint.append(node('summary', '', 'latex.hint'), document.createTextNode(spec.hint));
    actions.append(hint);
  }
  element.append(actions, preview.element);
  function render() { void preview.render(editor.value); }
  run.addEventListener('click', render);
  input.addEventListener('input', render);
  render();
  input.questionControl = {
    reset() { editor.value = ''; render(); },
    empty: () => !input.value.trim(),
    complete: () => Boolean(input.value.trim()),
    focus: () => editor.focus(),
    setDisabled(value) { editor.setDisabled(value); run.disabled = value; },
  };
  return {element, input};
}

// Author-authored examples retain the original rendered target when practice starts.
export function mountLatexExample(block, pre, source, actions, services) {
  const original = latexPreview('latex.target');
  original.element.classList.add('latexTarget');
  const current = latexPreview();
  const editor = codeEditor(source, {language: 'latex', maxLength: 4000, rows: 3, assistant: false});
  const practice = node('button', 'sourceCodeAction', 'latex.practice');
  const run = node('button', 'sourceCodeAction', 'code.run');
  const reset = node('button', 'sourceCodeAction', 'code.original');
  const unknown = node('button', 'sourceCodeAction', 'latex.unknown');
  const feedback = node('div', 'sourceCodeStatus');
  feedback.setAttribute('role', 'status');
  const answer = node('pre', 'latexPracticeAnswer');
  answer.dataset.contentActions = '';
  const code = node('code', 'language-latex');
  code.textContent = source;
  answer.append(code);
  answer.hidden = unknown.hidden = true;
  practice.type = run.type = reset.type = unknown.type = 'button';
  pre.hidden = true;
  block.append(original.element, editor.element, current.element, feedback, answer);
  actions.append(practice, run, reset, unknown);
  void original.render(source);
  let practicing = false, busy = false, pending;
  function render() { void current.render(editor.value); }
  function update() {
    practice.disabled = busy;
    run.disabled = busy;
    unknown.hidden = !practicing;
    unknown.disabled = busy;
    reset.hidden = practicing && answer.hidden;
    reset.disabled = busy;
  }
  function start() {
    if (services && !services.account()) return services.login();
    practicing = true;
    pending = undefined;
    editor.value = '';
    answer.hidden = true;
    feedback.textContent = '';
    render();
    update();
    editor.focus();
  }
  async function submit(unsure = false) {
    if (busy || !practicing || (!unsure && !editor.value.trim())) return;
    const value = unsure ? false : editor.value;
    const owner = services?.identity();
    if (services && !services.account()) return services.login();
    if (!pending || pending.value !== value) pending = {value, id: crypto.randomUUID()};
    busy = true;
    update();
    editor.setDisabled(true);
    feedback.textContent = t('code.running');
    try {
      const result = services ? await services.request('clipper/code-practice', {method: 'POST', body: {
        attempt: pending.id, language: 'latex', target: source, answer: value,
        source: {title: t('latex.target'), route: services.sourceRoute()},
      }}) : unsure ? {correct: false} : (await loadCompiler()).compareLatex(value, source);
      if (!block.isConnected || services && owner !== services.identity()) return;
      feedback.textContent = t(result.correct ? 'latex.correct' : 'latex.incorrect');
      answer.hidden = false;
      pending = undefined;
    } catch (error) {
      if (block.isConnected && (!services || owner === services.identity())) feedback.textContent = error.message || t('code.runnerUnavailable');
    } finally {
      busy = false;
      editor.setDisabled(false);
      update();
    }
  }
  practice.addEventListener('click', start);
  run.addEventListener('click', () => { render(); if (practicing) void submit(); });
  unknown.addEventListener('click', () => void submit(true));
  reset.addEventListener('click', () => {
    practicing = false;
    editor.value = source;
    answer.hidden = true;
    feedback.textContent = '';
    render();
    update();
  });
  editor.input.addEventListener('input', render);
  render();
  return () => ({source: editor.value, node: editor.input});
}
