import {getLanguage, t} from './i18n.js?v=f31890d968442a8e';
import {errorHelp} from './code-assistant.js?v=f31890d968442a8e';
import {createToolSidebar} from './tool-sidebar.js?v=f31890d968442a8e';
import {codeButton, codeDiagnostics, codeNode, codeProgramLayout, codeTabStrip, codeTabs, fileRuntime, programFiles, maxProjectBytes,
  mountCodeProject, newCodeProject, sourceBytes} from './code-project.js?v=f31890d968442a8e';

const endpoint = 'personal-code/workspace';
const storagePrefix = 'topic-code-workbench:';
const defaultFile = 'Main.java';
const snippetWorkspace = '~snippets';
const languageAliases = {js: 'javascript', mjs: 'javascript', ts: 'typescript', py: 'python',
  'c++': 'cpp', cc: 'cpp', cxx: 'cpp', sh: 'bash', shell: 'bash', shellscript: 'bash'};
const runLanguages = new Set(['java', 'python', 'javascript', 'typescript', 'c', 'cpp', 'html', 'css', 'bash', 'latex', 'tikz']);
const extensions = {java: 'java', python: 'py', javascript: 'js', typescript: 'ts',
  c: 'c', cpp: 'cpp', html: 'html', css: 'css', bash: 'sh', latex: 'tex', tikz: 'tikz'};
const workspaceBytes = document => Object.values(document.projects).reduce(
  (total, project) => total + sourceBytes(project.files), 0);

let workbench;
export function attachCodeExercise(binding) {
  workbench?.attach(binding);
}
export function attachCodeExerciseGroup(binding) {
  workbench?.attachGroup(binding);
}
export function copyIntoCodeWorkbench(topic, source, language) {
  return workbench?.copy(topic, source, language);
}

