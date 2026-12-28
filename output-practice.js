import {t} from './i18n.js?v=dc3aaad82950a78b';
import {codeEditor} from './code-workspace.js?v=dc3aaad82950a78b';

export const outputLanguages = new Set(['python', 'javascript', 'typescript', 'c', 'cpp', 'bash', 'java']);
let javaExecutor;
export function configureOutputPractice(execute) { javaExecutor = execute; }

function node(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  if (text) element.textContent = t(text);
  return element;
}
function button(parent, label, click) {
  const control = node('button', 'sourceCodeAction', label);
  control.type = 'button';
  control.addEventListener('click', click);
  parent.append(control);
  return control;
}

// A debounced preview uses the normal browser runner. The scored run always
// comes from the managed execution node, independently of this preview.
function liveOutput(runtime, getSource, stdin) {
  const host = node('div', 'sourceCodeLivePreview');
  let timer, revision = 0, cancel;
  function stop() {
    clearTimeout(timer);
    revision++;
    cancel?.();
    cancel = undefined;
  }
  async function render() {
    stop();
    const active = revision, source = getSource();
    host.replaceChildren();
    if (!source.trim()) return;
    try {
      const [{planCodeRun}, runner] = await Promise.all([import('./code-blocks.js?v=dc3aaad82950a78b'), import('./code-runner.js?v=dc3aaad82950a78b')]);
      const plan = await planCodeRun(runtime, source);
      await runner.prepareRunner(runtime);
      if (!host.isConnected || active !== revision || !plan) return;
      const block = node('div', 'sourceCodeLiveRun');
      host.append(block);
      cancel = () => runner.cancelRunner(block);
      runner.openRunner(block, runtime, callback => callback(plan.program), javaExecutor, plan.program, {stdin: () => stdin});
    } catch {
      if (active === revision && host.isConnected) host.textContent = t('code.runnerUnavailable');
    }
  }
  return {host, render, schedule() { stop(); timer = setTimeout(render, 700); }, stop, show(result) {
    stop(); host.replaceChildren();
    for (const [key, label] of [['stdout', 'code.stdout'], ['stderr', 'code.stderr']]) {
      if (!result[key]) continue;
      const pre = node('pre', 'sourceCodeOutput');
      pre.textContent = result[key];
      host.append(node('div', 'sourceCodeOutputLabel', label), pre);
    }
  }};
}

export function outputQuestionInput(spec, {id, value, disabled, formId}) {
  const editor = codeEditor(value, {language: spec.language, maxLength: spec.answer_limit, rows: 8, disabled, assistant: false});
  const {element, input} = editor;
  input.name = 'answer'; if (id) input.id = id;
  if (formId) input.setAttribute('form', formId);
  const current = liveOutput(spec.language, () => editor.value, spec.stdin || '');
  const actions = node('div', 'sourceCodeActions');
  const run = button(actions, 'code.run', current.render);
  run.disabled = disabled;
  element.append(actions, current.host);
  input.addEventListener('input', () => { if (!input.disabled) current.schedule(); });
  input.questionControl = {reset() { editor.value = ''; current.show({}); }, empty: () => !input.value.trim(),
    complete: () => Boolean(input.value.trim()), focus: () => editor.focus(),
    setDisabled(value) { editor.setDisabled(value); run.disabled = value; if (value) current.stop(); }};
  return {element, input};
}

export function mountOutputPractice({block, pre, outputPre, actions, runtime, source, expected, stdin = '', services}) {
  const panel = node('section', 'pairedCodePractice');
  panel.dataset.contentActions = '';
  const goal = node('section', 'latexPreview latexTarget');
  const result = node('pre', 'sourceCodeOutput'); result.textContent = expected;
  goal.append(node('div', 'sourceCodeOutputLabel', 'output.target'), result);
  const editor = codeEditor('', {language: runtime, maxLength: 16000, rows: 8, assistant: false});
  const current = liveOutput(runtime, () => editor.value, stdin);
  const currentPanel = node('section', 'latexPreview');
  currentPanel.append(node('div', 'sourceCodeOutputLabel', 'output.current'), current.host);
  const controls = node('div', 'sourceCodeActions');
  const feedback = node('div', 'sourceCodeStatus'); feedback.setAttribute('role', 'status');
  const answer = node('pre', 'sourceCodeOutput'); answer.hidden = true; answer.textContent = source;
  panel.hidden = true;
  panel.append(goal, editor.element, controls, currentPanel, feedback, answer);
  block.append(panel);
  let active = false, busy = false, pending, paired, hiddenControls;
  function update() { run.disabled = busy; unknown.disabled = busy; close.disabled = busy; practice.hidden = active; }
  function start() {
    if (!services?.account()) return services?.login();
    active = true;
    paired = outputPre.closest('.sourceCodeResult') || outputPre.closest('.sourceCodeBlock') || outputPre;
    if (paired === block) paired = outputPre;
    paired.hidden = pre.hidden = true;
    panel.hidden = false;
    editor.value = '';
    answer.hidden = true;
    feedback.textContent = '';
    current.show({});
    pending = undefined;
    hiddenControls = [...block.querySelectorAll('.sourceCodeRun,.sourceCodeEditingActions')].map(control => [control, control.hidden]);
    hiddenControls.forEach(([control]) => { control.hidden = true; });
    update(); editor.focus();
  }
  function finish() {
    current.stop(); active = false;
    panel.hidden = true;
    paired.hidden = pre.hidden = false;
    hiddenControls?.forEach(([control, wasHidden]) => { control.hidden = wasHidden; });
    update();
  }
  async function submit(unsure = false) {
    if (busy || !active || (!unsure && !editor.value.trim())) return;
    if (!services?.account()) return services?.login();
    const owner = services.identity(), value = unsure ? false : editor.value;
    if (!pending || pending.value !== value) pending = {value, id: crypto.randomUUID()};
    busy = true; editor.setDisabled(true); current.stop(); update();
    feedback.textContent = t('code.running');
    try {
      const verdict = await services.request('clipper/code-practice', {method: 'POST', timeout: 125_000, body: {
        attempt: pending.id, language: runtime, target: source, expected, stdin, answer: value,
        source: {title: t('output.target'), route: services.sourceRoute()},
      }});
      if (!block.isConnected || owner !== services.identity()) return;
      current.show(verdict);
      feedback.textContent = t(verdict.correct ? 'latex.correct' : 'output.incorrect');
      answer.hidden = false;
      pending = undefined;
    } catch (error) {
      if (block.isConnected && owner === services.identity()) feedback.textContent = error.message || t('code.runnerUnavailable');
    } finally { busy = false; editor.setDisabled(false); update(); }
  }
  const practice = button(actions, 'latex.practice', start);
  const run = button(controls, 'code.run', () => void submit());
  const unknown = button(controls, 'latex.unknown', () => void submit(true));
  const close = button(controls, 'code.close', finish);
  editor.input.addEventListener('input', () => { if (active) current.schedule(); });
  return () => active ? {source: editor.value, node: editor.input} : null;
}
