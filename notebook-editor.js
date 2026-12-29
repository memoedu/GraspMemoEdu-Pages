import {attachEditorCloze} from './code-assistant.js?v=45a78857c840f639';
import {codeEditor, installCodePaste} from './code-workspace.js?v=45a78857c840f639';

let runtime;
const themeName = theme => theme === 'dark' ? 'notebook-dark' : 'notebook-light';

export function notebookEditor(source, {language, theme, maxLength, name}) {
  const element = document.createElement('div');
  element.className = 'notebookEditor';
  const surface = document.createElement('div');
  const input = document.createElement('textarea');
  input.value = source;
  input.spellcheck = false;
  input.autocapitalize = 'off';
  input.maxLength = maxLength;
  input.rows = Math.min(18, Math.max(2, source.split('\n').length));
  input.setAttribute('aria-label', '代码编辑器');
  element.append(input, surface);
  installCodePaste(input, input);
  let editor, model, fallback, marks, decorations, destroyed = false, changing = false;
  let observer, resize, timer, composing = false;
  const size = () => {
    if (!editor) return;
    const height = Math.min(370, Math.max(38, editor.getTopForLineNumber(model.getLineCount()) + 25));
    if (surface.style.height !== height + 'px') surface.style.height = height + 'px';
  };
  const selection = () => {
    if (!editor) return fallback?.selection() ?? {from:input.selectionStart, to:input.selectionEnd};
    const range = editor.getSelection();
    return {from:model.getOffsetAt(range.getStartPosition()), to:model.getOffsetAt(range.getEndPosition())};
  };
  const selectRange = (from, to = from) => {
    if (!editor) {
      if (fallback) fallback.selectRange(from, to);
      else { input.setSelectionRange(from, to); input.focus(); }
      return;
    }
    const start = model.getPositionAt(from);
    const end = model.getPositionAt(to);
    editor.setSelection({startLineNumber:start.lineNumber,startColumn:start.column,
      endLineNumber:end.lineNumber,endColumn:end.column});
    editor.focus();
  };
  function setMarks(ranges) {
    marks = ranges;
    input.readOnly = Boolean(marks);
    fallback?.setMarks(marks);
    if (!editor) return;
    editor.updateOptions({readOnly: Boolean(marks), contextmenu: !marks});
    decorations.set((marks || []).map(({from, to, classes, index}) => {
      const start = model.getPositionAt(from), end = model.getPositionAt(to);
      return {range: {startLineNumber: start.lineNumber, startColumn: start.column,
        endLineNumber: end.lineNumber, endColumn: end.column},
        options: {inlineClassName: `${classes} codeClozeMark-${index}`}};
    }));
  }
  function markIndex(event) {
    const target = event.target.closest('[data-mark-index], [class*="codeClozeMark-"]');
    return Number(target?.dataset.markIndex ?? /(?:^|\s)codeClozeMark-(\d+)/.exec(target?.className || '')?.[1] ?? -1);
  }
  function enhance(monaco) {
    if (destroyed || editor || composing) return;
    const focused = document.activeElement === input;
    const {from, to} = selection();
    surface.style.height = '48px';
    model = monaco.editor.createModel(input.value, language === 'python' ? 'python' : 'plaintext');
    editor = monaco.editor.create(surface, {
      model, theme:themeName(theme), ariaLabel:'代码编辑器',
      lineNumbers:'off', glyphMargin:false, folding:false, lineDecorationsWidth:4, lineNumbersMinChars:0,
      minimap:{enabled:false}, fontFamily:'Cascadia Code, Consolas, monospace', fontSize:13, lineHeight:20,
      scrollBeyondLastLine:false, renderLineHighlight:'none', overviewRulerLanes:0,
      padding:{top:2,bottom:5}, tabSize:4, quickSuggestions:false,
      scrollbar:{alwaysConsumeMouseWheel:false, verticalScrollbarSize:8, horizontalScrollbarSize:8},
      automaticLayout:false,
    });
    decorations = editor.createDecorationsCollection();
    if (marks) setMarks(marks);
    installCodePaste(surface);
    editor.onDidContentSizeChange(size);
    editor.onDidChangeModelContent(() => {
      if (changing) return;
      const value = model.getValue();
      if (value.length > maxLength && value.length > input.value.length) {
        changing = true;
        model.setValue(input.value);
        changing = false;
        return;
      }
      input.value = value;
      input.dispatchEvent(new Event('input', {bubbles:true}));
    });
    resize = new ResizeObserver(() => {
      if (!element.clientWidth) return;
      editor.layout();
      size();
    });
    resize.observe(surface);
    input.hidden = true;
    observer?.disconnect();
    if (focused) selectRange(from, to);
    size();
  }
  function load() {
    if (destroyed || editor || fallback) return;
    if (!runtime) {
      globalThis.MonacoEnvironment ??= {
        getWorker: () => new Worker(new URL('./vendor/notebook-editor/worker.js?v=45a78857c840f639', import.meta.url), {type:'module'}),
      };
      const stylesheet = document.createElement('link');
      stylesheet.rel = 'stylesheet';
      stylesheet.href = new URL('./vendor/notebook-editor/editor.css?v=45a78857c840f639', import.meta.url);
      document.head.append(stylesheet);
      const loaded = new Promise((resolve, reject) => {
        stylesheet.addEventListener('load', resolve, {once:true});
        stylesheet.addEventListener('error', reject, {once:true});
      });
      runtime = Promise.all([import('./vendor/notebook-editor/editor.js?v=45a78857c840f639'), loaded]).then(([module]) => {
        module.editor.defineTheme('notebook-dark', {base:'vs-dark', inherit:true, rules:[],
          colors:{'editor.background':'#282a2c', 'editor.foreground':'#e3e3e3'}});
        module.editor.defineTheme('notebook-light', {base:'vs', inherit:true, rules:[],
          colors:{'editor.background':'#ffffff', 'editor.foreground':'#1f1f1f'}});
        return module;
      });
    }
    void runtime.then(monaco => {
      if (destroyed || fallback) return;
      enhance(monaco);
    }).catch(() => {
      if (destroyed || fallback || editor) return;
      const focused = document.activeElement === input;
      const {from,to} = selection();
      fallback = codeEditor(input.value, {language, rows:input.rows, maxLength, assistant:false});
      fallback.input.addEventListener('input', () => {
        input.value = fallback.value;
        input.dispatchEvent(new Event('input', {bubbles:true}));
      });
      input.hidden = true;
      surface.replaceChildren(fallback.element);
      if (marks) fallback.setMarks(marks);
      if (focused) fallback.selectRange(from, to);
    });
  }
  input.addEventListener('focus', load, {once:true});
  input.addEventListener('compositionstart', () => { composing = true; });
  input.addEventListener('compositionend', () => { composing = false; load(); });
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        load();
      }
    });
    timer = setTimeout(() => { if (!destroyed) observer.observe(element); }, 0);
  }
  const api = {
    element, input, selection, selectRange, setMarks, markIndex,
    focus() { (editor ?? fallback ?? input).focus(); },
    setTheme(next) {
      theme = next;
      if (editor) void runtime.then(monaco => monaco.editor.setTheme(themeName(theme)));
    },
    get value() { return input.value; },
    set value(value) {
      changing = true;
      input.value = value;
      element.dispatchEvent(new Event('code-editor-state'));
      if (model && model.getValue() !== value) model.setValue(value);
      if (fallback) fallback.value = value;
      changing = false;
    },
    destroy() {
      element.dispatchEvent(new Event('code-editor-dispose'));
      destroyed = true;
      clearTimeout(timer);
      observer?.disconnect();
      resize?.disconnect();
      editor?.dispose();
      model?.dispose();
    },
  };
  attachEditorCloze(api, {language: () => language || 'text', name});
  return api;
}
