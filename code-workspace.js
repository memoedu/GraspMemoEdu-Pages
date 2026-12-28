import {t} from './i18n.js?v=844104f02a404130';
import {attachEditorAssistant, attachEditorCloze, attachSavedCode} from './code-assistant.js?v=844104f02a404130';

import {codeMarkup} from './code-syntax.js?v=844104f02a404130';

let editorRuntime, analyzeJava;

export function prepareCodeEditor() {
  return editorRuntime ??= import('./vendor/code-blocks/editor.js?v=844104f02a404130');
}
const checkedShell = new Set(['git', 'bash', 'sh', 'shell', 'shellscript']);

async function shellEditorAnalysis(source, signal) {
  const {checkShellSyntax} = await import('./code-runner.js?v=844104f02a404130');
  const reported = /^\/syntax\.sh: line (\d+): (.+)$/m.exec(await checkShellSyntax(source, signal));
  if (!reported) return [];
  const lines = source.split('\n');
  const line = Math.min(Number(reported[1]), lines.length) - 1;
  const from = lines.slice(0, line).reduce((total, text) => total + text.length + 1, 0);
  return [{from, to: from + lines[line].length, message: reported[2]}];
}
export function configureCodeAnalysis(analyzer) { analyzeJava = analyzer; }

export function javaPublicType(source) {
  return /\bpublic\s+(?:(?:abstract|final|sealed|non-sealed)\s+)*(?:class|interface|enum|record)\s+([A-Za-z_][A-Za-z0-9_]*)/.exec(source)?.[1];
}

