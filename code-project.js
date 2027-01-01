import {t} from './i18n.js?v=ba0e9ecb43dbce3f';
import {codeEditor, javaPublicType} from './code-workspace.js?v=ba0e9ecb43dbce3f';
import {bindSplitDivider} from './tool-sidebar.js?v=ba0e9ecb43dbce3f';

const pathPattern = /^[A-Za-z0-9_][A-Za-z0-9_.-]*(?:\/[A-Za-z0-9_][A-Za-z0-9_.-]*){0,7}$/;
export const maxProjectFiles = 24;
export const maxProjectBytes = 48_000;

export const sourceBytes = files => Object.values(files).reduce(
  (total, source) => total + new TextEncoder().encode(source).length, 0);

export function codeNode(tag, className = '', text) {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

export function codeButton(label, onclick, className = 'sourceCodeAction') {
  const button = codeNode('button', className, t(label));
  button.type = 'button';
  button.addEventListener('click', onclick);
  return button;
}

const runtimeExtensions = {
  java: 'java', py: 'python', js: 'javascript', mjs: 'javascript', ts: 'typescript',
  c: 'c', h: 'c', cpp: 'cpp', cc: 'cpp', cxx: 'cpp', hpp: 'cpp',
  sh: 'bash', bash: 'bash', tex: 'latex', latex: 'latex', tikz: 'tikz', html: 'html', css: 'css', txt: 'text',
};
const extensions = {
  ...runtimeExtensions, pyw: 'python', pyi: 'python', cjs: 'javascript', jsx: 'jsx',
  mts: 'typescript', cts: 'typescript', tsx: 'tsx', hh: 'cpp', hxx: 'cpp',
  go: 'go', rs: 'rust', php: 'php', sql: 'sql', htm: 'html',
  json: 'json', jsonc: 'jsonc', webmanifest: 'json', geojson: 'json', ipynb: 'json',
  xml: 'xml', xhtml: 'xml', xsd: 'xml', xsl: 'xml', svg: 'svg', yaml: 'yaml', yml: 'yaml',
  md: 'markdown', markdown: 'markdown', toml: 'toml', csv: 'csv', ini: 'ini', properties: 'properties',
};
function bySuffix(path, table) {
  const suffix = path.split('.').at(-1).toLowerCase();
  return Object.hasOwn(table, suffix) ? table[suffix] : 'text';
}
export const fileLanguage = path => bySuffix(path, extensions);
export const fileRuntime = path => bySuffix(path, runtimeExtensions);

function projectLanguage(project, path) {
  const detected = fileLanguage(path);
  const hint = Object.hasOwn(project.languages ?? {}, path) ? project.languages[path] : undefined;
  if (detected === 'java' && /^java(?:17|21|25)$/.test(hint)) return hint;
  return detected === 'text' ? hint || detected : detected;
}
// Independently imported programs can declare the same class or main function.
// Keep ordinary project files available for multi-file examples.
export function programFiles(project, entry = project.entry) {
  const snippets = project.snippets;
  if (!snippets?.[entry] || !['java', 'c', 'cpp'].includes(fileRuntime(entry))) return project.files;
  return Object.fromEntries(Object.entries(project.files).filter(([path]) => path === entry || !snippets[path]));
}

export {javaPublicType};
export function newCodeProject(path, source = '') {
  return {files: {[path]: source}, folders: [], tabs: [path], active: path, entry: path};
}

// Directory projection adapted from Sandpack's MIT-licensed FileExplorer utils.ts.
// The pinned source and notice are recorded in THIRD_PARTY.md.
function directoryEntries(paths, prefix) {
  const relative = paths.filter(path => path.startsWith(prefix)).map(path => path.slice(prefix.length));
  const folders = new Set(relative.filter(path => path.includes('/')).map(path => path.split('/')[0]));
  return {folders: [...folders].sort(), files: relative.filter(path => path && !path.includes('/')).sort()};
}

export function codeTabStrip(className) {
  const strip = codeNode('div', className);
  strip.setAttribute('role', 'tablist');
  // A vertical wheel over an overflowing tab strip should move that strip.
  strip.addEventListener('wheel', event => {
    if (event.ctrlKey || event.shiftKey || event.deltaX || !event.deltaY) return;
    if (strip.scrollWidth <= strip.clientWidth) return;
    event.preventDefault();
    strip.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? strip.clientWidth : 1);
  }, {passive: false});
  return strip;
}