export function installCodeWorkbench({button, context, owner, request, javaExecutor}) {
  const panel = codeNode('section', 'codeWorkbench');
  const heading = codeNode('h2', '', t('code.workbench'));
  const header = codeNode('header', 'codeWorkbenchHeader');
  const tabs = codeTabStrip('codeProgramTabs');
  const body = codeNode('div', 'codeWorkbenchBody');
  const exerciseBody = codeNode('div');
  const workspaceBody = codeNode('div');
  body.append(exerciseBody, workspaceBody);
  const floating = codeNode('div', 'codeWorkbenchFloat');
  floating.hidden = true;
  const status = codeNode('p', 'inputHint codeWorkbenchStatus');
  status.setAttribute('role', 'status');
  document.body.append(floating);
  const sidebar = createToolSidebar({panel, local: (zh, en) => getLanguage() === 'en' ? en : zh,
    preference: {width: 45}, compact: true, onDismiss: () => close(false)});
  const closeButton = codeButton('code.close', () => close());
  const mode = codeButton('code.float', () => setMode(!isFloating));
  const expand = codeButton('code.expandEditor', () => setEditorExpanded(!editorExpanded));
  expand.classList.add('codeEditorExpand');
  body.id = panel.id + '-body';
  expand.setAttribute('aria-controls', body.id);
  const add = codeButton('code.newProgram', () => addProgram());
  const optionsToggle = codeButton('code.hideOptions', () => {
    panel.toggleAttribute('data-options-collapsed');
    labels();
  });
  optionsToggle.classList.add('codeOptionsToggle');
  optionsToggle.setAttribute('aria-controls', body.id);
  const retry = codeButton('code.retry', () => {
    if (!session) return;
    if (session.conflict) void load(session, true);
    else if (session.ready) void save(session);
    else void load(session);
  });
  const download = codeButton('code.downloadDraft', () => {
    if (!session?.document) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(session.document, null, 2)], {type: 'application/json'}));
    const link = codeNode('a');
    link.href = url; link.download = 'topic-code.json'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  const notice = codeNode('div', 'codeWorkbenchNotice');
  notice.hidden = true;
  notice.append(status, retry, download);
  header.append(heading, optionsToggle, expand, mode, sidebar.swap, closeButton);
  panel.setAttribute('role', 'region');
  panel.setAttribute('aria-label', t('code.workbench'));
  panel.append(header, tabs, notice, body);
  let opened = false, isFloating = false, editorExpanded = false;
  let session, exercise, exerciseGroup, active, runnerPromise, cancelActiveRun, snippetRoute;
  let compactFileToggle, filesCollapsed = false;
  const memory = new Map();

  function label(element, key) {
    const text = t(key);
    if (element.textContent !== text) element.textContent = text;
  }

  function labels() {
    label(heading, 'code.workbench'); label(closeButton, 'code.close');
    label(expand, editorExpanded ? 'code.restoreEditor' : 'code.expandEditor');
    if (editorExpanded) expand.setAttribute('aria-keyshortcuts', 'Escape');
    else expand.removeAttribute('aria-keyshortcuts');
    label(mode, isFloating ? 'code.dock' : 'code.float');
    const collapsed = panel.hasAttribute('data-options-collapsed');
    label(optionsToggle, collapsed ? 'code.showOptions' : 'code.hideOptions');
    optionsToggle.setAttribute('aria-expanded', String(!collapsed));
    positionFileToggle(collapsed);
    label(add, 'code.newProgram'); label(retry, session?.conflict ? 'code.loadLatest' : 'code.retry');
    label(download, 'code.downloadDraft');
    const text = t('code.workbench');
    if (button.title !== text) {
      button.title = text; button.setAttribute('aria-label', text); panel.setAttribute('aria-label', text);
      tabs.setAttribute('aria-label', t('code.programTabs')); sidebar.refreshLabels();
    }
    const expanded = String(opened);
    // aria-expanded belongs to the toolbar extension menu.
    if (button.getAttribute('aria-pressed') !== expanded) button.setAttribute('aria-pressed', expanded);
  }

  // The same directory button stays available in the compact header. Return it
  // to its own file bar when expanding options or switching programs/exercises.
  function positionFileToggle(compact) {
    const bar = body.querySelector(':scope > :not([hidden]) .codeFileBar:not([hidden])');
    if (compactFileToggle && (!compact || compactFileToggle.bar !== bar)) {
      compactFileToggle.bar.prepend(compactFileToggle.button);
      compactFileToggle = undefined;
    }
    if (!bar) return;
    const toggle = compactFileToggle?.button ?? bar.querySelector('.codeFilesToggle');
    if (!toggle) return;
    // Preserve the layout preference when a project is rebuilt or a different
    // exercise opens, including after resetting its source.
    bar.closest('.codeProject').toggleAttribute('data-files-collapsed', filesCollapsed);
    toggle.setAttribute('aria-expanded', String(!filesCollapsed));
    if (compact && !compactFileToggle) {
      compactFileToggle = {bar, button: toggle};
      header.insertBefore(toggle, optionsToggle);
    }
  }

  function setEditorExpanded(value) {
    editorExpanded = value;
    panel.toggleAttribute('data-editor-expanded', value);
    labels();
    if (value) {
      const editor = body.querySelector(':scope > :not([hidden]) .programmingEditor:not([hidden])');
      editor?.querySelector('.cm-content, textarea:not([hidden])')?.focus({preventScroll: true});
    }
  }
  panel.addEventListener('click', event => {
    const toggle = event.target.closest('.codeFilesToggle');
    if (toggle) filesCollapsed = toggle.getAttribute('aria-expanded') === 'false';
  });
  panel.addEventListener('keydown', event => {
    if (!editorExpanded || event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return;
    event.preventDefault();
    event.stopPropagation();
    setEditorExpanded(false);
    expand.focus({preventScroll: true});
  });

  function setMode(value) {
    isFloating = value;
    if (value) {
      sidebar.show(false);
      floating.append(panel);
      floating.hidden = !opened;
    } else {
      floating.hidden = true;
      sidebar.divider.after(panel);
      sidebar.show(opened);
    }
    sidebar.swap.hidden = value;
    labels();
  }

  function show() {
    if (!session && !exercise && !exerciseGroup) return;
    opened = true;
    if (isFloating) floating.hidden = false;
    else sidebar.show(true);
    labels();
    render();
    if (session && !session.ready) void load(session);
  }

  function close(returnFocus = true) {
    if (!opened) return;
    cancelActiveRun?.();
    opened = false;
    if (editorExpanded) setEditorExpanded(false);
    if (isFloating) floating.hidden = true;
    else sidebar.show(false);
    labels();
    if (returnFocus) button.focus({preventScroll: true});
    if (session?.dirty) void save(session);
  }

  function announce(current, key) {
    if (current !== session) return;
    status.textContent = key ? t(key) : '';
    retry.hidden = !['code.workspaceLoadFailed', 'code.workspaceSaveFailed', 'code.workspaceConflict'].includes(key);
    download.hidden = !current?.dirty;
    notice.hidden = !key && download.hidden;
    notice.toggleAttribute('data-recovery', !retry.hidden || key === 'code.workspaceLocalFailed');
    labels();
  }

  const storageKey = current => storagePrefix + current.key;
  function checkpoint(current) {
    const data = {revision: current.revision, document: current.document, dirty: current.dirty};
    memory.set(current.key, structuredClone(data));
    try { localStorage.setItem(storageKey(current), JSON.stringify(data)); return true; }
    catch { return false; }
  }

  function cached(current) {
    try { return memory.get(current.key) ?? JSON.parse(localStorage.getItem(storageKey(current))); }
    catch { return memory.get(current.key); }
  }

  const stillOwned = current => owner()?.key === current.owner.key;
  function schedule(current) {
    current.dirty = true;
    const local = checkpoint(current);
    if (current.conflict) return announce(current, 'code.workspaceConflict');
    announce(current, local ? (current.owner.account ? 'code.workspacePending' : 'code.workspaceLocal') : 'code.workspaceLocalFailed');
    clearTimeout(current.timer);
    if (current.owner.account) current.timer = setTimeout(() => void save(current), 400);
  }

  function load(current, useServer = false) {
    current.loading ??= fetchWorkspace(current, useServer).finally(() => { current.loading = null; });
    return current.loading;
  }

  async function fetchWorkspace(current, useServer) {
    const local = cached(current);
    try {
      if (current.owner.account) {
        const remote = await request(endpoint + '?' + new URLSearchParams({topic_id: current.id}), {fresh: true});
        if (!stillOwned(current)) return;
        current.revision = remote.revision;
        if (local?.dirty && !useServer && remote.revision !== local.revision &&
            JSON.stringify(remote.document) !== JSON.stringify(local.document)) {
          current.conflict = true;
          current.revision = local.revision;
          current.document = local.document;
          current.dirty = true;
        } else {
          current.conflict = false;
          current.dirty = Boolean(!useServer && local?.dirty && remote.revision === local.revision);
          current.document = current.dirty ? local.document : remote.document;
        }
      } else current.document = local?.document;
      current.document ??= firstWorkspace();
      current.ready = true;
      checkpoint(current);
      if (current === session) render();
      if (current.conflict) announce(current, 'code.workspaceConflict');
      else if (current.dirty && current.owner.account) void save(current);
      else announce(current, current.owner.account ? '' : 'code.workspaceLocal');
    } catch {
      if (!stillOwned(current)) return;
      if (local?.document) {
        current.document = local.document;
        current.revision = local.revision;
        current.dirty = Boolean(local.dirty);
        current.ready = true;
        if (current === session) render();
      }
      announce(current, 'code.workspaceLoadFailed');
    }
  }

  async function save(current) {
    if (!current.ready || !current.dirty || !current.owner.account || !stillOwned(current) ||
        current.saving || current.conflict) return;
    current.saving = true;
    let succeeded = false;
    try {
      const document = JSON.stringify(current.document);
      const result = await request(endpoint, {method: 'POST', body: {topic_id: current.id,
        expected_revision: current.revision, document: JSON.parse(document)}});
      if (!stillOwned(current)) return;
      current.revision = result.revision;
      current.dirty = JSON.stringify(current.document) !== document;
      checkpoint(current);
      announce(current, current.dirty ? 'code.workspacePending' : 'code.workspaceSaved');
      succeeded = true;
    } catch (error) {
      if (!stillOwned(current)) return;
      current.conflict = error.status === 409;
      announce(current, current.conflict ? 'code.workspaceConflict' : 'code.workspaceSaveFailed');
    } finally {
      current.saving = false;
      if (succeeded && current.dirty) void save(current);
    }
  }

  function firstWorkspace() {
    const name = t('code.firstProgram');
    return {projects: {[name]: newCodeProject(defaultFile)}, active: name};
  }

  function currentProgram() {
    return session?.ready && session.document.projects[session.document.active];
  }

  function addProgram() {
    if (!session?.ready || Object.keys(session.document.projects).length >= 12) return;
    const name = window.prompt(t('code.programName'), t('code.firstProgram') + ' ' +
      (Object.keys(session.document.projects).length + 1))?.trim();
    if (!name) return;
    if (name.length > 80 || Object.hasOwn(session.document.projects, name)) {
      announce(session, 'code.invalidProgram');
      return;
    }
    Object.defineProperty(session.document.projects, name, {value: newCodeProject(defaultFile),
      configurable: true, enumerable: true, writable: true});
    selectProgram(name);
  }

  function selectProgram(id, focus = false) {
    if (id !== null && session?.ready && id !== session.document.active) {
      session.document.active = id;
      schedule(session);
    }
    active = id;
    if (session && !session.ready && id !== null) void load(session);
    render();
    if (focus) tabs.querySelector('[aria-selected=true]')?.focus();
  }

  let previousContent, projectView;
  const content = () => active === null ? exercise?.element ?? exerciseGroup : currentProgram() || undefined;

  async function selectTab(tab, focus) {
    if (!tab || typeof tab !== 'object') return selectProgram(tab, focus);
    if (tab.id === exercise?.id) return selectProgram(null, focus);
    await exerciseGroup?.select(tab.id);
    if (focus && exercise?.id === tab.id) tabs.querySelector('[aria-selected=true]')?.focus();
  }

  function render() {
    if (!opened) return;
    const projects = session?.ready ? Object.keys(session.document.projects) : [];
    if (active === null ? !exercise && !exerciseGroup : !projects.includes(active))
      active = exercise || exerciseGroup ? null : session?.document?.active;
    const target = content();
    const groupQuestions = exerciseGroup?.questions ?? [];
    const questionTab = groupQuestions.find(question => question.id === exercise?.id);
    const programTabs = groupQuestions.map(question => [question, question.title]);
    if (exercise && !questionTab) programTabs.push([null, exercise.title]);
    programTabs.push(...projects.map(name => [name, name]));
    tabs.replaceChildren(...codeTabs(programTabs, active === null ? questionTab ?? null : active, selectTab));
    if (active === null && !exercise && groupQuestions.length) tabs.firstElementChild.tabIndex = 0;
    if (session) {
      add.disabled = !session.ready || projects.length >= 12;
      tabs.append(add);
    }
    // Keep the editor connected when switching to a free program so its CodeMirror view survives.
    exerciseBody.hidden = active !== null || !exercise;
    workspaceBody.hidden = !exerciseBody.hidden;
    if (exercise && exerciseBody.firstChild !== exercise.element) exerciseBody.replaceChildren(exercise.element);
    expand.hidden = !target || target === exerciseGroup;
    if (expand.hidden && editorExpanded) setEditorExpanded(false);
    if (target === previousContent) return;
    previousContent = target;
    cancelActiveRun?.();
    cancelActiveRun = undefined;
    projectView = undefined;
    if (!exerciseBody.hidden) {
      workspaceBody.replaceChildren();
    } else if (active === null && exerciseGroup) {
      workspaceBody.replaceChildren(codeNode('p', 'inputHint', t('code.chooseExercise')));
    } else if (target) {
      const bound = session;
      projectView = mountCodeProject({document: target, onChange: () => schedule(bound), getTotalLimit: () =>
        maxProjectBytes - (workspaceBytes(bound.document) - sourceBytes(target.files))});
      mountRunControls(projectView);
    } else workspaceBody.replaceChildren(codeNode('p', 'inputHint', t('code.loadingWorkspace')));
    positionFileToggle(panel.hasAttribute('data-options-collapsed'));
  }

  function mountRunControls(view) {
    const input = codeNode('textarea', 'answerInput');
    input.rows = 2;
    input.maxLength = 8192;
    const stdin = codeNode('label', 'formField', t('code.stdin')); stdin.append(input);
    const result = codeNode('div', 'codeWorkspaceRun');
    const feedback = codeNode('p', 'inputHint');
    feedback.setAttribute('role', 'status');
    const controls = codeNode('div', 'codeProjectControls');
    const run = codeButton('code.run', () => void execute(false));
    const debug = codeButton('code.debugProject', () => void execute(true));
    view.bindRun(() => run.click());
    const reset = codeButton('code.resetWorkspace', () => {
      if (projectView !== view || !session?.ready || !stillOwned(session) || session.loading ||
          !window.confirm(t('code.confirmWorkspace'))) return;
      session.document = firstWorkspace();
      active = session.document.active;
      schedule(session);
      render();
      projectView.editorFor(defaultFile).focus();
    });
    controls.append(run, reset, debug);
    const runtime = codeNode('div');
    runtime.append(stdin, controls, feedback, result);
    workspaceBody.replaceChildren(codeProgramLayout(view.element, runtime, run, reset));

    function snapshot() {
      const project = view.project();
      const files = programFiles(project);
      project.files = fileRuntime(project.entry) === 'java'
        ? Object.fromEntries(Object.entries(files).filter(([path]) => path.endsWith('.java'))) : files;
      return project;
    }

    async function execute(trace) {
      const project = snapshot();
      const runtime = fileRuntime(project.entry);
      if (!runLanguages.has(runtime)) { feedback.textContent = t('code.chooseRunnableEntry'); return; }
      if (!project.files[project.entry].trim()) { feedback.textContent = t('code.emptySource'); return; }
      if (trace && runtime !== 'python') { feedback.textContent = t('code.tracePython'); return; }
      feedback.textContent = '';
      run.disabled = debug.disabled = true;
      try {
        const runner = await (runnerPromise ??= import('./code-runner.js?v=f31890d968442a8e'));
        if (!result.isConnected || !opened) return;
        cancelActiveRun?.();
        const block = codeNode('div');
        result.replaceChildren(block);
        cancelActiveRun = () => runner.cancelRunner(block);
        if (runtime === 'latex' || runtime === 'tikz') {
          const {latexPreview, tikzPreview} = await import('./latex-practice.js?v=f31890d968442a8e');
          const preview = runtime === 'tikz' ? tikzPreview() : latexPreview();
          block.append(preview.element);
          await preview.render(project.files[project.entry], true);
          return;
        }
        runner.openRunner(block, runtime, next => {
          const latest = snapshot();
          if (fileRuntime(latest.entry) !== runtime || !latest.files[latest.entry].trim()) {
            feedback.textContent = t('code.chooseRunnableEntry'); return;
          }
          next({...latest, trace});
        }, javaExecutor, {...project, trace}, {stdin: () => input.value,
          diagnostics(text, snapshot) {
            const links = codeDiagnostics(text, snapshot.files, view.goTo, snapshot.entry);
            const {entry, files: {[snapshot.entry]: source, ...files}} = snapshot;
            const ask = errorHelp(view.editorFor(entry), {error:text, source, files, entry, language:runtime, anchor:result});
            if (!links || !ask) return links || ask;
            links.append(ask);
            return links;
          }});
      } catch {
        runnerPromise = undefined;
        feedback.textContent = t('code.runnerUnavailable');
      } finally { run.disabled = debug.disabled = false; }
    }
  }

  function refresh() {
    const actor = owner();
    if (snippetRoute !== location.hash) snippetRoute = undefined;
    const topic = context() || (snippetRoute !== undefined ? snippetWorkspace : null);
    const attached = binding => binding?.anchor.isConnected && binding.owner === actor?.key;
    const groupRemoved = exerciseGroup && !attached(exerciseGroup);
    if (groupRemoved) exerciseGroup = undefined;
    if (exercise && !attached(exercise)) {
      exercise = undefined;
      exerciseBody.replaceChildren();
    }
    const key = actor && topic ? JSON.stringify([actor.key, topic]) : undefined;
    if (key !== session?.key) {
      const previous = session;
      session = key ? {key, owner: actor, id: topic} : undefined;
      announce(session, '');
      if (previous) {
        clearTimeout(previous.timer);
        if (previous.dirty) void save(previous);
      }
      if (!exercise && !exerciseGroup) close(false);
      previousContent = undefined;
    }
    const hidden = !session && !exercise && !exerciseGroup;
    if (button.hidden !== hidden) button.hidden = hidden;
    if (hidden) {
      close(false);
      if (workspaceBody.childNodes.length) workspaceBody.replaceChildren();
      previousContent = undefined;
    } else if (opened && (groupRemoved || previousContent !== content())) {
      render();
    }
    labels();
  }

  button.addEventListener('click', () => { if (opened) close(); else show(); });
  addEventListener('online', () => { if (session) void save(session); });
  const observer = new MutationObserver(refresh);
  observer.observe(document.body, {childList: true, subtree: true});
  workbench = {
    refresh,
    attach(binding) {
      exercise = binding;
      active = null;
      refresh();
      if (binding.revealAnswer) close(false);
      else show();
    },
    attachGroup(binding) {
      exerciseGroup = binding;
      active = null;
      refresh();
    },
    async copy(topic, source, language) {
      if (!context()) snippetRoute = location.hash;
      refresh();
      if (!session || (topic && session.id !== topic && session.id !== snippetWorkspace)) return;
      const pending = session;
      active = pending.document?.active;
      show();
      const originalLanguage = /^[a-z0-9_+#.-]{1,50}$/i.test(language || '') ? language.toLowerCase() : 'text';
      const runtime = /^java(?:17|21|25)$/.test(originalLanguage) ? 'java' :
        Object.hasOwn(languageAliases, originalLanguage) ? languageAliases[originalLanguage] : originalLanguage;
      let completion;
      try {
        [completion] = await Promise.all([runtime === 'java'
          ? import('./code-completion.js?v=f31890d968442a8e') : undefined, pending.ready || load(pending)]);
      } catch {
        announce(pending, 'code.workspaceLoadFailed');
        return;
      }
      if (pending !== session || !pending.ready || !opened) return;
      // Switch away from the exercise without modifying its answer.
      selectProgram(pending.document.active);
      if (source.length > maxProjectBytes) return announce(session, 'code.sourceLimit');
      const stem = completion?.editorProgram(runtime, source).stem;
      const extension = Object.hasOwn(extensions, runtime) ? extensions[runtime] :
        /^[a-z][a-z0-9_-]{0,15}$/.test(runtime) && runtime !== 'text' ? runtime : 'txt';
      const filename = (stem || 'snippet') + '.' + extension;
      // Each import is an independent file, including repeated imports of the same block.
      const key = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
      if (!projectView.importFile(filename, source, runLanguages.has(runtime), originalLanguage, key))
        announce(session, 'code.sourceLimit');
    },
  };
  refresh();
  return workbench;
}
