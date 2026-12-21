import {t} from './i18n.js?v=4742cc4c16d9dda4';

const prefix = '\x1eGME_TRACE ';
const entry = 'lesson-trace.py';
const sourceFile = 'main.py';
const wrapper = String.raw`import json
import runpy
import sys

frames = []
source = '/project/main.py'
allowed = (str, int, float, bool, list, tuple, dict, set, type(None))

def trace(frame, event, _):
    if frame.f_code.co_filename != source:
        return None
    if event in ('line', 'return') and len(frames) < 100:
        values = []
        for name, value in frame.f_locals.items():
            if name.startswith('__') or type(value) not in allowed:
                continue
            try:
                values.append([name[:40], repr(value)[:96]])
            except Exception:
                continue
            if len(values) == 5:
                break
        frames.append([frame.f_lineno, frame.f_code.co_name[:40], event, values])
    return trace

try:
    sys.argv = [source]
    sys.path.insert(0, '/project')
    sys.settrace(trace)
    runpy.run_path(source, run_name='__main__')
finally:
    sys.settrace(None)
    for frame in frames:
        print('\x1eGME_TRACE ' + json.dumps(frame, ensure_ascii=False), file=sys.stderr)
`;

function traceProject(source) {
  return {entry, files: {[entry]: wrapper, [sourceFile]: source}};
}

function traceOutput(stderr) {
  const steps = [], diagnostics = [];
  for (const line of stderr.split(/(?<=\n)/)) {
    if (line.startsWith(prefix)) {
      try {
        const [number, name, event, values] = JSON.parse(line.slice(prefix.length));
        if (!Number.isSafeInteger(number) || number < 1 || typeof name !== 'string' ||
            !['line', 'return'].includes(event) || !Array.isArray(values) || !values.every(pair =>
              Array.isArray(pair) && pair.length === 2 && pair.every(part => typeof part === 'string'))) continue;
        steps.push({number, name, event, values});
      } catch { /* A canceled trace can end with an incomplete record. */ }
    } else diagnostics.push(line);
  }
  return {steps, diagnostics: diagnostics.join('')};
}

function renderLessonTrace(target, source, steps) {
  if (!steps.length) return;
  const lines = source.split('\n');
  const position = document.createElement('span');
  position.setAttribute('aria-live', 'polite');
  const actions = document.createElement('div');
  actions.className = 'sourceCodeActions';
  const before = document.createElement('button'), after = document.createElement('button');
  for (const [button, key] of [[before, 'code.traceBack'], [after, 'code.traceNext']]) {
    button.type = 'button';
    button.className = 'sourceCodeAction';
    button.textContent = t(key);
  }
  const step = document.createElement('pre');
  const values = document.createElement('pre');
  for (const field of [step, values]) field.className = 'sourceCodeOutput';
  actions.append(before, after, position);
  target.replaceChildren(actions, step, values);
  target.hidden = false;
  let index = 0;
  function render() {
    const frame = steps[index];
    const label = frame.event === 'return' ? 'code.traceReturn' : 'code.traceLine';
    position.textContent = t(label, {step: index + 1, total: steps.length, line: frame.number, name: frame.name});
    step.textContent = lines[frame.number - 1] || '';
    values.textContent = frame.values.map(([name, value]) => `${name} = ${value}`).join('\n') || t('code.traceNoVariables');
    before.disabled = index === 0;
    after.disabled = index === steps.length - 1;
  }
  before.addEventListener('click', () => { index--; render(); });
  after.addEventListener('click', () => { index++; render(); });
  render();
}

export function mountLessonTraces(root, signal) {
  for (const code of root.querySelectorAll('pre[data-source-program] > code.language-python')) {
    const block = code.closest('.sourceCodeBlock');
    const actions = block?.querySelector('.sourceCodeHeader .sourceCodeActions');
    if (!actions || actions.querySelector('.sourceCodeTrace')) continue;
    const source = code.textContent;
    const host = document.createElement('div');
    host.className = 'lessonCodeTrace';
    block.append(host);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sourceCodeAction sourceCodeTrace';
    button.textContent = t('code.debugProject');
    button.addEventListener('click', async () => {
      try {
        const runner = await import('./code-runner.js?v=4742cc4c16d9dda4');
        if (!host.isConnected || signal?.aborted) return;
        host.hidden = false;
        const activate = () => traceProject(source);
        // Use the existing WASI controls and worker limits. Only this panel
        // interprets records written by the source trace, leaving stderr intact in other runners.
        runner.openRunner(host, 'python', execute => execute(activate()), null, activate(), {
          diagnostics(stderr) {
            const result = traceOutput(stderr);
            const display = document.createElement('div');
            const steps = document.createElement('div');
            steps.dataset.output = 'trace';
            renderLessonTrace(steps, source, result.steps);
            if (result.diagnostics) {
              const error = document.createElement('pre');
              error.className = 'sourceCodeOutput';
              error.textContent = result.diagnostics;
              display.append(error);
            }
            display.append(steps);
            return display;
          },
        });
      } catch {
        button.textContent = t('code.runnerUnavailable');
      }
    });
    actions.addEventListener('click', event => {
      if (event.target.closest('.sourceCodeRun')) host.hidden = true;
    });
    actions.append(button);
  }
}