export function codeTabs(tabs, active, select) {
  const buttons = tabs.map(([id, label], index) => {
    const button = codeButton('code.editor', () => select(id));
    button.textContent = label;
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-selected', String(id === active));
    button.tabIndex = id === active ? 0 : -1;
    button.addEventListener('keydown', event => {
      const target = {ArrowLeft: (index + tabs.length - 1) % tabs.length,
        ArrowRight: (index + 1) % tabs.length, Home: 0, End: tabs.length - 1}[event.key];
      if (target === undefined) return;
      event.preventDefault();
      select(tabs[target][0], true);
    });
    return button;
  });
  return buttons;
}

let projectSequence = 0;
let splitSequence = 0;

// Static SVG geometry from the exercise toolbar. See THIRD_PARTY.md.
const actionIcons = {
  Folder: '<path d="M20.25 9.75v-3a1.5 1.5 0 00-1.5-1.5H8.25v-1.5a1.5 1.5 0 00-1.5-1.5h-4.5a1.5 1.5 0 00-1.5 1.5v16.3a1.7 1.7 0 003.336.438l2.351-9.657A1.5 1.5 0 017.879 9.75H21.75a1.5 1.5 0 011.45 1.886l-2.2 9a1.5 1.5 0 01-1.45 1.114H2.447"/>',
  Upload: '<path d="M12.001 15.75v-12m4.5 4.5l-4.5-4.5-4.5 4.5m15.75 7.5v1.5a3 3 0 01-3 3h-16.5a3 3 0 01-3-3v-1.5"/>',
  FolderAdd: '<path d="M8.25 18.75H2.447M20.25 8.25v-3a1.5 1.5 0 00-1.5-1.5H8.25v-1.5a1.5 1.5 0 00-1.5-1.5h-4.5a1.5 1.5 0 00-1.5 1.5v14.8a1.7 1.7 0 003.336.438l2.351-8.154A1.5 1.5 0 017.879 8.25H21.75a1.5 1.5 0 011.45 1.886"/><circle cx="17.25" cy="17.25" r="6"/><path d="M17.25 14.25v6m-3-3h6"/>',
  FileAdd: '<circle cx="17.25" cy="17.25" r="6"/><path d="M17.25 14.25v6m-3-3h6M3.75 6.75h10.5m-10.5 4.5h6m-6 4.5H7.5m0 4.5H2.25a1.5 1.5 0 01-1.5-1.5V2.25a1.5 1.5 0 011.5-1.5h10.629a1.5 1.5 0 011.06.439l2.872 2.872a1.5 1.5 0 01.439 1.06V7.5"/>',
  Reset: '<path d="M5.25 14.248v4.5H.75m18-9v-4.5h4.5m-4.218-.003A9.752 9.752 0 018.246 21m-3.279-2.249A9.753 9.753 0 0115.754 3"/>',
};

function iconAction(button, name) {
  button.setAttribute('aria-label', button.textContent);
  button.classList.add('codeIconAction');
  button.innerHTML = `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"
    stroke-linejoin="round" pointer-events="none">${actionIcons[name]}</svg>`;
}

