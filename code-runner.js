import {t} from './i18n.js?v=74f42df0b4a3e04b';

const workerURL = new URL('./vendor/code-blocks/runner.js?v=74f42df0b4a3e04b', import.meta.url);
// Cold starts include the worker script and up to two 30 s integrity-checked downloads.
// Keep the separate compilation and program execution deadlines below.
const runtimeLoadTimeout = 75_000;
const maxOutput = 48_000;
const panels = new WeakMap();
let stopCurrent;
let browserProbe;

export async function prepareRunner(runtime) {
  if (['java', 'html', 'css'].includes(runtime)) return;
  try {
    await (browserProbe ??= new Promise((resolve, reject) => {
      const worker = new Worker(workerURL, {type: 'module'});
      const timer = setTimeout(() => finish(reject, new Error('Runner worker did not respond')), runtimeLoadTimeout);
      function finish(complete, value) {
        clearTimeout(timer);
        worker.terminate();
        complete(value);
      }
      worker.addEventListener('message', ({data}) => {
        if (data?.type === 'ready') finish(resolve);
      });
      worker.addEventListener('error', () => finish(reject, new Error('Runner worker could not load')), {once: true});
      worker.postMessage({type: 'probe'});
    }));
  } catch (error) {
    browserProbe = undefined;
    throw error;
  }
}

export function checkShellSyntax(source, signal) {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const worker = new Worker(workerURL, {type: 'module'});
    const timeout = setTimeout(abort, runtimeLoadTimeout);
    let stderr = '';
    function finish(callback, value) {
      clearTimeout(timeout);
      signal.removeEventListener('abort', abort);
      worker.terminate();
      callback(value);
    }
    function abort() { finish(reject, signal.reason || new Error('Shell syntax check unavailable')); }
    signal.addEventListener('abort', abort, {once: true});
    worker.addEventListener('error', abort, {once: true});
    worker.addEventListener('message', ({data}) => {
      if (data.type === 'output') stderr += data.text;
      else if (data.type === 'done') finish(resolve, stderr);
      else abort();
    });
    worker.postMessage({type: 'shell-syntax', source});
  });
}

function element(tag, className, label) {
  const node = document.createElement(tag);
  node.className = className;
  if (label) node.textContent = t(label);
  return node;
}

function action(parent, label, onClick) {
  const button = element('button', 'sourceCodeAction', label);
  button.type = 'button';
  button.addEventListener('click', onClick);
  parent.append(button);
  return button;
}

function outputSection(parent, key, label) {
  const section = element('section', 'sourceCodeOutputGroup');
  section.dataset.output = key;
  section.setAttribute('aria-label', t(label));
  const output = element('pre', 'sourceCodeOutput');
  output.tabIndex = 0;
  section.append(element('div', 'sourceCodeOutputLabel', label), output);
  section.hidden = true;
  parent.append(section);
  return {
    get value() { return output.textContent; },
    set(value) {
      output.textContent = value;
      section.hidden = !value;
    },
    append(value) {
      if (!value) return;
      output.append(document.createTextNode(value));
      section.hidden = false;
    },
  };
}

function preview(language, source) {
  const frame = element('iframe', 'sourceCodePreview');
  frame.title = t('code.preview');
  frame.setAttribute('sandbox', '');
  frame.referrerPolicy = 'no-referrer';
  const policy = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'">`;
  if (language === 'css') {
    const css = source.replace(/<\/style/gi, '<\\/style');
    frame.srcdoc = `<!doctype html>${policy}<style>${css}</style><main><h1>Heading</h1><p>Paragraph</p><a href="#">Link</a> <button>Button</button></main>`;
  } else {
    const template = document.createElement('template');
    template.innerHTML = source;
    for (const node of template.content.querySelectorAll('meta,base,script,object,embed,frame,iframe,link')) node.remove();
    for (const link of template.content.querySelectorAll('a[href]:not([href^="#"]),area[href]')) link.removeAttribute('href');
    frame.srcdoc = '<!doctype html>' + policy + template.innerHTML;
  }
  return frame;
}