function codeFromClipboard(source) {
  const lines = source.split(/\r\n|\n|\r/);
  const first = lines.findIndex(line => line.trim());
  if (first < 0) return source;
  const inline = source.trim();
  if (inline.startsWith('`') && inline.endsWith('`') && !/[\r\n]/.test(inline)) {
    // Only unwrap one complete span. A matching run inside closes it early.
    const delimiter = /^`+/.exec(inline)[0];
    const body = inline.slice(delimiter.length);
    for (const run of body.matchAll(/`+/g)) {
      if (run[0] !== delimiter) continue;
      return run.index + delimiter.length === body.length ? body.slice(0, run.index) : source;
    }
    return source;
  }
  const opening = /^[ \t]*(`{3,}|~{3,})(.*)$/.exec(lines[first]);
  if (!opening) return source;
  const [, fence, info] = opening;
  if (fence[0] === '`' && info.includes('`')) return source;
  const closing = new RegExp(`^[ \\t]*${fence[0]}{${fence.length},}[ \\t]*$`);
  const end = lines.findIndex((line, index) => index > first && closing.test(line));
  if (end < 0 || lines.slice(end + 1).some(line => line.trim())) return source;
  return lines.slice(first + 1, end).join('\n');
}

export function installCodePaste(host, input) {
  const forwarded = new WeakSet();
  host.addEventListener('paste', event => {
    if (event.defaultPrevented || forwarded.has(event)) return;
    const source = event.clipboardData?.getData('text/plain');
    if (!source) return;
    const code = codeFromClipboard(source);
    if (code === source) return;
    event.preventDefault();
    event.stopPropagation();
    if (!code) return;

    if (event.target === input) {
      if (input.disabled || input.readOnly) return;
      const {selectionStart: from, selectionEnd: to, maxLength, value} = input;
      if (maxLength >= 0 && value.length - (to - from) + code.length > Math.max(maxLength, value.length)) return;
      if (!document.execCommand('insertText', false, code)) {
        input.setRangeText(code, from, to, 'end');
        input.dispatchEvent(new Event('input', {bubbles: true}));
      }
      return;
    }

    // Let CodeMirror and Monaco handle selection, paste limits and undo as usual.
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', code);
    const paste = new ClipboardEvent('paste', {clipboardData, bubbles: true, cancelable: true, composed: true});
    forwarded.add(paste);
    event.target.dispatchEvent(paste);
  }, {capture: true});
}

async function javaEditorAnalysis(source, language, project, analysisLayout, completion, signal) {
  const name = editorLanguage(language);
  if (name !== 'java' || !analyzeJava || !source.trim()) return null;
  const snapshot = project?.() || {};
  const layout = analysisLayout?.(source) || {source, added: 0, offset: 0};
  let path = snapshot.path || 'Main.java';
  const files = Object.fromEntries(Object.entries(snapshot.files || {}).filter(([name]) => name.endsWith('.java')));
  files[path] = layout.source;
  if (!snapshot.path || snapshot.renameEntry) {
    const entry = snapshot.renameEntry || path;
    const declared = javaPublicType(files[entry] || '');
    if (declared && !Object.hasOwn(files, declared + '.java')) {
      files[declared + '.java'] = files[entry];
      delete files[entry];
      if (path === entry) path = declared + '.java';
    }
  }
  const release = snapshot.release || Number(language?.match(/(?:17|25)$/)?.[0]) || 21;
  const mapIn = value => value + (value >= layout.offset ? layout.added : 0);
  const body = {mode: 'analysis', release, path, files,
    ...(completion ? {completion: completion.map(mapIn)} : {})};
  let result;
  try {
    result = await analyzeJava(body, signal);
  } catch (error) {
    if (signal.aborted || error?.code !== 'java_busy') throw error;
    // A document check can already be in the worker when completion is requested.
    await new Promise(resolve => setTimeout(resolve, 300));
    signal.throwIfAborted();
    result = await analyzeJava(body, signal);
  }
  if (!layout.added) return result;
  const mapOut = value => value >= layout.offset + layout.added ? value - layout.added : value;
  function originalRanges(items) {
    return items.filter(({from}) => from < layout.offset || from >= layout.offset + layout.added)
      .map(item => ({...item, from: mapOut(item.from), to: mapOut(item.to)}))
      .filter(({from}) => from <= source.length);
  }
  return {...result, diagnostics: originalRanges(result.diagnostics), highlights: originalRanges(result.highlights)};
}
let observer;
const mountedEditors = new Set();

function editorLanguage(language) {
  const name = language?.trim().toLowerCase().replace(/^language-/, '') || '';
  if (/^java(?:17|21|25)$/.test(name)) return 'java';
  const aliases = {md: 'markdown', yml: 'yaml', rs: 'rust', golang: 'go', htm: 'html', hpp: 'cpp',
    h: 'c', mts: 'typescript', cts: 'typescript', webmanifest: 'json', geojson: 'json'};
  return Object.hasOwn(aliases, name) ? aliases[name] : name;
}

async function highlight(source, language) {
  try {
    const markup = await codeMarkup(source, language === 'git' ? 'bash' : language);
    if (!markup) return [];
    const template = document.createElement('template');
    template.innerHTML = markup;
    if (template.content.textContent !== source) return [];
    const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT);
    let from = 0;
    const spans = [];
    while (walker.nextNode()) {
      const to = from + walker.currentNode.length;
      const classes = walker.currentNode.parentElement?.className;
      if (classes && to > from) spans.push({from, to, classes});
      from = to;
    }
    return spans;
  } catch {
    return [];
  }
}

export function codeEditor(source, {language, rows = 16, maxLength, disabled = false, inline = false,
  context, project, analysisLayout, assistant = {}, cloze = !inline && assistant !== false, activateOnTyping = true, selection} = {}) {
  const element = document.createElement(inline ? 'span' : 'div');
  element.className = 'programmingEditor';
  if (inline) element.classList.add('inlineCodeEditor');
  element.dataset.autocomplete = 'off';
  element.style.setProperty('--code-editor-rows', rows);
  const input = document.createElement('textarea');
  input.className = 'answerInput hyperskillCodeEditor';
  input.rows = rows;
  input.spellcheck = false;
  input.autocomplete = 'off';
  input.autocapitalize = 'off';
  input.setAttribute('aria-label', t('code.editor'));
  input.value = source;
  if (selection) input.setSelectionRange(...selection);
  input.disabled = disabled;
  if (maxLength) input.maxLength = maxLength;
  element.append(input);
  installCodePaste(element, input);
  function sizeInline() {
    const columns = Math.max(6, ...input.value.split('\n').map(line => line.replaceAll('\t', '    ').length + 1));
    element.style.setProperty('--code-blank-width', `${columns}ch`);
  }
  if (inline) {
    sizeInline();
    input.addEventListener('input', sizeInline);
  }
  let surface, navigateBoundary, marks, composing = false;
  const destroy = () => {
    element.dispatchEvent(new Event('code-editor-dispose'));
    surface?.destroy();
    surface = undefined;
    mountedEditors.delete(disposeIfDetached);
    if (!mountedEditors.size) observer?.disconnect();
  };
  const disposeIfDetached = () => { if (!element.isConnected) destroy(); };
  input.addEventListener('compositionstart', () => { composing = true; });
  input.addEventListener('compositionend', () => { composing = false; });

  function enhance({mountEditor}) {
    if (!element.isConnected) return;
    if (composing) {
      input.addEventListener('compositionend', () => setTimeout(() => enhance({mountEditor}), 0), {once: true});
      return;
    }
    const focused = document.activeElement === input;
    surface = mountEditor(element, {
      source: input.value, language: editorLanguage(language), label: input.getAttribute('aria-label'),
      phrases: {Completions: t('code.completions'), 'Control character': t('code.controlCharacter'), 'Syntax error': t('code.syntaxError')},
      disabled: input.disabled, maxLength, inline, context, activateOnTyping, highlight,
      analyzeShell: (source, signal) => checkedShell.has(editorLanguage(language)) && source.trim()
        ? shellEditorAnalysis(source, signal) : null,
      onBoundaryArrow: key => navigateBoundary?.(key) ?? false,
      analyze: analyzeJava ? (source, completion, signal) =>
        javaEditorAnalysis(source, language, project, analysisLayout, completion, signal) : undefined,
      onChange(value) {
        if (value === input.value) return;
        // Do not publish editor transactions from the selection-only surface.
        // This also protects the draft from commands that bypass DOM input.
        if (marks) {
          queueMicrotask(() => surface?.setValue(input.value));
          return;
        }
        input.value = value;
        input.dispatchEvent(new Event('input', {bubbles: true}));
      },
    });
    if (marks) surface.setMarks(marks);
    if (focused || selection) {
      surface.select(input.selectionStart, input.selectionEnd, input.selectionDirection);
    }
    if (focused) surface.focus();
    input.hidden = true;
    mountedEditors.add(disposeIfDetached);
    observer ??= new MutationObserver(() => { for (const dispose of mountedEditors) dispose(); });
    observer.observe(document.body, {childList: true, subtree: true});
  }
  queueMicrotask(() => {
    if (!element.isConnected) return;
    void prepareCodeEditor().then(enhance).catch(() => {}); // Keep the native input usable if enhancement fails.
  });

  const stateChanged = () => element.dispatchEvent(new Event('code-editor-state'));
  const api = {
    element, input,
    setBoundaryNavigation(callback) { navigateBoundary = callback; },
    get value() { return input.value; },
    set value(value) {
      input.value = value;
      stateChanged();
      if (inline) sizeInline();
      surface?.setValue(input.value);
    },
    setLanguage(value) {
      language = value;
      stateChanged();
      surface?.setLanguage(editorLanguage(language));
    },
    refreshAnalysis() { surface?.refreshAnalysis(); },
    setMarks(ranges) {
      marks = ranges;
      input.readOnly = Boolean(ranges);
      surface?.setMarks(ranges);
    },
    setDisabled(value) {
      input.disabled = value;
      stateChanged();
      surface?.setDisabled(value);
    },
    goTo(line, column = 1) {
      if (surface) { surface.goTo(line, column); return; }
      const lines = input.value.split('\n');
      const rows = lines.slice(0, Math.min(line - 1, lines.length - 1));
      const offset = rows.reduce((sum, row) => sum + row.length + 1, 0);
      input.setSelectionRange(offset + column - 1, offset + column - 1);
      input.focus();
    },
    focus() { (surface ?? input).focus(); },
    select() { (surface ?? input).select(); },
    selection() { return surface?.selection?.() ?? {from: input.selectionStart, to: input.selectionEnd}; },
    selectRange(from, to = from) {
      if (surface) surface.select(from, to);
      else input.setSelectionRange(from, to);
      (surface ?? input).focus();
    },
    remove() { destroy(); element.remove(); },
  };
  const target = {language:() => language || 'text', cloze, ...assistant};
  if (assistant) attachEditorAssistant(api, target);
  else if (cloze) attachEditorCloze(api, target);
  return api;
}

export function codeDate(item) {
  return new Date(item.saved_at).toLocaleString();
}

export async function mountCodeLibrary({root, request, node, control, link, isCurrent}) {
  const status = node('p', 'inputHint');
  status.setAttribute('role', 'status');
  const list = node('div', 'personalCodeLibrary');
  const topics = new Map();
  const filter = node('input', 'codeFilter');
  filter.type = 'search';
  filter.placeholder = t('code.searchSaved');
  filter.setAttribute('aria-label', filter.placeholder);
  const empty = node('p', 'inputHint', t('code.noMatches'));
  empty.setAttribute('role', 'status');
  empty.hidden = filter.hidden = true;
  function filterSaved() {
    filter.hidden = !topics.size;
    const query = filter.value.trim().toLocaleLowerCase();
    let matches = 0;
    for (const {group, languages} of topics.values()) {
      let count = 0;
      for (const section of languages.values()) {
        let visible = 0;
        for (const entry of section.querySelectorAll('details')) {
          entry.hidden = !entry.dataset.search.includes(query);
          if (!entry.hidden) ++visible;
        }
        section.hidden = !visible;
        count += visible;
      }
      group.hidden = !count;
      matches += count;
    }
    empty.hidden = !topics.size || Boolean(matches);
  }
  filter.addEventListener('input', filterSaved);
  const more = control(t('code.moreVersions'), 'textButton', () => void load());
  let before;
  async function load() {
    more.disabled = true;
    status.textContent = t('code.loadingVersions');
    try {
      const data = await request('personal-code' + (before ? '?before=' + before : ''), {fresh: true});
      if (!isCurrent()) return;
      for (const item of data.items) {
        const key = item.topic_id || 'bank:' + item.bank_id;
        if (!topics.has(key)) {
          const group = node('section', 'courseChoice personalCodeGroup');
          group.append(node('h2', '', item.title));
          list.append(group);
          topics.set(key, {group, languages: new Map()});
        }
        const {group, languages} = topics.get(key);
        if (!languages.has(item.language)) {
          const section = node('section', 'personalCodeLanguage');
          section.append(node('h3', '', item.language));
          group.append(section);
          languages.set(item.language, section);
        }
        const details = node('details', 'personalCodeEntry');
        details.dataset.search = [item.title, item.question_title, item.language, ...Object.keys(item.files || {})]
          .join(' ').toLocaleLowerCase();
        details.append(node('summary', '', [item.question_title, codeDate(item)].filter(Boolean).join(' · ')));
        for (const [path, source] of [['',item.source], ...Object.entries(item.files || {})]) {
          const pre = node('pre', 'codeOutput');
          const code = node('code', '', source);
          pre.append(code);
          details.append(pre);
          attachSavedCode(pre, item.language, path, item.id);
          details.addEventListener('toggle', async function enhance() {
            if (!details.open) return;
            details.removeEventListener('toggle', enhance);
            try {
              const markup = await codeMarkup(source, editorLanguage(item.language));
              if (!markup || !isCurrent()) return;
              const template = document.createElement('template');
              template.innerHTML = markup;
              if (template.content.textContent === source) code.replaceChildren(template.content);
            } catch { /* The exact original is already visible. */ }
          });
        }
        const subject = '#/subjects/' + encodeURIComponent(item.subject_id);
        const href = item.kind === 'topic' ? subject + '/topic/' + encodeURIComponent(item.topic_id)
          + (item.course_scope ? '?course_scope=' + encodeURIComponent(item.course_scope) : '')
          : subject + '/banks/' + [item.bank_id, item.group_id].map(encodeURIComponent).join('/')
            + '?question=' + encodeURIComponent(item.question_id);
        details.append(link(t(item.kind === 'topic' ? 'code.openTopic' : 'code.openPractice'), href, 'textButton'));
        languages.get(item.language).append(details);
      }
      filterSaved();
      before = data.before;
      more.hidden = !before;
      status.textContent = topics.size ? '' : t('code.noSavedCode');
    } catch {
      if (!isCurrent()) return;
      status.textContent = t('code.versionsUnavailable');
      more.hidden = false;
    } finally { more.disabled = false; }
  }
  root.append(filter, status, empty, list, more);
  await load();
}