function codeDivider(container, primary, {label, axis, property, initial, min, max}) {
  const divider = codeNode('div', 'toolSidebarDivider codePaneDivider');
  primary.id ||= 'code-pane-' + ++splitSequence;
  divider.tabIndex = 0;
  divider.setAttribute('role', 'separator');
  divider.setAttribute('aria-label', t(label));
  divider.setAttribute('aria-controls', primary.id);
  divider.setAttribute('aria-orientation', axis === 'x' ? 'vertical' : 'horizontal');
  divider.setAttribute('aria-valuemin', String(min));
  divider.setAttribute('aria-valuemax', String(max));
  let position = initial;
  function resize(value) {
    position = Math.round(Math.max(min, Math.min(max, value)) * 100) / 100;
    container.style.setProperty(property, position + '%');
    divider.setAttribute('aria-valuenow', String(position));
  }
  resize(initial);
  bindSplitDivider(divider, {position: () => position, bounds: () => [min, max], resize,
    span: () => axis === 'x' ? container.clientWidth : container.clientHeight});
  return divider;
}

export function codeProgramLayout(editor, runtime, run, reset, {runShortcut = true} = {}) {
  const layout = codeNode('div', 'codeProgramLayout');
  runtime.classList.add('codeProgramRuntime');
  const divider = codeDivider(layout, editor, {label: 'code.resizeRuntime', axis: 'y',
    property: '--code-editor-height', initial: 68, min: 42, max: 80});
  layout.append(editor, divider, runtime);
  if (runShortcut) run.setAttribute('aria-keyshortcuts', 'Control+Enter Meta+Enter');
  iconAction(reset, 'Reset');
  reset.setAttribute('aria-keyshortcuts', 'Alt+G');
  layout.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || !event.altKey || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.code !== 'KeyG' || event.getModifierState('AltGraph')) return;
    event.preventDefault();
    if (!event.repeat) reset.click();
  });
  return layout;
}