export function openRunner(block, runtime, withSource, javaExecutor, initialSource, {stdin: getInput, diagnostics, onResult} = {}) {
  const existing = panels.get(block);
  if (existing) {
    existing.execute(initialSource);
    return;
  }
  const visual = runtime === 'html' || runtime === 'css';
  const remoteJava = runtime === 'java';
  const panel = element('section', 'sourceCodeResult');
  panel.dataset.contentActions = '';
  panel.setAttribute('aria-label', t('code.result'));
  const controls = element('div', 'sourceCodeActions');
  const input = element('textarea', 'sourceCodeStdin');
  input.dataset.autocomplete = 'off';
  input.placeholder = t('code.stdin');
  input.setAttribute('aria-label', t('code.stdin'));
  input.rows = 2;
  input.maxLength = 8192;
  if (!visual && !getInput) panel.append(input);
  const outputs = element('div', 'sourceCodeOutputs');
  const stdout = outputSection(outputs, 'stdout', 'code.stdout');
  const stderr = outputSection(outputs, 'stderr', 'code.stderr');
  const request = outputSection(outputs, 'http-request', 'code.httpRequest');
  const response = outputSection(outputs, 'http-body', 'code.httpBody');
  const status = element('div', 'sourceCodeStatus');
  status.setAttribute('role', 'status');
  let stop, errorText = '';
  const links = element('div', 'codeRunDiagnostics');
  const inputValue = () => getInput ? getInput() : input.value;

  function run() {
    if (!stop) withSource(execute);
  }

  function execute(source) {
    if (stop) return;
    const project = typeof source === 'string' ? null : source;
    const text = project ? project.files[project.entry] : source;
    if (text.length > 48_000) {
      status.textContent = t('code.sourceLimit');
      return;
    }
    if (visual) {
      panel.querySelector('iframe')?.remove();
      panel.append(preview(runtime, text));
      status.textContent = t('code.previewReady');
      return;
    }
    const runInput = inputValue();
    stopCurrent?.('code.cancelled');
    status.textContent = t('code.starting');
    for (const section of [stdout, stderr, request, response]) section.set('');
    links.replaceChildren();
    errorText = '';
    runButton.disabled = true;
    stopButton.disabled = false;
    let worker;
    let remote;
    let timeout;
    let outputLength = 0;
    const finish = (key, params) => {
      worker?.terminate();
      remote?.abort();
      clearTimeout(timeout);
      if (stopCurrent === finish) stopCurrent = undefined;
      stop = undefined;
      runButton.disabled = false;
      stopButton.disabled = true;
      status.textContent = t(key, params);
      const locations = diagnostics?.(errorText, project);
      if (locations) links.replaceChildren(locations);
      if (key === 'code.complete' && !request.value && !response.value) {
        onResult?.({stdout: stdout.value, stderr: stderr.value, stdin: runInput, program: text, panel});
      }
    };
    stop = finish;
    stopCurrent = finish;
    if (remoteJava) {
      if (!javaExecutor) return finish('code.javaUnavailable');
      remote = new AbortController();
      status.textContent = t('code.running');
      void javaExecutor({...(project ? {files: project.files, entry: project.entry} : {source}),
        stdin: runInput, structured_output: true}, remote.signal).then(result => {
        if (stop !== finish) return;
        if (!block.isConnected) return finish('code.cancelled');
        const http = result.http_response;
        if (http) {
          request.set(`${http.method} ${http.path} → HTTP ${http.status_code}`);
          response.set(http.body || t('code.httpEmpty'));
        }
        stdout.set(result.stdout);
        stderr.set(result.stderr);
        errorText = result.stderr || '';
        if (result.timed_out) return finish('code.timeout');
        if (result.output_truncated) return finish('code.outputTruncated');
        finish(result.exit_code === 0 ? 'code.complete' : 'code.exit', {code: result.exit_code});
      }).catch(error => {
        if (stop === finish) {
          if (error.code === 'java_account_required') finish('code.javaLogin');
          else if (error.code === 'java_busy' || error.code === 'rate_limited') finish('code.javaBusy');
          else if (error.code === 'java_invalid') finish('code.runnerError');
          else finish('code.javaUnavailable');
        }
      });
      return;
    }
    try {
      worker = new Worker(workerURL, {type: 'module'});
      timeout = setTimeout(() => finish('code.timeout'), runtimeLoadTimeout);
      worker.addEventListener('error', event => {
        if (event.message) stderr.set(errorText = event.message);
        finish('code.runnerUnavailable');
      });
      worker.addEventListener('message', ({data}) => {
        if (!block.isConnected) return finish('code.cancelled');
        if (data?.type === 'compiling') {
          status.textContent = t('code.compiling');
          clearTimeout(timeout);
          timeout = setTimeout(() => finish('code.timeout'), 60_000);
        } else if (data?.type === 'running') {
          status.textContent = t('code.running');
          clearTimeout(timeout);
          timeout = setTimeout(() => finish('code.timeout'), 15_000);
        } else if (data?.type === 'output' && typeof data.text === 'string') {
          const text = data.text.slice(0, maxOutput - outputLength);
          if (data.channel === 'stderr') errorText += text;
          (data.channel === 'stderr' ? stderr : stdout).append(text);
          outputLength += text.length;
          if (outputLength >= maxOutput) finish('code.outputLimit');
        } else if (data?.type === 'done' && Number.isInteger(data.exitCode)) {
          finish(data.exitCode === 0 ? 'code.complete' : 'code.exit', {code: data.exitCode});
        } else if (data?.type === 'error') {
          finish('code.runnerError');
        } else if (data?.type === 'assets-unavailable') {
          finish('code.assetsUnavailable');
        }
      });
      worker.postMessage({runtime, source: text, stdin: runInput, project});
    } catch { finish('code.runnerUnavailable'); }
  }

  const runButton = action(controls, 'code.runAgain', run);
  const stopButton = action(controls, 'code.stop', () => stop?.('code.cancelled'));
  stopButton.hidden = visual || remoteJava;
  stopButton.disabled = true;
  action(controls, 'code.close', () => {
    stop?.('code.cancelled');
    panels.delete(block);
    panel.remove();
    block.querySelector('.sourceCodeRun')?.focus();
  });
  panel.append(controls, status);
  if (!visual) panel.append(outputs, links);
  block.append(panel);
  panels.set(block, {execute, cancel: () => stop?.('code.cancelled')});
  execute(initialSource);
}

export function cancelRunner(block) { panels.get(block)?.cancel(); }
