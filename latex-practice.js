import {t} from './i18n.js?v=f93d889cc78ac3e6';
import {codeEditor} from './code-workspace.js?v=f93d889cc78ac3e6';
import {hintCallout} from './outline-disclosure.js?v=f93d889cc78ac3e6';

let compiler;
let executeTikz;
const tikzRequests = new Map();

export function configureTikzPreview(execute) { executeTikz = execute; }

function renderTikz(source) {
  if (!executeTikz) return Promise.reject(new Error(t('code.runnerUnavailable')));
  if (tikzRequests.has(source)) return tikzRequests.get(source);
  const request = executeTikz({source}).finally(() => tikzRequests.delete(source));
  tikzRequests.set(source, request);
  return request;
}
function loadCompiler() {
  return compiler ??= import('./vendor/formula/latex-runtime.mjs?v=f93d889cc78ac3e6').catch(error => {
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

export function tikzPreview(label = 'latex.current') {
  const element = node('section', 'latexPreview tikzPreview');
  element.dataset.contentActions = '';
  const title = node('div', 'sourceCodeOutputLabel', label);
  const result = node('div', 'latexPreviewResult');
  const status = node('div', 'sourceCodeStatus');
  status.setAttribute('role', 'status');
  element.append(title, result, status);
  let revision = 0, timer, running = false, latest = '';
  function insertImage(value) {
    if (typeof value !== 'string' || !value.startsWith('iVBORw0KGgo') || !/^[A-Za-z0-9+/]+=*$/.test(value)) return false;
    const image = document.createElement('img');
    image.src = 'data:image/png;base64,' + value;
    image.alt = t('tikz.picture');
    result.replaceChildren(image);
    return true;
  }
  async function update() {
    if (running || !element.isConnected || !latest.trim()) return;
    const active = revision;
    running = true;
    try {
      const compiled = await renderTikz(latest);
      if (active !== revision || !element.isConnected) return;
      result.replaceChildren();
      status.textContent = compiled.error || '';
      if (compiled.image) insertImage(compiled.image);
    } catch (error) {
      if (active === revision) {
        result.replaceChildren();
        status.textContent = error.message || t('code.runnerUnavailable');
      }
    } finally {
      running = false;
      if (active !== revision && element.isConnected && latest.trim()) {
        clearTimeout(timer);
        timer = setTimeout(update, 350);
      }
    }
  }
  function render(source, immediate = false) {
    latest = source;
    revision++;
    clearTimeout(timer);
    if (!source.trim()) {
      result.replaceChildren();
      status.textContent = '';
      return;
    }
    status.textContent = t('code.running');
    timer = setTimeout(update, immediate ? 0 : 650);
  }
  function showImage(image) {
    if (!insertImage(image)) return false;
    revision++;
    latest = '';
    clearTimeout(timer);
    status.textContent = '';
    return true;
  }
  return {element, render, showImage};
}

export function latexQuestionInput(spec, {id, value, disabled, formId}) {
  const tikz = spec.type === 'tikz_checkpoint';
  const starter = tikz ? spec.starter || '' : '';
  const editor = codeEditor(value || starter, {language: tikz ? 'tikz' : 'latex', maxLength: spec.answer_limit, rows: tikz ? 6 : 4, disabled, assistant: false});
  const {element, input} = editor;
  const preview = tikz ? tikzPreview() : latexPreview();
  input.name = 'answer';
  if (id) input.id = id;
  if (formId) input.setAttribute('form', formId);
  if (spec.hint?.trim()) {
    const hint = node('div', 'reading-outline latexHint');
    const body = node('p', '');
    body.textContent = spec.hint;
    hint.append(hintCallout(body, t('latex.hint')));
    element.append(hint);
  }
  element.append(preview.element);
  function render() { void preview.render(editor.value); }
  input.addEventListener('input', render);
  render();
  input.questionControl = {
    reset() { editor.value = starter; render(); },
    empty: () => !input.value.trim() || input.value === starter,
    complete: () => Boolean(input.value.trim()) && input.value !== starter,
    focus: () => editor.focus(),
    setDisabled(value) { editor.setDisabled(value); },
  };
  return {element, input};
}

// Author-authored examples retain the original rendered target when practice starts.
export function mountLatexExample(block, pre, source, actions, services, language = 'latex') {
  const tikz = language === 'tikz';
  const preview = tikz ? tikzPreview : latexPreview;
  const targetLabel = tikz ? 'tikz.target' : 'latex.target';
  const original = preview(targetLabel);
  original.element.classList.add('latexTarget');
  const current = preview();
  const editor = codeEditor(source, {language, maxLength: tikz ? 8000 : 4000, rows: tikz ? 6 : 3, assistant: false});
  const practice = node('button', 'sourceCodeAction', 'latex.practice');
  const submitAnswer = node('button', 'sourceCodeAction', 'latex.submit');
  const reset = node('button', 'sourceCodeAction', 'code.original');
  const unknown = node('button', 'sourceCodeAction', 'latex.unknown');
  const feedback = node('div', 'sourceCodeStatus');
  feedback.setAttribute('role', 'status');
  const answer = node('pre', 'latexPracticeAnswer');
  answer.dataset.contentActions = '';
  const code = node('code', 'language-' + language);
  code.textContent = source;
  answer.append(code);
  answer.hidden = unknown.hidden = submitAnswer.hidden = true;
  practice.type = submitAnswer.type = reset.type = unknown.type = 'button';
  pre.hidden = true;
  block.append(original.element, editor.element, current.element, feedback, answer);
  actions.append(practice, submitAnswer, reset, unknown);
  const staticImage = tikz && pre.dataset.tikzTarget;
  if (!staticImage || !original.showImage(staticImage)) void original.render(source, true);
  let practicing = false, busy = false, pending;
  function render() {
    if (staticImage && editor.value === source && current.showImage(staticImage)) return;
    void current.render(editor.value);
  }
  function update() {
    practice.disabled = busy;
    submitAnswer.hidden = !practicing;
    submitAnswer.disabled = busy;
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
        attempt: pending.id, language, target: source, answer: value,
        source: {title: t(targetLabel), route: services.sourceRoute()},
      }, timeout: tikz ? 100_000 : undefined}) : unsure ? {correct: false} : tikz ? null : (await loadCompiler()).compareLatex(value, source);
      if (!result) throw new Error(t('code.runnerUnavailable'));
      if (!block.isConnected || services && owner !== services.identity()) return;
      feedback.textContent = t(result.correct ? 'latex.correct' : tikz ? 'tikz.incorrect' : 'latex.incorrect');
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
  submitAnswer.addEventListener('click', () => void submit());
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