export function mountCodeProject({document: project, onChange = () => {}, editable = true,
  multiple = true, fixedEntry = false, language, fileLimit = maxProjectBytes, maxFiles = maxProjectFiles, totalLimit = maxProjectBytes, getTotalLimit = () => totalLimit}) {
  const element = codeNode('section', 'codeProject');
  const tabs = codeTabStrip('codeFileTabs');
  tabs.setAttribute('aria-label', t('code.fileTabs'));
  const controls = codeNode('div', 'codeProjectControls');
  const tree = codeNode('nav', 'codeFileTree');
  tree.setAttribute('aria-label', t('code.files'));
  const canvas = codeNode('div', 'codeProjectCanvas');
  const editorArea = codeNode('div', 'codeProjectEditors');
  const feedback = codeNode('p', 'inputHint codeProjectFeedback');
  feedback.setAttribute('role', 'status');
  const id = 'code-project-' + ++projectSequence;
  editorArea.id = id;
  editorArea.setAttribute('role', 'tabpanel');
  editorArea.setAttribute('aria-label', t('code.editor'));
  const fileBar = codeNode('div', 'codeFileBar');
  fileBar.hidden = !multiple;
  if (multiple) {
    const toggle = codeButton('code.toggleFiles', () => {
      const collapsed = element.toggleAttribute('data-files-collapsed');
      toggle.setAttribute('aria-expanded', String(!collapsed));
    }, 'sourceCodeAction codeFilesToggle');
    iconAction(toggle, 'Folder');
    toggle.setAttribute('aria-expanded', 'true');
    fileBar.append(toggle, tabs);
    const divider = codeDivider(canvas, tree, {label: 'code.resizeFiles', axis: 'x',
      property: '--code-tree-width', initial: 27, min: 20, max: 55});
    toggle.setAttribute('aria-controls', tree.id);
    canvas.append(tree, divider);
  }
  canvas.append(editorArea);
  element.append(fileBar, controls, canvas, feedback);
  const editors = new Map();
  let runAction;
  const folded = new Set();
  let disabled = !editable;
  let inputForm;
  const announce = key => { feedback.textContent = key ? t(key) : ''; };

  function changed() {
    onChange(project);
  }

  function show(path, focusTab = false, focusEditor = false) {
    if (!Object.hasOwn(project.files, path)) return;
    if (!project.tabs.includes(path)) project.tabs.push(path);
    project.active = path;
    render();
    changed();
    if (focusTab) tabs.querySelector('[aria-selected=true]')?.focus();
    if (focusEditor) editors.get(path).focus();
  }

  function renderTree() {
    if (!multiple) return;
    const paths = [...Object.keys(project.files), ...project.folders.map(path => path + '/')];
    function list(prefix) {
      const branch = codeNode('ul');
      const entries = directoryEntries(paths, prefix);
      for (const name of entries.folders) {
        const row = codeNode('li');
        const folder = prefix + name + '/';
        const details = codeNode('details');
        details.open = !folded.has(folder);
        details.addEventListener('toggle', () => { if (details.open) folded.delete(folder); else folded.add(folder); });
        details.append(codeNode('summary', '', name), list(folder));
        row.append(details); branch.append(row);
      }
      for (const name of entries.files) {
        const row = codeNode('li');
        const path = prefix + name;
        const button = codeButton('code.editor', () => show(path, false, true));
        button.textContent = name;
        if (path === project.active) button.setAttribute('aria-current', 'true');
        if (path === project.entry) button.dataset.entry = '';
        button.title = path;
        row.append(button); branch.append(row);
      }
      return branch;
    }
    tree.replaceChildren(list(''));
  }

  const addFile = codeButton('code.newFile', () => editPath('file'));
  const picker = codeNode('input');
  picker.type = 'file';
  picker.hidden = true;
  if (fixedEntry) picker.accept = '.java';
  const upload = codeButton('code.upload', () => picker.click());
  upload.dataset.hint = t('code.uploadHint');
  picker.addEventListener('change', async () => {
    const file = picker.files[0];
    picker.value = '';
    if (!file || disabled) return;
    if (file.size > fileLimit) return announce('code.sourceLimit');
    let source;
    try { source = new TextDecoder('utf-8', {fatal: true}).decode(await file.arrayBuffer()); }
    catch { return announce('code.uploadError'); }
    if (!element.isConnected || disabled) return;
    if (source.includes('\0')) return announce('code.uploadError');
    editPath('upload', file.name, source);
  });
  const addFolder = codeButton('code.newFolder', () => editPath('folder'));
  const rename = codeButton('code.renameFile', () => editPath('rename'));
  const remove = codeButton('code.deleteFile', () => {
    if (!window.confirm(t('code.confirmDelete', {path: project.active}))) return;
    const path = project.active;
    closeFile();
    delete project.files[path];
    for (const metadata of [project.languages, project.snippets]) {
      if (metadata) delete metadata[path];
    }
    editors.get(path)?.remove();
    editors.delete(path);
    render();
    changed();
  });
  const entry = codeButton('code.setEntry', () => {
    project.entry = project.active;
    render();
    changed();
    entry.focus();
  });
  const closeTab = codeButton('code.closeFileTab', () => { closeFile(); render(); changed(); });

  function closeFile() {
    const index = project.tabs.indexOf(project.active);
    project.tabs.splice(index, 1);
    project.active = project.tabs[Math.min(index, project.tabs.length - 1)];
  }

  function validPath(path, operation) {
    if (path === '__proto__' || !pathPattern.test(path) || path.length > 120 || path.split('/').some(part => part.endsWith('.'))) return false;
    if (fixedEntry && operation !== 'folder' && !path.endsWith('.java')) return false;
    const lower = path.toLowerCase();
    const files = Object.keys(project.files).filter(name => operation !== 'rename' || name !== project.active)
      .map(name => name.toLowerCase());
    const folders = project.folders.map(name => name.toLowerCase());
    if (operation === 'folder') return !files.includes(lower) && !folders.includes(lower) &&
      !files.some(file => lower.startsWith(file + '/'));
    return ![...files, ...folders].some(name => name === lower || name.startsWith(lower + '/')) &&
      !files.some(file => lower.startsWith(file + '/'));
  }

  function editPath(operation, filename = '', source = '') {
    inputForm?.remove();
    const form = inputForm = codeNode('form', 'codePathForm');
    const label = codeNode('label', '', t(operation === 'folder' ? 'code.folderPath' : 'code.filePath'));
    const input = codeNode('input', 'inlineBlank');
    input.required = true;
    input.maxLength = 120;
    input.autocapitalize = 'off';
    input.spellcheck = false;
    input.placeholder = fixedEntry ? 'util/Helper.java' : 'src/main.py';
    input.value = operation === 'rename' ? project.active : filename;
    label.append(input);
    const confirm = codeButton('code.confirm', () => {});
    confirm.type = 'submit';
    if (operation === 'upload') form.append(codeNode('small', '', t('code.uploadHint')));
    form.append(label, confirm, codeButton('code.close', () => { form.remove(); addFile.focus(); }));
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (disabled) return;
      const path = input.value.trim();
      if (operation === 'file' || operation === 'upload') {
        if (Object.keys(project.files).length >= maxFiles ||
            sourceBytes(project.files) + sourceBytes({source}) > getTotalLimit()) return announce('code.sourceLimit');
      }
      if (!validPath(path, operation)) { announce('code.invalidPath'); return; }
      if (operation === 'folder') {
        project.folders.push(path);
        render(); changed(); addFolder.focus();
      } else if (operation === 'rename') {
        const previous = project.active;
        if (previous !== path) {
          project.files[path] = project.files[previous];
          delete project.files[previous];
          for (const metadata of [project.languages, project.snippets]) {
            if (!Object.hasOwn(metadata ?? {}, previous)) continue;
            if (metadata === project.snippets || fileLanguage(previous) === fileLanguage(path))
              metadata[path] = metadata[previous];
            delete metadata[previous];
          }
          project.tabs[project.tabs.indexOf(previous)] = path;
          if (project.entry === previous) project.entry = path;
          editors.get(previous)?.remove();
          editors.delete(previous);
        }
        show(path, false, true);
      } else {
        project.files[path] = source;
        for (const folder of folded) if (path.startsWith(folder)) folded.delete(folder);
        show(path, false, true);
      }
      announce('');
      form.remove();
    });
    controls.after(form);
    input.focus();
    input.select();
  }

  function render() {
    tabs.hidden = !multiple;
    tabs.replaceChildren(...codeTabs(project.tabs.map(path => [path, path.split('/').at(-1)]), project.active, show));
    [...tabs.children].forEach((button, index) => {
      button.title = project.tabs[index];
      button.setAttribute('aria-controls', id);
    });
    renderTree();
    const protectedEntry = fixedEntry && project.active === project.entry;
    upload.disabled = addFile.disabled = disabled || Object.keys(project.files).length >= maxFiles;
    addFolder.disabled = disabled || project.folders.length >= maxProjectFiles;
    rename.disabled = disabled || protectedEntry;
    remove.disabled = disabled || project.active === project.entry || project.tabs.length === 1;
    entry.hidden = fixedEntry;
    entry.disabled = disabled || project.entry === project.active;
    closeTab.disabled = project.tabs.length === 1;

    for (const [path, editor] of editors) {
      const reveal = editor.element.hidden && path === project.active;
      editor.element.hidden = path !== project.active;
      if (reveal) editor.refreshAnalysis();
    }
    if (!editors.has(project.active)) {
      const path = project.active;
      const editorLanguage = (path === project.entry ? language : undefined) ??
        projectLanguage(project, path);
      const editor = codeEditor(project.files[path], {language: editorLanguage,
        maxLength: fileLimit, disabled, assistant: {name:path, run:() => runAction?.(), cloze:editable,
          allowed:value => sourceBytes({...project.files, [path]:value}) <= getTotalLimit()},
        project: () => ({path, files: programFiles(project, path),
          release: Number(editorLanguage.match(/^java(17|21|25)$/)?.[1]), renameEntry: fixedEntry ? project.entry : null})});
      editor.input.addEventListener('input', () => {
        if (disabled || !Object.hasOwn(project.files, path)) return;
        const source = editor.value, previous = project.files[path];
        project.files[path] = source;
        if (source.includes('\0') || sourceBytes(project.files) > getTotalLimit()) {
          project.files[path] = previous;
          announce('code.sourceLimit');
          // CM dispatches its input event inside a transaction.
          queueMicrotask(() => { editor.value = project.files[path] ?? previous; });
          return;
        }
        announce('');
        changed();
      });
      editorArea.append(editor.element);
      editors.set(path, editor);
    }
  }
  if (multiple) {
    iconAction(upload, 'Upload');
    iconAction(addFolder, 'FolderAdd');
    iconAction(addFile, 'FileAdd');
    controls.append(upload, picker, addFolder, addFile, rename, remove, entry, closeTab);
  }
  else controls.hidden = true;
  render();
  return {
    element,
    project: () => structuredClone(project),
    editorFor: path => editors.get(path),
    bindRun(action) { runAction = action; },
    setDisabled(value) {
      if (disabled === value) return;
      disabled = value;
      if (disabled) inputForm?.remove();
      for (const editor of editors.values()) editor.setDisabled(disabled);
      render();
    },
    openFile(path, makeEntry) {
      if (makeEntry) project.entry = path;
      show(path, false, true);
    },
    importFile(filename, source, makeEntry, originalLanguage, blockKey) {
      if (disabled || source.includes('\0') || Object.keys(project.files).length >= maxFiles ||
          sourceBytes(project.files) + sourceBytes({source}) > getTotalLimit()) return false;
      let path = filename;
      for (let number = 2; !validPath(path, 'file'); number++) {
        if (number > 100) return false;
        path = 'snippet-' + number + '/' + filename;
      }
      project.files[path] = source;
      (project.languages ??= {})[path] = originalLanguage;
      (project.snippets ??= {})[path] = blockKey;
      if (makeEntry) project.entry = path;
      show(path, false, true);
      return true;
    },
    goTo(path, line, column) {
      show(path);
      editors.get(path)?.goTo(line, column);
    },
  };
}

export function codeDiagnostics(text, files, goTo, entry) {
  if (!text) return null;
  const results = new Map();
  const paths = Object.keys(files);
  // The Java exercise runner names the source file before invoking javac.
  const entryAliases = entry?.endsWith('.java')
    ? ['Main.java', 'Solution.java', (javaPublicType(files[entry]) || 'Candidate') + '.java'] : [];
  const matches = text.matchAll(/(?:File "([^"]+)", line (\d+)|(?:^|\s)([\w./-]+):(\d+)(?::(\d+))?|\(([^():]+):(\d+)\))/gm);
  for (const [, python, pyLine, compiler, compileLine, column, java, javaLine] of matches) {
    const raw = python || compiler || java;
    const normalized = raw.replace(/^\.?\//, '');
    const matchesPath = name => [name, 'project/' + name, 'src/' + name, 'work/' + name].includes(normalized);
    let path = paths.find(matchesPath);
    if (!path) path = paths.find(name => name.endsWith('.ts') && matchesPath(name + '.js'));
    if (!path) {
      const candidates = paths.filter(name => name.split('/').at(-1) === raw.split('/').at(-1));
      if (candidates.length === 1) path = candidates[0];
    }
    if (!path && entryAliases.some(matchesPath)) path = entry;
    const line = Number(pyLine || compileLine || javaLine);
    if (path && line) results.set(path + ':' + line, {path, line, column: Number(column) || 1});
  }
  if (!results.size) return null;
  const list = codeNode('div', 'codeDiagnosticLinks');
  list.setAttribute('aria-label', t('code.diagnostics'));
  for (const [label, location] of [...results].slice(0, 40)) {
    const button = codeButton('code.diagnostics', () => goTo(location.path, location.line, location.column));
    button.textContent = label;
    list.append(button);
  }
  return list;
}
